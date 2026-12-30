
import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';
import { PaymentService } from './payment.service';
import { PrismaService } from '../prisma/prisma.service';

jest.mock('axios', () => ({
  __esModule: true,
  default: {
    post: jest.fn(),
    get: jest.fn(),
  },
}));

describe('PaymentService - Payment Amount Validation', () => {
  let service: PaymentService;

  const prismaMock = {
    user: {
      findUnique: jest.fn(),
    },
    property: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    transaction: {
      create: jest.fn(),
      findUnique: jest.fn(),
      count: jest.fn(),
    },
    escrow: {
      findUnique: jest.fn(),
      create: jest.fn(),
    },
    $transaction: jest.fn(),
  };

  const configMock = {
    get: jest.fn((key: string) => {
      const values: Record<string, string> = {
        'paystack.secretKey': 'sk_test_secret',
        'paystack.baseUrl': 'https://api.paystack.co',
      };

      return values[key];
    }),
  };

  const mockUser = {
    email: 'test@example.com',
    first_name: 'Test',
    last_name: 'User',
  };

  const mockProperty = {
    id: 'property-123',
    status: 'approved',
    price: { toString: () => '130000000' },
    currency: 'NGN',
  };

  const paymentDto = {
    amount: 130000000,
    type: 'property_purchase',
    property_id: 'property-123',
    currency: 'NGN',
    callback_url: 'https://domyheritage.com/payment/callback',
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    prismaMock.user.findUnique.mockResolvedValue(mockUser);
    prismaMock.property.findUnique.mockResolvedValue(mockProperty);
    prismaMock.transaction.create.mockResolvedValue({});
    prismaMock.$transaction.mockImplementation(
      async (callback: (tx: unknown) => unknown) =>
        callback({
          transaction: { update: jest.fn() },
          escrow: {
            findUnique: jest.fn().mockResolvedValue(null),
            create: jest.fn(),
          },
          property: { update: jest.fn() },
        }),
    );

    configMock.get.mockImplementation((key: string) => {
      const values: Record<string, string> = {
        'paystack.secretKey': 'sk_test_secret',
        'paystack.baseUrl': 'https://api.paystack.co',
      };

      return values[key];
    });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PaymentService,
        {
          provide: PrismaService,
          useValue: prismaMock,
        },
        {
          provide: ConfigService,
          useValue: configMock,
        },
      ],
    }).compile();

    service = module.get<PaymentService>(PaymentService);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('rejects an amount lower than the actual property price', async () => {
    const dto = {
      ...paymentDto,
      amount: 45000000,
    };

    await expect(
      service.initializePayment('user-123', dto as any),
    ).rejects.toThrow(
      new BadRequestException(
        'Payment amount must match the property price',
      ),
    );

    expect(axios.post).not.toHaveBeenCalled();
    expect(prismaMock.transaction.create).not.toHaveBeenCalled();
  });

  it('rejects an amount higher than the actual property price', async () => {
    const dto = {
      ...paymentDto,
      amount: 150000000,
    };

    await expect(
      service.initializePayment('user-123', dto as any),
    ).rejects.toThrow(
      'Payment amount must match the property price',
    );

    expect(axios.post).not.toHaveBeenCalled();
    expect(prismaMock.transaction.create).not.toHaveBeenCalled();
  });

  it('rejects a currency that does not match the property currency', async () => {
    const dto = {
      ...paymentDto,
      currency: 'USD',
    };

    await expect(
      service.initializePayment('user-123', dto as any),
    ).rejects.toThrow(
      'Currency must match the property',
    );

    expect(axios.post).not.toHaveBeenCalled();
    expect(prismaMock.transaction.create).not.toHaveBeenCalled();
  });

  it('rejects a property that does not exist', async () => {
    prismaMock.property.findUnique.mockResolvedValue(null);

    await expect(
      service.initializePayment(
        'user-123',
        paymentDto as any,
      ),
    ).rejects.toThrow(NotFoundException);

    expect(axios.post).not.toHaveBeenCalled();
  });

  it('rejects a property that is not approved', async () => {
    prismaMock.property.findUnique.mockResolvedValue({
      ...mockProperty,
      status: 'pending',
    });

    await expect(
      service.initializePayment(
        'user-123',
        paymentDto as any,
      ),
    ).rejects.toThrow(BadRequestException);

    expect(axios.post).not.toHaveBeenCalled();
  });

  it('initializes payment when the amount exactly matches the property price', async () => {
    (axios.post as jest.Mock).mockResolvedValue({
      data: {
        status: true,
        message: 'Authorization URL created',
        data: {
          authorization_url: 'https://checkout.paystack.com/test',
          access_code: 'test-access-code',
          reference: 'paystack-reference',
        },
      },
    });

    const result = await service.initializePayment(
      'user-123',
      paymentDto as any,
    );

    expect(axios.post).toHaveBeenCalledWith(
      'https://api.paystack.co/transaction/initialize',
      expect.objectContaining({
        email: mockUser.email,
        amount: 13000000000,
        currency: 'NGN',
        metadata: expect.objectContaining({
          user_id: 'user-123',
          property_id: 'property-123',
          payment_type: 'property_purchase',
        }),
      }),
      expect.any(Object),
    );

    expect(prismaMock.transaction.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          amount: '130000000',
          currency: 'NGN',
          property_id: 'property-123',
          status: 'pending',
        }),
      }),
    );

    expect(result).toMatchObject({
      message: 'Payment initialized successfully',
      authorization_url: 'https://checkout.paystack.com/test',
      access_code: 'test-access-code',
    });
  });
});
