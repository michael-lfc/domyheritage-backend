import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { ResponseInterceptor } from './common/interceptors/response.interceptor';
import { setupSwagger } from './docs/swagger';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  const trustProxy =
    process.env.TRUST_PROXY ?? (process.env.NODE_ENV === 'production' ? '1' : '');
  if (trustProxy) {
    app.set(
      'trust proxy',
      /^\d+$/.test(trustProxy) ? Number(trustProxy) : trustProxy,
    );
  }

  // Global prefix
  app.setGlobalPrefix('api/v1');

  // Security headers (X-Frame-Options, Strict-Transport-Security, etc.)
  // Swagger UI files are loaded from the jsDelivr CDN (see docs/swagger.ts)
  // because Vercel serverless cannot serve swagger-ui's static assets.
  // The relaxed script-src below only allows that one CDN.
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          ...helmet.contentSecurityPolicy.getDefaultDirectives(),
          'script-src': ["'self'", "'unsafe-inline'", 'https://cdn.jsdelivr.net'],
          'style-src': ["'self'", 'https:', "'unsafe-inline'"],
          'img-src': ["'self'", 'data:', 'https://cdn.jsdelivr.net'],
        },
      },
    }),
  );

  // CORS — restrict to known frontend origins in production.
  // Set CORS_ORIGINS as a comma-separated list, e.g.
  // CORS_ORIGINS="https://domyheritage.com,https://app.domyheritage.com"
  const corsOrigins = process.env.CORS_ORIGINS?.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  if (process.env.NODE_ENV === 'production' && !corsOrigins?.length) {
    throw new Error('CORS_ORIGINS must be configured in production');
  }

  app.enableCors({
    // Local development remains convenient; production fails closed when the
    // frontend allow-list is missing.
    origin: corsOrigins?.length ? corsOrigins : '*',
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'x-admin-registration-secret',
    ],
  });

  // Global validation pipe — sanitizes all inputs (Month 1 requirement)
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,           // strips unknown fields
      forbidNonWhitelisted: true, // throws error on unknown fields
      transform: true,           // auto-transforms types
    }),
  );

  // Global exception filter
  app.useGlobalFilters(new HttpExceptionFilter());

  // Global response interceptor
  app.useGlobalInterceptors(new ResponseInterceptor());

  // Swagger docs — on by default, but disabled in production unless
  // explicitly opted into with ENABLE_SWAGGER=true (e.g. for a staging
  // env that's still labeled NODE_ENV=production).
  const swaggerEnabled =
    process.env.NODE_ENV !== 'production' ||
    process.env.ENABLE_SWAGGER === 'true';

  if (swaggerEnabled) {
    setupSwagger(app);
  }

  const port = process.env.PORT || 3000;
  await app.listen(port, '0.0.0.0');  // ← FIXED: Listen on all network interfaces

  console.log(`🚀 Domyheritage API running on: http://localhost:${port}/api/v1`);
  if (swaggerEnabled) {
    console.log(`📚 Swagger docs: http://localhost:${port}/api/docs`);
  }
}

bootstrap();