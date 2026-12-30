import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationService } from '../notification/notification.service';
import { StartConversationDto, MessageAttachmentDto } from './dto/start-conversation.dto';
import { SendMessageDto } from './dto/send-message.dto';
import { ListConversationsDto, ListMessagesDto } from './dto/list-conversations.dto';

const CHAT_USER_SELECT = {
  id: true,
  first_name: true,
  last_name: true,
  avatar: true,
  role: true,
} satisfies Prisma.UserSelect;

/**
 * User-to-user chat.
 *
 * Mental model: a Conversation is a WhatsApp-style chat room. Each person in
 * it has a "bookmark" (ConversationParticipant.last_read_at). Anything newer
 * than your bookmark, sent by someone else, is unread. Opening the chat moves
 * your bookmark forward.
 */
@Injectable()
export class MessagingService {
  private readonly logger = new Logger(MessagingService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationService,
  ) {}

  // ── helpers ─────────────────────────────────────────────────

  /** Two people always map to the same key, whoever starts the chat. */
  private directKey(a: string, b: string): string {
    return [a, b].sort().join(':');
  }

  private toMessageDto(
    message: { id: string; conversation_id: string; sender_id: string; body: string; attachments: Prisma.JsonValue; created_at: Date },
    currentUserId: string,
  ) {
    return {
      id: message.id,
      conversation_id: message.conversation_id,
      sender_id: message.sender_id,
      body: message.body,
      attachments: Array.isArray(message.attachments) ? (message.attachments as unknown[]) : null,
      created_at: message.created_at.toISOString(),
      is_mine: message.sender_id === currentUserId,
    };
  }

  private async requireParticipation(userId: string, conversationId: string) {
    const participation = await this.prisma.conversationParticipant.findUnique({
      where: { conversation_id_user_id: { conversation_id: conversationId, user_id: userId } },
    });
    // 404 (not 403) so people cannot probe which conversation ids exist.
    if (!participation) throw new NotFoundException('Conversation not found');
    return participation;
  }

  private async unreadFor(userId: string, conversationId: string, lastReadAt: Date | null) {
    return this.prisma.message.count({
      where: {
        conversation_id: conversationId,
        sender_id: { not: userId },
        ...(lastReadAt ? { created_at: { gt: lastReadAt } } : {}),
      },
    });
  }

  private async buildConversationDto(userId: string, conversationId: string) {
    const conversation = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
      include: {
        participants: { include: { user: { select: CHAT_USER_SELECT } } },
        messages: { orderBy: { created_at: 'desc' }, take: 1 },
      },
    });
    if (!conversation) throw new NotFoundException('Conversation not found');

    const mine = conversation.participants.find((p) => p.user_id === userId);
    const other = conversation.participants.find((p) => p.user_id !== userId);
    if (!mine || !other) throw new NotFoundException('Conversation not found');

    const last = conversation.messages[0];
    return {
      id: conversation.id,
      category: conversation.category,
      subject: conversation.subject,
      reference: conversation.reference,
      participant: other.user,
      last_message: last ? this.toMessageDto(last, userId) : null,
      unread_count: await this.unreadFor(userId, conversation.id, mine.last_read_at),
      last_message_at: conversation.last_message_at.toISOString(),
    };
  }

  private cleanAttachments(attachments?: MessageAttachmentDto[]): Prisma.InputJsonValue | undefined {
    if (!attachments?.length) return undefined;
    return attachments.map((a) => ({
      url: a.url,
      name: a.name,
      size_bytes: a.size_bytes ?? null,
      mime_type: a.mime_type ?? null,
    }));
  }

  // ── START (or reopen) A CONVERSATION ────────────────────────

  async startConversation(userId: string, dto: StartConversationDto) {
    if (dto.recipient_id === userId) {
      throw new BadRequestException('You cannot start a conversation with yourself');
    }

    const recipient = await this.prisma.user.findUnique({
      where: { id: dto.recipient_id },
      select: { id: true, status: true, is_deleted: true },
    });
    if (!recipient || recipient.is_deleted) throw new NotFoundException('Recipient not found');
    if (recipient.status === 'suspended') {
      throw new BadRequestException('This user cannot receive messages right now');
    }

    const key = this.directKey(userId, dto.recipient_id);
    let conversation = await this.prisma.conversation.findUnique({ where: { direct_key: key } });

    if (!conversation) {
      try {
        conversation = await this.prisma.conversation.create({
          data: {
            direct_key: key,
            category: dto.category ?? 'general',
            subject: dto.subject ?? null,
            reference: dto.reference ?? null,
            participants: { create: [{ user_id: userId }, { user_id: dto.recipient_id }] },
          },
        });
      } catch (error) {
        // Both people tapped "message" at the same instant; the other request won. Use theirs.
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
          conversation = await this.prisma.conversation.findUniqueOrThrow({ where: { direct_key: key } });
        } else {
          throw error;
        }
      }
    }

    if (dto.message?.trim() || dto.attachments?.length) {
      await this.sendMessage(userId, conversation.id, { body: dto.message, attachments: dto.attachments });
    }

    return {
      message: 'Conversation ready',
      conversation: await this.buildConversationDto(userId, conversation.id),
    };
  }

  // ── LIST MY CONVERSATIONS (Messaging Hub) ───────────────────

  async listConversations(userId: string, dto: ListConversationsDto) {
    const page = dto.page ?? 1;
    const limit = dto.limit ?? 20;
    const search = dto.search?.trim();

    const conversationFilter: Prisma.ConversationWhereInput = {};
    if (dto.category) conversationFilter.category = dto.category;
    if (search) {
      conversationFilter.OR = [
        { subject: { contains: search, mode: 'insensitive' } },
        {
          participants: {
            some: {
              user_id: { not: userId },
              user: {
                OR: [
                  { first_name: { contains: search, mode: 'insensitive' } },
                  { last_name: { contains: search, mode: 'insensitive' } },
                ],
              },
            },
          },
        },
      ];
    }

    const where: Prisma.ConversationParticipantWhereInput = { user_id: userId, conversation: conversationFilter };

    const [rows, total] = await Promise.all([
      this.prisma.conversationParticipant.findMany({
        where,
        orderBy: { conversation: { last_message_at: 'desc' } },
        skip: (page - 1) * limit,
        take: limit,
        select: { conversation_id: true },
      }),
      this.prisma.conversationParticipant.count({ where }),
    ]);

    const data = await Promise.all(rows.map((row) => this.buildConversationDto(userId, row.conversation_id)));
    return { data, meta: { total, page, limit, total_pages: Math.ceil(total / limit) } };
  }

  async getConversation(userId: string, conversationId: string) {
    await this.requireParticipation(userId, conversationId);
    return this.buildConversationDto(userId, conversationId);
  }

  // ── MESSAGES ────────────────────────────────────────────────

  async listMessages(userId: string, conversationId: string, dto: ListMessagesDto) {
    await this.requireParticipation(userId, conversationId);
    const limit = dto.limit ?? 30;

    // Newest first from the database (so "load older" is cheap), flipped for display.
    const rows = await this.prisma.message.findMany({
      where: { conversation_id: conversationId },
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      ...(dto.before ? { cursor: { id: dto.before }, skip: 1 } : {}),
    });

    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    return {
      data: page.reverse().map((m) => this.toMessageDto(m, userId)),
      next_cursor: hasMore ? page[0].id : null,
    };
  }

  async sendMessage(userId: string, conversationId: string, dto: SendMessageDto) {
    const body = (dto.body ?? '').trim();
    const attachments = this.cleanAttachments(dto.attachments);
    if (!body && !attachments) {
      throw new BadRequestException('A message needs some text or at least one attachment');
    }

    await this.requireParticipation(userId, conversationId);

    const others = await this.prisma.conversationParticipant.findMany({
      where: { conversation_id: conversationId, user_id: { not: userId } },
      select: { user_id: true, last_read_at: true, user: { select: { status: true, is_deleted: true } } },
    });
    if (others.some((o) => o.user.is_deleted || o.user.status === 'suspended')) {
      throw new ForbiddenException('This user cannot receive messages right now');
    }

    const now = new Date();
    const message = await this.prisma.$transaction(async (tx) => {
      const created = await tx.message.create({
        data: { conversation_id: conversationId, sender_id: userId, body, attachments, created_at: now },
      });
      await tx.conversation.update({ where: { id: conversationId }, data: { last_message_at: now } });
      // Sending a message means you have read everything up to now.
      await tx.conversationParticipant.update({
        where: { conversation_id_user_id: { conversation_id: conversationId, user_id: userId } },
        data: { last_read_at: now },
      });
      return created;
    });

    await this.notifyRecipients(userId, conversationId, others, body, !!attachments).catch((error) =>
      this.logger.warn(`Message notification failed: ${String(error)}`),
    );

    return { message: 'Message sent', data: this.toMessageDto(message, userId) };
  }

  /** Only pings the bell when the recipient had nothing unread, so a burst of messages is one notification. */
  private async notifyRecipients(
    senderId: string,
    conversationId: string,
    recipients: { user_id: string; last_read_at: Date | null }[],
    body: string,
    hasAttachments: boolean,
  ) {
    const sender = await this.prisma.user.findUnique({
      where: { id: senderId },
      select: { first_name: true, last_name: true },
    });
    const senderName = sender ? `${sender.first_name} ${sender.last_name}` : 'Someone';
    const preview = body ? body.slice(0, 80) : hasAttachments ? 'Sent you an attachment' : '';

    for (const recipient of recipients) {
      const unread = await this.unreadFor(recipient.user_id, conversationId, recipient.last_read_at);
      if (unread <= 1) {
        await this.notifications.createNotification(recipient.user_id, `New message from ${senderName}`, preview, 'message');
      }
    }
  }

  async markRead(userId: string, conversationId: string) {
    await this.requireParticipation(userId, conversationId);
    await this.prisma.conversationParticipant.update({
      where: { conversation_id_user_id: { conversation_id: conversationId, user_id: userId } },
      data: { last_read_at: new Date() },
    });
    return { message: 'Conversation marked as read' };
  }

  async getUnreadCount(userId: string) {
    const rows = await this.prisma.$queryRaw<{ count: number }[]>(Prisma.sql`
      SELECT COUNT(*)::int AS count
      FROM messages m
      JOIN conversation_participants p
        ON p.conversation_id = m.conversation_id AND p.user_id = ${userId}::uuid
      WHERE m.sender_id <> ${userId}::uuid
        AND (p.last_read_at IS NULL OR m.created_at > p.last_read_at)
    `);
    return { unread_count: rows[0]?.count ?? 0 };
  }
}