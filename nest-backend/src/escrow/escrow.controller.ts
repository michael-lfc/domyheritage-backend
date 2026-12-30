// import {
//   Controller,
//   Get,
//   Patch,
//   Param,
//   Body,
//   Query,
//   UseGuards,
// } from '@nestjs/common';

// import {
//   ApiTags,
//   ApiOperation,
//   ApiBearerAuth,
//   ApiParam,
//   ApiQuery,
//   ApiOkResponse,
// } from '@nestjs/swagger';

// import { EscrowService } from './escrow.service';
// import { UpdateEscrowDto } from './dto/update-escrow.dto';

// import { JwtGuard } from '../common/guards/jwt.guard';
// import { RolesGuard } from '../common/guards/roles.guard';
// import { Roles } from '../common/decorators/roles.decorator';
// import { GetUser } from '../common/decorators/get-user.decorator';

// import {
//   EscrowResponseDto,
//   EscrowActionResponseDto,
//   EscrowMetricsResponseDto,
// } from './dto/escrow-response.dto';

// @ApiTags('Escrow')
// @UseGuards(JwtGuard)
// @ApiBearerAuth('access-token')
// @Controller('escrow')
// export class EscrowController {
//   constructor(
//     private readonly escrowService: EscrowService,
//   ) {}

//   // ── GET ALL ESCROWS ─────────────────────────────────────────

//   @Get('all')
//   @UseGuards(RolesGuard)
//   @Roles('admin')
//   @ApiOperation({
//     summary: 'Get all escrows — Admin only',
//     description:
//       'Returns all escrow records with their associated transaction, property, and buyer information.',
//   })
//   @ApiQuery({
//     name: 'status',
//     required: false,
//     enum: ['held', 'released', 'disputed', 'refunded'],
//     description: 'Filter escrows by status',
//     example: 'held',
//   })
//   @ApiOkResponse({
//     description: 'Escrows retrieved successfully',
//     type: EscrowResponseDto,
//     isArray: true,
//   })
//   getAllEscrows(@Query('status') status?: string) {
//     return this.escrowService.getAllEscrows(status);
//   }

//   // ── GET ESCROW METRICS ──────────────────────────────────────

//   @Get('metrics')
//   @UseGuards(RolesGuard)
//   @Roles('admin')
//   @ApiOperation({
//     summary: 'Get escrow metrics — Admin only',
//     description:
//       'Returns counts of escrows grouped by their current status.',
//   })
//   @ApiOkResponse({
//     description: 'Escrow metrics retrieved successfully',
//     type: EscrowMetricsResponseDto,
//   })
//   getEscrowMetrics() {
//     return this.escrowService.getEscrowMetrics();
//   }

//   // ── GET ESCROW BY TRANSACTION ───────────────────────────────

//   @Get(':transactionId')
//   @ApiOperation({
//     summary: 'Get escrow by transaction ID',
//     description:
//       'Returns escrow details together with the associated transaction, property, and buyer information.',
//   })
//   @ApiParam({
//     name: 'transactionId',
//     description: 'Transaction ID',
//     example: 'cltransaction123',
//   })
//   @ApiOkResponse({
//     description: 'Escrow retrieved successfully',
//     type: EscrowResponseDto,
//   })
//   getEscrowByTransaction(
//     @Param('transactionId') transactionId: string,
//     @GetUser('id') userId: string,
//   ) {
//     return this.escrowService.getEscrowByTransaction(
//       transactionId,
//       userId,
//     );
//   }

//   // ── RELEASE ESCROW ──────────────────────────────────────────

//   @Patch('release/:id')
//   @ApiOperation({
//     summary: 'Release escrow funds to seller — Buyer only',
//     description:
//       'Allows the buyer to confirm the transaction and release the escrow funds to the seller.',
//   })
//   @ApiParam({
//     name: 'id',
//     description: 'Escrow ID',
//     example: 'clescrow123',
//   })
//   @ApiOkResponse({
//     description: 'Escrow released successfully',
//     type: EscrowActionResponseDto,
//   })
//   releaseEscrow(
//     @Param('id') escrowId: string,
//     @GetUser('id') userId: string,
//     @Body() dto: UpdateEscrowDto,
//   ) {
//     return this.escrowService.releaseEscrow(
//       escrowId,
//       userId,
//       dto,
//     );
//   }

//   // ── DISPUTE ESCROW ──────────────────────────────────────────

//   @Patch('dispute/:id')
//   @ApiOperation({
//     summary: 'Raise a dispute on escrow — Buyer only',
//     description:
//       'Allows the buyer to raise a dispute while funds are held in escrow.',
//   })
//   @ApiParam({
//     name: 'id',
//     description: 'Escrow ID',
//     example: 'clescrow123',
//   })
//   @ApiOkResponse({
//     description: 'Escrow dispute raised successfully',
//     type: EscrowActionResponseDto,
//   })
//   disputeEscrow(
//     @Param('id') escrowId: string,
//     @GetUser('id') userId: string,
//     @Body() dto: UpdateEscrowDto,
//   ) {
//     return this.escrowService.disputeEscrow(
//       escrowId,
//       userId,
//       dto,
//     );
//   }

//   // ── REFUND ESCROW ───────────────────────────────────────────

//   @Patch('refund/:id')
//   @UseGuards(RolesGuard)
//   @Roles('admin')
//   @ApiOperation({
//     summary: 'Refund escrow to buyer — Admin only',
//     description:
//       'Allows an administrator to refund an escrow and restore property availability.',
//   })
//   @ApiParam({
//     name: 'id',
//     description: 'Escrow ID',
//     example: 'clescrow123',
//   })
//   @ApiOkResponse({
//     description: 'Escrow refunded successfully',
//     type: EscrowActionResponseDto,
//   })
//   refundEscrow(
//     @Param('id') escrowId: string,
//     @Body() dto: UpdateEscrowDto,
//   ) {
//     return this.escrowService.refundEscrow(
//       escrowId,
//       dto,
//     );
//   }
// }

import {
  Controller,
  Get,
  Patch,
  Param,
  Body,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiParam,
  ApiQuery,
  ApiResponse,
} from '@nestjs/swagger';
import { EscrowService } from './escrow.service';
import { UpdateEscrowDto } from './dto/update-escrow.dto';
import { JwtGuard } from '../common/guards/jwt.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { GetUser } from '../common/decorators/get-user.decorator';

const escrowExample = {
  id: 'uuid',
  transaction_id: 'uuid',
  status: 'held',
  released_at: null,
  created_at: '2026-07-01T00:00:00.000Z',
  transaction: {
    id: 'uuid',
    reference: 'DMH-123456',
    amount: '130000000',
    currency: 'NGN',
    status: 'in_escrow',
    property: { id: 'uuid', property_title: '4-Bedroom Duplex', city: 'Lagos', state: 'Lagos', price: '130000000' },
    user: { id: 'uuid', first_name: 'John', last_name: 'Doe', email: 'john@example.com' },
  },
};

@ApiTags('Escrow')
@UseGuards(JwtGuard)
@ApiBearerAuth('access-token')
@Controller('escrow')
export class EscrowController {
  constructor(private readonly escrowService: EscrowService) {}

  @Get('all')
  @UseGuards(RolesGuard)
  @Roles('admin')
  @ApiOperation({ summary: 'Get all escrows — Admin only' })
  @ApiQuery({ name: 'status', required: false, enum: ['held', 'releasing', 'released', 'disputed', 'refunding', 'refunded', 'payout_failed'] })
  @ApiResponse({
    status: 200,
    description: 'List of all escrows.',
    schema: { example: { success: true, data: [escrowExample] } },
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden — admin only' })
  getAllEscrows(@Query('status') status?: string) {
    return this.escrowService.getAllEscrows(status);
  }

  @Get('metrics')
  @UseGuards(RolesGuard)
  @Roles('admin')
  @ApiOperation({ summary: 'Get escrow metrics — Admin only' })
  @ApiResponse({
    status: 200,
    description: 'Escrow status metrics, including in-flight payout states.',
    schema: {
      example: {
        success: true,
        data: {
          held: 5, released: 20, disputed: 2, refunded: 1,
          releasing: 0, refunding: 0, payout_failed: 0, total: 28,
        },
      },
    },
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden — admin only' })
  getEscrowMetrics() {
    return this.escrowService.getEscrowMetrics();
  }

  // ── STUCK ESCROWS (reconciliation) ───────────────────────────
  @Get('stuck')
  @UseGuards(RolesGuard)
  @Roles('admin')
  @ApiOperation({
    summary: 'Get escrows stuck in an in-flight or failed payout state — Admin only',
    description:
      'Returns escrows in "releasing", "refunding", or "payout_failed" status. ' +
      'These need manual reconciliation against Paystack — check the transaction ' +
      'reference on the Paystack dashboard, then resolve accordingly.',
  })
  @ApiResponse({
    status: 200,
    description: 'List of escrows needing reconciliation.',
    schema: {
      example: {
        success: true,
        data: [{ ...escrowExample, status: 'payout_failed' }],
      },
    },
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden — admin only' })
  getStuckEscrows() {
    return this.escrowService.getStuckEscrows();
  }

  @Get(':transactionId')
  @ApiOperation({ summary: 'Get escrow by transaction ID' })
  @ApiParam({ name: 'transactionId', description: 'Transaction UUID' })
  @ApiResponse({
    status: 200,
    description: 'Escrow detail.',
    schema: { example: { success: true, data: escrowExample } },
  })
  @ApiResponse({ status: 404, description: 'Escrow not found' })
  @ApiResponse({ status: 400, description: 'Not authorized to view this escrow' })
  getEscrowByTransaction(
    @Param('transactionId') transactionId: string,
    @GetUser('id') userId: string,
  ) {
    return this.escrowService.getEscrowByTransaction(transactionId, userId);
  }

  @Patch('release/:id')
  @ApiOperation({
    summary: 'Release escrow funds to seller',
    description:
      'Callable by the BUYER (confirms property receipt — normal flow) ' +
      'or by an ADMIN (rejects a dispute, sides with the seller). ' +
      'Triggers a real Paystack transfer to the seller.',
  })
  @ApiParam({ name: 'id', description: 'Escrow UUID' })
  @ApiResponse({
    status: 200,
    description: 'Escrow released successfully — real payout sent to seller.',
    schema: {
      example: {
        success: true,
        data: { message: 'Escrow released. Funds transferred to seller.', payout_reference: 'TRF_abc123' },
      },
    },
  })
  @ApiResponse({ status: 400, description: 'Invalid state transition, not authorized, or payout failed' })
  @ApiResponse({ status: 404, description: 'Escrow not found' })
  releaseEscrow(
    @Param('id') escrowId: string,
    @GetUser('id') userId: string,
    @GetUser('role') userRole: string,
    @Body() dto: UpdateEscrowDto,
  ) {
    return this.escrowService.releaseEscrow(escrowId, userId, userRole, dto);
  }

  @Patch('dispute/:id')
  @ApiOperation({ summary: 'Raise a dispute on escrow — Buyer only' })
  @ApiParam({ name: 'id', description: 'Escrow UUID' })
  @ApiResponse({
    status: 200,
    description: 'Dispute raised successfully.',
    schema: { example: { success: true, data: { message: 'Dispute raised successfully. Admin will review and resolve.' } } },
  })
  @ApiResponse({ status: 400, description: 'Invalid state transition or not authorized' })
  @ApiResponse({ status: 404, description: 'Escrow not found' })
  disputeEscrow(
    @Param('id') escrowId: string,
    @GetUser('id') userId: string,
    @Body() dto: UpdateEscrowDto,
  ) {
    return this.escrowService.disputeEscrow(escrowId, userId, dto);
  }

  @Patch('refund/:id')
  @UseGuards(RolesGuard)
  @Roles('admin')
  @ApiOperation({
    summary: 'Refund escrow to buyer — Admin only',
    description:
      'Used to resolve a dispute in the buyer\'s favor, or to refund directly ' +
      'from held status. Triggers a real Paystack refund to the original payment source.',
  })
  @ApiParam({ name: 'id', description: 'Escrow UUID' })
  @ApiResponse({
    status: 200,
    description: 'Escrow refunded successfully — real refund processed.',
    schema: {
      example: {
        success: true,
        data: { message: 'Escrow refunded. Funds returned to buyer.', refund_status: 'processed' },
      },
    },
  })
  @ApiResponse({ status: 400, description: 'Invalid state transition or refund failed' })
  @ApiResponse({ status: 404, description: 'Escrow not found' })
  @ApiResponse({ status: 403, description: 'Forbidden — admin only' })
  refundEscrow(@Param('id') escrowId: string, @Body() dto: UpdateEscrowDto) {
    return this.escrowService.refundEscrow(escrowId, dto);
  }
}