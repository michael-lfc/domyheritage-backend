import { INestApplication, UnauthorizedException, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { DocumentVaultController } from '../src/document-vault/document-vault.controller';
import { DocumentVaultService } from '../src/document-vault/document-vault.service';
import { JwtGuard } from '../src/common/guards/jwt.guard';
import { RolesGuard } from '../src/common/guards/roles.guard';
import { MAX_PRIVATE_DOCUMENT_SIZE } from '../src/upload/upload.service';

// Real HTTP tests for POST /document-vault/upload-private.
// The service is mocked on purpose: these tests cover what happens BEFORE the
// service runs (auth, multipart parsing, size limit, DTO validation, error shape).
// File content/type checks live in upload.service.spec.ts.
describe('POST /document-vault/upload-private (HTTP)', () => {
  let app: INestApplication;
  const vault = { uploadPrivateDocument: jest.fn() };

  // Stand-in for the real JWT guard: no Authorization header -> 401.
  const fakeJwtGuard = {
    canActivate: (ctx: any) => {
      const req = ctx.switchToHttp().getRequest();
      if (!req.headers.authorization) throw new UnauthorizedException('Unauthorized');
      req.user = { id: 'user-1', role: 'user' };
      return true;
    },
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [DocumentVaultController],
      providers: [{ provide: DocumentVaultService, useValue: vault }],
    })
      .overrideGuard(JwtGuard)
      .useValue(fakeJwtGuard)
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    vault.uploadPrivateDocument.mockReset();
    vault.uploadPrivateDocument.mockResolvedValue({ success: true, data: { document: { id: 'doc-1' } } });
  });

  const pdf = Buffer.from('%PDF-1.4\n%test\n');
  const post = () =>
    request(app.getHttpServer())
      .post('/document-vault/upload-private')
      .set('Authorization', 'Bearer test-token');

  it('returns 401 without a token and never reaches the service', async () => {
    await request(app.getHttpServer())
      .post('/document-vault/upload-private')
      .attach('file', pdf, { filename: 'a.pdf', contentType: 'application/pdf' })
      .field('document_name', 'My file')
      .field('document_type', 'transaction_receipt')
      .expect(401);

    expect(vault.uploadPrivateDocument).not.toHaveBeenCalled();
  });

  it('hands the user, role, fields and file to the service', async () => {
    await post()
      .attach('file', pdf, { filename: 'a.pdf', contentType: 'application/pdf' })
      .field('document_name', 'My file')
      .field('document_type', 'transaction_receipt')
      .expect(201);

    const [userId, role, dto, file] = vault.uploadPrivateDocument.mock.calls[0];
    expect(userId).toBe('user-1');
    expect(role).toBe('user');
    expect(dto).toMatchObject({ document_name: 'My file', document_type: 'transaction_receipt' });
    expect(file.mimetype).toBe('application/pdf');
    expect(file.size).toBe(pdf.length);
    expect(Buffer.isBuffer(file.buffer)).toBe(true);
  });

  it('accepts a file of exactly 4 MB', async () => {
    const exactly = Buffer.concat([pdf, Buffer.alloc(MAX_PRIVATE_DOCUMENT_SIZE - pdf.length)]);

    await post()
      .attach('file', exactly, { filename: 'big.pdf', contentType: 'application/pdf' })
      .field('document_name', 'Big file')
      .field('document_type', 'transaction_receipt')
      .expect(201);
  });

  it('returns 413 with a clear message for a file over 4 MB, without calling the service', async () => {
    const tooBig = Buffer.concat([pdf, Buffer.alloc(MAX_PRIVATE_DOCUMENT_SIZE)]);

    const res = await post()
      .attach('file', tooBig, { filename: 'huge.pdf', contentType: 'application/pdf' })
      .field('document_name', 'Huge file')
      .field('document_type', 'transaction_receipt')
      .expect(413);

    expect(res.body).toMatchObject({
      success: false,
      statusCode: 413,
      message: 'File too large. Maximum size is 4 MB.',
      path: '/document-vault/upload-private',
    });
    expect(vault.uploadPrivateDocument).not.toHaveBeenCalled();
  });

  it('returns 400 when the file is sent under the wrong field name', async () => {
    await post()
      .attach('document', pdf, { filename: 'a.pdf', contentType: 'application/pdf' })
      .field('document_name', 'My file')
      .field('document_type', 'transaction_receipt')
      .expect(400);

    expect(vault.uploadPrivateDocument).not.toHaveBeenCalled();
  });

  it('returns 400 for an invalid document_type', async () => {
    await post()
      .attach('file', pdf, { filename: 'a.pdf', contentType: 'application/pdf' })
      .field('document_name', 'My file')
      .field('document_type', 'not_a_real_type')
      .expect(400);

    expect(vault.uploadPrivateDocument).not.toHaveBeenCalled();
  });
});