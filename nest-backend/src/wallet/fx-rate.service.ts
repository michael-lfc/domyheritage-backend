import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';

/**
 * Looks up exchange rates for wallet currency exchange.
 *
 * Today the rates come from the WALLET_FX_RATES_JSON setting, for example
 * {"USD_NGN":1500} meaning 1 USD = 1500 NGN. The reverse pair is derived.
 * Think of this class as the "rate board" at a bureau de change: the rest
 * of the wallet only asks it "what is the rate?". To switch to a live
 * provider later, only getRate() has to change.
 */
@Injectable()
export class FxRateService {
  private readonly logger = new Logger(FxRateService.name);
  private cache: Record<string, number> | null = null;

  constructor(private readonly config: ConfigService) {}

  private loadRates(): Record<string, number> {
    if (this.cache) return this.cache;

    const raw = this.config.get<string>('wallet.fxRatesJson');
    const parsed: Record<string, number> = {};
    if (raw) {
      try {
        const json = JSON.parse(raw) as Record<string, unknown>;
        for (const [pair, value] of Object.entries(json)) {
          const rate = Number(value);
          if (/^[A-Z]{3}_[A-Z]{3}$/.test(pair) && Number.isFinite(rate) && rate > 0) {
            parsed[pair] = rate;
          } else {
            this.logger.warn(`Ignoring invalid WALLET_FX_RATES_JSON entry: ${pair}`);
          }
        }
      } catch {
        this.logger.error('WALLET_FX_RATES_JSON is not valid JSON; exchange is disabled');
      }
    }
    this.cache = parsed;
    return parsed;
  }

  /** Units of `to` you receive for 1 unit of `from`. */
  async getRate(from: string, to: string): Promise<Prisma.Decimal> {
    const rates = this.loadRates();
    const direct = rates[`${from}_${to}`];
    if (direct) return new Prisma.Decimal(direct);

    const inverse = rates[`${to}_${from}`];
    if (inverse) return new Prisma.Decimal(1).div(inverse);

    throw new ServiceUnavailableException(
      `Exchange rate for ${from} to ${to} is not available right now`,
    );
  }
}