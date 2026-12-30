import { SecurityActivityService } from './security-activity.service';

describe('SecurityActivityService', () => {
  let service: SecurityActivityService;
  const prisma = { securityActivity: { create: jest.fn(), findMany: jest.fn(), count: jest.fn() } };

  beforeEach(() => {
    jest.clearAllMocks();
    service = new SecurityActivityService(prisma as any);
  });

  it('returns newest activity with pagination metadata and normalized device data', async () => {
    prisma.securityActivity.findMany.mockResolvedValue([
      {
        id: 'activity-1', event_type: 'LOGIN', status: 'SUCCESS',
        description: 'Successful password login', ip_address: '192.0.2.10',
        user_agent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/130.0.0.0',
        session_id: 'session-1', occurred_at: new Date('2026-11-04T18:42:00.000Z'),
      },
    ]);
    prisma.securityActivity.count.mockResolvedValue(21);

    const result = await service.list('user-1', { page: 2, limit: 10, event_type: 'LOGIN' } as any);

    expect(prisma.securityActivity.findMany).toHaveBeenCalledWith({
      where: { user_id: 'user-1', event_type: 'LOGIN' },
      orderBy: { occurred_at: 'desc' }, skip: 10, take: 10,
    });
    expect(result.pagination).toEqual({ page: 2, limit: 10, total: 21, total_pages: 3 });
    expect(result.activities[0]).toMatchObject({ browser: 'Chrome', operating_system: 'macOS', ip_address: '192.0.2.10' });
  });

  it('records an event without exposing a write failure to authentication', async () => {
    prisma.securityActivity.create.mockRejectedValue(new Error('database unavailable'));
    await expect(service.record({ user_id: 'user-1', event_type: 'LOGIN', description: 'Login' })).resolves.toBeUndefined();
  });

  it('always scopes activity queries to the authenticated user', async () => {
    prisma.securityActivity.findMany.mockResolvedValue([]);
    prisma.securityActivity.count.mockResolvedValue(0);
    await service.list('user-42', { page: 1, limit: 20 } as any);
    expect(prisma.securityActivity.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { user_id: 'user-42' } }));
    expect(prisma.securityActivity.count).toHaveBeenCalledWith({ where: { user_id: 'user-42' } });
  });
});
