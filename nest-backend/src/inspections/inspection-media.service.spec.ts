import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { InspectionMediaService } from './inspection-media.service';
import { inspectionFolder } from './inspection.constants';

const INSPECTION_ID = 'b1f0a2c4-0000-4000-8000-000000000001';
const FOLDER = inspectionFolder(INSPECTION_ID);
const FILE_ID = `${FOLDER}/5d1e6c0a-3b2f-4f1e-9a77-0c2d4e6f8a10`;

const ADMIN = { id: 'admin-1', role: 'admin' };
const OWNER = { id: 'owner-1', role: 'landlord' };
const INSPECTOR = { id: 'insp-1', role: 'agent' };
const STRANGER = { id: 'stranger-1', role: 'user' };

const loaded = (overrides: Record<string, unknown> = {}) => ({
  id: INSPECTION_ID,
  status: 'in_progress',
  inspector_id: 'insp-1',
  property_id: 'prop-1',
  property: {
    id: 'prop-1',
    property_title: 'Cozy Bungalow',
    user_id: 'owner-1',
    landlord_id: null,
    latitude: 6.4474,
    longitude: 3.4736,
  },
  ...overrides,
});

const mediaRow = (overrides: Record<string, unknown> = {}) => ({
  id: 'm-1',
  inspection_id: INSPECTION_ID,
  uploaded_by: 'insp-1',
  media_type: 'photo',
  storage_object_id: FILE_ID,
  storage_format: 'jpg',
  storage_resource_type: 'image',
  mime_type: 'image/jpeg',
  file_size: 2_000_000,
  latitude: 6.4475,
  longitude: 3.4737,
  altitude_m: null,
  captured_at: new Date('2026-11-02T09:14:30Z'),
  distance_from_property_m: 14.8,
  location_verified: true,
  provider_uploaded_at: new Date('2026-11-02T09:15:02Z'),
  caption: null,
  created_at: new Date('2026-11-02T09:15:10Z'),
  ...overrides,
});

describe('InspectionMediaService', () => {
  let service: InspectionMediaService;
  let prisma: any;
  let storage: any;
  let current: ReturnType<typeof loaded>;

  const registerDto = (overrides: Record<string, unknown> = {}): any => ({
    public_id: FILE_ID,
    media_type: 'photo',
    latitude: 6.4475,
    longitude: 3.4737,
    captured_at: new Date(Date.now() - 60_000).toISOString(),
    ...overrides,
  });

  beforeEach(() => {
    current = loaded();

    prisma = {
      inspection: {
        findUnique: jest.fn(async () => current),
        // The guard that proves the inspection is still in the same state.
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      inspectionMedia: {
        count: jest.fn().mockResolvedValue(0),
        findUnique: jest.fn().mockResolvedValue(null),
        findFirst: jest.fn().mockResolvedValue(mediaRow()),
        create: jest.fn(async ({ data }: any) => mediaRow(data)),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      inspectionStatusHistory: { create: jest.fn().mockResolvedValue({}) },
      $transaction: jest.fn(async (fn: any) => fn(prisma)),
    };

    storage = {
      cloudName: 'demo',
      apiKey: 'key-123',
      signUpload: jest.fn().mockReturnValue('signature-abc'),
      getAsset: jest.fn().mockResolvedValue({
        public_id: FILE_ID,
        resource_type: 'image',
        type: 'authenticated',
        format: 'jpg',
        bytes: 2_000_000,
        created_at: '2026-11-02T09:15:02Z',
      }),
      deleteAsset: jest.fn().mockResolvedValue(undefined),
      createTemporaryUrl: jest.fn().mockReturnValue({
        url: 'https://signed.example/file',
        expires_at: new Date('2026-11-02T09:25:00Z'),
      }),
    };

    const config = {
      get: jest.fn((key: string) =>
        key === 'inspections.maxDistanceMeters' ? 200 : undefined,
      ),
    };

    service = new InspectionMediaService(prisma, storage, config as any);
  });

  // ───────────────────── UPLOAD SIGNATURE ─────────────────────
  describe('createUploadSignature', () => {
    it('signs a private upload into this inspection\'s folder', async () => {
      const result = await service.createUploadSignature(INSPECTOR, INSPECTION_ID, {
        media_type: 'photo',
      });

      const signed = storage.signUpload.mock.calls[0][0];
      expect(signed.type).toBe('authenticated');
      expect(signed.public_id.startsWith(`${FOLDER}/`)).toBe(true);
      expect(signed.allowed_formats).toBe('jpg,jpeg,png,webp');
      // Part of the signature, so it cannot be dropped or changed by the client.
      expect(signed.overwrite).toBe('false');

      expect(result.upload_url).toBe('https://api.cloudinary.com/v1_1/demo/image/upload');
      expect(result.fields).toEqual({
        api_key: 'key-123',
        timestamp: signed.timestamp,
        signature: 'signature-abc',
        public_id: signed.public_id,
        type: 'authenticated',
        allowed_formats: 'jpg,jpeg,png,webp',
        overwrite: 'false',
      });
      expect(result.resource_type).toBe('image');
      expect(result.max_file_bytes).toBe(15 * 1024 * 1024);
    });

    it('sends videos to the video endpoint', async () => {
      const result = await service.createUploadSignature(INSPECTOR, INSPECTION_ID, {
        media_type: 'drone_video',
      });

      expect(result.upload_url).toBe('https://api.cloudinary.com/v1_1/demo/video/upload');
      expect(result.allowed_formats).toEqual(['mp4', 'mov', 'webm']);
    });

    it('gives every request a new file name', async () => {
      await service.createUploadSignature(INSPECTOR, INSPECTION_ID, { media_type: 'photo' });
      await service.createUploadSignature(INSPECTOR, INSPECTION_ID, { media_type: 'photo' });

      const [first, second] = storage.signUpload.mock.calls.map((c: any) => c[0].public_id);
      expect(first).not.toBe(second);
    });

    it('refuses anyone but the assigned inspector', async () => {
      await expect(
        service.createUploadSignature(ADMIN, INSPECTION_ID, { media_type: 'photo' }),
      ).rejects.toBeInstanceOf(ForbiddenException);
      await expect(
        service.createUploadSignature(OWNER, INSPECTION_ID, { media_type: 'photo' }),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(storage.signUpload).not.toHaveBeenCalled();
    });

    it('answers 404 to a stranger', async () => {
      await expect(
        service.createUploadSignature(STRANGER, INSPECTION_ID, { media_type: 'photo' }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('refuses before check-in', async () => {
      current = loaded({ status: 'assigned' });

      await expect(
        service.createUploadSignature(INSPECTOR, INSPECTION_ID, { media_type: 'photo' }),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('refuses when the inspection is full', async () => {
      prisma.inspectionMedia.count.mockResolvedValue(100);

      await expect(
        service.createUploadSignature(INSPECTOR, INSPECTION_ID, { media_type: 'photo' }),
      ).rejects.toBeInstanceOf(UnprocessableEntityException);
    });
  });

  // ───────────────────── REGISTER ─────────────────────
  describe('register', () => {
    it('saves a verified photo with a server-calculated distance', async () => {
      const result = await service.register(INSPECTOR, INSPECTION_ID, registerDto());

      const data = prisma.inspectionMedia.create.mock.calls[0][0].data;
      expect(data).toEqual(
        expect.objectContaining({
          inspection_id: INSPECTION_ID,
          uploaded_by: 'insp-1',
          storage_object_id: FILE_ID,
          storage_resource_type: 'image',
          storage_format: 'jpg',
          mime_type: 'image/jpeg',
          file_size: 2_000_000,
          location_verified: true,
        }),
      );
      expect(data.distance_from_property_m).toBeLessThan(50);
      expect(data.provider_uploaded_at).toEqual(new Date('2026-11-02T09:15:02Z'));
      expect(result.url).toBe('https://signed.example/file');
    });

    it('flags media captured far from the property but still saves it', async () => {
      await service.register(
        INSPECTOR,
        INSPECTION_ID,
        registerDto({ latitude: 6.5244, longitude: 3.3792 }),
      );

      const data = prisma.inspectionMedia.create.mock.calls[0][0].data;
      expect(data.location_verified).toBe(false);
      expect(data.distance_from_property_m).toBeGreaterThan(1000);
    });

    it('records "could not check" when the property has no coordinates', async () => {
      current = loaded({
        property: { ...loaded().property, latitude: null, longitude: null },
      });

      await service.register(INSPECTOR, INSPECTION_ID, registerDto());

      const data = prisma.inspectionMedia.create.mock.calls[0][0].data;
      expect(data.location_verified).toBeNull();
      expect(data.distance_from_property_m).toBeNull();
    });

    it('rejects an upload from another inspection\'s folder', async () => {
      await expect(
        service.register(
          INSPECTOR,
          INSPECTION_ID,
          registerDto({ public_id: 'domyheritage/inspections/other-id/abc' }),
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(storage.getAsset).not.toHaveBeenCalled();
    });

    it('rejects a path trick that only starts with the folder name', async () => {
      await expect(
        service.register(
          INSPECTOR,
          INSPECTION_ID,
          registerDto({ public_id: `${FOLDER}-evil/abc` }),
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects a file already registered', async () => {
      prisma.inspectionMedia.findUnique.mockResolvedValue({ id: 'existing' });

      await expect(
        service.register(INSPECTOR, INSPECTION_ID, registerDto()),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('turns a database duplicate (race) into a 409', async () => {
      prisma.inspectionMedia.create.mockRejectedValue({ code: 'P2002' });

      await expect(
        service.register(INSPECTOR, INSPECTION_ID, registerDto()),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('rejects a file Cloudinary does not have', async () => {
      storage.getAsset.mockResolvedValue(null);

      await expect(
        service.register(INSPECTOR, INSPECTION_ID, registerDto()),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.inspectionMedia.create).not.toHaveBeenCalled();
    });

    it('rejects and deletes a file that is not private', async () => {
      storage.getAsset.mockResolvedValue({
        type: 'upload', format: 'jpg', bytes: 1000, created_at: null,
      });

      await expect(
        service.register(INSPECTOR, INSPECTION_ID, registerDto()),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(storage.deleteAsset).toHaveBeenCalledWith(FILE_ID, 'image');
    });

    it('rejects and deletes a file in the wrong format', async () => {
      storage.getAsset.mockResolvedValue({
        type: 'authenticated', format: 'gif', bytes: 1000, created_at: null,
      });

      await expect(
        service.register(INSPECTOR, INSPECTION_ID, registerDto()),
      ).rejects.toThrow(/must be one of/);
      expect(storage.deleteAsset).toHaveBeenCalledTimes(1);
    });

    it('rejects and deletes a file that is too big', async () => {
      storage.getAsset.mockResolvedValue({
        type: 'authenticated', format: 'jpg', bytes: 16 * 1024 * 1024, created_at: null,
      });

      await expect(
        service.register(INSPECTOR, INSPECTION_ID, registerDto()),
      ).rejects.toThrow(/too large/);
      expect(storage.deleteAsset).toHaveBeenCalledTimes(1);
    });

    it('accepts a big file where the type allows it (360 photo)', async () => {
      storage.getAsset.mockResolvedValue({
        type: 'authenticated', format: 'jpg', bytes: 30 * 1024 * 1024, created_at: null,
      });

      await expect(
        service.register(INSPECTOR, INSPECTION_ID, registerDto({ media_type: 'photo_360' })),
      ).resolves.toBeDefined();
    });

    it('asks Cloudinary on the video endpoint for a drone video', async () => {
      storage.getAsset.mockResolvedValue({
        type: 'authenticated', format: 'mp4', bytes: 5_000_000, created_at: null,
      });

      await service.register(
        INSPECTOR,
        INSPECTION_ID,
        registerDto({ media_type: 'drone_video', altitude_m: 42.5 }),
      );

      expect(storage.getAsset).toHaveBeenCalledWith(FILE_ID, 'video');
      const data = prisma.inspectionMedia.create.mock.calls[0][0].data;
      expect(data.mime_type).toBe('video/mp4');
      expect(data.altitude_m).toBe(42.5);
    });

    it('rejects a capture time in the future', async () => {
      await expect(
        service.register(
          INSPECTOR,
          INSPECTION_ID,
          registerDto({ captured_at: new Date(Date.now() + 3600_000).toISOString() }),
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects a capture time older than 30 days', async () => {
      await expect(
        service.register(
          INSPECTOR,
          INSPECTION_ID,
          registerDto({ captured_at: new Date(Date.now() - 40 * 86400_000).toISOString() }),
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('refuses anyone but the assigned inspector', async () => {
      await expect(
        service.register(ADMIN, INSPECTION_ID, registerDto()),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('refuses when the inspection is not in progress', async () => {
      current = loaded({ status: 'submitted' });

      await expect(
        service.register(INSPECTOR, INSPECTION_ID, registerDto()),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    describe('when the inspection changes while the file is being checked', () => {
      it('saves the row only under a guard on status AND inspector', async () => {
        await service.register(INSPECTOR, INSPECTION_ID, registerDto());

        expect(prisma.inspection.updateMany).toHaveBeenCalledWith({
          where: { id: INSPECTION_ID, status: 'in_progress', inspector_id: 'insp-1' },
          data: { updated_at: expect.any(Date) },
        });
        expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      });

      it('does NOT save the file if the report was submitted meanwhile', async () => {
        // The first check (before calling Cloudinary) still sees in_progress;
        // by the time we save, someone has submitted it.
        prisma.inspection.updateMany.mockResolvedValue({ count: 0 });

        await expect(
          service.register(INSPECTOR, INSPECTION_ID, registerDto()),
        ).rejects.toBeInstanceOf(ConflictException);

        expect(storage.getAsset).toHaveBeenCalled();
        expect(prisma.inspectionMedia.create).not.toHaveBeenCalled();
      });

      it('does NOT save the file if the inspector was changed meanwhile', async () => {
        prisma.inspection.updateMany.mockResolvedValue({ count: 0 });

        await expect(
          service.register(INSPECTOR, INSPECTION_ID, registerDto()),
        ).rejects.toThrow(/no longer in progress/);
      });

      it('does not delete the Cloudinary file when the save is refused', async () => {
        // Another request might have registered the very same file.
        prisma.inspection.updateMany.mockResolvedValue({ count: 0 });
        storage.deleteAsset.mockClear();

        await expect(
          service.register(INSPECTOR, INSPECTION_ID, registerDto()),
        ).rejects.toBeInstanceOf(ConflictException);

        expect(storage.deleteAsset).not.toHaveBeenCalled();
      });

      it('counts media again under the lock, so a rush cannot pass the limit', async () => {
        // Early check sees room; under the lock the inspection is full.
        prisma.inspectionMedia.count
          .mockResolvedValueOnce(99)
          .mockResolvedValueOnce(100);

        await expect(
          service.register(INSPECTOR, INSPECTION_ID, registerDto()),
        ).rejects.toBeInstanceOf(UnprocessableEntityException);
        expect(prisma.inspectionMedia.create).not.toHaveBeenCalled();
      });
    });
  });

  // ───────────────────── FRESH LINK ─────────────────────
  describe('getMediaUrl', () => {
    it('gives the inspector a fresh link', async () => {
      const result = await service.getMediaUrl(INSPECTOR, INSPECTION_ID, 'm-1');

      expect(result).toEqual({
        media_id: 'm-1',
        url: 'https://signed.example/file',
        url_expires_at: '2026-11-02T09:25:00.000Z',
      });
    });

    it('keeps the owner out until the report is submitted', async () => {
      await expect(
        service.getMediaUrl(OWNER, INSPECTION_ID, 'm-1'),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('lets the owner in once it is submitted', async () => {
      current = loaded({ status: 'submitted' });

      await expect(service.getMediaUrl(OWNER, INSPECTION_ID, 'm-1')).resolves.toBeDefined();
    });

    it('answers 404 for a stranger', async () => {
      await expect(
        service.getMediaUrl(STRANGER, INSPECTION_ID, 'm-1'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('answers 404 when the media is not in this inspection', async () => {
      prisma.inspectionMedia.findFirst.mockResolvedValue(null);

      await expect(
        service.getMediaUrl(INSPECTOR, INSPECTION_ID, 'other'),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.inspectionMedia.findFirst).toHaveBeenCalledWith({
        where: { id: 'other', inspection_id: INSPECTION_ID },
      });
    });
  });

  // ───────────────────── DELETE ─────────────────────
  describe('deleteMedia', () => {
    it('deletes the row, notes it in the history, then removes the file', async () => {
      const result = await service.deleteMedia(INSPECTOR, INSPECTION_ID, 'm-1');

      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(prisma.inspectionMedia.deleteMany).toHaveBeenCalledWith({
        where: { id: 'm-1', inspection_id: INSPECTION_ID },
      });
      expect(prisma.inspectionStatusHistory.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          from_status: 'in_progress',
          to_status: 'in_progress',
          changed_by: 'insp-1',
          note: 'Media removed: photo m-1',
        }),
      });
      expect(storage.deleteAsset).toHaveBeenCalledWith(FILE_ID, 'image');
      expect(result).toEqual({ deleted: true, media_id: 'm-1' });
    });

    it('lets an admin delete from a submitted report', async () => {
      current = loaded({ status: 'submitted' });

      await expect(service.deleteMedia(ADMIN, INSPECTION_ID, 'm-1')).resolves.toBeDefined();
    });

    it('refuses the inspector after submission', async () => {
      current = loaded({ status: 'submitted' });

      await expect(
        service.deleteMedia(INSPECTOR, INSPECTION_ID, 'm-1'),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.inspectionMedia.deleteMany).not.toHaveBeenCalled();
    });

    it('keeps the file if the report was submitted a moment ago', async () => {
      // We read in_progress, then the inspector submitted before we deleted.
      prisma.inspection.updateMany.mockResolvedValue({ count: 0 });

      await expect(
        service.deleteMedia(INSPECTOR, INSPECTION_ID, 'm-1'),
      ).rejects.toBeInstanceOf(ConflictException);

      expect(prisma.inspection.updateMany).toHaveBeenCalledWith({
        where: { id: INSPECTION_ID, status: 'in_progress' },
        data: { updated_at: expect.any(Date) },
      });
      expect(prisma.inspectionMedia.deleteMany).not.toHaveBeenCalled();
      expect(storage.deleteAsset).not.toHaveBeenCalled();
    });

    it('answers 404 when someone already deleted that media', async () => {
      prisma.inspectionMedia.deleteMany.mockResolvedValue({ count: 0 });

      await expect(
        service.deleteMedia(INSPECTOR, INSPECTION_ID, 'm-1'),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(storage.deleteAsset).not.toHaveBeenCalled();
    });

    it('never lets the owner delete', async () => {
      await expect(
        service.deleteMedia(OWNER, INSPECTION_ID, 'm-1'),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('answers 404 for media that is not in this inspection', async () => {
      prisma.inspectionMedia.findFirst.mockResolvedValue(null);

      await expect(
        service.deleteMedia(INSPECTOR, INSPECTION_ID, 'other'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  // ───────────────────── RESPONSE SHAPE ─────────────────────
  describe('toResponse', () => {
    it('shapes a row for the API with a temporary link and ISO dates', () => {
      const dto = service.toResponse(mediaRow() as any);

      expect(dto).toEqual({
        id: 'm-1',
        media_type: 'photo',
        url: 'https://signed.example/file',
        url_expires_at: '2026-11-02T09:25:00.000Z',
        mime_type: 'image/jpeg',
        file_size: 2_000_000,
        latitude: 6.4475,
        longitude: 3.4737,
        altitude_m: null,
        captured_at: '2026-11-02T09:14:30.000Z',
        distance_from_property_m: 14.8,
        location_verified: true,
        provider_uploaded_at: '2026-11-02T09:15:02.000Z',
        caption: null,
        uploaded_by: 'insp-1',
        created_at: '2026-11-02T09:15:10.000Z',
      });
    });

    it('never exposes the storage identifier', () => {
      expect(JSON.stringify(service.toResponse(mediaRow() as any))).not.toContain(
        'storage_object_id',
      );
    });
  });
});