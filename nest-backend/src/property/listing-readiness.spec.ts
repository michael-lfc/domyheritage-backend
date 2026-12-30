import { computeListingReadiness, ListingReadinessInput } from './listing-readiness';

const complete: ListingReadinessInput = {
  property_title: 'The Heritage Heights',
  property_description: 'Luxury living.',
  property_type: 'penthouse',
  property_category: 'buy',
  address: '1 Admiralty Way',
  city: 'Lekki',
  state: 'Lagos',
  price: 450000000,
  image_count: 12,
  has_primary_image: true,
  virtual_tour: 'https://tour.example.com/1',
  ownership_proof: 'https://docs.example.com/c-of-o.pdf',
  vault_document_count: 0,
};

describe('computeListingReadiness', () => {
  it('is 100% and submittable when everything is provided', () => {
    const result = computeListingReadiness(complete);
    expect(result.completeness_percent).toBe(100);
    expect(result.can_submit).toBe(true);
    expect(result.missing_required).toEqual([]);
  });

  it('needs at least one photo before it can be submitted', () => {
    const result = computeListingReadiness({ ...complete, image_count: 0, has_primary_image: false });
    expect(result.can_submit).toBe(false);
    expect(result.missing_required).toEqual(['photos']);
    expect(result.completeness_percent).toBe(70); // 100 - photos(20) - hero(10)
  });

  it('requires ownership documents for sale, lease and investment listings', () => {
    for (const category of ['buy', 'lease', 'invest']) {
      const result = computeListingReadiness({ ...complete, property_category: category, ownership_proof: null });
      expect(result.missing_required).toEqual(['ownership_documents']);
    }
  });

  it('does not require ownership documents for rentals and shortlets', () => {
    for (const category of ['rent', 'shortlet']) {
      const result = computeListingReadiness({ ...complete, property_category: category, ownership_proof: null });
      expect(result.can_submit).toBe(true);
      expect(result.completeness_percent).toBe(80);
    }
  });

  it('counts a document uploaded to the vault as an ownership document', () => {
    const result = computeListingReadiness({ ...complete, ownership_proof: null, vault_document_count: 2 });
    expect(result.can_submit).toBe(true);
  });

  it('treats the hero image and 3D tour as optional', () => {
    const result = computeListingReadiness({ ...complete, has_primary_image: false, virtual_tour: null });
    expect(result.can_submit).toBe(true);
    expect(result.completeness_percent).toBe(80);
  });

  it('reports incomplete details as a missing required item', () => {
    const result = computeListingReadiness({ ...complete, property_description: '  ', price: 0 });
    expect(result.missing_required).toEqual(['details']);
    expect(result.checklist.find((i) => i.key === 'details')?.done).toBe(false);
  });
});