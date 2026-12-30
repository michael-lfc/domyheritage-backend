import { randomUUID } from 'crypto';
import { InspectionStorageClient } from '../src/inspections/storage/inspection-storage.client';

/**
 * LIVE check against the real Cloudinary account.
 *
 * Skipped unless you opt in (it uploads two tiny files and deletes them).
 * The e2e runner does not load your .env, so pass the keys on the command line:
 *
 *   Git Bash:
 *   RUN_LIVE_CLOUDINARY=true \
 *   CLOUDINARY_CLOUD_NAME=your_cloud_name \
 *   CLOUDINARY_API_KEY=your_key \
 *   CLOUDINARY_API_SECRET=your_secret \
 *   npm run test:e2e -- inspections-live
 *
 * The test proves the
 * one thing the mocked tests cannot: that Cloudinary really honours the signed
 * "overwrite=false" and refuses to replace a file that is already stored.
 */
const live =
  process.env.RUN_LIVE_CLOUDINARY === 'true' &&
  !!process.env.CLOUDINARY_CLOUD_NAME &&
  !!process.env.CLOUDINARY_API_KEY &&
  !!process.env.CLOUDINARY_API_SECRET;

const suite = live ? describe : describe.skip;

// Two different valid PNGs: 4x4 red (73 bytes) and 16x16 blue (79 bytes).
const RED_4X4 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAIAAAAmkwkpAAAAEElEQVR42mM4IScHRwzEcQCxYxBB00rMDQAAAABJRU5ErkJggg==';
const BLUE_16X16 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAFklEQVR42mOQkztBEmIY1TCqYfhqAACQUwQQlNl6vgAAAABJRU5ErkJggg==';

suite('Cloudinary upload protection (live)', () => {
  jest.setTimeout(60000);

  let storage: InspectionStorageClient;
  const publicId = `domyheritage/inspections-live-test/${randomUUID()}`;

  beforeAll(() => {
    storage = new InspectionStorageClient({
      get: (key: string, fallback?: unknown) => {
        const values: Record<string, string | undefined> = {
          'cloudinary.cloudName': process.env.CLOUDINARY_CLOUD_NAME,
          'cloudinary.apiKey': process.env.CLOUDINARY_API_KEY,
          'cloudinary.apiSecret': process.env.CLOUDINARY_API_SECRET,
        };
        return values[key] ?? fallback;
      },
    } as any);
  });

  afterAll(async () => {
    await storage.deleteAsset(publicId, 'image');
  });

  /** Uploads like the browser does: signed fields plus the file. */
  async function upload(file: string, signed: Record<string, string | number>, signature: string) {
    const form = new FormData();
    Object.entries({ ...signed, api_key: storage.apiKey, signature }).forEach(([key, value]) =>
      form.append(key, String(value)),
    );
    form.append('file', file);

    const response = await fetch(
      `https://api.cloudinary.com/v1_1/${storage.cloudName}/image/upload`,
      { method: 'POST', body: form },
    );
    return { status: response.status, body: await response.json() };
  }

  it('does not let the same signed pass replace a stored file', async () => {
    // Exactly the parameters InspectionMediaService signs.
    const signed = {
      allowed_formats: 'jpg,jpeg,png,webp',
      overwrite: 'false',
      public_id: publicId,
      timestamp: Math.floor(Date.now() / 1000),
      type: 'authenticated',
    };
    const signature = storage.signUpload(signed);

    const first = await upload(RED_4X4, signed, signature);
    expect(first.status).toBe(200);
    expect(first.body.bytes).toBe(73);

    // The same pass, used again with a DIFFERENT file.
    const second = await upload(BLUE_16X16, signed, signature);
    expect(second.status).toBe(200);

    // What is stored is still the first file.
    const stored = await storage.getAsset(publicId, 'image');
    expect(stored).not.toBeNull();
    expect(stored!.bytes).toBe(73);
    expect(stored!.type).toBe('authenticated');
  });

  it('the signature fails if the client drops overwrite=false', async () => {
    const signed = {
      allowed_formats: 'jpg,jpeg,png,webp',
      overwrite: 'false',
      public_id: `${publicId}-b`,
      timestamp: Math.floor(Date.now() / 1000),
      type: 'authenticated',
    };
    const signature = storage.signUpload(signed);

    // Same signature, but without the overwrite field.
    const { overwrite, ...withoutOverwrite } = signed;
    const result = await upload(RED_4X4, withoutOverwrite, signature);

    expect(result.status).toBe(401);
  });
});