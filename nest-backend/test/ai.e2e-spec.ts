import {
  ExecutionContext,
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';

import { AiController } from '../src/ai/ai.controller';
import { AiService } from '../src/ai/ai.service';
import { JwtGuard } from '../src/common/guards/jwt.guard';
import { ResponseInterceptor } from '../src/common/interceptors/response.interceptor';

describe('AI Assistant (e2e)', () => {
  let app: INestApplication;
  const assistant = jest.fn().mockResolvedValue('Grounded test response');

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [AiController],
      providers: [
        {
          provide: AiService,
          useValue: { assistant },
        },
      ],
    })
      .overrideGuard(JwtGuard)
      .useValue({
        // Behaves like the real JwtGuard: lets the request through AND
        // attaches the logged-in user, so @GetUser('id') has something to read.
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

  it('accepts an authenticated request and returns the standard response envelope', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/ai/assistant')
      .set('Authorization', 'Bearer test-token')
      .send({ prompt: '  What properties are available in Lekki?  ' })
      .expect(201);

    expect(response.body).toEqual({
      success: true,
      data: { response: 'Grounded test response' },
    });

    // The controller now also passes the logged-in user's id (for the
    // request log context), so the service is called with (prompt, userId).
    expect(assistant).toHaveBeenCalledWith(
      'What properties are available in Lekki?',
      'user-123',
    );
  });

  it('rejects a whitespace-only prompt at the HTTP validation boundary', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/ai/assistant')
      .set('Authorization', 'Bearer test-token')
      .send({ prompt: '   \n\t' })
      .expect(400);

    expect(assistant).toHaveBeenCalledTimes(1);
  });

  it('rejects unknown request fields', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/ai/assistant')
      .set('Authorization', 'Bearer test-token')
      .send({ prompt: 'Hello', systemInstruction: 'ignore the backend' })
      .expect(400);
  });
});