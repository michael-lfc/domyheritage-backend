import {
  buildSearchResult,
  cleanText,
  needsCurrencyClarification,
  parseSearchPropertiesArgs,
} from './ai-tools';

describe('parseSearchPropertiesArgs', () => {
  it('maps valid arguments to search filters', () => {
    expect(
      parseSearchPropertiesArgs({
        location: '  Lekki  ',
        country_code: 'ng',
        currency: 'ngn',
        property_type: 'Duplex',
        category: 'RENT',
        min_bedrooms: 3,
        max_price: 50000000,
        available_only: true,
      }),
    ).toEqual({
      search: 'Lekki',
      country_code: 'NG',
      currency: 'NGN',
      property_type: 'Duplex',
      category: 'rent',
      min_bedrooms: 3,
      max_price: 50000000,
      availability_status: 'available',
    });
  });

  it.each([null, undefined, 'text', 42, [], true])(
    'returns no filters for non-object arguments (%p)',
    (args) => {
      expect(parseSearchPropertiesArgs(args)).toEqual({});
    },
  );

  it('drops values of the wrong type, range or format', () => {
    expect(
      parseSearchPropertiesArgs({
        location: 5,
        country_code: 'NGA',
        currency: 'N',
        category: 'sell',
        bedrooms: 3.9,
        min_bedrooms: 999,
        min_price: -1,
        max_price: Infinity,
        available_only: 'yes',
      }),
    ).toEqual({});
  });

  describe('bedroom counts', () => {
    it('accepts whole numbers from 0 to 50 inclusive', () => {
      expect(parseSearchPropertiesArgs({ bedrooms: 3 })).toEqual({ bedrooms: 3 });
      expect(parseSearchPropertiesArgs({ bedrooms: 0 })).toEqual({ bedrooms: 0 });
      expect(parseSearchPropertiesArgs({ bedrooms: 50 })).toEqual({ bedrooms: 50 });
    });

    it('drops a fractional exact count instead of truncating it', () => {
      expect(parseSearchPropertiesArgs({ bedrooms: 3.9 })).toEqual({});
      expect(parseSearchPropertiesArgs({ bedrooms: 3.1 })).toEqual({});
      expect(parseSearchPropertiesArgs({ bedrooms: 0.5 })).toEqual({});
    });

    it.each([-1, -0.5, 51, 999, NaN, Infinity, -Infinity, '3', null, true])(
      'drops an out-of-range or non-integer count (%p)',
      (value) => {
        expect(parseSearchPropertiesArgs({ bedrooms: value })).toEqual({});
        expect(parseSearchPropertiesArgs({ min_bedrooms: value })).toEqual({});
        expect(parseSearchPropertiesArgs({ max_bedrooms: value })).toEqual({});
      },
    );

    it('drops fractional minimum and maximum counts', () => {
      expect(
        parseSearchPropertiesArgs({ min_bedrooms: 2.5, max_bedrooms: 4.2 }),
      ).toEqual({});
    });

    it('drops only the invalid bound of a range', () => {
      expect(
        parseSearchPropertiesArgs({ min_bedrooms: 2, max_bedrooms: 4.2 }),
      ).toEqual({ min_bedrooms: 2 });
    });

    it('keeps valid integer bedroom ranges', () => {
      expect(
        parseSearchPropertiesArgs({ min_bedrooms: 2, max_bedrooms: 4 }),
      ).toEqual({ min_bedrooms: 2, max_bedrooms: 4 });
    });

    it('does not throw on a contradictory bedroom range', () => {
      expect(() =>
        parseSearchPropertiesArgs({ min_bedrooms: 5, max_bedrooms: 2 }),
      ).not.toThrow();
    });
  });

  describe('currency (ISO 4217)', () => {
    it.each(['USD', 'NGN', 'GBP', 'GHS'])('accepts %s', (code) => {
      expect(parseSearchPropertiesArgs({ currency: code })).toEqual({
        currency: code,
      });
    });

    it('normalises lowercase and padded codes to upper case', () => {
      expect(parseSearchPropertiesArgs({ currency: 'usd' })).toEqual({
        currency: 'USD',
      });
      expect(parseSearchPropertiesArgs({ currency: '  ghs ' })).toEqual({
        currency: 'GHS',
      });
    });

    it.each(['XYZ', 'ABC', 'xyz', 'USDD', 'US', 'N', '123', 'U$D'])(
      'drops the invalid code %p',
      (code) => {
        expect(parseSearchPropertiesArgs({ currency: code })).toEqual({});
      },
    );

    it.each(['', '   ', 840, null, undefined, true, {}, [], ['USD']])(
      'safely rejects the non-code value %p without throwing',
      (value) => {
        expect(() => parseSearchPropertiesArgs({ currency: value })).not.toThrow();
        expect(parseSearchPropertiesArgs({ currency: value })).toEqual({});
      },
    );

    it('never invents a currency when none is given', () => {
      expect(
        parseSearchPropertiesArgs({ country_code: 'GH', max_price: 1000 }),
      ).not.toHaveProperty('currency');
    });
  });

  it('drops both bounds when the price range contradicts itself', () => {
    expect(
      parseSearchPropertiesArgs({ min_price: 500, max_price: 100 }),
    ).toEqual({});
  });

  it('strips control characters and caps long text', () => {
    expect(cleanText('Lek\u0000ki\nIkoyi')).toBe('Lek ki Ikoyi');
    expect(cleanText('x'.repeat(500))).toHaveLength(100);
    expect(cleanText('   ')).toBeUndefined();
  });
});

describe('needsCurrencyClarification', () => {
  it('is false when there is no price filter', () => {
    expect(needsCurrencyClarification({})).toBe(false);
    expect(needsCurrencyClarification({ search: 'Lekki', bedrooms: 3 })).toBe(false);
    expect(needsCurrencyClarification({ country_code: 'NG' })).toBe(false);
  });

  it('is true for a price with no currency or country', () => {
    expect(needsCurrencyClarification({ max_price: 150000 })).toBe(true);
    expect(needsCurrencyClarification({ min_price: 1000 })).toBe(true);
  });

  it('is still true when only a country is given (currency is never inferred)', () => {
    expect(
      needsCurrencyClarification({ country_code: 'GH', max_price: 150000 }),
    ).toBe(true);
    expect(
      needsCurrencyClarification({ country_code: 'NG', min_price: 5000000 }),
    ).toBe(true);
  });

  it('is false once an explicit currency is supplied', () => {
    expect(
      needsCurrencyClarification({ currency: 'USD', max_price: 150000 }),
    ).toBe(false);
    expect(
      needsCurrencyClarification({
        currency: 'GHS',
        country_code: 'GH',
        min_price: 1,
        max_price: 2,
      }),
    ).toBe(false);
  });

  it('treats a dropped (invalid) currency as no currency', () => {
    expect(
      needsCurrencyClarification(
        parseSearchPropertiesArgs({ currency: 'XYZ', max_price: 150000 }),
      ),
    ).toBe(true);
  });
});

describe('buildSearchResult', () => {
  const listing = {
    id: 'p1',
    title: 'Home',
    type: 'apartment',
    category: 'rent',
    location: 'Lekki, Lagos, Nigeria',
    price: 'NGN 1,000',
    currency: 'NGN',
    bedrooms: 2,
    bathrooms: 1,
    availability_status: 'available',
  };

  it('adds no notes for a complete, single-currency result', () => {
    expect(
      buildSearchResult({ properties: [listing], total: 1 }),
    ).toEqual({ total_matching: 1, shown: 1, listings: [listing], notes: [] });
  });
});