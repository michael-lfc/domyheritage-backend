import { BadRequestException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';
import * as crypto from 'crypto';
import { PaymentService } from './payment.service';
import { PrismaService } from '../prisma/prisma.service';

jest.mock('axios', () => ({ __esModule: true, default: { post: jest.fn(), get: jest.fn() } }));

describe('PaymentService - landlord-approved rent payment', () => {
  let service: PaymentService;
  const prisma: any = {
    user: { findUnique: jest.fn() },
    rentalApplication: { findUnique: jest.fn(), update: jest.fn() },
    transaction: { create: jest.fn(), update: jest.fn(), updateMany: jest.fn(), findUnique: jest.fn(), findFirst: jest.fn(), count: jest.fn() },
    $transaction: jest.fn(),
  };
  const config = { get: jest.fn((key: string) => ({
    'paystack.secretKey': 'sk_test_secret', 'paystack.baseUrl': 'https://api.paystack.co',
  } as Record<string, string>)[key]) };
  const application = {
    id: 'application-1', applicant_id: 'tenant-1', status: 'approved',
    listed_price: { toString: () => '1500000.00' }, currency: 'NGN',
    property: {
      price: { toString: () => '1500000.00' }, currency: 'NGN',
      status: 'approved', availability_status: 'available',
    },
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    prisma.user.findUnique.mockResolvedValue({ email: 'tenant@example.com', first_name: 'Test', last_name: 'Tenant' });
    prisma.rentalApplication.findUnique.mockResolvedValue(application);
    prisma.transaction.create.mockResolvedValue({});
    prisma.transaction.findFirst.mockResolvedValue(null);
    prisma.rentalApplication.update.mockResolvedValue({});
    prisma.$transaction.mockImplementation(async (callback: (tx: any) => unknown) => callback({
      transaction: { create: jest.fn().mockResolvedValue({}), update: jest.fn(), updateMany: jest.fn().mockResolvedValue({ count: 1 }), count: jest.fn().mockResolvedValue(0) },
      rentalApplication: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      property: { update: jest.fn(), updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      propertyNegotiation: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      escrow: { findUnique: jest.fn().mockResolvedValue(null), create: jest.fn() },
    }));
    const module: TestingModule = await Test.createTestingModule({
      providers: [PaymentService, { provide: PrismaService, useValue: prisma }, { provide: ConfigService, useValue: config }],
    }).compile();
    service = module.get(PaymentService);
  });

  it('does not allow one tenant to verify another tenant payment reference', async () => {
    prisma.transaction.findUnique.mockResolvedValue({
      id: 'transaction-foreign', reference: 'DMH-FOREIGN', amount: '1500000.00', currency: 'NGN',
      status: 'pending', user_id: 'another-tenant', rental_application_id: 'application-foreign',
    });
    await expect(service.verifyPayment('DMH-FOREIGN', 'tenant-1', 'user')).rejects.toThrow('not authorized');
    expect(axios.get).not.toHaveBeenCalled();
  });

  it('does not call Paystack when another request has already claimed the application', async () => {
    prisma.$transaction.mockImplementationOnce(async (callback: (client: any) => unknown) => callback({
      property: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      rentalApplication: { updateMany: jest.fn().mockResolvedValue({ count: 0 }) },
      transaction: { create: jest.fn() },
    }));
    await expect(service.initializePayment('tenant-1', {
      type: 'rent_payment', rental_application_id: 'application-1',
    } as any)).rejects.toThrow('no longer approved for payment');
    expect(axios.post).not.toHaveBeenCalled();
  });

  it('does not initialize checkout if the property becomes unavailable before the application is claimed', async () => {
    const applicationUpdate = jest.fn();
    prisma.$transaction.mockImplementationOnce(async (callback: (client: any) => unknown) => callback({
      property: { updateMany: jest.fn().mockResolvedValue({ count: 0 }) },
      rentalApplication: { updateMany: applicationUpdate },
      transaction: { create: jest.fn() },
    }));

    await expect(service.initializePayment('tenant-1', {
      type: 'rent_payment', rental_application_id: 'application-1',
    } as any)).rejects.toThrow('property is no longer available');

    expect(applicationUpdate).not.toHaveBeenCalled();
    expect(axios.post).not.toHaveBeenCalled();
  });

  it('does not allow payment while the application is awaiting landlord approval', async () => {
    prisma.rentalApplication.findUnique.mockResolvedValue({ ...application, status: 'pending' });
    await expect(service.initializePayment('tenant-1', {
      type: 'rent_payment', rental_application_id: 'application-1',
    } as any)).rejects.toThrow('Landlord approval is required');
    expect(axios.post).not.toHaveBeenCalled();
  });


  it('charges the accepted negotiated snapshot even when it differs from the current advertised price', async () => {
    prisma.rentalApplication.findUnique.mockResolvedValue({
      ...application,
      listed_price: { toString: () => '1400000.00' },
      currency: 'NGN',
      property: {
        ...application.property,
        price: { toString: () => '1500000.00' },
      },
    });
    (axios.post as jest.Mock).mockResolvedValue({ data: {
      status: true, data: { authorization_url: 'https://checkout.paystack.com/test', access_code: 'access-code' },
    } });

    await service.initializePayment('tenant-1', {
      type: 'rent_payment', rental_application_id: 'application-1',
    } as any);

    expect(axios.post).toHaveBeenCalledWith(
      expect.stringContaining('/transaction/initialize'),
      expect.objectContaining({ amount: 140000000, currency: 'NGN' }),
      expect.any(Object),
    );
  });

  it('rejects an amount that differs from the landlord-approved price', async () => {
    await expect(service.initializePayment('tenant-1', {
      type: 'rent_payment', rental_application_id: 'application-1', amount: 1400000,
    } as any)).rejects.toThrow(BadRequestException);
    expect(axios.post).not.toHaveBeenCalled();
  });

  it('uses the stored approved amount even when the client omits amount', async () => {
    (axios.post as jest.Mock).mockResolvedValue({ data: {
      status: true, data: { authorization_url: 'https://checkout.paystack.com/test', access_code: 'access-code' },
    } });
    await service.initializePayment('tenant-1', {
      type: 'rent_payment', rental_application_id: 'application-1',
    } as any);
    expect(axios.post).toHaveBeenCalledWith(
      expect.stringContaining('/transaction/initialize'),
      expect.objectContaining({ amount: 150000000, currency: 'NGN' }),
      expect.any(Object),
    );
    expect(prisma.$transaction).toHaveBeenCalled();
    expect(prisma.rentalApplication.update).not.toHaveBeenCalled();
  });
  it('rejects a Paystack verification amount that differs from the approved rental price', async () => {
    prisma.transaction.findUnique.mockResolvedValue({
      id: 'transaction-1', reference: 'DMH-TEST', amount: '1500000.00', currency: 'NGN',
      status: 'pending', user_id: 'tenant-1', rental_application_id: 'application-1',
    });
    prisma.rentalApplication.findUnique.mockResolvedValue(application);
    (axios.get as jest.Mock).mockResolvedValue({ data: {
      status: true,
      data: { status: 'success', amount: 149999999, currency: 'NGN', reference: 'DMH-TEST' },
    } });

    await expect(service.verifyPayment('DMH-TEST')).rejects.toThrow('Payment amount or currency does not match');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('requires the transaction and application price snapshots to match before completing payment', async () => {
    prisma.transaction.findUnique.mockResolvedValue({
      id: 'transaction-1', reference: 'DMH-TEST', amount: '1500000.00', currency: 'NGN',
      status: 'pending', user_id: 'tenant-1', rental_application_id: 'application-1',
    });
    prisma.rentalApplication.findUnique.mockResolvedValue({
      ...application, listed_price: { toString: () => '1600000.00' },
    });
    (axios.get as jest.Mock).mockResolvedValue({ data: {
      status: true,
      data: { status: 'success', amount: 150000000, currency: 'NGN', reference: 'DMH-TEST' },
    } });

    await expect(service.verifyPayment('DMH-TEST')).rejects.toThrow('Payment does not match the agreed rental price');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('claims the property atomically and rejects competing applications after rent payment', async () => {
    prisma.transaction.findUnique.mockResolvedValue({
      id: 'transaction-1', reference: 'DMH-SUCCESS', amount: '1500000.00', currency: 'NGN',
      status: 'pending', user_id: 'tenant-1', rental_application_id: 'application-1',
      property_id: 'property-1', type: 'rent_payment',
    });
    prisma.rentalApplication.findUnique.mockResolvedValue(application);
    (axios.get as jest.Mock).mockResolvedValue({ data: {
      status: true,
      data: {
        status: 'success', reference: 'DMH-SUCCESS', amount: 150000000, currency: 'NGN',
        paid_at: new Date().toISOString(), channel: 'card', gateway_response: 'Successful',
        fees: 1000, customer: { email: 'tenant@example.com' },
      },
    } });
    const propertyUpdateMany = jest.fn().mockResolvedValue({ count: 1 });
    const rentalUpdateMany = jest.fn().mockResolvedValue({ count: 1 });
    const tx = {
      transaction: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      rentalApplication: { updateMany: rentalUpdateMany },
      property: { updateMany: propertyUpdateMany },
      propertyNegotiation: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      escrow: { findUnique: jest.fn().mockResolvedValue(null), create: jest.fn() },
    };
    prisma.$transaction.mockImplementationOnce(async (callback: (client: any) => unknown) => callback(tx));

    const result = await service.verifyPayment('DMH-SUCCESS');
    expect(result.status).toBe('in_escrow');
    expect(tx.propertyNegotiation.updateMany).toHaveBeenCalledWith({
      where: { property_id: 'property-1', status: { in: ['open', 'agreed'] } },
      data: { status: 'closed' },
    });
    expect(propertyUpdateMany).toHaveBeenCalledWith({
      where: { id: 'property-1', status: 'approved', availability_status: 'available' },
      data: { availability_status: 'rented' },
    });
    expect(rentalUpdateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ property_id: 'property-1', status: { in: ['pending', 'approved', 'payment_pending'] } }),
      data: expect.objectContaining({ status: 'rejected' }),
    }));
  });

  it('automatically requests a Paystack refund when another tenant secured the property first', async () => {
    // Once: verifyPayment must see the pending row; later reads see the disputed row.
    prisma.transaction.findUnique.mockResolvedValueOnce({
      id: 'transaction-2', reference: 'DMH-LATE', amount: '1500000.00', currency: 'NGN',
      status: 'pending', user_id: 'tenant-2', rental_application_id: 'application-2',
      property_id: 'property-1', type: 'rent_payment',
    });
    prisma.rentalApplication.findUnique.mockResolvedValue({
      ...application, id: 'application-2', applicant_id: 'tenant-2',
    });
    (axios.get as jest.Mock).mockResolvedValue({ data: {
      status: true,
      data: {
        status: 'success', reference: 'DMH-LATE', amount: 150000000, currency: 'NGN',
        paid_at: new Date().toISOString(), channel: 'card', gateway_response: 'Successful',
        fees: 1000, customer: { email: 'tenant2@example.com' },
      },
    } });
    prisma.$transaction.mockImplementationOnce(async (callback: (client: any) => unknown) => callback({
      transaction: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      rentalApplication: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      property: { updateMany: jest.fn().mockResolvedValue({ count: 0 }) },
      propertyNegotiation: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      escrow: { findUnique: jest.fn(), create: jest.fn() },
    }));
    prisma.transaction.updateMany.mockResolvedValue({ count: 1 });
    prisma.transaction.findUnique.mockResolvedValue({
      id: 'transaction-2', reference: 'DMH-LATE', amount: '1500000.00', currency: 'NGN',
      status: 'disputed', user_id: 'tenant-2', rental_application_id: 'application-2', refund_status: 'pending',
    });
    (axios.post as jest.Mock).mockResolvedValue({ data: {
      status: true, data: { id: 98765, status: 'pending', currency: 'NGN', amount: 150000000 },
    } });

    const result = await service.verifyPayment('DMH-LATE');
    expect(result.status).toBe('disputed');
    expect(result.refund_status).toBe('pending');
    expect(prisma.transaction.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { reference: 'DMH-LATE', status: 'pending' },
      data: expect.objectContaining({ status: 'disputed', metadata: expect.objectContaining({ requires_manual_refund_review: false }) }),
    }));
    expect(axios.post).toHaveBeenCalledWith(
      'https://api.paystack.co/refund',
      expect.objectContaining({ transaction: 'DMH-LATE', currency: 'NGN' }),
      expect.any(Object),
    );
    expect(prisma.transaction.update).toHaveBeenCalledWith(expect.objectContaining({
      where: { reference: 'DMH-LATE' },
      data: expect.objectContaining({ refund_status: 'pending', status: 'disputed', paystack_refund_id: '98765' }),
    }));
  });

  it('releases a rental application for retry after Paystack confirms a failed attempt', async () => {
    prisma.transaction.findUnique.mockResolvedValue({
      id: 'transaction-1', reference: 'DMH-FAILED', amount: '1500000.00', currency: 'NGN',
      status: 'pending', user_id: 'tenant-1', rental_application_id: 'application-1',
    });
    (axios.get as jest.Mock).mockResolvedValue({ data: {
      status: true,
      data: { status: 'failed', amount: 150000000, currency: 'NGN', reference: 'DMH-FAILED' },
    } });
    const tx = {
      transaction: { updateMany: jest.fn().mockResolvedValue({ count: 1 }), count: jest.fn().mockResolvedValue(0) },
      rentalApplication: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
    };
    prisma.$transaction.mockImplementationOnce(async (callback: (client: any) => unknown) => callback(tx));

    const result = await service.verifyPayment('DMH-FAILED');
    expect(result.status).toBe('failed');
    expect(tx.transaction.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { reference: 'DMH-FAILED', status: 'pending' },
      data: { status: 'failed' },
    }));
    expect(tx.rentalApplication.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ status: 'payment_pending' }),
      data: { status: 'approved' },
    }));
  });

  it('does not start a second Paystack checkout while an earlier attempt is pending', async () => {
    prisma.transaction.findFirst.mockResolvedValue({ reference: 'DMH-EXISTING' });
    await expect(service.initializePayment('tenant-1', {
      type: 'rent_payment', rental_application_id: 'application-1',
    } as any)).rejects.toThrow('Verify reference DMH-EXISTING before retrying');
    expect(axios.post).not.toHaveBeenCalled();
  });

  it('records refund.processed while preserving the disputed rent transaction state', async () => {
    const payload: any = {
      event: 'refund.processed',
      data: {
        transaction_reference: 'DMH-LATE', refund_reference: 'RF-123',
        status: 'processed', amount: '150000000', currency: 'NGN',
        refunded_at: new Date().toISOString(),
      },
    };
    prisma.transaction.findUnique.mockResolvedValue({
      id: 'transaction-2', reference: 'DMH-LATE', amount: '1500000.00', currency: 'NGN',
      status: 'disputed', user_id: 'tenant-2', rental_application_id: 'application-2',
    });
    const signature = crypto.createHmac('sha512', 'sk_test_secret')
      .update(JSON.stringify(payload)).digest('hex');

    const result = await service.handleWebhook(signature, payload);

    expect(result).toEqual(expect.objectContaining({ status: 'processed' }));
    expect(prisma.transaction.update).toHaveBeenCalledWith(expect.objectContaining({
      where: { reference: 'DMH-LATE' },
      data: expect.objectContaining({ status: 'refunded', refund_status: 'processed' }),
    }));
  });

  it('flags refund webhooks with a missing or mismatched amount for manual review', async () => {
    const payload: any = {
      event: 'refund.processed',
      data: { transaction_reference: 'DMH-LATE', refund_reference: 'RF-123', status: 'processed', currency: 'NGN' },
    };
    prisma.transaction.findUnique.mockResolvedValue({
      id: 'transaction-2', reference: 'DMH-LATE', amount: '1500000.00', currency: 'NGN',
      status: 'disputed', user_id: 'tenant-2', rental_application_id: 'application-2', metadata: {},
    });
    const signature = crypto.createHmac('sha512', 'sk_test_secret').update(JSON.stringify(payload)).digest('hex');
    const result = await service.handleWebhook(signature, payload);
    expect(result.message).toContain('manual review');
    expect(prisma.transaction.update).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ refund_failure_reason: expect.stringContaining('amount/currency') }),
    }));
  });

  it('does not auto-refund when a paid rent charge fails for a non-race reason', async () => {
    prisma.transaction.findUnique.mockResolvedValueOnce({
      id: 'transaction-3', reference: 'DMH-NOPROP', amount: '1500000.00', currency: 'NGN',
      status: 'pending', user_id: 'tenant-1', rental_application_id: 'application-1',
      property_id: null, type: 'rent_payment',
    });
    prisma.transaction.findUnique.mockResolvedValue({ metadata: {} });
    (axios.get as jest.Mock).mockResolvedValue({ data: {
      status: true,
      data: {
        status: 'success', reference: 'DMH-NOPROP', amount: 150000000, currency: 'NGN',
        paid_at: new Date().toISOString(), channel: 'card', gateway_response: 'Successful',
        fees: 1000, customer: { email: 'tenant@example.com' },
      },
    } });

    const result = await service.verifyPayment('DMH-NOPROP');
    expect(result.status).toBe('disputed');
    expect(result.refund_status).toBeNull();
    expect(axios.post).not.toHaveBeenCalled();
    expect(prisma.transaction.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        status: 'disputed',
        metadata: expect.objectContaining({ requires_manual_refund_review: true }),
      }),
    }));
  });

  it('acknowledges a late rent payment webhook with 200 instead of an error Paystack would retry', async () => {
    const payload: any = {
      event: 'charge.success',
      data: {
        status: 'success', reference: 'DMH-LATE-HOOK', amount: 150000000, currency: 'NGN',
        paid_at: new Date().toISOString(), channel: 'card', gateway_response: 'Successful', fees: 1000,
        customer: { email: 'tenant2@example.com' },
      },
    };
    prisma.transaction.findUnique.mockResolvedValueOnce({
      id: 'transaction-4', reference: 'DMH-LATE-HOOK', amount: '1500000.00', currency: 'NGN',
      status: 'pending', user_id: 'tenant-2', rental_application_id: 'application-2',
      property_id: 'property-1', type: 'rent_payment',
    });
    prisma.transaction.findUnique.mockResolvedValue({
      id: 'transaction-4', reference: 'DMH-LATE-HOOK', amount: '1500000.00', currency: 'NGN',
      status: 'disputed', user_id: 'tenant-2', rental_application_id: 'application-2', metadata: {},
    });
    prisma.rentalApplication.findUnique.mockResolvedValue({
      ...application, id: 'application-2', applicant_id: 'tenant-2',
    });
    prisma.$transaction.mockImplementationOnce(async (callback: (client: any) => unknown) => callback({
      transaction: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      rentalApplication: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      property: { updateMany: jest.fn().mockResolvedValue({ count: 0 }) },
      propertyNegotiation: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      escrow: { findUnique: jest.fn(), create: jest.fn() },
    }));
    prisma.transaction.updateMany.mockResolvedValue({ count: 1 });
    (axios.post as jest.Mock).mockResolvedValue({ data: {
      status: true, data: { id: 111, status: 'pending', currency: 'NGN', amount: 150000000 },
    } });
    const signature = crypto.createHmac('sha512', 'sk_test_secret')
      .update(JSON.stringify(payload)).digest('hex');

    const result: any = await service.handleWebhook(signature, payload);

    expect(result.message).toContain('automatic refund requested');
    expect(axios.post).toHaveBeenCalledWith(
      'https://api.paystack.co/refund',
      expect.objectContaining({ transaction: 'DMH-LATE-HOOK' }),
      expect.any(Object),
    );
  });

  describe('retryAutomaticRentRefund', () => {
    const disputed = {
      id: 'transaction-5', reference: 'DMH-RETRY', amount: '1500000.00', currency: 'NGN',
      status: 'disputed', rental_application_id: 'application-2',
      metadata: { payment_exception: 'This property has already been rented by another applicant', paystack_transaction_id: 999 },
    };

    it('does nothing when the refund is not eligible for a retry', async () => {
      prisma.transaction.updateMany.mockResolvedValue({ count: 0 });
      await expect(service.retryAutomaticRentRefund('DMH-RETRY')).resolves.toEqual({
        retried: false, reason: 'not_eligible',
      });
      expect(axios.post).not.toHaveBeenCalled();
    });

    it('adopts a refund Paystack already holds instead of creating a second one', async () => {
      prisma.transaction.updateMany.mockResolvedValue({ count: 1 });
      prisma.transaction.findUnique.mockResolvedValue(disputed);
      (axios.get as jest.Mock).mockResolvedValue({ data: { status: true, data: [{ id: 555, transaction: 999, status: 'processing' }] } });

      const result: any = await service.retryAutomaticRentRefund('DMH-RETRY');

      expect(axios.post).not.toHaveBeenCalled();
      expect(axios.get).toHaveBeenCalledWith('https://api.paystack.co/refund', expect.objectContaining({
        params: { transaction: '999', perPage: 100, page: 1 },
      }));
      expect(result).toEqual(expect.objectContaining({ retried: true, initiated: true, status: 'processing' }));
      expect(prisma.transaction.update).toHaveBeenCalledWith(expect.objectContaining({
        where: { reference: 'DMH-RETRY' },
        data: expect.objectContaining({ refund_status: 'processing', paystack_refund_id: '555' }),
      }));
    });

    it('resolves and persists a missing Paystack transaction id before listing refunds', async () => {
      const legacyTransaction = {
        ...disputed,
        metadata: { payment_exception: 'This property has already been rented by another applicant' },
      };
      prisma.transaction.updateMany.mockResolvedValue({ count: 1 });
      prisma.transaction.findUnique
        .mockResolvedValueOnce(legacyTransaction)
        .mockResolvedValueOnce(legacyTransaction)
        .mockResolvedValueOnce({
          ...legacyTransaction,
          metadata: { ...legacyTransaction.metadata, paystack_transaction_id: 999 },
        });
      (axios.get as jest.Mock)
        .mockResolvedValueOnce({ data: {
          status: true,
          data: { id: 999, reference: 'DMH-RETRY', status: 'success', amount: 150000000, currency: 'NGN' },
        } })
        .mockResolvedValueOnce({ data: { status: true, data: [] } });
      (axios.post as jest.Mock).mockResolvedValue({ data: { status: true, data: { id: 778, status: 'pending' } } });

      await service.retryAutomaticRentRefund('DMH-RETRY');

      expect(prisma.transaction.update).toHaveBeenCalledWith(expect.objectContaining({
        where: { reference: 'DMH-RETRY' },
        data: expect.objectContaining({
          metadata: expect.objectContaining({ paystack_transaction_id: 999 }),
        }),
      }));
      expect(axios.get).toHaveBeenNthCalledWith(2, 'https://api.paystack.co/refund', expect.objectContaining({
        params: { transaction: '999', perPage: 100, page: 1 },
      }));
    });

    it('does not create a second refund when Paystack already records a failed refund', async () => {
      prisma.transaction.updateMany.mockResolvedValue({ count: 1 });
      prisma.transaction.findUnique.mockResolvedValue(disputed);
      (axios.get as jest.Mock).mockResolvedValue({ data: {
        status: true,
        data: [{ id: 556, transaction: 999, status: 'failed', amount: 150000000, currency: 'NGN' }],
      } });

      const result: any = await service.retryAutomaticRentRefund('DMH-RETRY');

      expect(axios.post).not.toHaveBeenCalled();
      expect(result).toEqual(expect.objectContaining({ retried: true, initiated: true, status: 'failed' }));
      expect(prisma.transaction.update).toHaveBeenCalledWith(expect.objectContaining({
        data: expect.objectContaining({ refund_status: 'failed', status: 'disputed' }),
      }));
    });

    it('creates the refund when Paystack has none, and keeps earlier metadata', async () => {
      prisma.transaction.updateMany.mockResolvedValue({ count: 1 });
      prisma.transaction.findUnique.mockResolvedValue(disputed);
      (axios.get as jest.Mock).mockResolvedValue({ data: { status: true, data: [] } });
      (axios.post as jest.Mock).mockResolvedValue({ data: { status: true, data: { id: 777, status: 'pending' } } });

      await service.retryAutomaticRentRefund('DMH-RETRY');

      expect(axios.post).toHaveBeenCalledTimes(1);
      expect(prisma.transaction.update).toHaveBeenCalledWith(expect.objectContaining({
        data: expect.objectContaining({
          refund_status: 'pending',
          metadata: expect.objectContaining({
            payment_exception: 'This property has already been rented by another applicant',
            automatic_refund: expect.objectContaining({ status: 'pending' }),
          }),
        }),
      }));
    });

    it('marks the refund failed_to_initiate again when Paystack keeps rejecting it', async () => {
      prisma.transaction.updateMany.mockResolvedValue({ count: 1 });
      prisma.transaction.findUnique.mockResolvedValue(disputed);
      (axios.get as jest.Mock).mockResolvedValue({ data: { status: true, data: [] } });
      (axios.post as jest.Mock).mockRejectedValue(new Error('Paystack unavailable'));

      const result: any = await service.retryAutomaticRentRefund('DMH-RETRY');

      expect(result).toEqual(expect.objectContaining({ retried: true, initiated: false }));
      expect(prisma.transaction.update).toHaveBeenCalledWith(expect.objectContaining({
        data: expect.objectContaining({ refund_status: 'failed_to_initiate' }),
      }));
    });
  });

  it('ignores an out-of-order refund event after the refund was processed', async () => {
    const payload: any = {
      event: 'refund.processing',
      data: { transaction_reference: 'DMH-LATE', amount: '150000000', currency: 'NGN' },
    };
    prisma.transaction.findUnique.mockResolvedValue({
      id: 'transaction-2', reference: 'DMH-LATE', amount: '1500000.00', currency: 'NGN',
      status: 'refunded', refund_status: 'processed', rental_application_id: 'application-2',
    });
    const signature = crypto.createHmac('sha512', 'sk_test_secret')
      .update(JSON.stringify(payload)).digest('hex');

    const result: any = await service.handleWebhook(signature, payload);

    expect(result.message).toContain('already processed');
    expect(prisma.transaction.update).not.toHaveBeenCalled();
  });

  it('records a refund webhook whose amount does not match instead of throwing', async () => {
    const payload: any = {
      event: 'refund.processed',
      data: { transaction_reference: 'DMH-LATE', amount: '1', currency: 'NGN' },
    };
    prisma.transaction.findUnique.mockResolvedValue({
      id: 'transaction-2', reference: 'DMH-LATE', amount: '1500000.00', currency: 'NGN',
      status: 'disputed', refund_status: 'pending', rental_application_id: 'application-2', metadata: {},
    });
    const signature = crypto.createHmac('sha512', 'sk_test_secret')
      .update(JSON.stringify(payload)).digest('hex');

    const result: any = await service.handleWebhook(signature, payload);

    expect(result.message).toContain('manual review');
    expect(prisma.transaction.update).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        metadata: expect.objectContaining({ requires_manual_refund_review: true }),
      }),
    }));
    expect(prisma.transaction.update).not.toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ status: 'refunded' }),
    }));
  });


  it('does not submit a second refund when Paystack refund lookup is unavailable', async () => {
    prisma.transaction.updateMany.mockResolvedValue({ count: 1 });
    prisma.transaction.findUnique.mockResolvedValue({
      id: 'transaction-retry', reference: 'DMH-RETRY', amount: '1500000.00',
      currency: 'NGN', status: 'disputed', rental_application_id: 'application-2',
      metadata: { payment_exception: 'property was taken', paystack_transaction_id: 999 },
    });
    (axios.get as jest.Mock).mockRejectedValue(new Error('Paystack lookup unavailable'));

    const result = await service.retryAutomaticRentRefund('DMH-RETRY');

    expect(result.retried).toBe(true);
    expect(result.initiated).toBe(false);
    expect(axios.post).not.toHaveBeenCalled();
    expect(prisma.transaction.update).toHaveBeenCalledWith(expect.objectContaining({
      where: { reference: 'DMH-RETRY' },
      data: expect.objectContaining({ refund_status: 'failed_to_initiate' }),
    }));
  });

  it('returns the documented disputed/refund_status frontend state after a rent refund is processed', async () => {
    prisma.transaction.findUnique.mockResolvedValue({
      id: 'transaction-refunded',
      reference: 'DMH-REFUNDED',
      amount: '1500000.00',
      currency: 'NGN',
      status: 'refunded',
      refund_status: 'processed',
      user_id: 'tenant-2',
      rental_application_id: 'application-2',
    });

    const result = await service.verifyPayment('DMH-REFUNDED');

    expect(result.status).toBe('disputed');
    expect(result.refund_status).toBe('processed');
    expect(axios.get).not.toHaveBeenCalled();
  });

});