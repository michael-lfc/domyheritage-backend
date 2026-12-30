import { BadRequestException, NotFoundException } from '@nestjs/common';
import { MessagingService } from './messaging.service';

describe('MessagingService', () => {
  let prisma: any;
  let notifications: { createNotification: jest.Mock };
  let service: MessagingService;

  beforeEach(() => {
    prisma = {
      user: { findUnique: jest.fn() },
      conversation: { findUnique: jest.fn(), findUniqueOrThrow: jest.fn(), create: jest.fn(), update: jest.fn() },
      conversationParticipant: { findUnique: jest.fn(), findMany: jest.fn(), update: jest.fn(), count: jest.fn() },
      message: { create: jest.fn(), findMany: jest.fn(), count: jest.fn().mockResolvedValue(0) },
      $queryRaw: jest.fn(),
      $transaction: jest.fn(),
    };
    prisma.$transaction.mockImplementation(async (cb: (tx: unknown) => unknown) => cb(prisma));
    notifications = { createNotification: jest.fn().mockResolvedValue({}) };
    service = new MessagingService(prisma, notifications as any);
  });

  describe('startConversation', () => {
    it('does not let you chat with yourself', async () => {
      await expect(service.startConversation('a', { recipient_id: 'a' })).rejects.toThrow(BadRequestException);
    });

    it('404s for an unknown or deleted recipient', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      await expect(service.startConversation('a', { recipient_id: 'b' })).rejects.toThrow(NotFoundException);
      prisma.user.findUnique.mockResolvedValue({ id: 'b', status: 'active', is_deleted: true });
      await expect(service.startConversation('a', { recipient_id: 'b' })).rejects.toThrow(NotFoundException);
    });

    it('refuses to message a suspended user', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 'b', status: 'suspended', is_deleted: false });
      await expect(service.startConversation('a', { recipient_id: 'b' })).rejects.toThrow('cannot receive messages');
    });

    it('uses the same key whoever starts the chat, so a pair never gets two threads', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 'x', status: 'active', is_deleted: false });
      prisma.conversation.findUnique.mockResolvedValue({ id: 'conv-1' });
      prisma.conversationParticipant.findUnique.mockResolvedValue(null);
      // buildConversationDto will bail out with NotFound; we only care about the lookup key
      await service.startConversation('user-b', { recipient_id: 'user-a' }).catch(() => undefined);
      await service.startConversation('user-a', { recipient_id: 'user-b' }).catch(() => undefined);
      const keys = prisma.conversation.findUnique.mock.calls
        .map((c: any) => c[0].where.direct_key)
        .filter(Boolean);
      expect(keys).toEqual(['user-a:user-b', 'user-a:user-b']);
    });
  });

  describe('access control', () => {
    it('hides conversations you are not part of behind a 404', async () => {
      prisma.conversationParticipant.findUnique.mockResolvedValue(null);
      await expect(service.listMessages('stranger', 'conv-1', {})).rejects.toThrow(NotFoundException);
      await expect(service.sendMessage('stranger', 'conv-1', { body: 'hi' })).rejects.toThrow(NotFoundException);
      await expect(service.markRead('stranger', 'conv-1')).rejects.toThrow(NotFoundException);
      expect(prisma.message.create).not.toHaveBeenCalled();
    });
  });

  describe('sendMessage', () => {
    beforeEach(() => {
      prisma.conversationParticipant.findUnique.mockResolvedValue({ user_id: 'a', last_read_at: null });
      prisma.conversationParticipant.findMany.mockResolvedValue([
        { user_id: 'b', last_read_at: null, user: { status: 'active', is_deleted: false } },
      ]);
      prisma.message.create.mockImplementation(async ({ data }: any) => ({
        id: 'm1', created_at: new Date(), attachments: data.attachments ?? null, ...data,
      }));
      prisma.user.findUnique.mockResolvedValue({ first_name: 'Ada', last_name: 'Obi' });
    });

    it('rejects an empty message with no attachments', async () => {
      await expect(service.sendMessage('a', 'conv-1', { body: '   ' })).rejects.toThrow('text or at least one attachment');
    });

    it('accepts an attachment-only message', async () => {
      const result = await service.sendMessage('a', 'conv-1', {
        attachments: [{ url: 'https://res.cloudinary.com/x/doc.pdf', name: 'doc.pdf' }],
      });
      expect(result.data.body).toBe('');
      expect(result.data.attachments).toHaveLength(1);
      expect(result.data.is_mine).toBe(true);
    });

    it('moves the sender bookmark and conversation timestamp in the same transaction', async () => {
      await service.sendMessage('a', 'conv-1', { body: 'hello' });
      expect(prisma.conversation.update).toHaveBeenCalled();
      expect(prisma.conversationParticipant.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: { last_read_at: expect.any(Date) } }),
      );
    });

    it('notifies the recipient, but a failing notification never blocks the message', async () => {
      prisma.message.count.mockResolvedValue(1);
      notifications.createNotification.mockRejectedValue(new Error('boom'));
      await expect(service.sendMessage('a', 'conv-1', { body: 'hello' })).resolves.toMatchObject({ message: 'Message sent' });
      expect(notifications.createNotification).toHaveBeenCalledWith('b', expect.stringContaining('Ada Obi'), 'hello', 'message');
    });

    it('does not spam the bell when the recipient already has unread messages', async () => {
      prisma.message.count.mockResolvedValue(5);
      await service.sendMessage('a', 'conv-1', { body: 'again' });
      expect(notifications.createNotification).not.toHaveBeenCalled();
    });
  });

  describe('listMessages', () => {
    it('returns oldest-first and a cursor only when older messages exist', async () => {
      prisma.conversationParticipant.findUnique.mockResolvedValue({ user_id: 'a' });
      const mk = (id: string, n: number) => ({
        id, conversation_id: 'conv-1', sender_id: 'b', body: id, attachments: null, created_at: new Date(2026, 0, n),
      });
      // database returns newest first, limit + 1 rows
      prisma.message.findMany.mockResolvedValue([mk('m3', 3), mk('m2', 2), mk('m1', 1)]);
      const result = await service.listMessages('a', 'conv-1', { limit: 2 });
      expect(result.data.map((m) => m.id)).toEqual(['m2', 'm3']);
      expect(result.next_cursor).toBe('m2');

      prisma.message.findMany.mockResolvedValue([mk('m2', 2), mk('m1', 1)]);
      const last = await service.listMessages('a', 'conv-1', { limit: 5 });
      expect(last.next_cursor).toBeNull();
    });
  });

  it('reports the unread total', async () => {
    prisma.$queryRaw.mockResolvedValue([{ count: 4 }]);
    await expect(service.getUnreadCount('a')).resolves.toEqual({ unread_count: 4 });
  });
});