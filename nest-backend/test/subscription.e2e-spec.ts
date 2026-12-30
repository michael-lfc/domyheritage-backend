import { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { SubscriptionController } from '../src/subscription/subscription.controller';
import { SubscriptionService } from '../src/subscription/subscription.service';
import { JwtGuard } from '../src/common/guards/jwt.guard';

describe('Subscription deletion (e2e)', () => {
  let app: INestApplication;
  const deleteSubscription = jest.fn();

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [SubscriptionController],
      providers: [
        {
          provide: SubscriptionService,
          useValue: { deleteSubscription },
        },
      ],
    })
      .overrideGuard(JwtGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          context.switchToHttp().getRequest().user = {
            id: 'user-123',
            role: 'user',
          };
          return true;
        },
      })
      .compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    jest.clearAllMocks();
    deleteSubscription.mockResolvedValue({
      message: 'Subscription deleted successfully',
      subscription: { id: 'sub-1', user_id: 'user-123' },
    });
  });

  it('deletes the authenticated user subscription', async () => {
    await request(app.getHttpServer())
      .delete('/api/v1/subscription')
      .set('Authorization', 'Bearer test-token')
      .expect(200)
      .expect({
        message: 'Subscription deleted successfully',
        subscription: { id: 'sub-1', user_id: 'user-123' },
      });

    expect(deleteSubscription).toHaveBeenCalledWith('user-123');
  });

  it('supports the compatibility delete route', async () => {
    await request(app.getHttpServer())
      .delete('/api/v1/subscription/delete-subscription')
      .set('Authorization', 'Bearer test-token')
      .expect(200);

    expect(deleteSubscription).toHaveBeenCalledWith('user-123');
  });
});
