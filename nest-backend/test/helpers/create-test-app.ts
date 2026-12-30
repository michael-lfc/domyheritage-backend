import { INestApplication, UnauthorizedException, ValidationPipe } from '@nestjs/common';
import { Test, TestingModuleBuilder } from '@nestjs/testing';
import { JwtGuard } from '../../src/common/guards/jwt.guard';
import { RolesGuard } from '../../src/common/guards/roles.guard';
import { HttpExceptionFilter } from '../../src/common/filters/http-exception.filter';
import { ResponseInterceptor } from '../../src/common/interceptors/response.interceptor';

/** Headers a test sends to act as a given user. */
export const asUser = (id = 'user-1', role = 'user') => ({
  Authorization: 'Bearer test-token',
  'x-test-user-id': id,
  'x-test-role': role,
});

/**
 * Stands in for the real JWT guard: any request with an Authorization header is
 * "logged in" as the user named in x-test-user-id; without one it gets the same
 * 401 a real expired/missing token would.
 */
export const fakeJwtGuard = {
  canActivate: (context: any) => {
    const request = context.switchToHttp().getRequest();
    if (!request.headers.authorization) throw new UnauthorizedException('Unauthorized');
    request.user = {
      id: request.headers['x-test-user-id'] ?? 'user-1',
      role: request.headers['x-test-role'] ?? 'user',
    };
    return true;
  },
};

/**
 * Builds the app the way main.ts does (global prefix, strict validation, the
 * real error filter and response envelope), so these tests see exactly the
 * JSON a frontend would receive.
 */
export async function createTestApp(builder: TestingModuleBuilder): Promise<INestApplication> {
  const moduleFixture = await builder
    .overrideGuard(JwtGuard)
    .useValue(fakeJwtGuard)
    .overrideGuard(RolesGuard)
    .useValue({ canActivate: () => true })
    .compile();

  const app = moduleFixture.createNestApplication();
  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  app.useGlobalFilters(new HttpExceptionFilter());
  app.useGlobalInterceptors(new ResponseInterceptor());
  await app.init();
  return app;
}

export { Test };