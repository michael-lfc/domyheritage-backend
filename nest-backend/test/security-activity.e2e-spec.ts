import request from 'supertest';
import { Test } from '@nestjs/testing';
import { SecurityActivityModule } from '../src/security-activity/security-activity.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp, asUser } from './helpers/create-test-app';

describe('API_027 login/security activity history (e2e)', () => {
  let app: any;
  const prisma = { securityActivity: { create: jest.fn(), findMany: jest.fn(), count: jest.fn() } };

  beforeAll(async () => {
    app = await createTestApp(Test.createTestingModule({ imports: [SecurityActivityModule] }).overrideProvider(PrismaService).useValue(prisma));
  });
  afterEach(() => jest.clearAllMocks());
  afterAll(async () => app?.close());

  it('GET /api/v1/user/security-activity returns the documented response body', async () => {
    prisma.securityActivity.findMany.mockResolvedValue([{
      id: 'activity-1', event_type: 'LOGIN', status: 'SUCCESS', description: 'Successful password login',
      ip_address: '192.0.2.10', user_agent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Edg/130.0.0.0',
      session_id: 'session-current', occurred_at: new Date('2026-11-04T18:42:00.000Z'),
    }]);
    prisma.securityActivity.count.mockResolvedValue(1);

    const response = await request(app.getHttpServer()).get('/api/v1/user/security-activity?page=1&limit=20&event_type=LOGIN').set(asUser('user-1')).expect(200);

    expect(response.body).toEqual({ success: true, data: {
      activities: [{ id: 'activity-1', event_type: 'LOGIN', status: 'SUCCESS', description: 'Successful password login', browser: 'Edge', operating_system: 'Windows', ip_address: '192.0.2.10', session_id: 'session-current', occurred_at: '2026-11-04T18:42:00.000Z' }],
      pagination: { page: 1, limit: 20, total: 1, total_pages: 1 },
    }});
    expect(prisma.securityActivity.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { user_id: 'user-1', event_type: 'LOGIN' } }));
  });

  it('rejects invalid filters and requires authentication', async () => {
    await request(app.getHttpServer()).get('/api/v1/user/security-activity?limit=101').set(asUser()).expect(400);
    await request(app.getHttpServer()).get('/api/v1/user/security-activity').expect(401);
  });
});
