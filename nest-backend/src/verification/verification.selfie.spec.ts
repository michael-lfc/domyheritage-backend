import { NotFoundException } from '@nestjs/common';
import { VerificationService } from './verification.service';

describe('VerificationService – stored KYC selfie for manual review', () => {
  const DOCUMENT_ID = 'doc-1';
  const USER_ID = 'user-1';
  const ADMIN_ID = 'admin-1';

  const selfieFile = {
    buffer: Buffer.from('fake-selfie-bytes'),
    mimetype: 'image/jpeg',
    size: 17,
  } as Express.Multer.File;

  const newUpload = {
    storage_object_id: 'domyheritage/kyc/selfies/new-selfie',
    storage_format: 'jpg',
    storage_resource_type: 'image',
    mime_type: 'image/jpeg',
    file_size: 17,
  };

  // Builds the service with fully mocked collaborators. `calls` records the order
  // in which the important steps happen, so tests can prove "stored BEFORE sent".
  const build = (options: { previousSelfieId?: string | null } = {}) => {
    const calls: string[] = [];

    const prisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue({ first_name: 'Ada', last_name: 'Obi' }),
      },
      verificationDocument: {
        findFirst: jest.fn().mockResolvedValue({
          id: DOCUMENT_ID,
          storage_object_id: 'domyheritage/kyc/doc',
          storage_format: 'jpg',
          storage_resource_type: 'image',
          mime_type: 'image/jpeg',
          selfie_storage_object_id: options.previousSelfieId ?? null,
          selfie_storage_resource_type: options.previousSelfieId ? 'image' : null,
          selfie_mime_type: options.previousSelfieId ? 'image/jpeg' : null,
        }),
        update: jest.fn().mockImplementation(async () => {
          calls.push('db:update');
        }),
        findUnique: jest.fn(),
        findMany: jest.fn(),
        count: jest.fn(),
      },
      auditLog: {
        create: jest.fn().mockImplementation(async () => {
          calls.push('audit:create');
        }),
      },
    };

    const dojah = {
      isEnabled: jest.fn((feature: string) => feature === 'liveness'),
      checkLiveness: jest.fn().mockImplementation(async () => {
        calls.push('dojah:liveness');
        return { passed: true, probability: 0.97 };
      }),
    };

    const uploadService = {
      uploadPrivateDocument: jest.fn().mockImplementation(async () => {
        calls.push('storage:upload');
        return newUpload;
      }),
      deletePrivateFile: jest.fn().mockImplementation(async () => {
        calls.push('storage:delete');
      }),
      createTemporaryDownloadUrl: jest.fn().mockImplementation(async () => {
        calls.push('storage:signed-url');
        return 'https://signed.example/selfie';
      }),
    };

    const service = new VerificationService(
      prisma as any,
      { get: jest.fn() } as any,
      dojah as any,
      uploadService as any,
      {} as any,
      {} as any,
    );

    // The check-saving and auto-approval steps are covered elsewhere; keep these tests focused.
    jest.spyOn(service as any, 'saveCheck').mockResolvedValue(undefined);
    jest.spyOn(service as any, 'approveIfAllChecksPassed').mockResolvedValue(false);

    return { service, prisma, dojah, uploadService, calls };
  };

  describe('verifySelfie', () => {
    it('stores the selfie privately before the provider checks run', async () => {
      const { service, prisma, uploadService, calls } = build();

      await service.verifySelfie(USER_ID, selfieFile);

      expect(uploadService.uploadPrivateDocument).toHaveBeenCalledWith(
        selfieFile,
        'domyheritage/kyc/selfies',
      );
      expect(prisma.verificationDocument.update).toHaveBeenCalledWith({
        where: { id: DOCUMENT_ID },
        data: {
          selfie_storage_object_id: newUpload.storage_object_id,
          selfie_storage_format: 'jpg',
          selfie_storage_resource_type: 'image',
          selfie_mime_type: 'image/jpeg',
          selfie_file_size: 17,
        },
      });
      expect(calls.indexOf('storage:upload')).toBeLessThan(calls.indexOf('db:update'));
      expect(calls.indexOf('db:update')).toBeLessThan(calls.indexOf('dojah:liveness'));
    });

    it('does not delete anything when there was no earlier selfie', async () => {
      const { service, uploadService } = build({ previousSelfieId: null });

      await service.verifySelfie(USER_ID, selfieFile);

      expect(uploadService.deletePrivateFile).not.toHaveBeenCalled();
    });

    it('deletes the earlier selfie after a retry replaces it', async () => {
      const { service, uploadService, calls } = build({ previousSelfieId: 'domyheritage/kyc/selfies/old' });

      await service.verifySelfie(USER_ID, selfieFile);

      expect(uploadService.deletePrivateFile).toHaveBeenCalledTimes(1);
      expect(uploadService.deletePrivateFile).toHaveBeenCalledWith(
        'domyheritage/kyc/selfies/old',
        'image/jpeg',
        'image',
      );
      // The old file may only go once the database points at the new one.
      expect(calls.indexOf('db:update')).toBeLessThan(calls.indexOf('storage:delete'));
    });

    it('still succeeds when removing the earlier selfie fails', async () => {
      const { service, uploadService } = build({ previousSelfieId: 'domyheritage/kyc/selfies/old' });
      uploadService.deletePrivateFile.mockRejectedValueOnce(new Error('cloudinary down'));

      await expect(service.verifySelfie(USER_ID, selfieFile)).resolves.toMatchObject({
        liveness: { passed: true },
      });
    });

    it('removes the new file and stops when saving its reference fails', async () => {
      const { service, prisma, dojah, uploadService } = build();
      prisma.verificationDocument.update.mockRejectedValueOnce(new Error('db down'));

      await expect(service.verifySelfie(USER_ID, selfieFile)).rejects.toThrow('db down');

      expect(uploadService.deletePrivateFile).toHaveBeenCalledWith(
        newUpload.storage_object_id,
        'image/jpeg',
        'image',
      );
      expect(dojah.checkLiveness).not.toHaveBeenCalled();
    });
  });

  describe('getSelfieViewUrl', () => {
    const storedSelfie = {
      id: DOCUMENT_ID,
      user_id: USER_ID,
      selfie_storage_object_id: 'domyheritage/kyc/selfies/new-selfie',
      selfie_storage_format: 'jpg',
      selfie_storage_resource_type: 'image',
      selfie_mime_type: 'image/jpeg',
    };

    it('returns 404 when the verification document does not exist', async () => {
      const { service, prisma, uploadService } = build();
      prisma.verificationDocument.findUnique.mockResolvedValue(null);

      await expect(service.getSelfieViewUrl(DOCUMENT_ID, ADMIN_ID)).rejects.toBeInstanceOf(NotFoundException);
      expect(uploadService.createTemporaryDownloadUrl).not.toHaveBeenCalled();
    });

    it('returns 404 and issues no link when no selfie is stored', async () => {
      const { service, prisma, uploadService } = build();
      prisma.verificationDocument.findUnique.mockResolvedValue({ ...storedSelfie, selfie_storage_object_id: null });

      await expect(service.getSelfieViewUrl(DOCUMENT_ID, ADMIN_ID)).rejects.toThrow(/No stored selfie/);
      expect(uploadService.createTemporaryDownloadUrl).not.toHaveBeenCalled();
      expect(prisma.auditLog.create).not.toHaveBeenCalled();
    });

    it('writes the audit row first, then returns a 5-minute link', async () => {
      const { service, prisma, uploadService, calls } = build();
      prisma.verificationDocument.findUnique.mockResolvedValue(storedSelfie);

      const result = await service.getSelfieViewUrl(DOCUMENT_ID, ADMIN_ID);

      expect(prisma.auditLog.create).toHaveBeenCalledWith({
        data: {
          admin_id: ADMIN_ID,
          user_id: USER_ID,
          action: 'VIEW_KYC_SELFIE',
          details: { verification_document_id: DOCUMENT_ID },
        },
      });
      expect(uploadService.createTemporaryDownloadUrl).toHaveBeenCalledWith(
        storedSelfie.selfie_storage_object_id,
        'jpg',
        'image/jpeg',
        'image',
        300,
      );
      expect(calls.indexOf('audit:create')).toBeLessThan(calls.indexOf('storage:signed-url'));
      expect(result.url).toBe('https://signed.example/selfie');
      expect(new Date(result.expires_at).getTime()).toBeGreaterThan(Date.now());
    });

    it('issues no link when the audit row cannot be written', async () => {
      const { service, prisma, uploadService } = build();
      prisma.verificationDocument.findUnique.mockResolvedValue(storedSelfie);
      prisma.auditLog.create.mockRejectedValueOnce(new Error('audit db down'));

      await expect(service.getSelfieViewUrl(DOCUMENT_ID, ADMIN_ID)).rejects.toThrow('audit db down');
      expect(uploadService.createTemporaryDownloadUrl).not.toHaveBeenCalled();
    });
  });

  describe('getPendingVerifications', () => {
    it('reports selfie_viewable without ever returning the storage reference', async () => {
      const { service, prisma } = build();
      prisma.verificationDocument.findMany.mockResolvedValue([
        {
          id: 'doc-with-selfie',
          document_type: 'national_id',
          document_purpose: 'primary_identity',
          status: 'pending',
          mime_type: 'image/jpeg',
          file_size: 100,
          storage_object_id: 'domyheritage/kyc/doc-a',
          selfie_storage_object_id: 'domyheritage/kyc/selfies/a',
          created_at: new Date(),
          kyc_checks: [],
          user: { id: USER_ID },
        },
        {
          id: 'doc-without-selfie',
          document_type: 'national_id',
          document_purpose: 'primary_identity',
          status: 'pending',
          mime_type: 'image/jpeg',
          file_size: 100,
          storage_object_id: 'domyheritage/kyc/doc-b',
          selfie_storage_object_id: null,
          created_at: new Date(),
          kyc_checks: [],
          user: { id: 'user-2' },
        },
      ]);
      prisma.verificationDocument.count.mockResolvedValue(2);

      const page = await service.getPendingVerifications({});

      expect(page.items.map((item: any) => item.selfie_viewable)).toEqual([true, false]);
      expect(JSON.stringify(page)).not.toContain('selfies/a');
      expect(JSON.stringify(page)).not.toContain('selfie_storage_object_id');
    });
  });
});