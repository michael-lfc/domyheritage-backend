import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { timingSafeEqual } from 'crypto';

/**
 * Protects scheduler-only endpoints (Vercel Cron, GitHub Actions, cron-job.org…).
 *
 * Accepts the shared secret as either `Authorization: Bearer <CRON_SECRET>`
 * (what Vercel Cron sends automatically) or `x-cron-secret: <CRON_SECRET>`.
 * Fails closed: if CRON_SECRET is not configured the endpoint is unusable.
 */
@Injectable()
export class CronSecretGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const secret = this.config.get<string>('CRON_SECRET');
    if (!secret) {
      throw new UnauthorizedException('Cron endpoint is not configured');
    }

    const request = context.switchToHttp().getRequest();
    const custom = request.headers['x-cron-secret'];
    const authorization = request.headers['authorization'];

    const provided =
      typeof custom === 'string'
        ? custom
        : typeof authorization === 'string' && authorization.startsWith('Bearer ')
          ? authorization.slice('Bearer '.length)
          : '';

    const a = Buffer.from(provided);
    const b = Buffer.from(secret);
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      throw new UnauthorizedException('Invalid cron secret');
    }
    return true;
  }
}