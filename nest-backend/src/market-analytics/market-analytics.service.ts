import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { YieldHeatmapQueryDto } from './dto/yield-heatmap-query.dto';

type NumericProperty = {
  id: string;
  city: string;
  state: string;
  country: string;
  country_code: string;
  latitude: number | null;
  longitude: number | null;
  price: unknown;
  shortlet_price_per_night: unknown;
  currency: string;
  property_category: string;
  property_valuations: Array<{ value: unknown; currency: string; valued_on: Date }>;
  property_income: Array<{ amount: unknown; currency: string; received_on: Date }>;
  property_expenses: Array<{ amount: unknown; currency: string; incurred_on: Date }>;
};

type Aggregate = {
  country: string;
  countryCode: string;
  state: string;
  city: string;
  currency: string;
  propertyCategory: string;
  properties: NumericProperty[];
  latitudes: number[];
  longitudes: number[];
};

const DAY_MS = 86_400_000;

function utcDay(value: Date | string): Date {
  const date = value instanceof Date ? value : new Date(`${value}T00:00:00.000Z`);
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

function median(values: number[]): number | null {
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (!sorted.length) return null;
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function round(value: number | null, places = 2): number | null {
  if (value === null || !Number.isFinite(value)) return null;
  const factor = 10 ** places;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function keyPart(value: string | null | undefined): string {
  return (value ?? '').trim().toLocaleLowerCase();
}

@Injectable()
export class MarketAnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  private date(value: string, field: string): Date {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      throw new BadRequestException(`${field} must use YYYY-MM-DD format`);
    }
    const date = utcDay(value);
    if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
      throw new BadRequestException(`${field} must be a valid date`);
    }
    return date;
  }

  async getYieldHeatmap(query: YieldHeatmapQueryDto) {
    const to = query.to ? this.date(query.to, 'to') : utcDay(new Date());
    const defaultFrom = new Date(Date.UTC(to.getUTCFullYear() - 1, to.getUTCMonth(), to.getUTCDate()));
    const from = query.from ? this.date(query.from, 'from') : defaultFrom;
    if (from > to) throw new BadRequestException('from must be on or before to');
    const periodDays = Math.floor((to.getTime() - from.getTime()) / DAY_MS) + 1;
    if (periodDays > 1827) throw new BadRequestException('Date range cannot exceed five years');
    const years = periodDays / 365.25;
    const minSampleSize = query.minSampleSize ?? 3;

    const properties = await this.prisma.property.findMany({
      where: {
        status: 'approved',
        ...(query.countryCode ? { country_code: query.countryCode } : {}),
        ...(query.state ? { state: { equals: query.state, mode: 'insensitive' as const } } : {}),
        ...(query.city ? { city: { equals: query.city, mode: 'insensitive' as const } } : {}),
        ...(query.propertyCategory ? { property_category: query.propertyCategory as never } : {}),
        ...(query.currency ? { currency: query.currency } : {}),
      },
      select: {
        id: true,
        city: true,
        state: true,
        country: true,
        country_code: true,
        latitude: true,
        longitude: true,
        price: true,
        shortlet_price_per_night: true,
        currency: true,
        property_category: true,
        property_valuations: {
          where: { valued_on: { lte: to } },
          orderBy: [{ valued_on: 'desc' }, { created_at: 'desc' }],
          select: { value: true, currency: true, valued_on: true },
        },
        property_income: {
          where: { received_on: { gte: from, lte: to } },
          select: { amount: true, currency: true, received_on: true },
        },
        property_expenses: {
          where: { incurred_on: { gte: from, lte: to } },
          select: { amount: true, currency: true, incurred_on: true },
        },
      },
    }) as unknown as NumericProperty[];

    const groups = new Map<string, Aggregate>();
    for (const property of properties) {
      const city = property.city?.trim() || 'Unknown city';
      const state = property.state?.trim() || 'Unknown state';
      const country = property.country?.trim() || 'Unknown country';
      const currency = (property.currency || 'NGN').toUpperCase();
      const category = String(property.property_category);
      // Currency and listing category are part of the key to avoid mixing incomparable values.
      const key = [keyPart(property.country_code), keyPart(state), keyPart(city), currency, category].join('|');
      let group = groups.get(key);
      if (!group) {
        group = {
          country,
          countryCode: property.country_code,
          state,
          city,
          currency,
          propertyCategory: category,
          properties: [],
          latitudes: [],
          longitudes: [],
        };
        groups.set(key, group);
      }
      group.properties.push(property);
      if (typeof property.latitude === 'number' && Number.isFinite(property.latitude) &&
          typeof property.longitude === 'number' && Number.isFinite(property.longitude)) {
        group.latitudes.push(property.latitude);
        group.longitudes.push(property.longitude);
      }
    }

    let suppressedAreaCount = 0;
    const areas = [...groups.values()].flatMap((group) => {
      if (group.properties.length < minSampleSize) {
        suppressedAreaCount++;
        return [];
      }

      const askingPrices = group.properties
        .map((p) => Number(group.propertyCategory === 'shortlet' ? p.shortlet_price_per_night : p.price))
        .filter((n) => Number.isFinite(n) && n > 0);
      const valuations: number[] = [];
      const grossYields: number[] = [];
      const netYields: number[] = [];
      let propertiesWithIncome = 0;
      let propertiesWithExpenseData = 0;
      let propertiesWithValuation = 0;
      let currencyMismatchRecords = 0;

      for (const property of group.properties) {
        const currency = (property.currency || 'NGN').toUpperCase();
        const valuation = property.property_valuations.find((row) => row.currency.toUpperCase() === currency);
        const valuationValue = valuation ? Number(valuation.value) : null;
        if (valuationValue !== null && Number.isFinite(valuationValue) && valuationValue > 0) {
          valuations.push(valuationValue);
          propertiesWithValuation++;
        }

        const incomeRows = property.property_income.filter((row) => {
          if (row.currency.toUpperCase() !== currency) { currencyMismatchRecords++; return false; }
          return true;
        });
        const expenseRows = property.property_expenses.filter((row) => {
          if (row.currency.toUpperCase() !== currency) { currencyMismatchRecords++; return false; }
          return true;
        });
        const income = incomeRows.reduce((sum, row) => sum + Number(row.amount), 0);
        const expenses = expenseRows.reduce((sum, row) => sum + Number(row.amount), 0);
        if (incomeRows.length) propertiesWithIncome++;
        if (expenseRows.length) propertiesWithExpenseData++;
        if (valuationValue && valuationValue > 0 && incomeRows.length) {
          const grossYield = (income / years / valuationValue) * 100;
          if (Number.isFinite(grossYield)) grossYields.push(grossYield);
          if (expenseRows.length) {
            const netYield = ((income - expenses) / years / valuationValue) * 100;
            if (Number.isFinite(netYield)) netYields.push(netYield);
          }
        }
      }

      const coordsCount = Math.min(group.latitudes.length, group.longitudes.length);
      const hasCoordinates = coordsCount > 0;
      return [{
        area: { country: group.country, countryCode: group.countryCode, state: group.state, city: group.city },
        currency: group.currency,
        propertyCategory: group.propertyCategory,
        propertyCount: group.properties.length,
        geocodedPropertyCount: coordsCount,
        coordinates: hasCoordinates ? {
          latitude: round(group.latitudes.reduce((sum, value) => sum + value, 0) / coordsCount, 6),
          longitude: round(group.longitudes.reduce((sum, value) => sum + value, 0) / coordsCount, 6),
        } : null,
        askingPrice: {
          median: round(median(askingPrices)),
          sampleSize: askingPrices.length,
          basis: group.propertyCategory === 'shortlet'
            ? 'approved_listing_shortlet_price_per_night'
            : 'approved_listing_asking_prices',
        },
        recordedValuation: {
          median: round(median(valuations)),
          sampleSize: valuations.length,
          basis: 'latest_recorded_valuation_on_or_before_period_end',
        },
        rentalYield: {
          medianGrossAnnualPercent: round(median(grossYields)),
          medianNetAnnualPercent: round(median(netYields)),
          grossSampleSize: grossYields.length,
          netSampleSize: netYields.length,
          incomeSampleSize: propertiesWithIncome,
          expenseSampleSize: propertiesWithExpenseData,
          valuationSampleSize: propertiesWithValuation,
          annualizedFromPeriod: { from: from.toISOString().slice(0, 10), to: to.toISOString().slice(0, 10) },
        },
        dataQuality: {
          currencyMismatchRecordsExcluded: currencyMismatchRecords,
          askingPriceIsNotSalePrice: true,
          valuationsAreRecordedNotIndependentlyVerified: true,
          yieldIsNullWhenRequiredRecordsAreMissing: true,
        },
      }];
    });

    areas.sort((a, b) => a.area.countryCode.localeCompare(b.area.countryCode)
      || a.area.state.localeCompare(b.area.state)
      || a.area.city.localeCompare(b.area.city)
      || a.currency.localeCompare(b.currency)
      || a.propertyCategory.localeCompare(b.propertyCategory));

    return {
      data: areas,
      meta: {
        from: from.toISOString().slice(0, 10),
        to: to.toISOString().slice(0, 10),
        periodDays,
        minSampleSize,
        areaCount: areas.length,
        suppressedAreaCount,
        currencyConversionApplied: false,
        source: 'approved_DomyHeritage_property_listings_and_recorded_investment_data',
        notes: [
          'Results describe available DomyHeritage records and are not a representative market-wide survey.',
          'Asking prices are not completed-sale prices.',
          'Yield values are annualized from recorded cash income and require a matching-currency recorded valuation; net yield additionally requires expense records.',
          'Areas below minSampleSize are omitted to reduce disclosure of sparse data.',
          'No currency conversion is applied.',
        ],
      },
    };
  }
}