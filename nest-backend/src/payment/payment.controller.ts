import {
  Controller,
  Post,
  Get,
  Body,
  Param,
  Headers,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';

import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiParam,
  ApiBody,
  ApiHeader,
} from '@nestjs/swagger';

import { PaymentService } from './payment.service';
import { InitializePaymentDto } from './dto/initialize-payment.dto';

import { JwtGuard } from '../common/guards/jwt.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { GetUser } from '../common/decorators/get-user.decorator';
import { ApiSuccessResponse } from '../common/decorators/api-success-response.decorator';
import { ApiErrorResponses } from '../common/decorators/api-error-responses.decorator';

import {
  InitializePaymentResponseDto,
  VerifyPaymentResponseDto,
  PaymentWebhookResponseDto,
  PaymentSummaryResponseDto,
} from './dto/payment-response.dto';

@ApiTags('Payment')
@Controller('payment')
export class PaymentController {
  constructor(
    private readonly paymentService: PaymentService,
  ) {}

  // ── INITIALIZE PAYMENT ─────────────────────────────────────

  @Post('initialize-payment')
  @UseGuards(JwtGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: 'Initialize a Paystack payment (purchase, subscription, booking or rent)',
    description:
      'Creates a pending transaction and a Paystack checkout session; redirect the user to `authorization_url`.\n\n' +
      '**Rent payments (`type: "rent_payment"`)** require a landlord-approved rental application. ' +
      'Send only `rental_application_id` — the backend charges the immutable application price snapshot (accepted negotiated amount, or advertised price for a direct application) and ignores any other amount. ' +
      'If `amount`/`currency` are sent they must match the agreed application values exactly.\n\n' +
      'While a checkout is in progress the application is locked (`payment_pending`). ' +
      'If the user abandons or fails the checkout, call `GET /payment/verify/{reference}` (or wait for the automatic sweep) ' +
      'and the application returns to `approved` so they can retry.',
  })
  @ApiBody({
    type: InitializePaymentDto,
    examples: {
      rent_payment: {
        summary: 'Rent payment for an approved application',
        value: {
          type: 'rent_payment',
          rental_application_id: '0c6f3a52-9d3e-4a65-8c0b-5f2b9a7d1e10',
          callback_url: 'https://domyheritage.com/payment/callback',
        },
      },
      property_purchase: {
        summary: 'Property purchase',
        value: {
          type: 'property_purchase',
          amount: 130000000,
          property_id: '7f6a6e2a-2f4c-4f6b-8a8d-0e7b9c2a1234',
          currency: 'NGN',
          callback_url: 'https://domyheritage.com/payment/callback',
        },
      },
    },
  })
  @ApiSuccessResponse(InitializePaymentResponseDto, {
    status: 201,
    description: 'Payment initialized successfully',
  })
  @ApiErrorResponses({
    400: 'Landlord approval is required before rent payment',
    401: true,
    404: 'Rental application not found',
  })
  initializePayment(
    @GetUser('id') userId: string,
    @Body() dto: InitializePaymentDto,
  ) {
    return this.paymentService.initializePayment(
      userId,
      dto,
    );
  }

  // ── VERIFY PAYMENT ──────────────────────────────────────────

  @Get('verify/:reference')
  @UseGuards(JwtGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: 'Verify a payment after the Paystack redirect',
    description:
      'Verifies the payment with Paystack. Treat this response — not the browser redirect — as the payment result.\n\n' +
      'Result by `status`:\n' +
      '- `in_escrow` / `completed`: paid.\n' +
      '- `disputed` (rent only): the charge succeeded but another applicant secured the property first. ' +
      'An automatic full refund is requested; show `refund_status` to the user.\n' +
      '- any other value (`abandoned`, `failed`, `pending`…): not paid. For rent, `abandoned`/`failed`/`reversed` ' +
      'release the application so the user can call initialize-payment again; `pending` means keep polling.\n\n' +
      'If Paystack charged the tenant but another applicant secured the property first, the endpoint returns ' +
      '`status: disputed` and `refund_status` so the frontend can show the refund lifecycle.',
  })
  @ApiParam({
    name: 'reference',
    description: 'Payment reference returned by initialize-payment',
    example: 'DMH-1754567890123-A1B2C3D4',
  })
  @ApiSuccessResponse(VerifyPaymentResponseDto, {
    description: 'Payment verification result',
  })
  @ApiErrorResponses({
    400: 'Invalid payment reference or Paystack verification failure',
    401: true,
    403: 'You are not authorized to verify this payment',
    404: 'Transaction not found',
  })
  verifyPayment(
    @Param('reference') reference: string,
    @GetUser('id') userId: string,
    @GetUser('role') userRole: string,
  ) {
    return this.paymentService.verifyPayment(reference, userId, userRole);
  }

  // ── PAYSTACK WEBHOOK ────────────────────────────────────────

  @Post('webhook')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Paystack webhook endpoint (called by Paystack, not the frontend)',
    description:
      'Handles `charge.success` and `refund.pending|processing|processed|failed|needs-attention`. ' +
      'Requests are authenticated with the `x-paystack-signature` header. ' +
      'Business conflicts (for example a rent payment that lost to another applicant) are acknowledged with 200 ' +
      'and handled internally so Paystack does not retry them.',
  })
  @ApiHeader({
    name: 'x-paystack-signature',
    description: 'HMAC-SHA512 of the request body signed with the Paystack secret key',
    required: true,
  })
  @ApiBody({
    description:
      'Paystack webhook payload',
    schema: {
      type: 'object',
      properties: {
        event: {
          type: 'string',
          example: 'charge.success',
        },
        data: {
          type: 'object',
          properties: {
            reference: {
              type: 'string',
              example:
                'DMH-1754567890123-A1B2C3D4',
            },
            status: {
              type: 'string',
              example: 'success',
            },
            amount: {
              type: 'number',
              example: 8500000000,
            },
            currency: {
              type: 'string',
              example: 'NGN',
            },
            paid_at: {
              type: 'string',
              example:
                '2026-08-17T20:30:00.000Z',
            },
            channel: {
              type: 'string',
              example: 'card',
            },
            gateway_response: {
              type: 'string',
              example: 'Successful',
            },
            fees: {
              type: 'number',
              example: 127500000,
            },
            customer: {
              type: 'object',
              properties: {
                email: {
                  type: 'string',
                  example:
                    'customer@example.com',
                },
              },
            },
            metadata: {
              type: 'object',
              properties: {
                user_id: {
                  type: 'string',
                  example: 'clxyz123',
                },
                property_id: {
                  type: 'string',
                  example:
                    'clproperty123',
                },
                payment_type: {
                  type: 'string',
                  example:
                    'property_purchase',
                },
              },
            },
          },
        },
      },
    },
  })
  @ApiSuccessResponse(PaymentWebhookResponseDto, {
    description: 'Webhook processed successfully',
  })
  @ApiErrorResponses({ 400: 'Invalid webhook signature' })
  handleWebhook(
    @Headers('x-paystack-signature')
    signature: string,
    @Body() payload: any,
  ) {
    return this.paymentService.handleWebhook(
      signature,
      payload,
    );
  }

  // ── PAYMENT SUMMARY ─────────────────────────────────────────

  @Get('summary')
  @UseGuards(JwtGuard, RolesGuard)
  @Roles('admin')
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary:
      'Get payment summary — Admin only',
    description:
      'Returns payment and transaction statistics for administrators.',
  })
  @ApiSuccessResponse(PaymentSummaryResponseDto, {
    description: 'Payment summary retrieved successfully',
  })
  @ApiErrorResponses({ 401: true, 403: 'Only admins can view the payment summary' })
  getPaymentSummary() {
    return this.paymentService.getPaymentSummary();
  }
}