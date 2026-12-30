import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { CacheModule } from '@nestjs/cache-manager';
import { APP_GUARD } from '@nestjs/core';
import { WinstonModule } from 'nest-winston';
import * as winston from 'winston';
import { createKeyv } from '@keyv/redis';

import configuration from './config/configuration';
import { validationSchema } from './config/validation.schema';

import { PrismaModule } from './prisma/prisma.module';
import { MailModule } from './mail/mail.module';
import { SmsModule } from './sms/sms.module';
import { HealthModule } from './health/health.module';
import { AuthModule } from './auth/auth.module';
import { UserModule } from './user/user.module';
import { PropertyModule } from './property/property.module';
import { MapsModule } from './maps/maps.module';
import { InspectionsModule } from './inspections/inspections.module';
import { AdminModule } from './admin/admin.module';
import { UploadModule } from './upload/upload.module';
import { PaymentModule } from './payment/payment.module';
import { TransactionModule } from './transaction/transaction.module';
import { FavoriteModule } from './favorite/favorite.module';
import { PlanModule } from './plan/plan.module';
import { SubscriptionModule } from './subscription/subscription.module';
import { SupportModule } from './support/support.module';
import { ReviewModule } from './review/review.module';
import { ViewingModule } from './viewing/viewing.module';
import { NotificationModule } from './notification/notification.module';
import { VerificationModule } from './verification/verification.module';
import { EscrowModule } from './escrow/escrow.module';
import { NewsletterModule } from './newsletter/newsletter.module';
import { BookingModule } from './booking/booking.module';
import { InvestmentModule } from './investment/investment.module';
import { DocumentVaultModule } from './document-vault/document-vault.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { PayoutModule } from './payout/payout.module';
import { AiModule } from './ai/ai.module';
import { PropertyInvestmentModule } from './property-investment/property-investment.module';
import { MarketAnalyticsModule } from './market-analytics/market-analytics.module';
import { GovernanceModule } from './governance/governance.module';
import { SessionModule } from './session/session.module';
import { SecurityActivityModule } from './security-activity/security-activity.module';



import { AppController } from './app.controller';
import { AppService } from './app.service';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env.test', '.env'],
      load: [configuration],
      validationSchema,
    }),

    WinstonModule.forRoot({
      transports: [
        new winston.transports.Console({
          format: winston.format.combine(
            winston.format.timestamp(),
            winston.format.colorize(),
            winston.format.printf(({ timestamp, level, message }) => {
              return `[${timestamp}] ${level}: ${message}`;
            }),
          ),
        }),

        new winston.transports.File({
          filename: process.env.VERCEL ? '/tmp/logs/error.log' : 'logs/error.log',
          level: 'error',
          format: winston.format.combine(
            winston.format.timestamp(),
            winston.format.json(),
          ),
        }),

        new winston.transports.File({
          filename: process.env.VERCEL ? '/tmp/logs/combined.log' : 'logs/combined.log',
          format: winston.format.combine(
            winston.format.timestamp(),
            winston.format.json(),
          ),
        }),
      ],
    }),

    CacheModule.registerAsync({
      isGlobal: true,
      imports: [ConfigModule],
      useFactory: (config: ConfigService) => {
        // Prefer a full connection string (REDIS_URL) — this is what
        // hosted providers like Upstash/Redis Cloud give you, and it's
        // the only way to carry a password and TLS (rediss://). Falling
        // back to host:port with no auth only makes sense for a local
        // Redis with no password, e.g. during development.
        const redisUrl =
          config.get<string>('redis.url') ||
          `redis://${config.get<string>('redis.host', 'localhost')}:${config.get<number>('redis.port', 6379)}`;

        return {
          stores: [createKeyv(redisUrl)],
          ttl: 600_000,
        };
      },
      inject: [ConfigService],
    }),

    // Global rate limits (per IP). Bucket names are referenced by
    // @Throttle() overrides (e.g. ai.controller.ts) - keep them.
    // Override with THROTTLE_SHORT_LIMIT / THROTTLE_MEDIUM_LIMIT /
    // THROTTLE_LONG_LIMIT in .env if needed.
    ThrottlerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const isProd = config.get<string>('NODE_ENV') === 'production';
        const num = (key: string, fallback: number) =>
          Number(config.get<string>(key)) || fallback;

        return [
          { name: 'short', ttl: 1000, limit: num('THROTTLE_SHORT_LIMIT', isProd ? 20 : 100) },
          { name: 'medium', ttl: 10000, limit: num('THROTTLE_MEDIUM_LIMIT', isProd ? 100 : 500) },
          { name: 'long', ttl: 60000, limit: num('THROTTLE_LONG_LIMIT', isProd ? 300 : 2000) },
        ];
      },
    }),

    PrismaModule,
    MailModule,
    SmsModule,
    HealthModule,

    AuthModule,
    UserModule,
    PropertyModule,
    MapsModule,
    InspectionsModule,
    PaymentModule,
    TransactionModule,
    FavoriteModule,
    PlanModule,
    SubscriptionModule,
    SupportModule,
    AdminModule,
    UploadModule,
    ReviewModule,
    ViewingModule,
    NotificationModule,
    VerificationModule,
    EscrowModule,
    NewsletterModule,
    BookingModule,
    InvestmentModule,
    DocumentVaultModule,
    DashboardModule,
    PayoutModule,
    AiModule,
    PropertyInvestmentModule,
    MarketAnalyticsModule,
    GovernanceModule,
    SessionModule,
    SecurityActivityModule,
  ],

  controllers: [AppController],

  providers: [
    AppService,
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}