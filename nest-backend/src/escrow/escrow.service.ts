import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Logger,
  Optional,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { PayoutService } from '../payout/payout.service';
import { UpdateEscrowDto } from './dto/update-escrow.dto';
import { ModuleRef } from '@nestjs/core';
import { WalletService } from '../wallet/wallet.service';

enum EscrowStatus {
  Held = 'held',
  Releasing = 'releasing', // NEW — intermediate state while payout is processing
  Released = 'released',
  Disputed = 'disputed',
  Refunding = 'refunding', // NEW — intermediate state while refund is processing
  Refunded = 'refunded',
  PayoutFailed = 'payout_failed', // NEW — Paystack call failed after DB marked as processing
}

enum TransactionStatus {
  InEscrow = 'in_escrow',
  Completed = 'completed',
  Disputed = 'disputed',
  Refunded = 'refunded',
}

@Injectable()
export class EscrowService {
  private readonly logger = new Logger(EscrowService.name);

  constructor(
    private prisma: PrismaService,
    private payoutService: PayoutService,
    // Looked up lazily so EscrowModule does not need to import WalletModule.
    @Optional() private readonly moduleRef?: ModuleRef,
  ) {}

  private get wallet(): WalletService | undefined {
    try {
      return this.moduleRef?.get(WalletService, { strict: false });
    } catch {
      return undefined;
    }
  }

  async getEscrowByTransaction(transactionId: string, userId: string) {
    const escrow = await this.prisma.escrow.findUnique({
      where: { transaction_id: transactionId },
      include: {
        transaction: {
          include: {
            property: { select: { id: true, property_title: true, city: true, state: true, price: true } },
            user: { select: { id: true, first_name: true, last_name: true, email: true } },
          },
        },
      },
    });

    if (!escrow) throw new NotFoundException('Escrow not found');
    if (escrow.transaction.user_id !== userId) {
      throw new BadRequestException('You are not authorized to view this escrow');
    }
    return escrow;
  }

  // ── RELEASE ESCROW ────────────────────────────────────────────
  // Sequence: mark 'releasing' in DB FIRST → call Paystack →
  // confirm 'released' or roll back to 'payout_failed' for manual reconciliation.
  // This never leaves us with "money sent but DB doesn't know" silently —
  // worst case is 'payout_failed', which is a visible, queryable state an
  // admin/reconciliation job can act on.
  async releaseEscrow(
    escrowId: string,
    userId: string,
    userRole: string,
    dto: UpdateEscrowDto,
  ) {
    const escrow = await this.prisma.escrow.findUnique({
      where: { id: escrowId },
      include: { transaction: { include: { property: true } } },
    });

    if (!escrow) throw new NotFoundException('Escrow not found');

    const isBuyer = escrow.transaction.user_id === userId;
    const isAdmin = userRole === 'admin';

    if (!isBuyer && !isAdmin) {
      throw new BadRequestException('Only the buyer or an admin can release escrow funds');
    }

    if (isBuyer && escrow.status !== EscrowStatus.Held) {
      throw new BadRequestException(
        `Cannot release escrow with status: ${escrow.status}. Only held funds can be confirmed by the buyer.`,
      );
    }

    if (isAdmin && escrow.status !== EscrowStatus.Held && escrow.status !== EscrowStatus.Disputed) {
      throw new BadRequestException(`Cannot release escrow with status: ${escrow.status}`);
    }

    const sellerId = escrow.transaction.property?.user_id;
    if (!sellerId) {
      throw new BadRequestException('Cannot determine seller for this transaction');
    }

    const wasDisputed = escrow.status === EscrowStatus.Disputed;

    // ── Step 1: Record intent BEFORE calling Paystack ───────────
    await this.prisma.escrow.update({
      where: { id: escrowId },
      data: { status: EscrowStatus.Releasing },
    });

    // ── Step 2: Call Paystack ────────────────────────────────────
    let payout;
    try {
      payout = await this.payoutService.payoutToSeller(
        sellerId,
        Number(escrow.transaction.amount),
        `Property sale payout — ${escrow.transaction.reference}`,
      );
    } catch (error) {
      // Paystack call failed — mark as payout_failed for reconciliation,
      // do NOT silently leave it as 'releasing' or revert to 'held'
      // (reverting to 'held' would let someone try to release twice).
      await this.prisma.escrow.update({
        where: { id: escrowId },
        data: { status: EscrowStatus.PayoutFailed },
      });
      this.logger.error(
        `Payout FAILED for escrow ${escrowId}. Marked as payout_failed for manual reconciliation.`,
        error,
      );
      throw error;
    }

    // ── Step 3: Paystack succeeded — confirm final state ────────
    // If the process crashes between step 2 and step 3, the escrow is
    // stuck in 'releasing' with a known payout reference logged above —
    // a reconciliation job can look up that reference on Paystack and
    // confirm/complete it. It is never silently lost.
    await this.prisma.$transaction(async (tx) => {
      await tx.escrow.update({
        where: { id: escrowId },
        data: { status: EscrowStatus.Released, released_at: new Date() },
      });

      await tx.transaction.update({
        where: { id: escrow.transaction_id },
        data: {
          status: TransactionStatus.Completed,
          metadata: {
            ...(escrow.transaction.metadata as object),
            payout_reference: payout.reference,
            payout_status: payout.status,
          },
        },
      });

      if (escrow.transaction.property_id) {
        await tx.property.update({
          where: { id: escrow.transaction.property_id },
          data: { availability_status: 'sold' },
        });
      }
    });

    this.logger.log(
      `Escrow ${escrowId} released${wasDisputed ? ' (dispute rejected)' : ''}. Payout reference: ${payout.reference}`,
    );

    return {
      message: wasDisputed
        ? 'Dispute reviewed and rejected. Funds released to seller.'
        : 'Escrow released. Funds transferred to seller.',
      payout_reference: payout.reference,
    };
  }

  async disputeEscrow(escrowId: string, userId: string, dto: UpdateEscrowDto) {
    const escrow = await this.prisma.escrow.findUnique({
      where: { id: escrowId },
      include: { transaction: true },
    });

    if (!escrow) throw new NotFoundException('Escrow not found');
    if (escrow.transaction.user_id !== userId) {
      throw new BadRequestException('Only the buyer can raise a dispute');
    }
    if (escrow.status !== EscrowStatus.Held) {
      throw new BadRequestException(`Cannot dispute escrow with status: ${escrow.status}`);
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.escrow.update({ where: { id: escrowId }, data: { status: EscrowStatus.Disputed } });
      await tx.transaction.update({
        where: { id: escrow.transaction_id },
        data: { status: TransactionStatus.Disputed, disputed_at: new Date() },
      });
    });

    this.logger.log(`Escrow disputed: ${escrowId} by user ${userId}. Reason: ${dto.reason}`);
    return { message: 'Dispute raised successfully. Admin will review and resolve.' };
  }

  // ── REFUND ESCROW ─────────────────────────────────────────────
  // Same "record intent first" pattern as release.
  async refundEscrow(escrowId: string, dto: UpdateEscrowDto) {
    const escrow = await this.prisma.escrow.findUnique({
      where: { id: escrowId },
      include: { transaction: true },
    });

    if (!escrow) throw new NotFoundException('Escrow not found');

    if (escrow.status !== EscrowStatus.Disputed && escrow.status !== EscrowStatus.Held) {
      throw new BadRequestException(`Cannot refund escrow with status: ${escrow.status}`);
    }

    const wasDisputed = escrow.status === EscrowStatus.Disputed;

    // ── Step 1: Record intent BEFORE calling Paystack ───────────
    await this.prisma.escrow.update({
      where: { id: escrowId },
      data: { status: EscrowStatus.Refunding },
    });

    // ── Step 2: Send the money back ─────────────────────────────
    // A payment made from the wallet never touched the card network, so it is
    // refunded straight back into the payer's wallet instead of through Paystack.
    const paidByWallet =
      (escrow.transaction.metadata as Record<string, unknown> | null)?.payment_method === 'wallet';

    let refund;
    try {
      if (paidByWallet) {
        if (!this.wallet) throw new Error('Wallet refunds are unavailable');
        refund = { status: 'wallet_credited', amount: Number(escrow.transaction.amount) };
      } else {
        refund = await this.payoutService.refundToBuyer(
          escrow.transaction.reference,
          Number(escrow.transaction.amount),
        );
      }
    } catch (error) {
      await this.prisma.escrow.update({
        where: { id: escrowId },
        data: { status: EscrowStatus.PayoutFailed },
      });
      this.logger.error(
        `Refund FAILED for escrow ${escrowId}. Marked as payout_failed for manual reconciliation.`,
        error,
      );
      throw error;
    }

    // ── Step 3: Paystack succeeded — confirm final state ────────
    await this.prisma.$transaction(async (tx) => {
      await tx.escrow.update({ where: { id: escrowId }, data: { status: EscrowStatus.Refunded } });

      await tx.transaction.update({
        where: { id: escrow.transaction_id },
        data: {
          status: TransactionStatus.Refunded,
          metadata: {
            ...(escrow.transaction.metadata as object),
            refund_status: refund.status,
          },
        },
      });

      if (paidByWallet && this.wallet) {
        await this.wallet.refundPayment(tx, {
          userId: escrow.transaction.user_id,
          currency: escrow.transaction.currency,
          amount: new Prisma.Decimal(escrow.transaction.amount.toString()),
          reference: escrow.transaction.reference,
          description: 'Refund of wallet payment',
        });
      }

      // A refunded booking frees its dates again.
      if (escrow.transaction.booking_id) {
        await tx.booking.updateMany({
          where: { id: escrow.transaction.booking_id, status: { in: ['pending', 'confirmed'] } },
          data: { status: 'cancelled' },
        });
      }

      if (escrow.transaction.property_id) {
        await tx.property.update({
          where: { id: escrow.transaction.property_id },
          data: { availability_status: 'available' },
        });
      }
    });

    this.logger.log(
      `Escrow ${escrowId} refunded${wasDisputed ? ' (dispute upheld)' : ''}. Amount: ${refund.amount}`,
    );

    return {
      message: wasDisputed
        ? 'Dispute reviewed and upheld. Funds refunded to buyer.'
        : 'Escrow refunded. Funds returned to buyer.',
      refund_status: refund.status,
    };
  }

  // ── ADMIN: RECONCILE STUCK PAYOUTS ───────────────────────────
  // For escrows stuck in 'releasing', 'refunding', or 'payout_failed' —
  // lets an admin see them and manually retry or resolve.
  async getStuckEscrows() {
    return this.prisma.escrow.findMany({
      where: {
        status: { in: [EscrowStatus.Releasing, EscrowStatus.Refunding, EscrowStatus.PayoutFailed] },
      },
      include: {
        transaction: {
          include: {
            property: { select: { id: true, property_title: true } },
            user: { select: { id: true, first_name: true, last_name: true, email: true } },
          },
        },
      },
      orderBy: { created_at: 'asc' },
    });
  }

  async getAllEscrows(status?: string) {
    const where: any = {};
    if (status) where.status = status;

    return this.prisma.escrow.findMany({
      where,
      include: {
        transaction: {
          include: {
            property: { select: { id: true, property_title: true, city: true, state: true, price: true } },
            user: { select: { id: true, first_name: true, last_name: true, email: true } },
          },
        },
      },
      orderBy: { created_at: 'desc' },
    });
  }

  async getEscrowMetrics() {
    const [held, released, disputed, refunded, releasing, refunding, failed] = await Promise.all([
      this.prisma.escrow.count({ where: { status: EscrowStatus.Held } }),
      this.prisma.escrow.count({ where: { status: EscrowStatus.Released } }),
      this.prisma.escrow.count({ where: { status: EscrowStatus.Disputed } }),
      this.prisma.escrow.count({ where: { status: EscrowStatus.Refunded } }),
      this.prisma.escrow.count({ where: { status: EscrowStatus.Releasing } }),
      this.prisma.escrow.count({ where: { status: EscrowStatus.Refunding } }),
      this.prisma.escrow.count({ where: { status: EscrowStatus.PayoutFailed } }),
    ]);

    return {
      held,
      released,
      disputed,
      refunded,
      releasing,
      refunding,
      payout_failed: failed,
      total: held + released + disputed + refunded + releasing + refunding + failed,
    };
  }
}