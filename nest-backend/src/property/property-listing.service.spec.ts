import { BadRequestException, NotFoundException } from '@nestjs/common';
import { PropertyListingService } from './property-listing.service';

describe('PropertyListingService', () => {
  let prisma: any;
  let service: PropertyListingService;

  const draft = (overrides: Record<string, unknown> = {}) => ({
    id: 'prop-1', user_id: 'owner-1', status: 'draft',
    property_title: 'The Heritage Heights', property_description: 'Luxury.', property_type: 'penthouse',
    property_category: 'rent', address: '1 Admiralty Way', city: 'Lekki', state: 'Lagos',
    price: { toString: () => '450000000' }, virtual_tour: null, ownership_proof: null,
    images: [{ is_primary: true }, { is_primary: false }], document_vault: [],
    ...overrides,
  });

  beforeEach(() => {
    prisma = {
      property: {
        findUnique: jest.fn().mockResolvedValue(draft()),
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
        groupBy: jest.fn().mockResolvedValue([]),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
    service = new PropertyListingService(prisma);
  });

  describe('submitForReview', () => {
    it('moves a complete draft to pending', async () => {
      const result = await service.submitForReview('prop-1', 'owner-1', 'user');
      expect(result).toMatchObject({ status: 'pending', estimated_review_minutes: 15 });
      expect(prisma.property.updateMany).toHaveBeenCalledWith({
        where: { id: 'prop-1', status: 'draft' },
        data: { status: 'pending' },
      });
    });

    it('lists what is missing instead of publishing an incomplete draft', async () => {
      prisma.property.findUnique.mockResolvedValue(draft({ images: [], property_category: 'buy' }));
      await expect(service.submitForReview('prop-1', 'owner-1', 'user')).rejects.toThrow(
        'Complete these before publishing: photos, ownership_documents',
      );
      expect(prisma.property.updateMany).not.toHaveBeenCalled();
    });

    it('only submits drafts', async () => {
      prisma.property.findUnique.mockResolvedValue(draft({ status: 'pending' }));
      await expect(service.submitForReview('prop-1', 'owner-1', 'user')).rejects.toThrow('awaiting review');
      prisma.property.findUnique.mockResolvedValue(draft({ status: 'approved' }));
      await expect(service.submitForReview('prop-1', 'owner-1', 'user')).rejects.toThrow(BadRequestException);
    });

    it('protects against a double click by filtering on the draft status', async () => {
      prisma.property.updateMany.mockResolvedValue({ count: 0 });
      await expect(service.submitForReview('prop-1', 'owner-1', 'user')).rejects.toThrow('already been submitted');
    });

    it('answers 404 for someone else\'s draft, so drafts cannot be probed', async () => {
      await expect(service.submitForReview('prop-1', 'stranger', 'user')).rejects.toThrow(NotFoundException);
      await expect(service.getReadiness('prop-1', 'stranger', 'user')).rejects.toThrow(NotFoundException);
    });

    it('lets an admin look at any listing', async () => {
      await expect(service.getReadiness('prop-1', 'admin-1', 'admin')).resolves.toMatchObject({ property_id: 'prop-1' });
    });
  });

  describe('getReadiness', () => {
    it('returns the checklist with the completeness percentage', async () => {
      const result = await service.getReadiness('prop-1', 'owner-1', 'user');
      expect(result).toMatchObject({ status: 'draft', can_submit: true, completeness_percent: 70 });
      expect(result.checklist).toHaveLength(5);
    });
  });

  describe('fetchMyListings', () => {
    it('includes every status, only for the caller, with tab counts', async () => {
      prisma.property.count.mockResolvedValue(2);
      prisma.property.groupBy.mockResolvedValue([
        { status: 'draft', _count: { _all: 1 } },
        { status: 'approved', _count: { _all: 4 } },
      ]);
      prisma.property.findMany.mockResolvedValue([
        {
          id: 'p1', property_title: 'A', property_category: 'buy', city: 'Lekki', state: 'Lagos',
          price: { toString: () => '100' }, currency: 'NGN', status: 'draft', availability_status: 'available',
          is_shortlet: false, view_count: 0, created_at: new Date('2026-10-01'),
          images: [{ image_url: 'https://img/1.jpg', is_primary: true }],
        },
      ]);

      const result = await service.fetchMyListings('owner-1', { page: 1, limit: 10 });

      expect(prisma.property.findMany.mock.calls[0][0].where).toEqual({ user_id: 'owner-1' });
      expect(result.status_counts).toEqual({ draft: 1, pending: 0, approved: 4, rejected: 0 });
      expect(result.data[0]).toMatchObject({ id: 'p1', status: 'draft', cover_image: 'https://img/1.jpg' });
      expect(result.meta).toEqual({ total: 2, page: 1, limit: 10, total_pages: 1 });
    });

    it('filters by status when asked', async () => {
      await service.fetchMyListings('owner-1', { status: 'draft' });
      expect(prisma.property.findMany.mock.calls[0][0].where).toEqual({ user_id: 'owner-1', status: 'draft' });
    });
  });
});