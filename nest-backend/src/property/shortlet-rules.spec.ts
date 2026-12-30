import { BadRequestException } from '@nestjs/common';
import { resolveShortletFields } from './shortlet-rules';

describe('resolveShortletFields', () => {
  it('treats category "shortlet" as a shortlet and stores the nightly price', () => {
    expect(resolveShortletFields({ property_category: 'shortlet', shortlet_price_per_night: 50000 })).toEqual({
      is_shortlet: true,
      shortlet_price_per_night: '50000',
    });
  });

  it('accepts the is_shortlet flag together with the shortlet category', () => {
    expect(
      resolveShortletFields({ property_category: 'shortlet', is_shortlet: true, shortlet_price_per_night: 25000 }).is_shortlet,
    ).toBe(true);
  });

  it('rejects a shortlet without a nightly price', () => {
    expect(() => resolveShortletFields({ property_category: 'shortlet' })).toThrow('shortlet_price_per_night is required');
    expect(() => resolveShortletFields({ is_shortlet: true, property_category: 'shortlet', shortlet_price_per_night: 0 })).toThrow(
      BadRequestException,
    );
  });

  it('rejects is_shortlet on a non-shortlet category', () => {
    expect(() => resolveShortletFields({ property_category: 'rent', is_shortlet: true, shortlet_price_per_night: 1000 })).toThrow(
      'must use property_category "shortlet"',
    );
  });

  it('rejects turning the flag off while the category is still shortlet', () => {
    expect(() => resolveShortletFields({ property_category: 'shortlet', is_shortlet: false, shortlet_price_per_night: 1000 })).toThrow(
      BadRequestException,
    );
  });

  it('rejects a nightly price on a non-shortlet listing', () => {
    expect(() => resolveShortletFields({ property_category: 'buy', shortlet_price_per_night: 5000 })).toThrow(
      'only allowed on shortlet listings',
    );
  });

  it('leaves ordinary listings untouched', () => {
    expect(resolveShortletFields({ property_category: 'buy' })).toEqual({
      is_shortlet: false,
      shortlet_price_per_night: null,
    });
  });
});