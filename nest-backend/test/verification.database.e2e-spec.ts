import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../src/prisma/prisma.service';
import { VerificationController } from '../src/verification/verification.controller';
import { VerificationService } from '../src/verification/verification.service';
import { KycProviderService } from '../src/verification/kyc-provider.service';
import { UploadService } from '../src/upload/upload.service';
import { PdfRendererService } from '../src/verification/pdf-renderer.service';
import { JwtGuard } from '../src/common/guards/jwt.guard';
import { RolesGuard } from '../src/common/guards/roles.guard';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import { ResponseInterceptor } from '../src/common/interceptors/response.interceptor';
import { fakeJwtGuard, asUser } from './helpers/create-test-app';
import { DocumentTypeDto } from '../src/verification/dto/upload-document.dto';
import request from 'supertest';
import axios from 'axios';
import { randomUUID } from 'crypto';

// Nest application and Prisma initialization can exceed Jest's default 5-second timeout.
jest.setTimeout(120_000);

/**
 * These tests intentionally use a real PostgreSQL database and the real
 * VerificationService/controller. Only VOVE ID and private file storage are
 * mocked, so no paid provider calls or real customer documents are involved.
 *
 * Set KYC_E2E_DATABASE_URL to a dedicated, disposable PostgreSQL test database.
 * The suite refuses to run against DATABASE_URL alone to reduce the risk of
 * deleting data from a development/production database.
 */
const databaseUrl = process.env.KYC_E2E_DATABASE_URL;
const describeWithDatabase = databaseUrl ? describe : describe.skip;

if (databaseUrl) process.env.DATABASE_URL = databaseUrl;

describeWithDatabase('Verification database-backed E2E', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let userId = '';
  let email = '';

  const provider = {
    providerFor: jest.fn(() => 'vove'),
    providerName: 'vove',
    isEnabled: jest.fn((feature: string) => feature === 'liveness' || feature === 'faceMatch'),
    livenessMode: jest.fn(() => 'sdk'),
    documentCaptureEnabled: jest.fn(() => true),
    documentAutoPass: jest.fn(() => false),
    sdkConfig: jest.fn(() => ({ public_key: 'test-public-key', public_merchant_key: 'test-public-key', environment: 'Sandbox', sandbox: true, liveness: 'sdk', document_capture: true })),
    createDocumentCaptureSession: jest.fn(),
    createLivenessSession: jest.fn(),
    getLivenessResult: jest.fn(),
    getIdentityRecord: jest.fn(),
    fetchProviderImage: jest.fn(),
    compareFaceToDocument: jest.fn(),
  };

  const upload = {
    uploadPrivateDocument: jest.fn().mockResolvedValue({
      storage_object_id: 'test/kyc/captured-document',
      storage_format: 'jpg',
      storage_resource_type: 'image',
      mime_type: 'image/jpeg',
      file_size: 3,
    }),
    deletePrivateFile: jest.fn(),
    createTemporaryDownloadUrl: jest.fn().mockResolvedValue('https://storage.example.test/private-document.jpg'),
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [VerificationController],
      providers: [
        PrismaService,
        VerificationService,
        { provide: ConfigService, useValue: { get: (key: string) => key === 'KYC_HASH_SECRET' ? 'test-kyc-hash-secret-at-least-32-characters' : undefined } },
        { provide: KycProviderService, useValue: provider },
        { provide: UploadService, useValue: upload },
        { provide: PdfRendererService, useValue: {} },
      ],
    })
      .overrideGuard(JwtGuard).useValue(fakeJwtGuard)
      .overrideGuard(RolesGuard).useValue({ canActivate: () => true })
      .compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    app.useGlobalFilters(new HttpExceptionFilter());
    app.useGlobalInterceptors(new ResponseInterceptor());
    await app.init();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    jest.clearAllMocks();
    email = `kyc-e2e-${randomUUID()}@example.test`;
    const user = await prisma.user.create({
      data: {
        first_name: 'Test',
        last_name: 'User',
        email,
        password_hash: 'not-a-real-password-hash',
        status: 'active',
      },
      select: { id: true },
    });
    userId = user.id;
  });

  afterEach(async () => {
    if (userId) await prisma.user.deleteMany({ where: { id: userId } });
  });

  afterAll(async () => {
    await app?.close();
  });

  const auth = () => asUser(userId);
  const payload = (response: any) => response.body?.data ?? response.body;

  async function createPendingIdentityDocument() {
    return prisma.verificationDocument.create({
      data: {
        user_id: userId,
        document_type: DocumentTypeDto.international_passport,
        document_purpose: 'primary_identity',
        status: 'pending',
        storage_object_id: 'test/kyc/identity-document',
        storage_format: 'jpg',
        storage_resource_type: 'image',
        mime_type: 'image/jpeg',
        file_size: 3,
      },
    });
  }

  it('persists a failed VOVE ID liveness result and prevents replay', async () => {
    await createPendingIdentityDocument();
    provider.createLivenessSession.mockResolvedValue({ sessionId: 'yv-session-123456', sessionToken: 'short-lived-token' });
    provider.getLivenessResult.mockResolvedValue({ state: 'failed', provider_reference: 'yv-result-123' });

    const started = await request(app.getHttpServer())
      .post('/api/v1/verification/liveness/session')
      .set(auth())
      .expect(201);
    const sessionId = payload(started).session_id as string;
    expect(sessionId).toBeTruthy();

    const completed = await request(app.getHttpServer())
      .post('/api/v1/verification/liveness/complete')
      .set(auth())
      .send({ session_id: sessionId })
      .expect(201);
    expect(payload(completed).status).toBe('failed');

    const session = await prisma.kycSdkSession.findUnique({ where: { session_reference: sessionId } });
    expect(session?.provider).toBe('vove');
    expect(session?.status).toBe('failed');
    expect(await prisma.kycCheck.count({ where: { user_id: userId, type: 'liveness', status: 'failed', provider: 'vove' } })).toBe(1);

    await request(app.getHttpServer())
      .post('/api/v1/verification/liveness/complete')
      .set(auth())
      .send({ session_id: sessionId })
      .expect(409);
    expect(provider.getLivenessResult).toHaveBeenCalledTimes(1);
  });

  it('completes a successful SDK liveness and face-match workflow and updates the real KYC records', async () => {
    const document = await createPendingIdentityDocument();
    await prisma.kycCheck.create({
      data: {
        user_id: userId,
        verification_document_id: document.id,
        type: 'document_analysis',
        status: 'passed',
        provider: 'vove',
        result: { passed: true },
      },
    });
    provider.createLivenessSession.mockResolvedValue({ sessionId: 'yv-session-success', sessionToken: 'short-lived-token' });
    provider.getLivenessResult.mockResolvedValue({
      state: 'passed',
      faceImage: 'https://provider.example.test/liveness-face.jpg',
      provider_reference: 'yv-liveness-success',
    });
    provider.fetchProviderImage.mockResolvedValue(Buffer.from([0xff, 0xd8, 0xff]));
    provider.compareFaceToDocument.mockResolvedValue({ passed: true, confidence: 0.99, provider_reference: 'yv-face-match-success' });
    const download = jest.spyOn(axios, 'get').mockResolvedValue({ data: Buffer.from([0xff, 0xd8, 0xff]) } as any);

    try {
      const started = await request(app.getHttpServer())
        .post('/api/v1/verification/liveness/session')
        .set(auth())
        .expect(201);
      const sessionId = payload(started).session_id as string;

      const completed = await request(app.getHttpServer())
        .post('/api/v1/verification/liveness/complete')
        .set(auth())
        .send({ session_id: sessionId })
        .expect(201);

      expect(payload(completed).verified).toBe(true);
      const session = await prisma.kycSdkSession.findUnique({ where: { session_reference: sessionId } });
      expect(session?.status).toBe('completed');
      expect(await prisma.kycCheck.count({ where: { user_id: userId, provider: 'vove', status: 'passed', type: { in: ['liveness', 'face_match'] } } })).toBe(2);
      const savedDocument = await prisma.verificationDocument.findUnique({ where: { id: document.id } });
      expect(savedDocument?.status).toBe('approved');
      expect(savedDocument?.selfie_storage_object_id).toBe('test/kyc/captured-document');
      expect((await prisma.user.findUnique({ where: { id: userId } }))?.kyc_status).toBe('verified');
      expect(provider.compareFaceToDocument).toHaveBeenCalledTimes(1);
      expect(download).toHaveBeenCalledTimes(1);
    } finally {
      download.mockRestore();
    }
  });

  it('persists a captured identity document and VOVE ID analysis check against the real database', async () => {
    let captureSessionId = '';
    provider.createDocumentCaptureSession.mockImplementation(async (refId: string) => ({ sessionId: refId, sessionToken: 'short-lived-token' }));
    provider.getIdentityRecord.mockImplementation(async (refId: string) => ({
      method: 'documentcapture',
      provider_state: 'complete',
      integrity_ok: true,
      integrity_notes: [],
      metadata: { domyheritage_session_id: refId },
      firstName: 'Test',
      lastName: 'User',
      documentNumber: 'P12345678',
      dateOfBirth: '01.01.1990',
      dateOfExpiry: '01.01.2030',
      status: 'successful',
      documentType: 'passport',
      fullDocumentFrontImage: 'BASE64FRONT',
    }));
    provider.fetchProviderImage.mockResolvedValue(Buffer.from([0xff, 0xd8, 0xff]));

    const started = await request(app.getHttpServer())
      .post('/api/v1/verification/document/capture/session')
      .set(auth())
      .expect(201);
    captureSessionId = payload(started).session_id;

    const completed = await request(app.getHttpServer())
      .post('/api/v1/verification/document/capture/complete')
      .set(auth())
      .send({
        session_id: captureSessionId,
        document_type: DocumentTypeDto.international_passport,
        issuing_country: 'NG',
      })
      .expect(201);

    expect(payload(completed).next_step).toBe('admin_review');
    const session = await prisma.kycSdkSession.findUnique({ where: { session_reference: captureSessionId } });
    expect(session?.provider).toBe('vove');
    expect(session?.status).toBe('completed');

    const document = await prisma.verificationDocument.findFirst({ where: { user_id: userId, document_purpose: 'primary_identity' } });
    expect(document).toBeTruthy();
    expect(document?.storage_object_id).toBe('test/kyc/captured-document');
    const check = await prisma.kycCheck.findFirst({ where: { user_id: userId, type: 'document_analysis' } });
    expect(check?.provider).toBe('vove');
    expect(check?.provider_reference).toBe(captureSessionId);
    expect(check?.status).toBe('inconclusive');
  });

  const captureRecord = (refId: string, overrides: Record<string, unknown> = {}) => ({
    method: 'documentcapture',
    provider_state: 'complete',
    integrity_ok: true,
    integrity_notes: [],
    metadata: { domyheritage_session_id: refId },
    firstName: 'Test',
    lastName: 'User',
    documentNumber: 'P12345678',
    dateOfBirth: '01.01.1990',
    dateOfExpiry: '01.01.2999',
    status: 'successful',
    documentType: 'passport',
    fullDocumentFrontImage: 'BASE64FRONT',
    ...overrides,
  });

  async function startCapture() {
    provider.createDocumentCaptureSession.mockImplementation(async (refId: string) => ({ sessionId: refId, sessionToken: 'short-lived-token' }));
    const started = await request(app.getHttpServer())
      .post('/api/v1/verification/document/capture/session')
      .set(auth())
      .expect(201);
    return payload(started) as { session_id: string; session_token: string; public_key: string; environment: string };
  }

  it('returns the provider token and public key when a capture session starts, and binds the session to the account', async () => {
    const started = await startCapture();
    expect(started.session_token).toBe('short-lived-token');
    expect(started.public_key).toBe('test-public-key');
    expect(started.environment).toBe('Sandbox');
    expect(provider.createDocumentCaptureSession).toHaveBeenCalledWith(started.session_id, { firstName: 'Test', lastName: 'User' });
    const session = await prisma.kycSdkSession.findUnique({ where: { session_reference: started.session_id } });
    expect(session?.user_id).toBe(userId);
    expect(session?.provider).toBe('vove');
    expect(session?.provider_session_id).toBe(started.session_id);
    expect(session?.status).toBe('issued');
  });

  it('keeps the capture session open while VOVE ID is still processing, then completes it on retry', async () => {
    const started = await startCapture();
    provider.fetchProviderImage.mockResolvedValue(Buffer.from([0xff, 0xd8, 0xff]));
    provider.getIdentityRecord
      .mockResolvedValueOnce({ method: 'documentcapture', provider_state: 'pending', metadata: { domyheritage_session_id: started.session_id } })
      .mockResolvedValueOnce(captureRecord(started.session_id));
    const body = { session_id: started.session_id, document_type: DocumentTypeDto.international_passport };

    const first = await request(app.getHttpServer())
      .post('/api/v1/verification/document/capture/complete')
      .set(auth())
      .send(body)
      .expect(201);
    expect(payload(first)).toMatchObject({ status: 'pending', verified: false, retry_after_seconds: 3 });
    expect((await prisma.kycSdkSession.findUnique({ where: { session_reference: started.session_id } }))?.status).toBe('issued');
    expect(await prisma.verificationDocument.count({ where: { user_id: userId } })).toBe(0);

    const second = await request(app.getHttpServer())
      .post('/api/v1/verification/document/capture/complete')
      .set(auth())
      .send(body)
      .expect(201);
    expect(payload(second).next_step).toBe('admin_review');
    expect((await prisma.kycSdkSession.findUnique({ where: { session_reference: started.session_id } }))?.status).toBe('completed');
    expect(provider.getIdentityRecord).toHaveBeenCalledWith(started.session_id);
  });

  it('does not accept a capture result twice', async () => {
    const started = await startCapture();
    provider.fetchProviderImage.mockResolvedValue(Buffer.from([0xff, 0xd8, 0xff]));
    provider.getIdentityRecord.mockImplementation(async (refId: string) => captureRecord(refId));
    const body = { session_id: started.session_id, document_type: DocumentTypeDto.international_passport };
    await request(app.getHttpServer()).post('/api/v1/verification/document/capture/complete').set(auth()).send(body).expect(201);
    await request(app.getHttpServer()).post('/api/v1/verification/document/capture/complete').set(auth()).send(body).expect(409);
    expect(await prisma.verificationDocument.count({ where: { user_id: userId, document_purpose: 'primary_identity' } })).toBe(1);
  });

  it('stores a capture with failed integrity checks as inconclusive and never approves it, even with auto-pass on', async () => {
    const started = await startCapture();
    provider.documentAutoPass.mockReturnValue(true);
    provider.fetchProviderImage.mockResolvedValue(Buffer.from([0xff, 0xd8, 0xff]));
    provider.getIdentityRecord.mockImplementation(async (refId: string) => captureRecord(refId, {
      integrity_ok: false,
      integrity_notes: ['face match level 3 below 5'],
    }));
    try {
      const completed = await request(app.getHttpServer())
        .post('/api/v1/verification/document/capture/complete')
        .set(auth())
        .send({ session_id: started.session_id, document_type: DocumentTypeDto.international_passport })
        .expect(201);
      expect(payload(completed).next_step).toBe('admin_review');
      const check = await prisma.kycCheck.findFirst({ where: { user_id: userId, type: 'document_analysis' } });
      expect(check?.status).toBe('inconclusive');
      expect(check?.review_reason).toContain('integrity');
      expect((check?.result as any)?.integrity_ok).toBe(false);
      const document = await prisma.verificationDocument.findFirst({ where: { user_id: userId, document_purpose: 'primary_identity' } });
      expect(document?.status).toBe('pending');
    } finally {
      provider.documentAutoPass.mockReturnValue(false);
    }
  });

  it('approves a clean capture when auto-pass is on and no selfie checks are required', async () => {
    const started = await startCapture();
    provider.documentAutoPass.mockReturnValue(true);
    provider.isEnabled.mockImplementation(() => false);
    provider.fetchProviderImage.mockResolvedValue(Buffer.from([0xff, 0xd8, 0xff]));
    provider.getIdentityRecord.mockImplementation(async (refId: string) => captureRecord(refId));
    try {
      const completed = await request(app.getHttpServer())
        .post('/api/v1/verification/document/capture/complete')
        .set(auth())
        .send({ session_id: started.session_id, document_type: DocumentTypeDto.international_passport })
        .expect(201);
      expect(payload(completed).next_step).toBe('none');
      const document = await prisma.verificationDocument.findFirst({ where: { user_id: userId, document_purpose: 'primary_identity' } });
      expect(document?.status).toBe('approved');
      const check = await prisma.kycCheck.findFirst({ where: { user_id: userId, type: 'document_analysis' } });
      expect(check?.status).toBe('passed');
      expect(check?.provider).toBe('vove');
    } finally {
      provider.documentAutoPass.mockReturnValue(false);
      provider.isEnabled.mockImplementation((feature: string) => feature === 'liveness' || feature === 'faceMatch');
    }
  });

  it('does not let another account complete a capture session it did not start', async () => {
    const started = await startCapture();
    await request(app.getHttpServer())
      .post('/api/v1/verification/document/capture/complete')
      .set(asUser(randomUUID()))
      .send({ session_id: started.session_id, document_type: DocumentTypeDto.international_passport })
      .expect(404);
    expect(provider.getIdentityRecord).not.toHaveBeenCalled();
  });

  it('ignores a browser-supplied capture_id and reads the result with the server-issued reference', async () => {
    const started = await startCapture();
    provider.fetchProviderImage.mockResolvedValue(Buffer.from([0xff, 0xd8, 0xff]));
    provider.getIdentityRecord.mockImplementation(async (refId: string) => captureRecord(refId));
    await request(app.getHttpServer())
      .post('/api/v1/verification/document/capture/complete')
      .set(auth())
      .send({ session_id: started.session_id, capture_id: 'someone-elses-result-id', document_type: DocumentTypeDto.international_passport })
      .expect(201);
    expect(provider.getIdentityRecord).toHaveBeenCalledWith(started.session_id);
    expect(provider.getIdentityRecord).not.toHaveBeenCalledWith('someone-elses-result-id');
  });

  it('does not allow one account to complete another account\'s SDK session', async () => {
    await createPendingIdentityDocument();
    provider.createLivenessSession.mockResolvedValue({ sessionId: 'yv-session-owner', sessionToken: 'short-lived-token' });
    const started = await request(app.getHttpServer())
      .post('/api/v1/verification/liveness/session')
      .set(auth())
      .expect(201);

    await request(app.getHttpServer())
      .post('/api/v1/verification/liveness/complete')
      .set(asUser(randomUUID()))
      .send({ session_id: payload(started).session_id })
      .expect(404);
    expect(provider.getLivenessResult).not.toHaveBeenCalled();
  });
});
