import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateValuationDto } from './dto/create-valuation.dto';
import { CreateExpenseDto } from './dto/create-expense.dto';
import { CreateIncomeDto } from './dto/create-income.dto';
import { DateRangeDto } from './dto/date-range.dto';
import {
  annualisedAppreciation,
  coveredDays,
  daysInclusive,
  percent,
  roundMetric,
  utcDay,
} from './investment-calculations';

export interface RequestUser { id: string; role: string }

@Injectable()
export class PropertyInvestmentService {
  constructor(private readonly prisma: PrismaService) {}

  private date(value: string, field: string): Date {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new BadRequestException(`${field} must use YYYY-MM-DD format`);
    const date = utcDay(value);
    if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value.slice(0, 10)) {
      throw new BadRequestException(`${field} must be a valid date`);
    }
    return date;
  }

  private positiveAmount(value: string, field: string): void {
    if (!Number.isFinite(Number(value)) || Number(value) <= 0) {
      throw new BadRequestException(`${field} must be greater than zero`);
    }
  }

  private range(query: DateRangeDto) {
    const today = utcDay(new Date());
    const to = query.to ? this.date(query.to, 'to') : today;
    const defaultFrom = new Date(Date.UTC(to.getUTCFullYear() - 1, to.getUTCMonth(), to.getUTCDate()));
    const from = query.from ? this.date(query.from, 'from') : defaultFrom;
    if (from > to) throw new BadRequestException('from must be on or before to');
    if (daysInclusive(from, to) > 1827) throw new BadRequestException('Date range cannot exceed five years');
    return { from, to };
  }

  private async propertyOrThrow(propertyId: string) {
    const property = await this.prisma.property.findUnique({
      where: { id: propertyId },
      select: {
        id: true, user_id: true, landlord_id: true, currency: true, price: true,
        property_category: true, is_shortlet: true, is_fractional: true, total_shares: true,
        property_title: true,
      },
    });
    if (!property) throw new NotFoundException('Property not found');
    return property;
  }

  private async assertCanManage(propertyId: string, user: RequestUser) {
    const property = await this.propertyOrThrow(propertyId);
    if (user.role !== 'admin' && property.user_id !== user.id && property.landlord_id !== user.id) {
      throw new ForbiddenException('Only the property owner, landlord, or an administrator can manage financial records');
    }
    return property;
  }

  private async assertCanReadMetrics(propertyId: string, user: RequestUser) {
    const property = await this.propertyOrThrow(propertyId);
    if (user.role === 'admin' || property.user_id === user.id || property.landlord_id === user.id) return property;
    const investment = await this.prisma.investment.findFirst({
      where: { property_id: propertyId, user_id: user.id, status: { in: ['active', 'matured'] } },
      select: { id: true },
    });
    if (!investment) throw new ForbiddenException('Only the owner, landlord, investor in this property, or an administrator can view investment metrics');
    return property;
  }

  async createValuation(propertyId: string, user: RequestUser, dto: CreateValuationDto) {
    await this.assertCanManage(propertyId, user);
    this.positiveAmount(dto.value, 'value');
    return this.prisma.propertyValuation.create({
      data: {
        property_id: propertyId, value: dto.value, currency: dto.currency || 'NGN',
        valued_on: this.date(dto.valued_on, 'valued_on'), source: dto.source as any,
        notes: dto.notes, recorded_by: user.id,
      },
    });
  }

  async listValuations(propertyId: string, user: RequestUser, query: DateRangeDto) {
    await this.assertCanManage(propertyId, user);
    const { from, to } = this.range(query);
    const where = { property_id: propertyId, valued_on: { gte: from, lte: to } };
    const [data, total] = await Promise.all([
      this.prisma.propertyValuation.findMany({ where, orderBy: [{ valued_on: 'desc' }, { created_at: 'desc' }], skip: (query.page - 1) * query.limit, take: query.limit }),
      this.prisma.propertyValuation.count({ where }),
    ]);
    return { data, meta: { total, page: query.page, limit: query.limit, total_pages: Math.ceil(total / query.limit) } };
  }

  async deleteValuation(propertyId: string, recordId: string, user: RequestUser) {
    await this.assertCanManage(propertyId, user);
    const record = await this.prisma.propertyValuation.findFirst({ where: { id: recordId, property_id: propertyId }, select: { id: true } });
    if (!record) throw new NotFoundException('Valuation not found');
    await this.prisma.propertyValuation.delete({ where: { id: recordId } });
    return { message: 'Valuation deleted successfully' };
  }

  async createExpense(propertyId: string, user: RequestUser, dto: CreateExpenseDto) {
    await this.assertCanManage(propertyId, user);
    this.positiveAmount(dto.amount, 'amount');
    return this.prisma.propertyExpense.create({
      data: { property_id: propertyId, category: dto.category as any, amount: dto.amount,
        currency: dto.currency || 'NGN', incurred_on: this.date(dto.incurred_on, 'incurred_on'),
        description: dto.description, recorded_by: user.id },
    });
  }

  async listExpenses(propertyId: string, user: RequestUser, query: DateRangeDto) {
    await this.assertCanManage(propertyId, user);
    const { from, to } = this.range(query);
    const where = { property_id: propertyId, incurred_on: { gte: from, lte: to } };
    const [data, total] = await Promise.all([
      this.prisma.propertyExpense.findMany({ where, orderBy: [{ incurred_on: 'desc' }, { created_at: 'desc' }], skip: (query.page - 1) * query.limit, take: query.limit }),
      this.prisma.propertyExpense.count({ where }),
    ]);
    return { data, meta: { total, page: query.page, limit: query.limit, total_pages: Math.ceil(total / query.limit) } };
  }

  async deleteExpense(propertyId: string, recordId: string, user: RequestUser) {
    await this.assertCanManage(propertyId, user);
    const record = await this.prisma.propertyExpense.findFirst({ where: { id: recordId, property_id: propertyId }, select: { id: true } });
    if (!record) throw new NotFoundException('Expense not found');
    await this.prisma.propertyExpense.delete({ where: { id: recordId } });
    return { message: 'Expense deleted successfully' };
  }

  async createIncome(propertyId: string, user: RequestUser, dto: CreateIncomeDto) {
    await this.assertCanManage(propertyId, user);
    this.positiveAmount(dto.amount, 'amount');
    const receivedOn = this.date(dto.received_on, 'received_on');
    const periodStart = this.date(dto.period_start, 'period_start');
    const periodEnd = this.date(dto.period_end, 'period_end');
    if (periodStart > periodEnd) throw new BadRequestException('period_start must be on or before period_end');
    return this.prisma.propertyIncome.create({
      data: { property_id: propertyId, amount: dto.amount, currency: dto.currency || 'NGN', received_on: receivedOn,
        period_start: periodStart, period_end: periodEnd, tenant_name: dto.tenant_name, notes: dto.notes, recorded_by: user.id },
    });
  }

  async listIncome(propertyId: string, user: RequestUser, query: DateRangeDto) {
    await this.assertCanManage(propertyId, user);
    const { from, to } = this.range(query);
    const where = { property_id: propertyId, received_on: { gte: from, lte: to } };
    const [data, total] = await Promise.all([
      this.prisma.propertyIncome.findMany({ where, orderBy: [{ received_on: 'desc' }, { created_at: 'desc' }], skip: (query.page - 1) * query.limit, take: query.limit }),
      this.prisma.propertyIncome.count({ where }),
    ]);
    return { data, meta: { total, page: query.page, limit: query.limit, total_pages: Math.ceil(total / query.limit) } };
  }

  async deleteIncome(propertyId: string, recordId: string, user: RequestUser) {
    await this.assertCanManage(propertyId, user);
    const record = await this.prisma.propertyIncome.findFirst({ where: { id: recordId, property_id: propertyId }, select: { id: true } });
    if (!record) throw new NotFoundException('Income record not found');
    await this.prisma.propertyIncome.delete({ where: { id: recordId } });
    return { message: 'Income record deleted successfully' };
  }

  async getMetrics(propertyId: string, user: RequestUser, query: DateRangeDto) {
    const property = await this.assertCanReadMetrics(propertyId, user);
    const { from, to } = this.range(query);
    const currency = property.currency || 'NGN';
    const [valuations, incomeRows, expenseRows, bookings, investments, occupancyRows] = await Promise.all([
      this.prisma.propertyValuation.findMany({ where: { property_id: propertyId }, orderBy: [{ valued_on: 'asc' }, { created_at: 'asc' }] }),
      this.prisma.propertyIncome.findMany({ where: { property_id: propertyId, received_on: { gte: from, lte: to } } }),
      this.prisma.propertyExpense.findMany({ where: { property_id: propertyId, incurred_on: { gte: from, lte: to } } }),
      this.prisma.booking.findMany({ where: { property_id: propertyId, status: { in: ['confirmed', 'completed'] }, check_in: { lte: new Date(to.getTime() + 86_400_000) }, check_out: { gte: from } } }),
      this.prisma.investment.findMany({ where: { property_id: propertyId, status: { in: ['active', 'matured'] } }, select: { user_id: true, shares: true, amount: true, currency: true, status: true } }),
      this.prisma.propertyIncome.findMany({ where: { property_id: propertyId, period_start: { lte: to }, period_end: { gte: from } }, select: { currency: true, period_start: true, period_end: true } }),
    ]);

    const dataQuality: string[] = [];
    let skippedCurrency = 0;
    const validIncome = incomeRows.filter((r) => { if (r.currency !== currency) { skippedCurrency++; return false; } return true; });
    const validExpenses = expenseRows.filter((r) => { if (r.currency !== currency) { skippedCurrency++; return false; } return true; });
    const validBookings = bookings.filter((r) => { if (r.currency !== currency) { skippedCurrency++; return false; } return true; });
    const validValuations = valuations.filter((r) => { if (r.currency !== currency) { skippedCurrency++; return false; } return true; });
    if (skippedCurrency) dataQuality.push(`${skippedCurrency} income, expense, booking, or valuation record(s) skipped because currency differs from ${currency}`);
    if (occupancyRows.some((r) => r.currency !== currency)) dataQuality.push('some rental periods were excluded from occupancy because their currency differs from the property currency');
    const validInvestments = investments.filter((investment) => investment.currency === currency);
    if (validInvestments.length !== investments.length) dataQuality.push('some investment positions were excluded because their currency differs from the property currency');

    const rentalIncome = validIncome.reduce((sum, r) => sum + Number(r.amount), 0);
    const shortletIncome = validBookings
      .filter((b) => b.status === 'completed' && utcDay(b.check_out) >= from && utcDay(b.check_out) <= to)
      .reduce((sum, b) => sum + Number(b.total_amount), 0);
    const totalIncome = rentalIncome + shortletIncome;
    const expenses = validExpenses.reduce((sum, r) => sum + Number(r.amount), 0);
    const hasIncome = validIncome.length > 0 || validBookings.some((b) => b.status === 'completed' && utcDay(b.check_out) >= from && utcDay(b.check_out) <= to);
    const hasExpenseData = validExpenses.length > 0;
    if (!hasIncome) dataQuality.push('no income recorded in the selected period');
    if (!hasExpenseData) dataQuality.push('no expenses recorded in the selected period; net metrics are unavailable');

    const periodDays = daysInclusive(from, to);
    const years = periodDays / 365.25;
    const valueAtEnd = [...validValuations].filter((v) => utcDay(v.valued_on) <= to).sort((a, b) => utcDay(b.valued_on).getTime() - utcDay(a.valued_on).getTime())[0];
    const valueAtStart = [...validValuations]
      .filter((v) => utcDay(v.valued_on) <= from)
      .sort((a, b) => utcDay(b.valued_on).getTime() - utcDay(a.valued_on).getTime())[0]
      ?? [...validValuations].filter((v) => utcDay(v.valued_on) > from && utcDay(v.valued_on) <= to).sort((a, b) => utcDay(a.valued_on).getTime() - utcDay(b.valued_on).getTime())[0];
    let currentValue: number | null = valueAtEnd ? Number(valueAtEnd.value) : null;
    let valueSource: string | null = valueAtEnd ? valueAtEnd.source : null;
    if (currentValue === null && ['buy', 'invest'].includes(property.property_category)) {
      currentValue = Number(property.price);
      valueSource = 'asking_price_fallback';
      dataQuality.push('no valuation on or before period end; current value uses asking price for buy/invest listing');
    } else if (currentValue === null) {
      dataQuality.push('no valuation on or before period end');
    }

    const grossYield = hasIncome && currentValue && currentValue > 0 ? (totalIncome / years) / currentValue * 100 : null;
    const netIncome = hasIncome && hasExpenseData ? totalIncome - expenses : null;
    const netYield = netIncome !== null && currentValue && currentValue > 0 ? (netIncome / years) / currentValue * 100 : null;

    let occupancyRate: number | null = null;
    if (property.is_shortlet) {
      if (validBookings.length) {
        const intervals = validBookings.map((b) => ({
          start: utcDay(b.check_in),
          // Shortlet check-out is exclusive: occupied nights end on the previous day.
          end: new Date(utcDay(b.check_out).getTime() - 86_400_000),
        }));
        occupancyRate = percent(coveredDays(intervals, from, to), periodDays);
      } else dataQuality.push('no eligible shortlet bookings for occupancy calculation');
    } else if (occupancyRows.some((r) => r.currency === currency)) {
      occupancyRate = percent(coveredDays(occupancyRows.filter((r) => r.currency === currency).map((r) => ({ start: r.period_start, end: r.period_end })), from, to), periodDays);
    } else {
      dataQuality.push('no rental periods recorded in the selected currency for occupancy calculation');
    }

    let appreciation: { change: number; percentage: number; annualised_percentage: number | null } | null = null;
    if (valueAtStart && valueAtEnd && utcDay(valueAtEnd.valued_on).getTime() > utcDay(valueAtStart.valued_on).getTime()) {
      const startValue = Number(valueAtStart.value);
      const endValue = Number(valueAtEnd.value);
      const daysApart = Math.floor((utcDay(valueAtEnd.valued_on).getTime() - utcDay(valueAtStart.valued_on).getTime()) / 86_400_000);
      appreciation = {
        change: roundMetric(endValue - startValue)!,
        percentage: roundMetric(percent(endValue - startValue, startValue)) ?? 0,
        annualised_percentage: roundMetric(annualisedAppreciation(startValue, endValue, daysApart)),
      };
    } else dataQuality.push('appreciation requires two valuations on different dates');

    const totalReturn = netIncome !== null && valueAtStart && valueAtEnd && Number(valueAtStart.value) > 0
      ? roundMetric(((netIncome + Number(valueAtEnd.value) - Number(valueAtStart.value)) / Number(valueAtStart.value)) * 100)
      : null;
    if (totalReturn === null) dataQuality.push('total return unavailable: requires recorded income, expenses, and valuations at two dates');

    const sharesTotal = property.is_fractional ? property.total_shares : null;
    const sharesSold = validInvestments.reduce((sum, investment) => sum + investment.shares, 0);
    const fractional: Record<string, unknown> | null = property.is_fractional ? {
      shares_total: sharesTotal,
      shares_sold: sharesSold,
      funded_percent: sharesTotal && sharesTotal > 0 ? roundMetric(percent(sharesSold, sharesTotal)) : null,
    } : null;

    if (fractional && user.role !== 'admin' && property.user_id !== user.id && property.landlord_id !== user.id) {
      const ownInvestments = validInvestments.filter((i) => i.user_id === user.id);
      if (ownInvestments.length) {
        const myShares = ownInvestments.reduce((sum, i) => sum + i.shares, 0);
        const amountInvested = ownInvestments.reduce((sum, i) => sum + Number(i.amount), 0);
        const ownershipPercent = sharesTotal && sharesTotal > 0 ? percent(myShares, sharesTotal) : null;
        const estimatedValue = currentValue !== null && ownershipPercent !== null ? currentValue * ownershipPercent / 100 : null;
        (fractional as any).my_position = {
          shares: myShares,
          ownership_percent: roundMetric(ownershipPercent),
          amount_invested: roundMetric(amountInvested),
          estimated_stake_value: roundMetric(estimatedValue),
          estimated_share_of_net_income: netIncome !== null && ownershipPercent !== null ? roundMetric(netIncome * ownershipPercent / 100) : null,
          estimated_unrealised_gain: estimatedValue !== null ? roundMetric(estimatedValue - amountInvested) : null,
          disclaimer: 'Estimates only; these figures are not payouts or guaranteed returns.',
        };
      }
    }

    return {
      property_id: propertyId,
      currency,
      period: { from: from.toISOString().slice(0, 10), to: to.toISOString().slice(0, 10), days: periodDays },
      income: {
        rental_income: hasIncome ? roundMetric(rentalIncome) : null,
        shortlet_income: hasIncome ? roundMetric(shortletIncome) : null,
        total_income: hasIncome ? roundMetric(totalIncome) : null,
      },
      expenses: hasExpenseData ? roundMetric(expenses) : null,
      net_income: netIncome === null ? null : roundMetric(netIncome),
      current_value: currentValue === null ? null : roundMetric(currentValue),
      value_source: valueSource,
      gross_yield_percent: roundMetric(grossYield),
      net_yield_percent: roundMetric(netYield),
      occupancy_rate_percent: roundMetric(occupancyRate),
      appreciation,
      total_return_percent: totalReturn,
      fractional_investment: fractional,
      data_quality: [...new Set(dataQuality)],
    };
  }
}