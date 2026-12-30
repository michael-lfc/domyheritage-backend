import { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { PaymentModule } from '../src/payment/payment.module';
import { PaymentService } from '../src/payment/payment.service';
import { RentReconciliationService } from '../src/payment/rent-reconciliation.service';
import { JwtGuard } from '../src/common/guards/jwt.guard';
import { RolesGuard } from '../src/common/guards/roles.guard';
import { CronSecretGuard } from '../src/common/guards/cron-secret.guard';

describe('Rent reconciliation routes (e2e)', () => {
  let app: INestApplication;
  const reconciliation = { run: jest.fn() };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [
        // PaymentModule is loaded on its own here, so provide the ConfigService
        // that CronSecretGuard needs (AppModule normally supplies it globally).
        ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
        PaymentModule,
      ],
    })
      .overrideGuard(JwtGuard)
      .useValue({
        canActivate: (context: any) => {
          context.switchToHttp().getRequest().user = { id: 'admin-1', role: 'admin' };
          return true;
        },
      })
      .overrideGuard(RolesGuard).useValue({ canActivate: () => true })
      .overrideGuard(CronSecretGuard).useValue({ canActivate: () => true })
      .overrideProvider(PaymentService).useValue({})
      .overrideProvider(RentReconciliationService).useValue(reconciliation)
      .compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });
  beforeEach(() => jest.clearAllMocks());

  it('exposes the scheduler reconciliation endpoint', async () => {
    reconciliation.run.mockResolvedValue({ ran_at: new Date().toISOString(), pending_checked: 0 });
    await request(app.getHttpServer())
      .get('/api/v1/payment/cron/reconcile-rent')
      .expect(200);
    expect(reconciliation.run).toHaveBeenCalledTimes(1);
  });

  it('exposes the admin manual reconciliation endpoint', async () => {
    reconciliation.run.mockResolvedValue({ ran_at: new Date().toISOString(), pending_checked: 0 });
    await request(app.getHttpServer())
      .post('/api/v1/payment/admin/reconcile-rent')
      .expect(201);
    expect(reconciliation.run).toHaveBeenCalledTimes(1);
  });
});