import { BadRequestException } from '@nestjs/common';
import { MAX_PRIVATE_DOCUMENT_SIZE, UploadService } from './upload.service';

// Real first bytes of each allowed file type.
const PDF = Buffer.from('%PDF-1.4\n%test\n');
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
const WEBP = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBP')]);

const file = (buffer: Buffer, mimetype: string, size = buffer.length) =>
  ({ buffer, mimetype, size }) as Express.Multer.File;

describe('UploadService.uploadPrivateDocument validation', () => {
  let service: UploadService;
  let uploadBuffer: jest.Mock;

  beforeEach(() => {
    service = new UploadService({ get: jest.fn() } as any);
    uploadBuffer = jest.fn().mockResolvedValue({
      public_id: 'domyheritage/document-vault/abc',
      format: 'pdf',
      resource_type: 'image',
      bytes: 15,
    });
    // Cloudinary itself is never called in these tests.
    (service as any).uploadBuffer = uploadBuffer;
  });

  it('uses a 4 MB limit (Vercel rejects bodies over 4.5 MB)', () => {
    expect(MAX_PRIVATE_DOCUMENT_SIZE).toBe(4 * 1024 * 1024);
  });

  it.each([
    ['PDF', PDF, 'application/pdf'],
    ['JPEG', JPEG, 'image/jpeg'],
    ['PNG', PNG, 'image/png'],
    ['WebP', WEBP, 'image/webp'],
  ])('accepts a real %s whose type matches', async (_label, buffer, mimetype) => {
    await expect(service.uploadPrivateDocument(file(buffer, mimetype))).resolves.toBeDefined();
    expect(uploadBuffer).toHaveBeenCalledTimes(1);
  });

  it('accepts a PDF whose header is not at byte 0 (within the first 1024 bytes)', async () => {
    const buffer = Buffer.concat([Buffer.from('junk\n'), PDF]);
    await expect(
      service.uploadPrivateDocument(file(buffer, 'application/pdf')),
    ).resolves.toBeDefined();
  });

  it('accepts a file of exactly 4 MB', async () => {
    await expect(
      service.uploadPrivateDocument(file(PDF, 'application/pdf', MAX_PRIVATE_DOCUMENT_SIZE)),
    ).resolves.toBeDefined();
  });

  it('rejects a file one byte over 4 MB, before anything is uploaded', async () => {
    await expect(
      service.uploadPrivateDocument(file(PDF, 'application/pdf', MAX_PRIVATE_DOCUMENT_SIZE + 1)),
    ).rejects.toThrow(/must not exceed 4 MB/);
    expect(uploadBuffer).not.toHaveBeenCalled();
  });

  it.each([
    ['undefined', undefined],
    ['no buffer', { mimetype: 'application/pdf', size: 0 }],
    ['an empty buffer', file(Buffer.alloc(0), 'application/pdf')],
  ])('rejects a missing file (%s)', async (_label, f) => {
    await expect(service.uploadPrivateDocument(f as any)).rejects.toThrow(BadRequestException);
    expect(uploadBuffer).not.toHaveBeenCalled();
  });

  it.each([
    ['a Word file', 'application/msword'],
    ['plain text', 'text/plain'],
    ['an executable', 'application/x-msdownload'],
    ['GIF', 'image/gif'],
  ])('rejects %s by its claimed type', async (_label, mimetype) => {
    await expect(
      service.uploadPrivateDocument(file(PDF, mimetype)),
    ).rejects.toThrow(/Unsupported document type/);
    expect(uploadBuffer).not.toHaveBeenCalled();
  });

  describe('content does not match the claimed type', () => {
    it.each([
      ['text renamed to .pdf', Buffer.from('just some text'), 'application/pdf'],
      ['an executable sent as a PDF', Buffer.from('MZ\x90\x00\x03'), 'application/pdf'],
      ['a PNG claiming to be a PDF', PNG, 'application/pdf'],
      ['a PDF claiming to be a JPEG', PDF, 'image/jpeg'],
      ['a JPEG claiming to be a PNG', JPEG, 'image/png'],
      ['a RIFF file that is not WebP', Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WAVE')]), 'image/webp'],
      ['a PDF header only after 1024 bytes', Buffer.concat([Buffer.alloc(1100), PDF]), 'application/pdf'],
    ])('rejects %s', async (_label, buffer, mimetype) => {
      await expect(
        service.uploadPrivateDocument(file(buffer, mimetype)),
      ).rejects.toThrow(/does not match its type/);
      expect(uploadBuffer).not.toHaveBeenCalled();
    });
  });

  it('returns the storage reference and keeps the claimed mime type', async () => {
    const result = await service.uploadPrivateDocument(file(PDF, 'application/pdf'));

    expect(result).toMatchObject({
      storage_object_id: 'domyheritage/document-vault/abc',
      storage_format: 'pdf',
      storage_resource_type: 'image',
      mime_type: 'application/pdf',
    });
  });
});