import {
  ExecutionContext,
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test, TestingModule } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import request from 'supertest';

import { AiController } from '../src/ai/ai.controller';
import { AiService } from '../src/ai/ai.service';
import { JwtGuard } from '../src/common/guards/jwt.guard';
import { ResponseInterceptor } from '../src/common/interceptors/response.interceptor';

describe('AI Assistant throttling (e2e)', () => {
  let app: INestApplication;
  const assistant = jest.fn().mockResolvedValue('Grounded test response');

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [
        ThrottlerModule.forRoot([
          { name: 'short', ttl: 2000, limit: 1 },
          { name: 'long', ttl: 60000, limit: 15 },
        ]),
      ],
      controllers: [AiController],
      providers: [
        { provide: AiService, useValue: { assistant } },
        { provide: APP_GUARD, useClass: ThrottlerGuard },
      ],
    })
      .overrideGuard(JwtGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          context.switchToHttp().getRequest().user = { id: 'user-123' };
          return true;
        },
      })
      .compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.useGlobalInterceptors(new ResponseInterceptor());
    await app.init();
  }, 60000);

  afterAll(async () => {
    await app.close();
  });

  it('returns 429 when the same client sends two requests within two seconds', async () => {
    const server = app.getHttpServer();

    await request(server)
      .post('/api/v1/ai/assistant')
      .set('Authorization', 'Bearer test-token')
      .send({ prompt: 'What is a mortgage?' })
      .expect(201);

    await request(server)
      .post('/api/v1/ai/assistant')
      .set('Authorization', 'Bearer test-token')
      .send({ prompt: 'What is a mortgage?' })
      .expect(429);

    expect(assistant).toHaveBeenCalledTimes(1);
  });
});
