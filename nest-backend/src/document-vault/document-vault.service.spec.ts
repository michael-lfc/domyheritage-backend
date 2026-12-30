import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { DocumentVaultService } from './document-vault.service';
import { PrismaService } from '../prisma/prisma.service';
import { UploadService } from '../upload/upload.service';

const BASE_URL = 'https://api.example.test/api/v1/document-vault/verify';
const TOKEN = 'a'.repeat(64);

function makeDoc(overrides: Record<string, any> = {}) {
  return {
    id: 'document-1',
    user_id: 'user-1',
    property_id: null,
    document_name: 'Title deed',
    document_type: 'title_deed',
    document_url: null,
    storage_object_id: 'cloudinary/private-1',
    storage_format: 'pdf',
    storage_resource_type: 'raw',
    mime_type: 'application/pdf',
    file_size: 123,
    qr_code: null,
    qr_token: TOKEN,
    is_verified: false,
    status: 'pending',
    status_reason: null,
    status_changed_at: null,
    verified_at: null,
    created_at: new Date('2026-10-01T10:00:00Z'),
    ...overrides,
  };
}

const STORAGE = {
  storage_object_id: 'cloudinary/private-1',
  storage_format: 'pdf',
  storage_resource_type: 'raw',
  mime_type: 'application/pdf',
  file_size: 123,
};

const PDF_FILE = { buffer: Buffer.from('file'), size: 4, mimetype: 'application/pdf' } as any;
const DTO = { document_name: 'Title deed', document_type: 'title_deed' } as any;

describe('DocumentVaultService', () => {
  let service: DocumentVaultService;
  let prisma: any;
  let env: Record<string, string | undefined>;
  let config: { get: jest.Mock };
  let uploadService: {
    uploadPrivateDocument: jest.Mock;
    deletePrivateFile: jest.Mock;
    createTemporaryDownloadUrl: jest.Mock;
  };

  beforeEach(() => {
    prisma = {
      documentVault: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        delete: jest.fn(),
        updateMany: jest.fn(),
      },
      property: { findUnique: jest.fn() },
      offer: { findFirst: jest.fn().mockResolvedValue(null) },
      booking: { findFirst: jest.fn().mockResolvedValue(null) },
      viewingSchedule: { findFirst: jest.fn().mockResolvedValue(null) },
      transaction: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    env = {
      DOCUMENT_VERIFY_BASE_URL: BASE_URL,
      'cloudinary.cloudName': 'demo',
    };
    config = { get: jest.fn((key: string) => env[key]) };
    uploadService = {
      uploadPrivateDocument: jest.fn().mockResolvedValue(STORAGE),
      deletePrivateFile: jest.fn().mockResolvedValue(undefined),
      createTemporaryDownloadUrl: jest.fn(),
    };

    service = new DocumentVaultService(
      prisma as unknown as PrismaService,
      config as any,
      uploadService as unknown as UploadService,
    );
  });

  // ───────────────────────────── QR links ─────────────────────────────
  describe('QR links', () => {
    it('builds QR links from qr_token at read time instead of trusting stored qr_code', async () => {
      prisma.documentVault.findMany.mockResolvedValue([
        makeDoc({
          document_url: 'https://legacy.example/document.pdf',
          qr_code: 'https://old.example/broken-token',
        }),
      ]);

      const result = await service.getMyDocuments('user-1');

      expect(result.data[0].qr_code).toBe(`${BASE_URL}/${TOKEN}`);
      expect(result.data[0]).not.toHaveProperty('document_url');
    });

    it('returns qr_code null for an old row that has no token', async () => {
      prisma.documentVault.findMany.mockResolvedValue([
        makeDoc({ qr_token: null, qr_code: 'https://old.example/x' }),
      ]);

      const result = await service.getMyDocuments('user-1');

      expect(result.data[0].qr_code).toBeNull();
    });

    it('does not produce a double slash when the base URL ends with "/"', async () => {
      env.DOCUMENT_VERIFY_BASE_URL = `${BASE_URL}///`;
      prisma.documentVault.findMany.mockResolvedValue([makeDoc()]);

      const result = await service.getMyDocuments('user-1');

      expect(result.data[0].qr_code).toBe(`${BASE_URL}/${TOKEN}`);
    });

    it('fails loudly (500) if the base URL is not configured', async () => {
      env.DOCUMENT_VERIFY_BASE_URL = undefined;
      prisma.documentVault.findMany.mockResolvedValue([makeDoc()]);

      await expect(service.getMyDocuments('user-1')).rejects.toThrow(
        InternalServerErrorException,
      );
    });

    it('never returns the raw token, only the full link', async () => {
      prisma.documentVault.findMany.mockResolvedValue([makeDoc()]);

      const result = await service.getMyDocuments('user-1');

      expect(result.data[0]).not.toHaveProperty('qr_token');
    });
  });

  // ─────────────────────────── private upload ─────────────────────────
  describe('uploadPrivateDocument', () => {
    beforeEach(() => {
      prisma.documentVault.create.mockImplementation(async ({ data }: any) => ({
        ...makeDoc(),
        ...data,
        id: 'document-1',
        qr_code: null,
      }));
    });

    it('does not persist a duplicate full QR URL for new private uploads', async () => {
      const result = await service.uploadPrivateDocument('user-1', 'user', DTO, PDF_FILE);

      const createData = prisma.documentVault.create.mock.calls[0][0].data;
      expect(createData).not.toHaveProperty('qr_code');
      expect(result.document.qr_code).toMatch(new RegExp(`^${BASE_URL}/[a-f0-9]{64}$`));
    });

    it('stores a private reference only: no public file link, status pending', async () => {
      await service.uploadPrivateDocument('user-1', 'user', DTO, PDF_FILE);

      const createData = prisma.documentVault.create.mock.calls[0][0].data;
      expect(createData.document_url).toBeNull();
      expect(createData.storage_object_id).toBe('cloudinary/private-1');
      expect(createData.is_verified).toBe(false);
    });

    it('creates a different random 64-character token for every upload', async () => {
      await service.uploadPrivateDocument('user-1', 'user', DTO, PDF_FILE);
      await service.uploadPrivateDocument('user-1', 'user', DTO, PDF_FILE);

      const tokens = prisma.documentVault.create.mock.calls.map((c: any) => c[0].data.qr_token);
      expect(tokens[0]).toMatch(/^[a-f0-9]{64}$/);
      expect(tokens[1]).toMatch(/^[a-f0-9]{64}$/);
      expect(tokens[0]).not.toBe(tokens[1]);
    });

    it('checks the verification URL before uploading, so nothing is stored if it is missing', async () => {
      env.DOCUMENT_VERIFY_BASE_URL = undefined;

      await expect(
        service.uploadPrivateDocument('user-1', 'user', DTO, PDF_FILE),
      ).rejects.toThrow(InternalServerErrorException);

      expect(uploadService.uploadPrivateDocument).not.toHaveBeenCalled();
      expect(prisma.documentVault.create).not.toHaveBeenCalled();
    });

    it('returns 400 when there is no file', async () => {
      await expect(
        service.uploadPrivateDocument('user-1', 'user', DTO, undefined as any),
      ).rejects.toThrow(BadRequestException);
      expect(uploadService.uploadPrivateDocument).not.toHaveBeenCalled();
    });

    it('removes the stored file again if saving the record fails', async () => {
      prisma.documentVault.create.mockRejectedValue(new Error('db down'));

      await expect(
        service.uploadPrivateDocument('user-1', 'user', DTO, PDF_FILE),
      ).rejects.toThrow('db down');

      expect(uploadService.deletePrivateFile).toHaveBeenCalledWith(
        'cloudinary/private-1',
        'application/pdf',
        'raw',
      );
    });

    // ── Who may attach which kind of document to a property ─────────────
    describe('attaching to a property (who may upload what)', () => {
      const PROPERTY_TYPES = [
        'title_deed',
        'survey_plan',
        'certificate_of_occupancy',
        'deed_of_assignment',
        'power_of_attorney',
        'governors_consent',
        'allocation_letter',
        'registered_title',
        'other',
      ];
      const PARTICIPANT_TYPES = [
        'proof_of_payment',
        'proof_of_funds',
        'identification_document',
        'signed_agreement',
        'application_document',
        'transaction_receipt',
      ];

      // Who is calling, and which relationship (if any) the database knows about.
      const ACTORS: Record<
        string,
        { userId: string; role: string; relation?: 'offer' | 'booking' | 'transaction' | 'viewingSchedule' }
      > = {
        admin: { userId: 'admin-1', role: 'admin' },
        propertyOwner: { userId: 'owner-1', role: 'user' },
        landlord: { userId: 'landlord-1', role: 'user' },
        offerParticipant: { userId: 'user-1', role: 'user', relation: 'offer' },
        bookingParticipant: { userId: 'user-1', role: 'user', relation: 'booking' },
        transactionParticipant: { userId: 'user-1', role: 'user', relation: 'transaction' },
        viewer: { userId: 'user-1', role: 'user', relation: 'viewingSchedule' },
        stranger: { userId: 'user-1', role: 'user' },
      };

      // The permission matrix from the issue.
      const CAN_UPLOAD_PROPERTY_DOCS = ['admin', 'propertyOwner', 'landlord'];
      const CAN_UPLOAD_PARTICIPANT_DOCS = [
        'admin',
        'propertyOwner',
        'landlord',
        'offerParticipant',
        'bookingParticipant',
        'transactionParticipant',
      ];

      beforeEach(() => {
        prisma.property.findUnique.mockResolvedValue({
          id: 'property-1',
          user_id: 'owner-1',
          landlord_id: 'landlord-1',
        });
      });

      const uploadAs = (actor: string, documentType: string) => {
        const { userId, role, relation } = ACTORS[actor];
        // If the service asked about a viewing, this would hand out access.
        if (relation) prisma[relation].findFirst.mockResolvedValue({ id: `${relation}-1` });
        return service.uploadPrivateDocument(
          userId,
          role,
          { ...DTO, document_type: documentType, property_id: 'property-1' },
          PDF_FILE,
        );
      };

      const cases: [string, string, string, boolean][] = [];
      for (const actor of Object.keys(ACTORS)) {
        for (const type of PROPERTY_TYPES) {
          cases.push([actor, 'property/land', type, CAN_UPLOAD_PROPERTY_DOCS.includes(actor)]);
        }
        for (const type of PARTICIPANT_TYPES) {
          cases.push([actor, 'participant', type, CAN_UPLOAD_PARTICIPANT_DOCS.includes(actor)]);
        }
      }

      it.each(cases)('%s uploading a %s document (%s) -> allowed: %s', async (actor, _category, type, allowed) => {
        if (allowed) {
          await expect(uploadAs(actor, type)).resolves.toBeDefined();
          expect(prisma.documentVault.create.mock.calls[0][0].data.document_type).toBe(type);
        } else {
          await expect(uploadAs(actor, type)).rejects.toThrow(ForbiddenException);
          // Refused before anything is stored.
          expect(uploadService.uploadPrivateDocument).not.toHaveBeenCalled();
          expect(prisma.documentVault.create).not.toHaveBeenCalled();
        }
      });

      it('a viewing is never even looked at: it is not a way in', async () => {
        for (const actor of Object.keys(ACTORS)) {
          await uploadAs(actor, 'proof_of_payment').catch(() => undefined);
        }
        expect(prisma.viewingSchedule.findFirst).not.toHaveBeenCalled();
      });

      it('says why a property/land document was refused', async () => {
        await expect(uploadAs('bookingParticipant', 'title_deed')).rejects.toThrow(
          /property or land documents/,
        );
      });

      it('says why a participant document was refused, and that a viewing is not enough', async () => {
        await expect(uploadAs('viewer', 'proof_of_funds')).rejects.toThrow(/viewing alone is not enough/);
      });

      it('only counts relationships with THIS property and THIS user', async () => {
        await uploadAs('bookingParticipant', 'proof_of_payment');

        expect(prisma.booking.findFirst.mock.calls[0][0].where).toEqual({
          user_id: 'user-1',
          property_id: 'property-1',
        });
      });

      it('does not look up relationships for people who already have full access', async () => {
        await uploadAs('propertyOwner', 'proof_of_payment');
        await uploadAs('admin', 'proof_of_payment');
        expect(prisma.offer.findFirst).not.toHaveBeenCalled();
        expect(prisma.booking.findFirst).not.toHaveBeenCalled();
        expect(prisma.transaction.findFirst).not.toHaveBeenCalled();
      });

      it('returns 404 for an unknown property, whatever the document type', async () => {
        prisma.property.findUnique.mockResolvedValue(null);

        await expect(uploadAs('stranger', 'title_deed')).rejects.toThrow(NotFoundException);
        await expect(uploadAs('stranger', 'proof_of_payment')).rejects.toThrow(NotFoundException);
        expect(uploadService.uploadPrivateDocument).not.toHaveBeenCalled();
      });

      it('leaves uploads that are not attached to a property unchanged', async () => {
        await expect(
          service.uploadPrivateDocument('user-1', 'user', { ...DTO, document_type: 'title_deed' }, PDF_FILE),
        ).resolves.toBeDefined();
        expect(prisma.property.findUnique).not.toHaveBeenCalled();
      });

      it('keeps the QR link, pending status and private storage for a participant document', async () => {
        const result = await uploadAs('bookingParticipant', 'proof_of_payment');

        const data = prisma.documentVault.create.mock.calls[0][0].data;
        expect(data).toMatchObject({
          storage_object_id: 'cloudinary/private-1',
          document_url: null,
          is_verified: false,
        });
        expect(result.document.qr_code).toMatch(new RegExp(`^${BASE_URL}/[a-f0-9]{64}$`));
        expect(result.document).not.toHaveProperty('qr_token');
      });
    });
  });

  // ───────────────────────── legacy URL route ─────────────────────────
  describe('uploadLegacyDocument', () => {
    const legacy = (url: string, extra: Record<string, any> = {}) =>
      service.uploadLegacyDocument('user-1', 'user', {
        document_name: 'Legacy title deed',
        document_type: 'title_deed',
        document_url: url,
        ...extra,
      } as any);

    beforeEach(() => {
      prisma.documentVault.create.mockImplementation(async ({ data }: any) => ({
        ...makeDoc(),
        ...data,
        id: 'legacy-1',
        qr_code: null,
      }));
    });

    it('accepts a Cloudinary URL from the configured account', async () => {
      const result = await legacy('https://res.cloudinary.com/demo/image/upload/deed.pdf');

      const createData = prisma.documentVault.create.mock.calls[0][0].data;
      expect(createData.document_url).toContain('res.cloudinary.com/demo/');
      expect(createData).not.toHaveProperty('qr_code');
      expect(result.document.qr_code).toMatch(new RegExp(`^${BASE_URL}/`));
      expect(result.document).not.toHaveProperty('document_url');
    });

    it.each([
      ['an arbitrary host', 'https://attacker.example/document.pdf'],
      ['plain http', 'http://res.cloudinary.com/demo/image/upload/deed.pdf'],
      ['not a URL at all', 'not-a-url'],
      ['another Cloudinary account', 'https://res.cloudinary.com/evil/image/upload/deed.pdf'],
      [
        'our cloud name only later in the path',
        'https://res.cloudinary.com/evil/image/upload/demo/deed.pdf',
      ],
      ['a look-alike host', 'https://res.cloudinary.com.evil.com/demo/image/upload/deed.pdf'],
      ['a host that only ends in the same letters', 'https://notcloudinary.com/demo/deed.pdf'],
    ])('rejects %s', async (_label, url) => {
      await expect(legacy(url)).rejects.toThrow(BadRequestException);
      expect(prisma.documentVault.create).not.toHaveBeenCalled();
    });

    describe('applies the same upload rules as the private route', () => {
      const CLOUD_URL = 'https://res.cloudinary.com/demo/image/upload/deed.pdf';
      beforeEach(() => {
        prisma.property.findUnique.mockResolvedValue({
          id: 'property-1',
          user_id: 'owner-1',
          landlord_id: null,
        });
      });

      const legacyAs = (userId: string, role: string, type: string) =>
        service.uploadLegacyDocument(userId, role, {
          document_name: 'Legacy document',
          document_type: type,
          document_url: CLOUD_URL,
          property_id: 'property-1',
        } as any);

      it('refuses a property/land document from a booking participant', async () => {
        prisma.booking.findFirst.mockResolvedValue({ id: 'b1' });
        await expect(legacyAs('user-1', 'user', 'title_deed')).rejects.toThrow(ForbiddenException);
        expect(prisma.documentVault.create).not.toHaveBeenCalled();
      });

      it('accepts a participant document from a booking participant', async () => {
        prisma.booking.findFirst.mockResolvedValue({ id: 'b1' });
        await expect(legacyAs('user-1', 'user', 'proof_of_payment')).resolves.toBeDefined();
      });

      it('refuses both kinds from someone who only viewed the property', async () => {
        prisma.viewingSchedule.findFirst.mockResolvedValue({ id: 'v1' });
        await expect(legacyAs('user-1', 'user', 'title_deed')).rejects.toThrow(ForbiddenException);
        await expect(legacyAs('user-1', 'user', 'proof_of_payment')).rejects.toThrow(ForbiddenException);
      });

      it('accepts a property/land document from the owner and from an admin', async () => {
        await expect(legacyAs('owner-1', 'user', 'title_deed')).resolves.toBeDefined();
        await expect(legacyAs('admin-1', 'admin', 'title_deed')).resolves.toBeDefined();
      });
    });
  });

  // ─────────────────────────────── reading ────────────────────────────
  describe('reading documents', () => {
    it('getMyDocuments only asks for the caller\'s own documents', async () => {
      prisma.documentVault.findMany.mockResolvedValue([makeDoc(), makeDoc({ id: 'document-2' })]);

      const result = await service.getMyDocuments('user-1');

      expect(prisma.documentVault.findMany.mock.calls[0][0].where).toEqual({ user_id: 'user-1' });
      expect(result.total).toBe(2);
    });

    describe('getPropertyDocuments', () => {
      beforeEach(() => {
        prisma.property.findUnique.mockResolvedValue({
          property_title: 'Lekki Duplex',
          user_id: 'owner-1',
          landlord_id: 'landlord-1',
        });
        prisma.documentVault.findMany.mockResolvedValue([]);
      });

      it('returns 404 for an unknown property', async () => {
        prisma.property.findUnique.mockResolvedValue(null);
        await expect(service.getPropertyDocuments('p-1', 'u', 'user')).rejects.toThrow(
          NotFoundException,
        );
      });

      it.each([
        ['the owner', 'owner-1', 'user'],
        ['the landlord', 'landlord-1', 'user'],
        ['an admin', 'admin-1', 'admin'],
      ])('shows every document to %s', async (_l, userId, role) => {
        await service.getPropertyDocuments('p-1', userId, role);
        expect(prisma.documentVault.findMany.mock.calls[0][0].where).toEqual({
          property_id: 'p-1',
        });
      });

      it('shows a stranger only their own documents', async () => {
        await service.getPropertyDocuments('p-1', 'stranger-1', 'user');
        expect(prisma.documentVault.findMany.mock.calls[0][0].where).toEqual({
          property_id: 'p-1',
          user_id: 'stranger-1',
        });
      });
    });

    describe('getDocumentById', () => {
      const row = () =>
        makeDoc({ property: { user_id: 'owner-1', landlord_id: 'landlord-1' } });

      it('returns 404 for an unknown document', async () => {
        prisma.documentVault.findUnique.mockResolvedValue(null);
        await expect(service.getDocumentById('x', 'user-1', 'user')).rejects.toThrow(
          NotFoundException,
        );
      });

      it.each([
        ['the uploader', 'user-1', 'user'],
        ['the property owner', 'owner-1', 'user'],
        ['the landlord', 'landlord-1', 'user'],
        ['an admin', 'admin-1', 'admin'],
      ])('lets %s read it', async (_l, userId, role) => {
        prisma.documentVault.findUnique.mockResolvedValue(row());
        await expect(service.getDocumentById('document-1', userId, role)).resolves.toBeDefined();
      });

      it('returns 403 to a stranger', async () => {
        prisma.documentVault.findUnique.mockResolvedValue(row());
        await expect(service.getDocumentById('document-1', 'stranger', 'user')).rejects.toThrow(
          ForbiddenException,
        );
      });
    });
  });

  // ─────────────────────────────── download ───────────────────────────
  describe('getDownloadUrl', () => {
    const row = (o: Record<string, any> = {}) =>
      makeDoc({ property: { user_id: 'owner-1', landlord_id: null }, ...o });

    it('returns 404 for an unknown document', async () => {
      prisma.documentVault.findUnique.mockResolvedValue(null);
      await expect(service.getDownloadUrl('x', 'user-1', 'user')).rejects.toThrow(NotFoundException);
    });

    it('returns 403 to a stranger and never creates a link', async () => {
      prisma.documentVault.findUnique.mockResolvedValue(row());
      await expect(service.getDownloadUrl('document-1', 'stranger', 'user')).rejects.toThrow(
        ForbiddenException,
      );
      expect(uploadService.createTemporaryDownloadUrl).not.toHaveBeenCalled();
    });

    it('returns 404 for a legacy document that has no private storage', async () => {
      prisma.documentVault.findUnique.mockResolvedValue(row({ storage_object_id: null }));
      await expect(service.getDownloadUrl('document-1', 'user-1', 'user')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('returns a link that expires in about ten minutes', async () => {
      prisma.documentVault.findUnique.mockResolvedValue(row());
      uploadService.createTemporaryDownloadUrl.mockResolvedValue('https://signed.example/file');

      const result = await service.getDownloadUrl('document-1', 'user-1', 'user');

      expect(result.url).toBe('https://signed.example/file');
      const msLeft = new Date(result.expires_at).getTime() - Date.now();
      expect(msLeft).toBeGreaterThan(9 * 60 * 1000);
      expect(msLeft).toBeLessThanOrEqual(10 * 60 * 1000 + 5000);
      expect(uploadService.createTemporaryDownloadUrl).toHaveBeenCalledWith(
        'cloudinary/private-1',
        'pdf',
        'application/pdf',
        'raw',
      );
    });

    it('falls back to the "raw" format when none is stored', async () => {
      prisma.documentVault.findUnique.mockResolvedValue(row({ storage_format: null }));
      uploadService.createTemporaryDownloadUrl.mockResolvedValue('u');

      await service.getDownloadUrl('document-1', 'user-1', 'user');

      expect(uploadService.createTemporaryDownloadUrl.mock.calls[0][1]).toBe('raw');
    });

    it('lets the property owner and an admin download', async () => {
      prisma.documentVault.findUnique.mockResolvedValue(row());
      uploadService.createTemporaryDownloadUrl.mockResolvedValue('u');

      await expect(service.getDownloadUrl('document-1', 'owner-1', 'user')).resolves.toBeDefined();
      await expect(service.getDownloadUrl('document-1', 'admin-1', 'admin')).resolves.toBeDefined();
    });
  });

  // ────────────────────────── public QR verify ────────────────────────
  describe('verifyDocumentByToken', () => {
    const scanRow = (o: Record<string, any> = {}) =>
      makeDoc({
        user: { first_name: 'Ada', last_name: 'Okafor' },
        property: { property_title: 'Lekki Duplex', city: 'Lagos', state: 'Lagos' },
        ...o,
      });

    it.each([
      ['empty', ''],
      ['too short', 'abc'],
      ['63 characters', 'a'.repeat(63)],
      ['65 characters', 'a'.repeat(65)],
      ['not hex', 'g'.repeat(64)],
      ['undefined', undefined],
    ])('returns 404 for a malformed token (%s) without touching the database', async (_l, token) => {
      await expect(service.verifyDocumentByToken(token as any)).rejects.toThrow(NotFoundException);
      expect(prisma.documentVault.findUnique).not.toHaveBeenCalled();
    });

    it('tolerates stray spaces and capital letters from scanners', async () => {
      prisma.documentVault.findUnique.mockResolvedValue(scanRow());

      await service.verifyDocumentByToken(`  ${TOKEN.toUpperCase()} `);

      expect(prisma.documentVault.findUnique.mock.calls[0][0].where).toEqual({ qr_token: TOKEN });
    });

    it('returns 404 for a well-formed token nobody owns', async () => {
      prisma.documentVault.findUnique.mockResolvedValue(null);
      await expect(service.verifyDocumentByToken(TOKEN)).rejects.toThrow(NotFoundException);
    });

    it('reports a verified document as verified', async () => {
      const verifiedAt = new Date('2026-10-02T09:00:00Z');
      prisma.documentVault.findUnique.mockResolvedValue(
        scanRow({ status: 'verified', verified_at: verifiedAt }),
      );

      const result = await service.verifyDocumentByToken(TOKEN);

      expect(result.verified).toBe(true);
      expect(result.is_admin_verified).toBe(true);
      expect(result.status).toBe('verified');
      expect(result.verified_at).toEqual(verifiedAt);
    });

    it.each(['pending', 'rejected', 'revoked'])(
      'never reports a %s document as verified',
      async (status) => {
        prisma.documentVault.findUnique.mockResolvedValue(
          scanRow({ status, verified_at: new Date() }),
        );

        const result = await service.verifyDocumentByToken(TOKEN);

        expect(result.verified).toBe(false);
        expect(result.is_admin_verified).toBe(false);
        expect(result.status).toBe(status);
        expect(result.verified_at).toBeNull();
      },
    );

    it('warns clearly when a document is revoked or rejected', async () => {
      prisma.documentVault.findUnique.mockResolvedValue(scanRow({ status: 'revoked' }));
      expect((await service.verifyDocumentByToken(TOKEN)).message).toMatch(/no longer valid/i);

      prisma.documentVault.findUnique.mockResolvedValue(scanRow({ status: 'rejected' }));
      expect((await service.verifyDocumentByToken(TOKEN)).message).toMatch(/NOT accepted/);
    });

    it('masks the owner name to first name plus last initial', async () => {
      prisma.documentVault.findUnique.mockResolvedValue(scanRow());

      const result = await service.verifyDocumentByToken(TOKEN);

      expect(result.owner_name).toBe('Ada O.');
      expect(result.owner).toEqual({ first_name: 'Ada', last_name: 'O.' });
    });

    it('copes with an owner who has no last name', async () => {
      prisma.documentVault.findUnique.mockResolvedValue(
        scanRow({ user: { first_name: 'Ada', last_name: '' } }),
      );

      const result = await service.verifyDocumentByToken(TOKEN);

      expect(result.owner_name).toBe('Ada');
      expect(result.owner).toEqual({ first_name: 'Ada', last_name: '' });
    });

    it('never leaks private fields to the public', async () => {
      prisma.documentVault.findUnique.mockResolvedValue(
        scanRow({
          status: 'revoked',
          status_reason: 'Suspected fraud',
          document_url: 'https://legacy.example/secret.pdf',
          user: { first_name: 'Ada', last_name: 'Okafor', email: 'ada@example.com', id: 'user-1' },
        }),
      );

      const result = await service.verifyDocumentByToken(TOKEN);
      const json = JSON.stringify(result);

      for (const secret of [
        'Suspected fraud',
        'legacy.example',
        'ada@example.com',
        'cloudinary/private-1',
        'user-1',
        TOKEN,
      ]) {
        expect(json).not.toContain(secret);
      }
      expect(result).not.toHaveProperty('status_reason');
      expect(result).not.toHaveProperty('document_url');
    });
  });

  // ───────────────────────────── admin moves ──────────────────────────
  describe('admin status changes', () => {
    const actions = {
      verify: () => service.adminVerifyDocument('document-1', 'admin-1'),
      reject: () => service.adminRejectDocument('document-1', 'admin-1', 'Does not match'),
      revoke: () => service.adminRevokeDocument('document-1', 'admin-1', 'Suspected fraud'),
      restore: () => service.adminRestoreDocument('document-1', 'admin-1'),
    };
    const target = { verify: 'verified', reject: 'rejected', revoke: 'revoked', restore: 'pending' };
    const allowedFrom: Record<keyof typeof actions, string[]> = {
      verify: ['pending', 'rejected'],
      reject: ['pending'],
      revoke: ['verified'],
      restore: ['rejected', 'revoked'],
    };
    const matrix: [keyof typeof actions, string, boolean][] = [];
    for (const action of Object.keys(actions) as (keyof typeof actions)[]) {
      for (const from of ['pending', 'verified', 'rejected', 'revoked']) {
        matrix.push([action, from, allowedFrom[action].includes(from)]);
      }
    }

    it.each(matrix)('%s from %s -> allowed: %s', async (action, from, allowed) => {
      prisma.documentVault.findUnique.mockResolvedValue(makeDoc({ status: from }));
      prisma.documentVault.updateMany.mockResolvedValue({ count: 1 });

      if (allowed) {
        const result = await actions[action]();
        expect(result.status).toBe(target[action]);
        expect(prisma.documentVault.updateMany).toHaveBeenCalledTimes(1);
      } else {
        await expect(actions[action]()).rejects.toThrow(ConflictException);
        expect(prisma.documentVault.updateMany).not.toHaveBeenCalled();
      }
    });

    it('returns 404 for an unknown document', async () => {
      prisma.documentVault.findUnique.mockResolvedValue(null);
      await expect(actions.verify()).rejects.toThrow(NotFoundException);
    });

    it('only applies a change if the status is still an allowed one', async () => {
      prisma.documentVault.findUnique.mockResolvedValue(makeDoc({ status: 'pending' }));
      prisma.documentVault.updateMany.mockResolvedValue({ count: 1 });

      await actions.verify();

      expect(prisma.documentVault.updateMany.mock.calls[0][0].where).toEqual({
        id: 'document-1',
        status: { in: ['pending', 'rejected'] },
      });
    });

    it('returns 409 when another admin changed the document first', async () => {
      prisma.documentVault.findUnique.mockResolvedValue(makeDoc({ status: 'pending' }));
      prisma.documentVault.updateMany.mockResolvedValue({ count: 0 });

      await expect(actions.verify()).rejects.toThrow(ConflictException);
    });

    describe('what gets written', () => {
      const written = () => prisma.documentVault.updateMany.mock.calls[0][0].data;
      beforeEach(() => {
        prisma.documentVault.updateMany.mockResolvedValue({ count: 1 });
      });

      it('verify records who and when', async () => {
        prisma.documentVault.findUnique.mockResolvedValue(makeDoc({ status: 'pending' }));
        await actions.verify();

        expect(written()).toMatchObject({
          status: 'verified',
          is_verified: true,
          verified_by: 'admin-1',
          status_changed_by: 'admin-1',
          status_reason: null,
        });
        expect(written().verified_at).toBeInstanceOf(Date);
      });

      it('reject stores a trimmed reason and clears any approval', async () => {
        prisma.documentVault.findUnique.mockResolvedValue(makeDoc({ status: 'pending' }));
        await service.adminRejectDocument('document-1', 'admin-1', '  Mismatch  ');

        expect(written()).toMatchObject({
          status: 'rejected',
          status_reason: 'Mismatch',
          is_verified: false,
          verified_at: null,
          verified_by: null,
        });
      });

      it('revoke keeps the original approval history', async () => {
        prisma.documentVault.findUnique.mockResolvedValue(makeDoc({ status: 'verified' }));
        await actions.revoke();

        expect(written()).toMatchObject({
          status: 'revoked',
          is_verified: false,
          status_reason: 'Suspected fraud',
        });
        expect(written()).not.toHaveProperty('verified_at');
        expect(written()).not.toHaveProperty('verified_by');
      });

      it('restore puts the document back in review, reason optional', async () => {
        prisma.documentVault.findUnique.mockResolvedValue(makeDoc({ status: 'revoked' }));
        await actions.restore();

        expect(written()).toMatchObject({
          status: 'pending',
          is_verified: false,
          status_reason: null,
          verified_at: null,
          verified_by: null,
        });
      });
    });
  });

  // ──────────────────────────── admin listing ─────────────────────────
  describe('getAllDocuments', () => {
    beforeEach(() => {
      prisma.documentVault.findMany.mockResolvedValue([
        makeDoc({ status: 'verified' }),
        makeDoc({ status: 'pending' }),
        makeDoc({ status: 'pending' }),
        makeDoc({ status: 'rejected' }),
        makeDoc({ status: 'revoked' }),
      ]);
    });
    const where = () => prisma.documentVault.findMany.mock.calls[0][0].where;

    it('has no filter by default and counts every status', async () => {
      const result = await service.getAllDocuments();

      expect(where()).toEqual({});
      expect(result).toMatchObject({ total: 5, verified: 1, pending: 2, rejected: 1, revoked: 1 });
    });

    it('filters by status', async () => {
      await service.getAllDocuments(undefined, 'pending' as any);
      expect(where()).toEqual({ status: 'pending' });
    });

    it('still supports the older is_verified filter', async () => {
      await service.getAllDocuments('true');
      expect(where()).toEqual({ is_verified: true });
    });

    it('prefers status over is_verified when both are given', async () => {
      await service.getAllDocuments('true', 'rejected' as any);
      expect(where()).toEqual({ status: 'rejected' });
    });
  });

  // ─────────────────────────────── delete ─────────────────────────────
  describe('deleteDocument', () => {
    it('returns 404 for an unknown document', async () => {
      prisma.documentVault.findUnique.mockResolvedValue(null);
      await expect(service.deleteDocument('x', 'user-1', 'user')).rejects.toThrow(NotFoundException);
    });

    it('returns 403 to someone who is neither the owner nor an admin', async () => {
      prisma.documentVault.findUnique.mockResolvedValue(makeDoc());
      await expect(service.deleteDocument('document-1', 'stranger', 'user')).rejects.toThrow(
        ForbiddenException,
      );
      expect(prisma.documentVault.delete).not.toHaveBeenCalled();
    });

    it('blocks deleting a verified document, even for an admin', async () => {
      prisma.documentVault.findUnique.mockResolvedValue(makeDoc({ status: 'verified' }));

      await expect(service.deleteDocument('document-1', 'user-1', 'user')).rejects.toThrow(
        ConflictException,
      );
      await expect(service.deleteDocument('document-1', 'admin-1', 'admin')).rejects.toThrow(
        ConflictException,
      );
      expect(prisma.documentVault.delete).not.toHaveBeenCalled();
      expect(uploadService.deletePrivateFile).not.toHaveBeenCalled();
    });

    it.each(['pending', 'rejected', 'revoked'])('allows the owner to delete a %s document', async (status) => {
      prisma.documentVault.findUnique.mockResolvedValue(makeDoc({ status }));
      prisma.documentVault.delete.mockResolvedValue({});

      await service.deleteDocument('document-1', 'user-1', 'user');

      expect(prisma.documentVault.delete).toHaveBeenCalledWith({ where: { id: 'document-1' } });
    });

    it('lets an admin delete someone else\'s non-verified document', async () => {
      prisma.documentVault.findUnique.mockResolvedValue(makeDoc({ status: 'rejected' }));
      prisma.documentVault.delete.mockResolvedValue({});

      await expect(service.deleteDocument('document-1', 'admin-1', 'admin')).resolves.toBeDefined();
    });

    it('removes the database row first, then the stored file', async () => {
      prisma.documentVault.findUnique.mockResolvedValue(makeDoc());
      prisma.documentVault.delete.mockResolvedValue({});

      await service.deleteDocument('document-1', 'user-1', 'user');

      expect(uploadService.deletePrivateFile).toHaveBeenCalledWith(
        'cloudinary/private-1',
        'application/pdf',
        'raw',
      );
      expect(prisma.documentVault.delete.mock.invocationCallOrder[0]).toBeLessThan(
        uploadService.deletePrivateFile.mock.invocationCallOrder[0],
      );
    });
  });
});