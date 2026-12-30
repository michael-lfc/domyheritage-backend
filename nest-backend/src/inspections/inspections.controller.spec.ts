import { InspectionsController } from './inspections.controller';

describe('InspectionsController', () => {
  const user = { id: 'user-1', role: 'agent' };
  const id = 'b1f0a2c4-0000-4000-8000-000000000001';
  const mediaId = 'a1b2c3d4-0000-4000-8000-00000000aa01';

  let inspections: Record<string, jest.Mock>;
  let media: Record<string, jest.Mock>;
  let controller: InspectionsController;

  beforeEach(() => {
    inspections = {
      create: jest.fn().mockResolvedValue({ kind: 'create' }),
      list: jest.fn().mockResolvedValue({ kind: 'list' }),
      getReport: jest.fn().mockResolvedValue({ kind: 'report' }),
      assign: jest.fn().mockResolvedValue({ kind: 'assign' }),
      checkIn: jest.fn().mockResolvedValue({ kind: 'checkIn' }),
      submit: jest.fn().mockResolvedValue({ kind: 'submit' }),
      review: jest.fn().mockResolvedValue({ kind: 'review' }),
      cancel: jest.fn().mockResolvedValue({ kind: 'cancel' }),
    };
    media = {
      createUploadSignature: jest.fn().mockResolvedValue({ kind: 'signature' }),
      register: jest.fn().mockResolvedValue({ kind: 'register' }),
      getMediaUrl: jest.fn().mockResolvedValue({ kind: 'url' }),
      deleteMedia: jest.fn().mockResolvedValue({ kind: 'delete' }),
    };
    controller = new InspectionsController(inspections as any, media as any);
  });

  it('passes the logged-in user and body to create', async () => {
    const dto = { property_id: 'p-1' };
    await expect(controller.create(user, dto)).resolves.toEqual({ kind: 'create' });
    expect(inspections.create).toHaveBeenCalledWith(user, dto);
  });

  it('passes the user and query to list', async () => {
    const query: any = { page: 1, limit: 20 };
    await controller.list(user, query);
    expect(inspections.list).toHaveBeenCalledWith(user, query);
  });

  it('passes the user and id to getOne', async () => {
    await controller.getOne(user, id);
    expect(inspections.getReport).toHaveBeenCalledWith(user, id);
  });

  it('delegates the lifecycle endpoints', async () => {
    await controller.assign(user, id, { inspector_id: 'i-1' });
    await controller.checkIn(user, id, { latitude: 6.4, longitude: 3.4 });
    await controller.submit(user, id, { summary: 'x'.repeat(20), condition_rating: 4 });
    await controller.review(user, id, { decision: 'approve' });
    await controller.cancel(user, id, { reason: 'sold' });

    expect(inspections.assign).toHaveBeenCalledWith(user, id, { inspector_id: 'i-1' });
    expect(inspections.checkIn).toHaveBeenCalledWith(user, id, { latitude: 6.4, longitude: 3.4 });
    expect(inspections.submit).toHaveBeenCalled();
    expect(inspections.review).toHaveBeenCalledWith(user, id, { decision: 'approve' });
    expect(inspections.cancel).toHaveBeenCalledWith(user, id, { reason: 'sold' });
  });

  it('delegates the media endpoints', async () => {
    await controller.uploadSignature(user, id, { media_type: 'photo' });
    await controller.registerMedia(user, id, { public_id: 'p' } as any);
    await controller.mediaUrl(user, id, mediaId);
    await controller.deleteMedia(user, id, mediaId);

    expect(media.createUploadSignature).toHaveBeenCalledWith(user, id, { media_type: 'photo' });
    expect(media.register).toHaveBeenCalled();
    expect(media.getMediaUrl).toHaveBeenCalledWith(user, id, mediaId);
    expect(media.deleteMedia).toHaveBeenCalledWith(user, id, mediaId);
  });
});