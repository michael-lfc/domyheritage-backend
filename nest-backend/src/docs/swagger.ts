import { INestApplication } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';

export function setupSwagger(app: INestApplication): void {
  // Swagger UI's HTML references these assets using relative URLs. On Vercel,
  // those files may not be available from swagger-ui-express/node_modules.
  // Redirect only the known Swagger UI assets to the matching CDN files.
  // Register this middleware before SwaggerModule.setup() so it handles the
  // asset requests before Nest's 404 exception handler sees them.
  const swaggerCdnBase =
    'https://cdn.jsdelivr.net/npm/swagger-ui-dist@5';
  const swaggerAssets: Record<string, string> = {
    'swagger-ui.css': 'swagger-ui.css',
    'swagger-ui-bundle.js': 'swagger-ui-bundle.js',
    'swagger-ui-standalone-preset.js': 'swagger-ui-standalone-preset.js',
    'favicon-16x16.png': 'favicon-16x16.png',
    'favicon-32x32.png': 'favicon-32x32.png',
  };

  app.use(
    '/api/docs',
    (req: Request, res: Response, next: NextFunction): void => {
      const assetName = req.path.split('/').pop() ?? '';
      const cdnAsset = swaggerAssets[assetName];

      if (!cdnAsset) {
        next();
        return;
      }

      res.redirect(302, `${swaggerCdnBase}/${cdnAsset}`);
    },
  );

  const config = new DocumentBuilder()
    .setTitle('Domyheritage API')
    .setDescription(
      'Domyheritage PropTech Platform — REST API Documentation. ' +
      'All protected routes require a Bearer JWT token.',
    )
    .setVersion('1.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        name: 'Authorization',
        in: 'header',
      },
      'access-token',
    )
    .addTag('Auth', 'Registration, login, OTP verification, password reset')
    .addTag('User', 'User profile management')
    .addTag('Property', 'Property listings CRUD')
    .addTag(
      'Inspections',
      'Virtual property inspections: request, assign, check in with GPS, upload photo/drone/360 media, submit and review reports',
    )
    .addTag(
      'Maps',
      'Routes, commute times and distance matrices from approved properties (Google Routes API)',
    )
    .addTag('Payment', 'Paystack payment initialization')
    .addTag('Transaction', 'Transaction history and stats')
    .addTag('Favorite', 'Save and manage favorite properties')
    .addTag('Plan', 'Subscription plan management')
    .addTag('Subscription', 'User subscription management')
    .addTag('Support', 'Support ticket management')
    .addTag('Admin', 'Admin operations')
    .addTag('Upload', 'File upload to Cloudinary')
    .addTag('Review', 'Property reviews and ratings')
    .addTag('Viewing', 'Property viewing schedules')
    .addTag('Notification', 'User notifications')
    .addTag('Verification', 'KYC and document verification')
    .addTag('Document Vault', 'Property documents, QR codes and verification')
    .addTag('Escrow', 'Escrow management')
    .addTag('Newsletter', 'Newsletter subscriptions')
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document, {
    // Keep the standard Swagger UI HTML. Its relative asset requests are
    // redirected to jsDelivr by the middleware above, avoiding duplicate
    // script injection and Vercel's missing node_modules static files.
    swaggerOptions: {
      persistAuthorization: true,
    },
  });
}