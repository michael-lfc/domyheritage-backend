import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface ForeignIdentityRoute {
  country_code: string;
  identity_type: string;
  path: string;
  method?: 'GET' | 'POST';
  number_field?: string;
  date_of_birth_field?: string;
  extra_fields?: Record<string, string>;
}

interface ForeignIdentityRegistryConfig {
  version: 1;
  routes: ForeignIdentityRoute[];
}

@Injectable()
export class ForeignIdentityRegistry {
  private readonly logger = new Logger(ForeignIdentityRegistry.name);
  private readonly routes = new Map<string, ForeignIdentityRoute>();

  constructor(config: ConfigService) {
    const raw = config.get<string>('DOJAH_FOREIGN_IDENTITY_REGISTRY_JSON');
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw) as ForeignIdentityRoute[] | ForeignIdentityRegistryConfig;
      const entries = Array.isArray(parsed)
        ? parsed
        : parsed?.version === 1 && Array.isArray(parsed.routes)
          ? parsed.routes
          : (() => { throw new Error('registry must be a version 1 object with a routes array'); })();
      for (const entry of entries) {
        this.validate(entry);
        const key = this.key(entry.country_code, entry.identity_type);
        this.routes.set(key, {
          ...entry,
          country_code: entry.country_code.toUpperCase(),
          method: entry.method || 'GET',
          number_field: entry.number_field || 'id_number',
        });
      }
    } catch (error) {
      this.logger.error(`Invalid DOJAH_FOREIGN_IDENTITY_REGISTRY_JSON: ${error instanceof Error ? error.message : 'invalid JSON'}`);
      throw new Error('Invalid foreign identity verification registry configuration');
    }
  }

  find(countryCode: string, identityType: string): ForeignIdentityRoute | undefined {
    return this.routes.get(this.key(countryCode, identityType));
  }

  supported(): Array<Pick<ForeignIdentityRoute, 'country_code' | 'identity_type'>> {
    return [...this.routes.values()].map(({ country_code, identity_type }) => ({ country_code, identity_type }));
  }

  private key(countryCode: string, identityType: string): string {
    return `${countryCode.trim().toUpperCase()}:${identityType.trim().toLowerCase()}`;
  }

  private validate(entry: ForeignIdentityRoute): void {
    if (!entry || !/^[A-Za-z]{2,3}$/.test(entry.country_code) || !entry.identity_type || !entry.path) {
      throw new BadRequestException('Each foreign identity route requires country_code, identity_type and path');
    }
    if (!entry.path.startsWith('/api/')) throw new BadRequestException('Foreign Dojah routes must be relative /api/ paths');
    if (entry.path.includes('://') || entry.path.includes('..') || /[?#\s\\]/.test(entry.path)) throw new BadRequestException('Invalid foreign Dojah route path');
    if (entry.method && !['GET', 'POST'].includes(entry.method)) throw new BadRequestException('Foreign Dojah method must be GET or POST');
  }
}