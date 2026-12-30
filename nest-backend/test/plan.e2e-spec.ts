import { ExecutionContext, INestApplication, UnauthorizedException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { PlanController } from '../src/plan/plan.controller';
import { PlanService } from '../src/plan/plan.service';
import { JwtGuard } from '../src/common/guards/jwt.guard';
import { RolesGuard } from '../src/common/guards/roles.guard';

describe('Plan management (e2e)', () => {
  let app: INestApplication;
  const deletePlan = jest.fn();
  const getAllPlans = jest.fn();

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      controllers: [PlanController],
      providers: [{ provide: PlanService, useValue: { deletePlan, getAllPlans } }],
    })
      .overrideGuard(JwtGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          const req = context.switchToHttp().getRequest();
          if (!req.headers.authorization) throw new UnauthorizedException('Unauthorized');
          req.user = { id: 'test-user', role: req.headers['x-test-role'] ?? 'user' };
          return true;
        },
      })
      .compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    await app.init();
  });

  afterAll(async () => app.close());

  beforeEach(() => {
    jest.clearAllMocks();
    deletePlan.mockResolvedValue({ message: 'Subscription plan deleted successfully' });
    getAllPlans.mockResolvedValue([]);
  });

  it('allows administrators to retrieve active and deactivated plans', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/plan/admin/all')
      .set('Authorization', 'Bearer test-token')
      .set('x-test-role', 'admin')
      .expect(200);

    expect(getAllPlans).toHaveBeenCalledWith(true);
  });

  it('does not allow normal users to retrieve the administrative plan catalogue', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/plan/admin/all')
      .set('Authorization', 'Bearer test-token')
      .set('x-test-role', 'user')
      .expect(403);

    expect(getAllPlans).not.toHaveBeenCalled();
  });

  it('allows an administrator to delete or deactivate a plan', async () => {
    await request(app.getHttpServer())
      .delete('/api/v1/plan/6abcab2d-12a9-4deb-9899-a3a74968c81b')
      .set('Authorization', 'Bearer test-token')
      .set('x-test-role', 'admin')
      .expect(200)
      .expect({ message: 'Subscription plan deleted successfully' });

    expect(deletePlan).toHaveBeenCalledWith('6abcab2d-12a9-4deb-9899-a3a74968c81b');
  });

  it('rejects plan deletion by a normal user', async () => {
    await request(app.getHttpServer())
      .delete('/api/v1/plan/6abcab2d-12a9-4deb-9899-a3a74968c81b')
      .set('Authorization', 'Bearer test-token')
      .set('x-test-role', 'user')
      .expect(403);

    expect(deletePlan).not.toHaveBeenCalled();
  });

  it('rejects unauthenticated plan deletion', async () => {
    await request(app.getHttpServer())
      .delete('/api/v1/plan/6abcab2d-12a9-4deb-9899-a3a74968c81b')
      .expect(401);

    expect(deletePlan).not.toHaveBeenCalled();
  });
});
