import request from 'supertest';
import { Test } from '@nestjs/testing';
import { SessionModule } from '../src/session/session.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp, asUser } from './helpers/create-test-app';

describe('API_026 active sessions & trusted devices (e2e)', () => {
  let app: any;
  const prisma = {
    refreshToken: {
      findMany: jest.fn(),
      deleteMany: jest.fn(),
    },
  };

  beforeAll(async () => {
    app = await createTestApp(
      Test.createTestingModule({
        imports: [SessionModule],
      }).overrideProvider(PrismaService).useValue(prisma),
    );
  });

  afterEach(() => jest.clearAllMocks());
  afterAll(async () => app.close());

  it('GET /api/v1/user/sessions returns the Swagger-shaped response envelope', async () => {
    prisma.refreshToken.findMany.mockResolvedValue([
      {
        session_id: 'session-current',
        device_name: 'Trusted device',
        user_agent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Edg/130.0.0.0',
        ip_address: '192.0.2.10',
        is_trusted: true,
        created_at: new Date('2026-11-04T18:10:00.000Z'),
        last_used_at: new Date('2026-11-04T18:42:00.000Z'),
        expires_at: new Date('2026-11-11T18:10:00.000Z'),
      },
    ]);

    const response = await request(app.getHttpServer())
      .get('/api/v1/user/sessions')
      .set(asUser('user-1'))
      .expect(200);

    expect(response.body.success).toBe(true);
    expect(response.body.data.sessions[0]).toMatchObject({
      id: 'session-current',
      device_name: 'Trusted device',
      browser: 'Edge',
      operating_system: 'Windows',
      is_current: true,
      is_trusted: true,
    });
  });

  it('requires authentication', async () => {
    await request(app.getHttpServer()).get('/api/v1/user/sessions').expect(401);
  });

  it('DELETE /api/v1/user/sessions/:sessionId revokes the selected user-owned session', async () => {
    prisma.refreshToken.deleteMany.mockResolvedValue({ count: 1 });

    const response = await request(app.getHttpServer())
      .delete('/api/v1/user/sessions/session-2')
      .set(asUser('user-1'))
      .expect(200);

    expect(response.body).toEqual({
      success: true,
      data: { message: 'Session revoked successfully', session_id: 'session-2' },
    });
    expect(prisma.refreshToken.deleteMany).toHaveBeenCalledWith({
      where: { user_id: 'user-1', session_id: 'session-2' },
    });
  });

  it('DELETE /api/v1/user/sessions keeps the current session and reports the revoke count', async () => {
    prisma.refreshToken.deleteMany.mockResolvedValue({ count: 3 });

    const response = await request(app.getHttpServer())
      .delete('/api/v1/user/sessions')
      .set(asUser('user-1'))
      .expect(200);

    expect(response.body.data).toEqual({
      message: 'All other sessions revoked successfully',
      revoked_count: 0,
    });
  });
});
