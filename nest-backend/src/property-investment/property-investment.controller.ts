import { Body, Controller, Delete, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import { GetUser } from '../common/decorators/get-user.decorator';
import { JwtGuard } from '../common/guards/jwt.guard';
import { CreateExpenseDto } from './dto/create-expense.dto';
import { CreateIncomeDto } from './dto/create-income.dto';
import { CreateValuationDto } from './dto/create-valuation.dto';
import { DateRangeDto } from './dto/date-range.dto';
import { PropertyInvestmentService, RequestUser } from './property-investment.service';

@ApiTags('Property Investment Analytics')
@ApiBearerAuth('access-token')
@UseGuards(JwtGuard)
@Controller('property/:propertyId')
export class PropertyInvestmentController {
  constructor(private readonly service: PropertyInvestmentService) {}

  @Post('valuations')
  @ApiOperation({ summary: 'Record a property valuation', description: 'Owner/landlord or admin only. Values are not converted between currencies.' })
  @ApiParam({ name: 'propertyId', description: 'Property UUID' })
  @ApiResponse({ status: 201, description: 'Valuation recorded.' })
  @ApiResponse({ status: 403, description: 'Caller cannot manage this property.' })
  createValuation(@GetUser() user: RequestUser, @Param('propertyId') id: string, @Body() dto: CreateValuationDto) {
    return this.service.createValuation(id, user, dto);
  }

  @Get('valuations')
  @ApiOperation({ summary: 'List property valuations', description: 'Owner/landlord or admin only. Supports date filters and pagination.' })
  listValuations(@GetUser() user: RequestUser, @Param('propertyId') id: string, @Query() query: DateRangeDto) {
    return this.service.listValuations(id, user, query);
  }

  @Delete('valuations/:recordId')
  @ApiOperation({ summary: 'Delete a valuation record' })
  deleteValuation(@GetUser() user: RequestUser, @Param('propertyId') id: string, @Param('recordId') recordId: string) {
    return this.service.deleteValuation(id, recordId, user);
  }

  @Post('expenses')
  @ApiOperation({ summary: 'Record a property expense', description: 'Owner/landlord or admin only.' })
  createExpense(@GetUser() user: RequestUser, @Param('propertyId') id: string, @Body() dto: CreateExpenseDto) {
    return this.service.createExpense(id, user, dto);
  }

  @Get('expenses')
  @ApiOperation({ summary: 'List property expenses', description: 'Owner/landlord or admin only. Supports date filters and pagination.' })
  listExpenses(@GetUser() user: RequestUser, @Param('propertyId') id: string, @Query() query: DateRangeDto) {
    return this.service.listExpenses(id, user, query);
  }

  @Delete('expenses/:recordId')
  @ApiOperation({ summary: 'Delete a property expense' })
  deleteExpense(@GetUser() user: RequestUser, @Param('propertyId') id: string, @Param('recordId') recordId: string) {
    return this.service.deleteExpense(id, recordId, user);
  }

  @Post('income')
  @ApiOperation({ summary: 'Record rental income', description: 'Cash basis: received_on determines the reporting period. period_start and period_end determine occupancy.' })
  createIncome(@GetUser() user: RequestUser, @Param('propertyId') id: string, @Body() dto: CreateIncomeDto) {
    return this.service.createIncome(id, user, dto);
  }

  @Get('income')
  @ApiOperation({ summary: 'List rental-income records', description: 'Owner/landlord or admin only. Supports date filters and pagination.' })
  listIncome(@GetUser() user: RequestUser, @Param('propertyId') id: string, @Query() query: DateRangeDto) {
    return this.service.listIncome(id, user, query);
  }

  @Delete('income/:recordId')
  @ApiOperation({ summary: 'Delete a rental-income record' })
  deleteIncome(@GetUser() user: RequestUser, @Param('propertyId') id: string, @Param('recordId') recordId: string) {
    return this.service.deleteIncome(id, recordId, user);
  }

  @Get('investment-metrics')
  @ApiOperation({
    summary: 'Get property investment metrics',
    description: 'Owner/landlord/admin can view metrics; an investor can view aggregate metrics for a property they invested in. Financial records are never returned to investors. All percentages are estimates, not guaranteed returns.',
  })
  @ApiResponse({ status: 200, description: 'Investment metrics and data-quality notes.' })
  @ApiResponse({ status: 403, description: 'Caller has no access to this property metrics.' })
  getMetrics(@GetUser() user: RequestUser, @Param('propertyId') id: string, @Query() query: DateRangeDto) {
    return this.service.getMetrics(id, user, query);
  }
}