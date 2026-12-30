import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { BookingModule } from '../src/booking/booking.module';
import { BookingService } from '../src/booking/booking.service';
import { RentalApplicationService } from '../src/booking/rental-application.service';
import { NegotiationService } from '../src/booking/negotiation.service';
import { JwtGuard } from '../src/common/guards/jwt.guard';
import { RolesGuard } from '../src/common/guards/roles.guard';

describe('Property negotiation and rental application routes (e2e)', () => {
  let app: INestApplication;
  const requestUser = { id: 'tenant-1', role: 'user' };
  const booking = { createBooking: jest.fn(), getMyBookings: jest.fn() };
  const applications = {
    create: jest.fn(),
    getMine: jest.fn(),
    getForLandlord: jest.fn(),
    getOne: jest.fn(),
    decide: jest.fn(),
  };
  const negotiations = {
    startForProperty: jest.fn(),
    listForProperty: jest.fn(),
    listAll: jest.fn(),
    listMine: jest.fn(),
    getOne: jest.fn(),
    sendMessage: jest.fn(),
    makeOffer: jest.fn(),
    decideOffer: jest.fn(),
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [BookingModule],
    })
      .overrideGuard(JwtGuard)
      .useValue({
        canActivate: (context: any) => {
          context.switchToHttp().getRequest().user = requestUser;
          return true;
        },
      })
      .overrideGuard(RolesGuard).useValue({ canActivate: () => true })
      .overrideProvider(BookingService).useValue(booking)
      .overrideProvider(RentalApplicationService).useValue(applications)
      .overrideProvider(NegotiationService).useValue(negotiations)
      .compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }));
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => jest.clearAllMocks());

  it('starts a property negotiation for the authenticated tenant', async () => {
    negotiations.startForProperty.mockResolvedValue({ message: 'started', negotiation: { id: 'neg-1' } });

    await request(app.getHttpServer())
      .post('/api/v1/booking/properties/property-1/negotiations')
      .expect(201);

    expect(negotiations.startForProperty).toHaveBeenCalledWith('tenant-1', 'property-1');
  });

  it('loads property negotiation threads for the authenticated participant', async () => {
    negotiations.listForProperty.mockResolvedValue([{ id: 'neg-1' }]);

    await request(app.getHttpServer())
      .get('/api/v1/booking/properties/property-1/negotiations')
      .expect(200);

    expect(negotiations.listForProperty).toHaveBeenCalledWith('tenant-1', 'property-1', 'user');
  });

  it('allows an admin to list all negotiation conversations', async () => {
    requestUser.id = 'admin-1';
    requestUser.role = 'admin';
    negotiations.listAll.mockResolvedValue([{ id: 'neg-1' }]);

    await request(app.getHttpServer())
      .get('/api/v1/booking/negotiations')
      .expect(200);

    expect(negotiations.listAll).toHaveBeenCalled();
    requestUser.id = 'tenant-1';
    requestUser.role = 'user';
  });

  it('submits a validated offer through the property negotiation route', async () => {
    negotiations.makeOffer.mockResolvedValue({ message: 'Offer submitted.', negotiation: { id: 'neg-1' } });

    await request(app.getHttpServer())
      .post('/api/v1/booking/negotiations/neg-1/offers')
      .send({ amount: 4800000, currency: 'NGN' })
      .expect(201);

    expect(negotiations.makeOffer).toHaveBeenCalledWith('neg-1', 'tenant-1', {
      amount: 4800000,
      currency: 'NGN',
    });
  });

  it('sends a property negotiation message', async () => {
    negotiations.sendMessage.mockResolvedValue({ message: 'sent', negotiation: { id: 'neg-1' } });

    await request(app.getHttpServer())
      .post('/api/v1/booking/negotiations/neg-1/messages')
      .send({ body: 'Would you consider my offer?' })
      .expect(201);

    expect(negotiations.sendMessage).toHaveBeenCalledWith('neg-1', 'tenant-1', {
      body: 'Would you consider my offer?',
    });
  });

  it('allows the landlord decision route to receive a valid approval payload', async () => {
    applications.decide.mockResolvedValue({ message: 'approved', application: { id: 'app-1' } });

    await request(app.getHttpServer())
      .patch('/api/v1/booking/rental-applications/app-1/decision')
      .send({ decision: 'approved' })
      .expect(200);

    expect(applications.decide).toHaveBeenCalledWith('app-1', 'tenant-1', 'user', {
      decision: 'approved',
    });
  });

  it('submits a rental application using an accepted negotiation id', async () => {
    applications.create.mockResolvedValue({ message: 'submitted', application: { id: 'app-1' } });

    await request(app.getHttpServer())
      .post('/api/v1/booking/rental-applications')
      .send({ property_id: '00000000-0000-4000-8000-000000000002', negotiation_id: '00000000-0000-4000-8000-000000000001' })
      .expect(201);

    expect(applications.create).toHaveBeenCalledWith('tenant-1', {
      property_id: '00000000-0000-4000-8000-000000000002',
      negotiation_id: '00000000-0000-4000-8000-000000000001',
    });
  });

  it('rejects an invalid negotiation offer payload', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/booking/negotiations/neg-1/offers')
      .send({ amount: -5, unknown: true })
      .expect(400);

    expect(negotiations.makeOffer).not.toHaveBeenCalled();
  });
});
