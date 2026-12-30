import { INestApplication, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { MessagingModule } from '../src/message/messaging.module';
import { MessagingService } from '../src/message/messaging.service';
import { NotificationService } from '../src/notification/notification.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { asUser, createTestApp } from './helpers/create-test-app';

describe('Messaging routes (e2e)', () => {
  let app: INestApplication;
  const messaging = {
    startConversation: jest.fn(),
    listConversations: jest.fn(),
    getConversation: jest.fn(),
    listMessages: jest.fn(),
    sendMessage: jest.fn(),
    markRead: jest.fn(),
    getUnreadCount: jest.fn(),
  };
  const convId = '0b1c1d2e-3f40-4a51-8b62-73a4b5c6d7e8';
  const otherId = '9a8b7c6d-5e4f-4a3b-9c2d-1e0f9a8b7c6d';

  beforeAll(async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    app = await createTestApp(
      Test.createTestingModule({ imports: [MessagingModule] })
        .overrideProvider(MessagingService).useValue(messaging)
        .overrideProvider(NotificationService).useValue({})
        .overrideProvider(PrismaService).useValue({}),
    );
  });
  afterAll(() => app.close());
  beforeEach(() => jest.clearAllMocks());

  const api = () => request(app.getHttpServer());

  it('requires a login on every route', async () => {
    await api().get('/api/v1/messaging/conversations').expect(401);
    await api().get('/api/v1/messaging/unread-count').expect(401);
    await api().post(`/api/v1/messaging/conversations/${convId}/messages`).send({ body: 'hi' }).expect(401);
  });

  describe('POST /messaging/conversations', () => {
    it('starts a chat and sends the first message', async () => {
      messaging.startConversation.mockResolvedValue({ message: 'Conversation ready', conversation: { id: convId } });
      const res = await api()
        .post('/api/v1/messaging/conversations')
        .set(asUser('me'))
        .send({ recipient_id: otherId, message: 'Is the penthouse still available?', category: 'agent', reference: 'DH-8842-PENT' })
        .expect(201);
      expect(res.body.data.conversation.id).toBe(convId);
      expect(messaging.startConversation).toHaveBeenCalledWith(
        'me',
        expect.objectContaining({ recipient_id: otherId, category: 'agent', reference: 'DH-8842-PENT' }),
      );
    });

    it.each([
      [{}, 'missing recipient'],
      [{ recipient_id: 'abc' }, 'recipient is not a uuid'],
      [{ recipient_id: otherId, category: 'family' }, 'unknown category'],
      [{ recipient_id: otherId, message: 'x'.repeat(4001) }, 'message too long'],
      [{ recipient_id: otherId, attachments: [{ url: 'http://insecure.example.com/a.pdf', name: 'a.pdf' }] }, 'non-https attachment'],
      [{ recipient_id: otherId, attachments: Array.from({ length: 6 }, () => ({ url: 'https://x.example.com/a.pdf', name: 'a' })) }, 'too many attachments'],
    ])('rejects %j (%s)', async (body) => {
      await api().post('/api/v1/messaging/conversations').set(asUser()).send(body).expect(400);
      expect(messaging.startConversation).not.toHaveBeenCalled();
    });
  });

  it('GET /messaging/conversations passes the Hub tab and search', async () => {
    messaging.listConversations.mockResolvedValue({ data: [], meta: { total: 0, page: 1, limit: 20, total_pages: 0 } });
    await api().get('/api/v1/messaging/conversations?category=legal&search=compliance').set(asUser('me')).expect(200);
    expect(messaging.listConversations).toHaveBeenCalledWith('me', expect.objectContaining({ category: 'legal', search: 'compliance' }));
  });

  it('GET /messaging/unread-count is not swallowed by the :id routes', async () => {
    messaging.getUnreadCount.mockResolvedValue({ unread_count: 4 });
    const res = await api().get('/api/v1/messaging/unread-count').set(asUser('me')).expect(200);
    expect(res.body).toEqual({ success: true, data: { unread_count: 4 } });
  });

  describe('conversation routes', () => {
    it('rejects an id that is not a uuid before reaching the service', async () => {
      await api().get('/api/v1/messaging/conversations/not-a-uuid').set(asUser()).expect(400);
      expect(messaging.getConversation).not.toHaveBeenCalled();
    });

    it('returns 404 in the standard envelope for someone else\'s conversation', async () => {
      messaging.getConversation.mockRejectedValue(new NotFoundException('Conversation not found'));
      const res = await api().get(`/api/v1/messaging/conversations/${convId}`).set(asUser()).expect(404);
      expect(res.body).toMatchObject({ success: false, statusCode: 404, message: 'Conversation not found' });
    });

    it('loads older messages with the cursor', async () => {
      messaging.listMessages.mockResolvedValue({ data: [], next_cursor: null });
      await api().get(`/api/v1/messaging/conversations/${convId}/messages?limit=10&before=${otherId}`).set(asUser('me')).expect(200);
      expect(messaging.listMessages).toHaveBeenCalledWith('me', convId, expect.objectContaining({ limit: 10, before: otherId }));
    });

    it('sends a message with an attachment', async () => {
      messaging.sendMessage.mockResolvedValue({ message: 'Message sent', data: { id: 'm1' } });
      const body = {
        body: 'Signed copy attached.',
        attachments: [{ url: 'https://res.cloudinary.com/demo/raw/upload/deed.pdf', name: 'deed.pdf', size_bytes: 1258291, mime_type: 'application/pdf' }],
      };
      await api().post(`/api/v1/messaging/conversations/${convId}/messages`).set(asUser('me')).send(body).expect(201);
      expect(messaging.sendMessage).toHaveBeenCalledWith('me', convId, body);
    });

    it('rejects unknown fields on a message', async () => {
      await api().post(`/api/v1/messaging/conversations/${convId}/messages`).set(asUser()).send({ body: 'hi', sender_id: 'spoofed' }).expect(400);
      expect(messaging.sendMessage).not.toHaveBeenCalled();
    });

    it('marks a conversation as read', async () => {
      messaging.markRead.mockResolvedValue({ message: 'Conversation marked as read' });
      await api().post(`/api/v1/messaging/conversations/${convId}/read`).set(asUser('me')).expect(201);
      expect(messaging.markRead).toHaveBeenCalledWith('me', convId);
    });
  });
});