import { BadRequestException } from '@nestjs/common';
import { PropertyCategory } from '@prisma/client';

/**
 * Shortlet rules, applied to the FINAL state of a listing (so they hold for
 * both create and partial updates):
 *  - category "shortlet" and the is_shortlet flag always travel together
 *  - a shortlet needs a nightly price, otherwise POST /booking/create can never price a stay
 *  - a non-shortlet must not carry a nightly price
 *
 * Returns the values to store in the database.
 */
export function resolveShortletFields(input: {
  property_category?: PropertyCategory;
  is_shortlet?: boolean;
  shortlet_price_per_night?: number | null;
}) {
  const isShortlet = input.is_shortlet === true || input.property_category === 'shortlet';

  if (input.is_shortlet === true && input.property_category && input.property_category !== 'shortlet') {
    throw new BadRequestException('A shortlet listing must use property_category "shortlet"');
  }
  if (input.is_shortlet === false && input.property_category === 'shortlet') {
    throw new BadRequestException('property_category "shortlet" cannot have is_shortlet set to false');
  }

  const nightly = input.shortlet_price_per_night;
  if (isShortlet && !(typeof nightly === 'number' && nightly > 0)) {
    throw new BadRequestException('shortlet_price_per_night is required for a shortlet listing');
  }
  if (!isShortlet && nightly) {
    throw new BadRequestException('shortlet_price_per_night is only allowed on shortlet listings');
  }

  return {
    is_shortlet: isShortlet,
    shortlet_price_per_night: isShortlet ? String(nightly) : null,
  };
}