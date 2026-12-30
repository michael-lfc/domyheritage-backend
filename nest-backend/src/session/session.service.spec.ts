import { NotFoundException } from '@nestjs/common';
import { SessionService } from './session.service';

describe('SessionService', () => {
  let service: SessionService;
  const prisma = {
    refreshToken: {
      findMany: jest.fn(),
      deleteMany: jest.fn(),
    },
  };

  beforeEach(() => {
    jest.clearAllMocks();
    service = new SessionService(prisma as any);
  });

  it('lists active sessions and marks the current session', async () => {
    prisma.refreshToken.findMany.mockResolvedValue([
      {
        session_id: 'session-current',
        device_name: null,
        user_agent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/130.0.0.0 Safari/537.36',
        ip_address: '192.0.2.10',
        is_trusted: true,
        created_at: new Date('2026-11-04T18:10:00.000Z'),
        last_used_at: new Date('2026-11-04T18:42:00.000Z'),
        expires_at: new Date('2026-11-11T18:10:00.000Z'),
      },
    ]);

    const result = await service.list('user-1', 'session-current');

    expect(prisma.refreshToken.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { user_id: 'user-1', expires_at: { gt: expect.any(Date) } },
      distinct: ['session_id'],
    }));
    expect(result.sessions[0]).toMatchObject({
      id: 'session-current',
      browser: 'Chrome',
      operating_system: 'macOS',
      is_current: true,
      is_trusted: true,
    });
  });

  it('revokes only a session owned by the authenticated user', async () => {
    prisma.refreshToken.deleteMany.mockResolvedValue({ count: 1 });

    await expect(service.revoke('user-1', 'session-1')).resolves.toEqual({
      message: 'Session revoked successfully',
      session_id: 'session-1',
    });
    expect(prisma.refreshToken.deleteMany).toHaveBeenCalledWith({
      where: { user_id: 'user-1', session_id: 'session-1' },
    });
  });

  it('returns not found when a session is not owned by the user', async () => {
    prisma.refreshToken.deleteMany.mockResolvedValue({ count: 0 });
    await expect(service.revoke('user-1', 'someone-elses-session')).rejects.toThrow(
      new NotFoundException('Session not found'),
    );
  });

  it('revokes all sessions except the current session', async () => {
    prisma.refreshToken.deleteMany.mockResolvedValue({ count: 2 });
    await expect(service.revokeOthers('user-1', 'session-current')).resolves.toEqual({
      message: 'All other sessions revoked successfully',
      revoked_count: 2,
    });
    expect(prisma.refreshToken.deleteMany).toHaveBeenCalledWith({
      where: { user_id: 'user-1', session_id: { not: 'session-current' } },
    });
  });
});
