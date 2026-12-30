import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { EscrowService } from './escrow.service';
import { PrismaService } from '../prisma/prisma.service';
import { PayoutService } from '../payout/payout.service';

describe('EscrowService', () => {
  let service: EscrowService;
  let prisma: {
    escrow: {
      findUnique: jest.Mock;
      findMany: jest.Mock;
      count: jest.Mock;
      update: jest.Mock;
    };
    $transaction: jest.Mock;
  };

  let mockPayoutService: {
    createPayout: jest.Mock;
    processPayout: jest.Mock;
    payoutToSeller: jest.Mock;
    refundToBuyer: jest.Mock;
  };

  const buyerId = 'buyer-1';
  const sellerId = 'seller-1';
  const adminId = 'admin-1';
  const otherUserId = 'someone-else';
  const escrowId = 'escrow-1';
  const transactionId = 'txn-1';
  const propertyId = 'prop-1';

  let txMock: {
    escrow: { update: jest.Mock };
    transaction: { update: jest.Mock };
    property: { update: jest.Mock };
  };

  const buildEscrow = (
    status: string,
    opts: { propertyId?: string | null } = {},
  ) => ({
    id: escrowId,
    status,
    transaction_id: transactionId,
    transaction: {
      id: transactionId,
      user_id: buyerId,
      amount: 100000,
      reference: 'txn_ref_123',
      property_id: opts.propertyId === undefined ? propertyId : opts.propertyId,
      property: opts.propertyId !== null ? {
        id: propertyId,
        user_id: sellerId,
      } : null,
    },
  });

  beforeEach(async () => {
    txMock = {
      escrow: { update: jest.fn() },
      transaction: { update: jest.fn() },
      property: { update: jest.fn() },
    };

    prisma = {
      escrow: {
        findUnique: jest.fn(),
        findMany: jest.fn(),
        count: jest.fn(),
        update: jest.fn(),
      },
      $transaction: jest.fn(async (callback) => callback(txMock)),
    };

    mockPayoutService = {
      createPayout: jest.fn().mockResolvedValue({ status: 'success' }),
      processPayout: jest.fn().mockResolvedValue({ status: 'success' }),
      payoutToSeller: jest.fn().mockResolvedValue({
        status: 'success',
        reference: 'pay_123',
      }),
      refundToBuyer: jest.fn().mockResolvedValue({
        status: 'success',
        reference: 'ref_123',
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EscrowService,
        { provide: PrismaService, useValue: prisma },
        { provide: PayoutService, useValue: mockPayoutService },
      ],
    }).compile();

    service = module.get<EscrowService>(EscrowService);

    jest.spyOn(service['logger'], 'log').mockImplementation(() => undefined);
    jest.spyOn(service['logger'], 'error').mockImplementation(() => undefined);

    jest.clearAllMocks();
    prisma.$transaction.mockImplementation(async (callback) =>
      callback(txMock),
    );
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  // ────────────────────────────────────────────────────────────
  // getEscrowByTransaction()
  // ────────────────────────────────────────────────────────────
  describe('getEscrowByTransaction', () => {
    it('returns the escrow when the requester owns the transaction', async () => {
      const escrow = buildEscrow('held');
      prisma.escrow.findUnique.mockResolvedValue(escrow);

      const result = await service.getEscrowByTransaction(
        transactionId,
        buyerId,
      );

      expect(result).toEqual(escrow);
    });

    it('throws NotFoundException when no escrow exists for the transaction', async () => {
      prisma.escrow.findUnique.mockResolvedValue(null);

      await expect(
        service.getEscrowByTransaction(transactionId, buyerId),
      ).rejects.toThrow(NotFoundException);
    });

    it("throws BadRequestException when a non-owner tries to view someone else's escrow", async () => {
      prisma.escrow.findUnique.mockResolvedValue(buildEscrow('held'));

      await expect(
        service.getEscrowByTransaction(transactionId, otherUserId),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ────────────────────────────────────────────────────────────
  // releaseEscrow()
  // ────────────────────────────────────────────────────────────
  describe('releaseEscrow', () => {
    const dto = { reason: 'Buyer confirmed satisfaction' };

    it('releases funds from a held escrow, completes the transaction, and marks the property sold', async () => {
      prisma.escrow.findUnique.mockResolvedValue(buildEscrow('held'));

      const result = await service.releaseEscrow(escrowId, buyerId, 'buyer', dto as any);

      expect(txMock.escrow.update).toHaveBeenCalledWith({
        where: { id: escrowId },
        data: expect.objectContaining({ status: 'released' }),
      });
      expect(txMock.transaction.update).toHaveBeenCalledWith({
        where: { id: transactionId },
        data: {
          status: 'completed',
          metadata: expect.objectContaining({
            payout_reference: 'pay_123',
            payout_status: 'success',
          }),
        },
      });
      expect(txMock.property.update).toHaveBeenCalledWith({
        where: { id: propertyId },
        data: { availability_status: 'sold' },
      });
      
      // ✅ Updated expectation with payout_reference
      expect(result).toEqual({
        message: 'Escrow released. Funds transferred to seller.',
        payout_reference: 'pay_123',
      });
    });

    it('releases funds from a disputed escrow (admin-mediated resolution in seller favor)', async () => {
      prisma.escrow.findUnique.mockResolvedValue(buildEscrow('disputed'));

      const result = await service.releaseEscrow(escrowId, adminId, 'admin', dto as any);

      expect(txMock.escrow.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ status: 'released' }) }),
      );
      
      // ✅ Updated expectation with payout_reference
      expect(result).toEqual({
        message: 'Dispute reviewed and rejected. Funds released to seller.',
        payout_reference: 'pay_123',
      });
    });

    it('skips the property update when the transaction has no linked property', async () => {
      prisma.escrow.findUnique.mockResolvedValue(
        buildEscrow('held', { propertyId: null }),
      );

      // ✅ Expect the error since there's no seller
      await expect(
        service.releaseEscrow(escrowId, buyerId, 'buyer', dto as any),
      ).rejects.toThrow(BadRequestException);
      
      expect(txMock.property.update).not.toHaveBeenCalled();
    });

    it('throws NotFoundException when the escrow does not exist', async () => {
      prisma.escrow.findUnique.mockResolvedValue(null);

      await expect(
        service.releaseEscrow(escrowId, buyerId, 'buyer', dto as any),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws BadRequestException when a non-buyer tries to release', async () => {
      prisma.escrow.findUnique.mockResolvedValue(buildEscrow('held'));

      await expect(
        service.releaseEscrow(escrowId, otherUserId, 'user', dto as any),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('throws BadRequestException when trying to release an already-released escrow', async () => {
      prisma.escrow.findUnique.mockResolvedValue(buildEscrow('released'));

      await expect(
        service.releaseEscrow(escrowId, buyerId, 'buyer', dto as any),
      ).rejects.toThrow(BadRequestException);
    });

    it('throws BadRequestException when trying to release a refunded escrow', async () => {
      prisma.escrow.findUnique.mockResolvedValue(buildEscrow('refunded'));

      await expect(
        service.releaseEscrow(escrowId, buyerId, 'buyer', dto as any),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ────────────────────────────────────────────────────────────
  // disputeEscrow()
  // ────────────────────────────────────────────────────────────
  describe('disputeEscrow', () => {
    const dto = { reason: 'Property condition misrepresented' };

    it('moves a held escrow into disputed status', async () => {
      prisma.escrow.findUnique.mockResolvedValue(buildEscrow('held'));

      const result = await service.disputeEscrow(escrowId, buyerId, dto as any);

      expect(txMock.escrow.update).toHaveBeenCalledWith({
        where: { id: escrowId },
        data: { status: 'disputed' },
      });
      expect(txMock.transaction.update).toHaveBeenCalledWith({
        where: { id: transactionId },
        data: expect.objectContaining({ status: 'disputed' }),
      });
      expect(result).toEqual({
        message: 'Dispute raised successfully. Admin will review and resolve.',
      });
    });

    it('throws NotFoundException when the escrow does not exist', async () => {
      prisma.escrow.findUnique.mockResolvedValue(null);

      await expect(
        service.disputeEscrow(escrowId, buyerId, dto as any),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws BadRequestException when a non-buyer tries to dispute', async () => {
      prisma.escrow.findUnique.mockResolvedValue(buildEscrow('held'));

      await expect(
        service.disputeEscrow(escrowId, otherUserId, dto as any),
      ).rejects.toThrow(BadRequestException);
    });

    it('throws BadRequestException when the escrow is already disputed (no re-dispute)', async () => {
      prisma.escrow.findUnique.mockResolvedValue(buildEscrow('disputed'));

      await expect(
        service.disputeEscrow(escrowId, buyerId, dto as any),
      ).rejects.toThrow(BadRequestException);
    });

    it('throws BadRequestException when trying to dispute a released escrow', async () => {
      prisma.escrow.findUnique.mockResolvedValue(buildEscrow('released'));

      await expect(
        service.disputeEscrow(escrowId, buyerId, dto as any),
      ).rejects.toThrow(BadRequestException);
    });

    it('throws BadRequestException when trying to dispute a refunded escrow', async () => {
      prisma.escrow.findUnique.mockResolvedValue(buildEscrow('refunded'));

      await expect(
        service.disputeEscrow(escrowId, buyerId, dto as any),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ────────────────────────────────────────────────────────────
  // refundEscrow()
  // ────────────────────────────────────────────────────────────
  describe('refundEscrow', () => {
    const dto = { reason: 'Seller failed to deliver as agreed' };

    it('refunds a held escrow and restores property availability', async () => {
      prisma.escrow.findUnique.mockResolvedValue(buildEscrow('held'));

      const result = await service.refundEscrow(escrowId, dto as any);

      expect(txMock.escrow.update).toHaveBeenCalledWith({
        where: { id: escrowId },
        data: { status: 'refunded' },
      });
      expect(txMock.transaction.update).toHaveBeenCalledWith({
        where: { id: transactionId },
        data: {
          status: 'refunded',
          metadata: expect.objectContaining({
            refund_status: 'success',
          }),
        },
      });
      expect(txMock.property.update).toHaveBeenCalledWith({
        where: { id: propertyId },
        data: { availability_status: 'available' },
      });
      
      // ✅ Updated expectation with refund_status
      expect(result).toEqual({
        message: 'Escrow refunded. Funds returned to buyer.',
        refund_status: 'success',
      });
    });

    it('refunds a disputed escrow (admin resolution in buyer favor)', async () => {
      prisma.escrow.findUnique.mockResolvedValue(buildEscrow('disputed'));

      const result = await service.refundEscrow(escrowId, dto as any);

      expect(txMock.escrow.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: { status: 'refunded' } }),
      );
      expect(txMock.transaction.update).toHaveBeenCalledWith({
        where: { id: transactionId },
        data: {
          status: 'refunded',
          metadata: expect.objectContaining({
            refund_status: 'success',
          }),
        },
      });
      
      // ✅ Updated expectation with refund_status
      expect(result).toEqual({
        message: 'Dispute reviewed and upheld. Funds refunded to buyer.',
        refund_status: 'success',
      });
    });

    it('skips the property update when the transaction has no linked property', async () => {
      prisma.escrow.findUnique.mockResolvedValue(
        buildEscrow('held', { propertyId: null }),
      );

      const result = await service.refundEscrow(escrowId, dto as any);

      expect(txMock.property.update).not.toHaveBeenCalled();
      
      // ✅ Updated expectation with refund_status
      expect(result).toEqual({
        message: 'Escrow refunded. Funds returned to buyer.',
        refund_status: 'success',
      });
    });

    it('throws NotFoundException when the escrow does not exist', async () => {
      prisma.escrow.findUnique.mockResolvedValue(null);

      await expect(
        service.refundEscrow(escrowId, dto as any),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws BadRequestException when trying to refund an already-released escrow', async () => {
      prisma.escrow.findUnique.mockResolvedValue(buildEscrow('released'));

      await expect(
        service.refundEscrow(escrowId, dto as any),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('throws BadRequestException when trying to refund an already-refunded escrow', async () => {
      prisma.escrow.findUnique.mockResolvedValue(buildEscrow('refunded'));

      await expect(
        service.refundEscrow(escrowId, dto as any),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ────────────────────────────────────────────────────────────
  // getAllEscrows()
  // ────────────────────────────────────────────────────────────
  describe('getAllEscrows', () => {
    it('returns all escrows when no status filter is given', async () => {
      const escrows = [buildEscrow('held'), buildEscrow('released')];
      prisma.escrow.findMany.mockResolvedValue(escrows);

      const result = await service.getAllEscrows();

      expect(prisma.escrow.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: {} }),
      );
      expect(result).toEqual(escrows);
    });

    it('filters by status when provided', async () => {
      prisma.escrow.findMany.mockResolvedValue([buildEscrow('disputed')]);

      await service.getAllEscrows('disputed');

      expect(prisma.escrow.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { status: 'disputed' } }),
      );
    });
  });

  // ────────────────────────────────────────────────────────────
  // getEscrowMetrics()
  // ────────────────────────────────────────────────────────────
  describe('getEscrowMetrics', () => {
    it('returns counts per status plus a total', async () => {
      prisma.escrow.count
        .mockResolvedValueOnce(12)   // held
        .mockResolvedValueOnce(30)   // released
        .mockResolvedValueOnce(3)    // disputed
        .mockResolvedValueOnce(5)    // refunded
        .mockResolvedValueOnce(0)    // refunding
        .mockResolvedValueOnce(0)    // releasing
        .mockResolvedValueOnce(0);   // payout_failed

      const result = await service.getEscrowMetrics();

      expect(result).toEqual({
        held: 12,
        released: 30,
        disputed: 3,
        refunded: 5,
        refunding: 0,
        releasing: 0,
        payout_failed: 0,
        total: 50,
      });
    });
  });
});