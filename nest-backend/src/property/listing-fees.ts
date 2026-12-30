/**
 * Fee information shown on the Stitch "List Your Property" screen
 * (Sell / Lease / Rent cards). Display only: nothing is charged by the API yet.
 *
 * The rates are the ones printed on that screen. If the business changes them,
 * this is the single place to edit.
 */

export interface ListingFee {
  code: string;
  label: string;
  model: 'percent_of_value' | 'percent_monthly' | 'percent_per_booking' | 'fixed' | 'free';
  rate_percent?: number;
  fixed_amount?: string;
  currency?: string;
  /** Only present when a price was supplied and the fee is a percentage of it. */
  estimated_amount?: string;
}

export interface ListingFeeQuote {
  property_category: string;
  fees: ListingFee[];
  charged_at_listing: false;
  note: string;
}

function percentOf(price: number | undefined, rate: number): string | undefined {
  if (!price || price <= 0) return undefined;
  return (Math.floor(price * rate) / 100).toFixed(2);
}

export function getListingFeeQuote(category: string, price?: number, currency = 'NGN'): ListingFeeQuote {
  let fees: ListingFee[];

  switch (category) {
    case 'buy': // "Sell" card
      fees = [
        { code: 'listing_fee', label: 'Listing Fee', model: 'percent_of_value', rate_percent: 0.5, currency, estimated_amount: percentOf(price, 0.5) },
        { code: 'success_commission', label: 'Success Commission', model: 'percent_of_value', rate_percent: 2, currency, estimated_amount: percentOf(price, 2) },
      ];
      break;
    case 'lease': // "Lease" card
      fees = [
        { code: 'onboarding_fee', label: 'Onboarding Fee', model: 'fixed', fixed_amount: '299.00', currency: 'USD' },
        { code: 'service_fee', label: 'Service Fee', model: 'percent_monthly', rate_percent: 5, currency, estimated_amount: percentOf(price, 5) },
      ];
      break;
    case 'rent': // "Rent" card (short to medium-term rentals)
    case 'shortlet':
      fees = [
        { code: 'listing_fee', label: 'Listing Fee', model: 'free' },
        { code: 'processing_fee', label: 'Processing Fee', model: 'percent_per_booking', rate_percent: 3, currency },
      ];
      break;
    default:
      fees = [];
  }

  return {
    property_category: category,
    fees,
    charged_at_listing: false,
    note: 'These fees are shown for information. They are not collected by the API yet.',
  };
}