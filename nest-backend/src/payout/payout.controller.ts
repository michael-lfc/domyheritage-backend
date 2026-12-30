import { Controller, Get, Post, Body, UseGuards } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiResponse,
} from '@nestjs/swagger';
import { PayoutService } from './payout.service';
import { AddBankAccountDto } from './dto/add-bank-account.dto';
import { JwtGuard } from '../common/guards/jwt.guard';
import { GetUser } from '../common/decorators/get-user.decorator';

@ApiTags('Payout')
@UseGuards(JwtGuard)
@ApiBearerAuth('access-token')
@Controller('payout')
export class PayoutController {
  constructor(private readonly payoutService: PayoutService) {}

  // ── GET BANK LIST ─────────────────────────────────────────────
  @Get('banks')
  @ApiOperation({ summary: 'Get list of supported Nigerian banks' })
  @ApiResponse({
    status: 200,
    description: 'List of banks with their Paystack codes.',
    schema: {
      example: {
        success: true,
        data: [
          { name: 'Guaranty Trust Bank', code: '058', slug: 'gtbank' },
          { name: 'Access Bank', code: '044', slug: 'access-bank' },
          { name: 'Zenith Bank', code: '057', slug: 'zenith-bank' },
        ],
      },
    },
  })
  getBankList() {
    return this.payoutService.getBankList();
  }

  // ── ADD BANK ACCOUNT ──────────────────────────────────────────
  @Post('bank-account')
  @ApiOperation({ summary: 'Add bank account for receiving payouts (sellers)' })
  @ApiResponse({
    status: 201,
    description: 'Bank account added and verified successfully.',
    schema: {
      example: {
        success: true,
        data: {
          message: 'Bank account added successfully.',
          bank_details: {
            bank_name: 'Guaranty Trust Bank',
            account_number: '0123456789',
            account_name: 'JOHN DOE',
          },
        },
      },
    },
  })
  @ApiResponse({ status: 400, description: 'Could not verify bank account details' })
  @ApiResponse({ status: 404, description: 'User not found' })
  addBankAccount(
    @GetUser('id') userId: string,
    @Body() dto: AddBankAccountDto,
  ) {
    return this.payoutService.addBankAccount(userId, dto);
  }

  // ── GET MY BANK DETAILS ───────────────────────────────────────
  @Get('my-bank-details')
  @ApiOperation({ summary: 'Get my saved bank account details' })
  @ApiResponse({
    status: 200,
    description: 'User bank account details.',
    schema: {
      example: {
        success: true,
        data: {
          has_bank_account: true,
          bank_name: 'Guaranty Trust Bank',
          bank_account_number: '0123456789',
          bank_account_name: 'JOHN DOE',
        },
      },
    },
  })
  getMyBankDetails(@GetUser('id') userId: string) {
    return this.payoutService.getMyBankDetails(userId);
  }
}