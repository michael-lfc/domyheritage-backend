import {
  BadRequestException,
  ConflictException,
  INestApplication,
  UnauthorizedException,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { VerificationController } from '../src/verification/verification.controller';
import { VerificationService } from '../src/verification/verification.service';
import { JwtGuard } from '../src/common/guards/jwt.guard';
import { RolesGuard } from '../src/common/guards/roles.guard';

// HTTP-level tests for the verification controller. The service is mocked so
// these tests cover authentication, roles, multipart parsing, DTO validation,
// route wiring, and the public HTTP contract. Service behavior is covered by
// verification.service.spec.ts.
describe('VerificationController (HTTP)', () => {
  let app: INestApplication;

  const verification = {
    setVerificationMethod: jest.fn(),
    verifyBvn: jest.fn(),
    verifyNin: jest.fn(),
    verifyForeignIdentity: jest.fn(),
    uploadDocument: jest.fn(),
    verifySelfie: jest.fn(),
    screenAml: jest.fn(),
    getMyVerificationStatus: jest.fn(),
    getPendingVerifications: jest.fn(),
    getDocumentViewUrl: jest.fn(),
    updateDocumentStatus: jest.fn(),
    reviewSelfie: jest.fn(),
  };

  const fakeJwtGuard = {
    canActivate: (context: any) => {
      const req = context.switchToHttp().getRequest();

      if (!req.headers.authorization) {
        throw new UnauthorizedException('Unauthorized');
      }

      req.user = {
        id: 'user-1',
        role: req.headers['x-test-role'] === 'admin' ? 'admin' : 'user',
      };

      return true;
    },
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [VerificationController],
      providers: [
        { provide: VerificationService, useValue: verification },
        RolesGuard,
      ],
    })
      .overrideGuard(JwtGuard)
      .useValue(fakeJwtGuard)
      .compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );

    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    jest.clearAllMocks();

    verification.setVerificationMethod.mockResolvedValue({
      message: 'KYC verification method selected: document',
      verification_method: 'document',
    });

    verification.verifyBvn.mockResolvedValue({
      message: 'BVN verified successfully',
      kyc_status: 'verified',
    });

    verification.verifyNin.mockResolvedValue({
      message: 'NIN verified successfully',
      kyc_status: 'verified',
    });

    verification.verifyForeignIdentity.mockResolvedValue({
      verified: false,
      fallback_required: true,
      verification_method: 'document',
      message: 'Upload the identity document for verification.',
    });

    verification.uploadDocument.mockResolvedValue({
      message: 'Document uploaded successfully. Pending admin review.',
      document: {
        id: 'document-1',
        document_type: 'international_passport',
        document_purpose: 'primary_identity',
        status: 'pending',
        mime_type: 'application/pdf',
        file_size: 17,
      },
    });

    verification.verifySelfie.mockResolvedValue({
      verified: false,
      message: 'The selfie checks did not pass.',
    });

    verification.screenAml.mockResolvedValue({
      message: 'AML screening passed',
      passed: true,
    });

    verification.getMyVerificationStatus.mockResolvedValue({
      kyc_status: 'pending',
      verification_method: null,
      documents: [],
      checks: [],
    });

    verification.getPendingVerifications.mockResolvedValue([]);

    verification.getDocumentViewUrl.mockResolvedValue({
      url: 'https://secure.example.com/document',
      expires_at: new Date(Date.now() + 300_000).toISOString(),
    });

    verification.updateDocumentStatus.mockResolvedValue({
      message: 'Document rejected successfully',
    });

    verification.reviewSelfie.mockResolvedValue({
      message: 'Selfie verification approved successfully',
    });
  });

  const auth = (role?: 'admin') => {
    const withHeaders = (req: request.Test) => {
      req.set('Authorization', 'Bearer test-token');
      if (role) req.set('x-test-role', role);
      return req;
    };

    return {
      get: (path: string) => withHeaders(request(app.getHttpServer()).get(path)),
      post: (path: string) => withHeaders(request(app.getHttpServer()).post(path)),
      patch: (path: string) => withHeaders(request(app.getHttpServer()).patch(path)),
    };
  };

  const pdf = Buffer.from('%PDF-1.4\n%test\n');
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
  const documentId = '00000000-0000-0000-0000-000000000001';

  it('returns 401 without a token', async () => {
    await request(app.getHttpServer())
      .post('/verification/method')
      .send({ method: 'document' })
      .expect(401);

    expect(verification.setVerificationMethod).not.toHaveBeenCalled();
  });

  it('selects a verification method and passes the authenticated user id', async () => {
    await auth().post('/verification/method').send({ method: 'document' }).expect(201);

    expect(verification.setVerificationMethod).toHaveBeenCalledWith(
      'user-1',
      { method: 'document' },
    );
  });

  it('rejects an invalid verification method before reaching the service', async () => {
    await auth()
      .post('/verification/method')
      .send({ method: 'not-a-method' })
      .expect(400);

    expect(verification.setVerificationMethod).not.toHaveBeenCalled();
  });

  it('uploads a multipart document and passes the file and DTO to the service', async () => {
    await auth()
      .post('/verification/document/upload')
      .attach('file', pdf, {
        filename: 'passport.pdf',
        contentType: 'application/pdf',
      })
      .field('document_type', 'international_passport')
      .expect(201);

    const [userId, file, dto] = verification.uploadDocument.mock.calls[0];

    expect(userId).toBe('user-1');
    expect(file.mimetype).toBe('application/pdf');
    expect(file.size).toBe(pdf.length);
    expect(Buffer.isBuffer(file.buffer)).toBe(true);
    expect(dto).toMatchObject({ document_type: 'international_passport' });
  });

  it('rejects an invalid document type before reaching the service', async () => {
    await auth()
      .post('/verification/document/upload')
      .attach('file', pdf, {
        filename: 'document.pdf',
        contentType: 'application/pdf',
      })
      .field('document_type', 'not-a-real-document')
      .expect(400);

    expect(verification.uploadDocument).not.toHaveBeenCalled();
  });

  it('returns 400 when the upload field is missing', async () => {
    verification.uploadDocument.mockRejectedValue(
      new BadRequestException('A document file is required'),
    );

    await auth()
      .post('/verification/document/upload')
      .field('document_type', 'international_passport')
      .expect(400);
  });

  it('returns a service conflict without changing the HTTP contract', async () => {
    verification.uploadDocument.mockRejectedValue(
      new ConflictException(
        'This account is using the identity_number KYC verification route',
      ),
    );

    await auth()
      .post('/verification/document/upload')
      .attach('file', pdf, {
        filename: 'passport.pdf',
        contentType: 'application/pdf',
      })
      .field('document_type', 'international_passport')
      .expect(409);
  });

  it('allows an authenticated user to read their own status', async () => {
    await auth().get('/verification/my-status').expect(200);

    expect(verification.getMyVerificationStatus).toHaveBeenCalledWith('user-1');
  });

  it('blocks a normal user from the pending admin queue', async () => {
    await auth().get('/verification/pending').expect(403);

    expect(verification.getPendingVerifications).not.toHaveBeenCalled();
  });

  it('allows an admin to read the pending queue', async () => {
    await auth('admin').get('/verification/pending').expect(200);

    expect(verification.getPendingVerifications).toHaveBeenCalledTimes(1);
  });

  it('passes an admin rejection reason to the service', async () => {
    await auth('admin')
      .patch(`/verification/document/${documentId}/reject`)
      .send({ reason: 'The image is blurry; please upload a clearer copy.' })
      .expect(200);

    expect(verification.updateDocumentStatus).toHaveBeenCalledWith(
      documentId,
      'rejected',
      'user-1',
      'The image is blurry; please upload a clearer copy.',
    );
  });

  it('rejects an invalid document id before reaching the service', async () => {
    await auth('admin')
      .patch('/verification/document/not-a-uuid/reject')
      .send({ reason: 'Invalid document' })
      .expect(400);

    expect(verification.updateDocumentStatus).not.toHaveBeenCalled();
  });

  it('keeps the removed URL upload endpoint unavailable', async () => {
    await auth()
      .post('/verification/document')
      .send({ document_url: 'https://example.com/identity.pdf' })
      .expect(410);
  });

  it('passes foreign identity requests to the service', async () => {
    await auth()
      .post('/verification/foreign-identity')
      .send({
        country_code: 'GB',
        identity_type: 'passport',
        identity_number: 'ABC123456',
      })
      .expect(201);

    expect(verification.verifyForeignIdentity).toHaveBeenCalledWith(
      'user-1',
      {
        country_code: 'GB',
        identity_type: 'passport',
        identity_number: 'ABC123456',
      },
    );
  });

  it('rejects invalid foreign identity input before reaching the service', async () => {
    await auth()
      .post('/verification/foreign-identity')
      .send({
        country_code: 'G',
        identity_type: 'passport',
        identity_number: '12',
      })
      .expect(400);

    expect(verification.verifyForeignIdentity).not.toHaveBeenCalled();
  });

  it('returns 410 for the removed standalone liveness route', async () => {
    await auth()
      .post('/verification/selfie/liveness')
      .expect(410)
      .expect(({ body }) => {
        expect(body.message).toContain('selfie/verify');
      });
  });

  it('returns 410 for the removed standalone face-match route', async () => {
    await auth()
      .post('/verification/face-match')
      .expect(410)
      .expect(({ body }) => {
        expect(body.message).toContain('selfie/verify');
      });
  });

  it('uploads a selfie through the combined selfie verification route', async () => {
    await auth()
      .post('/verification/selfie/verify')
      .attach('file', jpeg, {
        filename: 'selfie.jpg',
        contentType: 'image/jpeg',
      })
      .expect(201);

    const [userId, file] = verification.verifySelfie.mock.calls[0];

    expect(userId).toBe('user-1');
    expect(file.mimetype).toBe('image/jpeg');
    expect(Buffer.isBuffer(file.buffer)).toBe(true);
  });

  it('passes AML screening requests to the service', async () => {
    await auth().post('/verification/aml-screening').expect(201);

    expect(verification.screenAml).toHaveBeenCalledWith('user-1');
  });

  it('passes an admin document-view request to the service', async () => {
    await auth('admin')
      .get(`/verification/document/${documentId}/view`)
      .expect(200);

    expect(verification.getDocumentViewUrl).toHaveBeenCalledWith(
      documentId,
      'user-1',
    );
  });

  it('blocks a normal user from viewing a document', async () => {
    await auth()
      .get(`/verification/document/${documentId}/view`)
      .expect(403);

    expect(verification.getDocumentViewUrl).not.toHaveBeenCalled();
  });

  it('passes the admin approval request to the service', async () => {
    verification.updateDocumentStatus.mockResolvedValue({
      message: 'Document approved successfully',
    });

    await auth('admin')
      .patch(`/verification/document/${documentId}/approve`)
      .expect(200);

    expect(verification.updateDocumentStatus).toHaveBeenCalledWith(
      documentId,
      'approved',
      'user-1',
    );
  });

  it('allows an admin to approve a selfie fallback for the document', async () => {
    await auth('admin')
      .patch(`/verification/selfie/${documentId}/approve`)
      .expect(200);

    expect(verification.reviewSelfie).toHaveBeenCalledWith(
      documentId,
      'approved',
      'user-1',
    );
  });

  it('passes an admin selfie fallback rejection reason to the service', async () => {
    await auth('admin')
      .patch(`/verification/selfie/${documentId}/reject`)
      .send({ reason: 'The selfie does not match the document photo.' })
      .expect(200);

    expect(verification.reviewSelfie).toHaveBeenCalledWith(
      documentId,
      'rejected',
      'user-1',
      'The selfie does not match the document photo.',
    );
  });

  it('blocks a normal user from reviewing a selfie fallback', async () => {
    await auth()
      .patch(`/verification/selfie/${documentId}/approve`)
      .expect(403);

    expect(verification.reviewSelfie).not.toHaveBeenCalled();
  });

  it('rejects an invalid selfie review document id before reaching the service', async () => {
    await auth('admin')
      .patch('/verification/selfie/not-a-uuid/approve')
      .expect(400);

    expect(verification.reviewSelfie).not.toHaveBeenCalled();
  });
});

