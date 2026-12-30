import { BadRequestException, INestApplication, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { PropertyModule } from '../src/property/property.module';
import { PropertyService } from '../src/property/property.service';
import { PropertyListingService } from '../src/property/property-listing.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { GeocodingService } from '../src/geocoding/geocoding.service';
import { asUser, createTestApp } from './helpers/create-test-app';

/**
 * The 4-step "List Your Property" flow on the web:
 *   choose type -> details -> media & documents (Save Draft) -> review & publish.
 */
describe('Property listing flow (e2e)', () => {
  let app: INestApplication;
  const propertyId = '7c1d9e2f-3a4b-4c5d-8e6f-7a8b9c0d1e2f';
  const properties = { createProperty: jest.fn(), updateProperty: jest.fn(), fetchPropertyById: jest.fn() };
  const listings = { fetchMyListings: jest.fn(), getReadiness: jest.fn(), submitForReview: jest.fn(), getListingFees: jest.fn() };

  const validBody = {
    property_title: 'Heritage Shortlet Suite',
    property_type: 'apartment',
    property_category: 'shortlet',
    address: '12 Admiralty Way',
    city: 'Lekki',
    state: 'Lagos',
    property_description: 'A calm one-bedroom suite.',
    price: 50000,
  };

  beforeAll(async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    app = await createTestApp(
      Test.createTestingModule({ imports: [PropertyModule] })
        .overrideProvider(PropertyService).useValue(properties)
        .overrideProvider(PropertyListingService).useValue(listings)
        .overrideProvider(GeocodingService).useValue({})
        .overrideProvider(PrismaService).useValue({}),
    );
  });
  afterAll(() => app.close());
  beforeEach(() => jest.clearAllMocks());
  const api = () => request(app.getHttpServer());

  describe('POST /property (step 2 details, and Save Draft)', () => {
    it('creates a bookable shortlet with its nightly price', async () => {
      properties.createProperty.mockResolvedValue({ message: 'Property submitted', property: { id: propertyId, status: 'pending' } });
      const body = { ...validBody, is_shortlet: true, shortlet_price_per_night: 50000 };

      await api().post('/api/v1/property').set(asUser('owner-1', 'landlord')).send(body).expect(201);

      expect(properties.createProperty).toHaveBeenCalledWith('owner-1', expect.objectContaining({ is_shortlet: true, shortlet_price_per_night: 50000 }));
    });

    it('saves a private draft when save_as_draft is true', async () => {
      properties.createProperty.mockResolvedValue({ property: { id: propertyId, status: 'draft' } });
      await api().post('/api/v1/property').set(asUser('owner-1', 'landlord')).send({ ...validBody, save_as_draft: true }).expect(201);
      expect(properties.createProperty).toHaveBeenCalledWith('owner-1', expect.objectContaining({ save_as_draft: true }));
    });

    it('turns a shortlet without a nightly price into a clear 400', async () => {
      properties.createProperty.mockRejectedValue(new BadRequestException('shortlet_price_per_night is required for a shortlet listing'));
      const res = await api().post('/api/v1/property').set(asUser('owner-1', 'landlord')).send(validBody).expect(400);
      expect(res.body.message).toBe('shortlet_price_per_night is required for a shortlet listing');
    });

    it.each([
      [{ ...validBody, property_category: 'castle' }, 'unknown category'],
      [{ ...validBody, shortlet_price_per_night: 0 }, 'nightly price below 1'],
      [{ ...validBody, is_shortlet: 'yes' }, 'is_shortlet must be boolean'],
      [{ ...validBody, status: 'approved' }, 'the client cannot set the status'],
    ])('rejects %j (%s)', async (body) => {
      await api().post('/api/v1/property').set(asUser('owner-1', 'landlord')).send(body).expect(400);
      expect(properties.createProperty).not.toHaveBeenCalled();
    });
  });

  describe('GET /property/mine (Manage Your Listing)', () => {
    it('is not captured by GET /property/:id and passes the status tab', async () => {
      listings.fetchMyListings.mockResolvedValue({
        data: [], status_counts: { draft: 1, pending: 0, approved: 3, rejected: 0 }, meta: { total: 0, page: 1, limit: 10, total_pages: 0 },
      });
      const res = await api().get('/api/v1/property/mine?status=draft').set(asUser('owner-1')).expect(200);
      expect(res.body.data.status_counts.draft).toBe(1);
      expect(listings.fetchMyListings).toHaveBeenCalledWith('owner-1', expect.objectContaining({ status: 'draft' }));
      expect(properties.fetchPropertyById).not.toHaveBeenCalled();
    });

    it('needs a login and a valid status', async () => {
      await api().get('/api/v1/property/mine').expect(401);
      await api().get('/api/v1/property/mine?status=archived').set(asUser()).expect(400);
    });
  });

  describe('GET /property/:id/readiness (step 3 completeness bar)', () => {
    it('returns the checklist', async () => {
      const readiness = {
        property_id: propertyId, status: 'draft', completeness_percent: 65, can_submit: false, missing_required: ['photos'],
        checklist: [{ key: 'photos', label: 'Photos', required: true, done: false, weight: 20, hint: 'Upload at least one photo' }],
      };
      listings.getReadiness.mockResolvedValue(readiness);
      const res = await api().get(`/api/v1/property/${propertyId}/readiness`).set(asUser('owner-1', 'landlord')).expect(200);
      expect(res.body.data).toEqual(readiness);
      expect(listings.getReadiness).toHaveBeenCalledWith(propertyId, 'owner-1', 'landlord');
    });

    it('answers 404 for a draft that is not yours', async () => {
      listings.getReadiness.mockRejectedValue(new NotFoundException('Property not found'));
      await api().get(`/api/v1/property/${propertyId}/readiness`).set(asUser('stranger')).expect(404);
    });
  });

  describe('POST /property/:id/submit (step 4 Publish Listing)', () => {
    it('submits a ready draft', async () => {
      listings.submitForReview.mockResolvedValue({ message: 'Listing submitted for verification.', property_id: propertyId, status: 'pending', estimated_review_minutes: 15 });
      const res = await api().post(`/api/v1/property/${propertyId}/submit`).set(asUser('owner-1', 'landlord')).expect(201);
      expect(res.body.data).toMatchObject({ status: 'pending', estimated_review_minutes: 15 });
      expect(listings.submitForReview).toHaveBeenCalledWith(propertyId, 'owner-1', 'landlord');
    });

    it('lists what is missing when the draft is not ready', async () => {
      listings.submitForReview.mockRejectedValue(new BadRequestException('Complete these before publishing: photos'));
      const res = await api().post(`/api/v1/property/${propertyId}/submit`).set(asUser('owner-1')).expect(400);
      expect(res.body.message).toBe('Complete these before publishing: photos');
    });

    it('needs a login', async () => {
      await api().post(`/api/v1/property/${propertyId}/submit`).expect(401);
    });
  });

  describe('GET /property/listing-fees (step 1 type cards)', () => {
    it('quotes the fees for the chosen card', async () => {
      listings.getListingFees.mockResolvedValue({ property_category: 'buy', fees: [], charged_at_listing: false, note: 'info' });
      await api().get('/api/v1/property/listing-fees?property_category=buy&price=450000000&currency=NGN').expect(200);
      expect(listings.getListingFees).toHaveBeenCalledWith(expect.objectContaining({ property_category: 'buy', price: 450000000 }));
    });

    it('requires a known category', async () => {
      await api().get('/api/v1/property/listing-fees').expect(400);
      await api().get('/api/v1/property/listing-fees?property_category=castle').expect(400);
    });
  });
});