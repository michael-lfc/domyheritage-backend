import { getListingFeeQuote } from './listing-fees';

describe('getListingFeeQuote', () => {
  it('sale listings pay 0.5% to list and 2% on success, estimated from the price', () => {
    const quote = getListingFeeQuote('buy', 450000000, 'NGN');
    expect(quote.fees.map((f) => f.code)).toEqual(['listing_fee', 'success_commission']);
    expect(quote.fees[0].estimated_amount).toBe('2250000.00');
    expect(quote.fees[1].estimated_amount).toBe('9000000.00');
    expect(quote.charged_at_listing).toBe(false);
  });

  it('lease listings have a fixed $299 onboarding fee and a 5% monthly service fee', () => {
    const quote = getListingFeeQuote('lease', 1000000, 'NGN');
    expect(quote.fees[0]).toMatchObject({ code: 'onboarding_fee', model: 'fixed', fixed_amount: '299.00', currency: 'USD' });
    expect(quote.fees[1]).toMatchObject({ code: 'service_fee', rate_percent: 5, estimated_amount: '50000.00' });
  });

  it('rentals and shortlets are free to list with a 3% processing fee per booking', () => {
    for (const category of ['rent', 'shortlet']) {
      const quote = getListingFeeQuote(category);
      expect(quote.fees[0]).toMatchObject({ code: 'listing_fee', model: 'free' });
      expect(quote.fees[1]).toMatchObject({ code: 'processing_fee', rate_percent: 3 });
    }
  });

  it('omits estimates when no price is given, and has no fees for unknown categories', () => {
    expect(getListingFeeQuote('buy').fees[0].estimated_amount).toBeUndefined();
    expect(getListingFeeQuote('invest').fees).toEqual([]);
  });
});