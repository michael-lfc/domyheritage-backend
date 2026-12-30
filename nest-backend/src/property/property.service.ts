import {
  Injectable,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Logger,
} from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePropertyDto } from './dto/create-property.dto';
import { UpdatePropertyDto } from './dto/update-property.dto';
import { Prisma } from '@prisma/client';
import { resolveShortletFields } from './shortlet-rules';
import { FetchPropertyDto } from './dto/fetch-property.dto';
import {
  NearbyPropertyDto,
  MapBoundsDto,
  MapSortDto,
} from './dto/map-search.dto';
import {
  GeocodingService,
  GeocodeResult,
} from '../geocoding/geocoding.service';
import { NotFoundException } from '../common/exceptions/not-found.exception';
import { UnauthorizedException } from '../common/exceptions/unauthorized.exception';
import {
  isISO31661Alpha2,
  isISO4217CurrencyCode,
} from 'class-validator';

const COUNTRY_ALIASES: Record<string, string[]> = {
  GB: ['uk', 'great britain'],
  US: ['usa', 'united states of america'],
  AE: ['uae'],
};

function normalizeCountryName(value: string): string {
  return value.trim().toLowerCase().replace(/[.\-_]/g, ' ').replace(/\s+/g, ' ');
}

function inferCountryCode(countryName: string): string | undefined {
  const supplied = normalizeCountryName(countryName);
  const displayNames = new Intl.DisplayNames(['en'], { type: 'region' });
  for (let first = 65; first <= 90; first += 1) {
    for (let second = 65; second <= 90; second += 1) {
      const code = String.fromCharCode(first, second);
      const displayName = displayNames.of(code);
      if (
        displayName &&
        (normalizeCountryName(displayName) === supplied ||
          (COUNTRY_ALIASES[code] ?? []).includes(supplied))
      ) {
        return code;
      }
    }
  }
  return undefined;
}

// ─────────────────────────────────────────────────────────
// TYPE DEFINITIONS
// ─────────────────────────────────────────────────────────
type PropertyListItem = {
  id: string;
  property_title: string;
  property_type: string;
  property_category: string;
  price: string;
  currency: string;
  address: string;
  city: string;
  state: string;
  country: string;
  country_code: string;
  status: string;
  bedrooms: number | null;
  bathrooms: number | null;
  is_verified: boolean;
  availability_status: string;
  view_count: number;
  created_at: Date;
  images: Array<{ image_url: string }>;
  avg_rating: number;
  user: {
    id: string;
    first_name: string;
    last_name: string;
  };
};

type FetchPropertiesResponse = {
  data: PropertyListItem[];
  meta: {
    total: number;
    page: number;
    limit: number;
    total_pages: number;
  };
};

type PropertyMapItem = PropertyListItem & {
  latitude: number;
  longitude: number;
  formatted_address: string | null;
  distance_km: number;
};

type MapSearchResponse = {
  data: PropertyMapItem[];
  center: {
    latitude: number;
    longitude: number;
    formatted_address: string;
    radius_km: number;
  } | null;
  meta: {
    total: number;
    page: number;
    limit: number;
    total_pages: number;
  };
};

@Injectable()
export class PropertyService {
  private readonly logger = new Logger(PropertyService.name);

  /**
   * Safety valve for the first-pass bounding-box query.
   * A single city viewport will never legitimately contain
   * more listings than this, and it stops a zoomed-out map
   * from pulling the whole table into memory.
   */
  private readonly MAX_BOUNDING_BOX_ROWS = 2000;

  private resolveCountry(countryName?: string, countryCode?: string) {
    const code = (
      countryCode?.trim() ||
      (countryName ? inferCountryCode(countryName) : undefined) ||
      'NG'
    ).toUpperCase();
    if (!isISO31661Alpha2(code)) {
      throw new BadRequestException('country_code must be a valid ISO 3166-1 alpha-2 code');
    }

    const displayName = new Intl.DisplayNames(['en'], { type: 'region' }).of(code);
    if (!displayName) {
      throw new BadRequestException(`Could not resolve country code "${code}"`);
    }

    if (countryName) {
      const supplied = normalizeCountryName(countryName);
      const accepted = new Set([
        normalizeCountryName(displayName),
        code.toLowerCase(),
        ...(COUNTRY_ALIASES[code] ?? []),
      ]);
      if (!accepted.has(supplied)) {
        throw new BadRequestException(
          `country (${countryName}) does not match country_code (${code})`,
        );
      }
    }

    return { code, name: displayName };
  }

  constructor(
    private prisma: PrismaService,
    private geocoding: GeocodingService,
    @Inject(CACHE_MANAGER) private cacheManager: Cache,
  ) {}

  // ─────────────────────────────────────────────────────────
  // CACHE VERSION
  // ─────────────────────────────────────────────────────────
  private async getPropertyCacheVersion(): Promise<number> {
    const key = 'properties:cache-version';

    const version = await this.cacheManager.get<number>(key);

    if (version !== undefined && version !== null) {
      return version;
    }

    await this.cacheManager.set(key, 1);

    this.logger.log('Initialized property cache version: v1');

    return 1;
  }

  // ─────────────────────────────────────────────────────────
  // GENERATE CACHE KEY
  // ─────────────────────────────────────────────────────────
  private async generateCacheKey(
    prefix: string,
    params: object,
  ): Promise<string> {
    const version = await this.getPropertyCacheVersion();

    return `${prefix}:v${version}:${JSON.stringify(params)}`;
  }

  // ─────────────────────────────────────────────────────────
  // INVALIDATE PROPERTY CACHE
  // ─────────────────────────────────────────────────────────
  private async invalidatePropertyCache(
    propertyId?: string,
  ): Promise<void> {
    const versionKey = 'properties:cache-version';

    const currentVersion =
      await this.getPropertyCacheVersion();

    const newVersion = currentVersion + 1;

    await this.cacheManager.set(
      versionKey,
      newVersion,
    );

    if (propertyId) {
      await this.cacheManager.del(
        `property:${propertyId}`,
      );
    }

    this.logger.log(
      `Property cache invalidated. New version: v${newVersion}`,
    );
  }

  // ─────────────────────────────────────────────────────────
  // VALIDATE REQUIRED FIELDS
  // ─────────────────────────────────────────────────────────
  private validateRequiredFields(
    data: Partial<CreatePropertyDto>,
  ) {
    const required = [
      'property_title',
      'property_type',
      'property_category',
      'address',
      'city',
      'state',
      'property_description',
      'price',
    ];

    const missing = required.filter(
      (field) =>
        !data[field as keyof CreatePropertyDto],
    );

    if (missing.length > 0) {
      throw new BadRequestException(
        `Missing required fields: ${missing.join(', ')}`,
      );
    }
  }

  // ─────────────────────────────────────────────────────────
  // SHARED FILTER BUILDER
  // ─────────────────────────────────────────────────────────
  /**
   * Single source of truth for "which approved properties match
   * the caller's filters". Both the normal list endpoint and the
   * map endpoints call this, so a filter added here works
   * everywhere at once.
   */
  private buildWhereClause(
    dto: FetchPropertyDto,
    options: { ignoreCountry?: boolean } = {},
  ): Record<string, any> {
    const {
      search,
      city,
      state,
      country_code,
      currency,
      worldwide,
      category,
      property_type,
      min_price,
      max_price,
      bedrooms,
      min_bedrooms,
      max_bedrooms,
      bathrooms,
      is_verified,
      availability_status,
      userId,
    } = dto;

    const where: any = {
      status: 'approved',
    };

    if (search) {
      // Split "victoria island lagos" into ["victoria", "island",
      // "lagos"]. Each word must match SOMEWHERE (title, description,
      // city, state or address), so a multi-part location works even
      // when its parts live in different columns (city = "Victoria
      // Island", state = "Lagos"). Any row that contained the whole
      // phrase in one field still matches, so this only ever widens
      // results for multi-word searches — it never drops any.
      const words = Array.from(
        new Set(
          search
            .split(/[\s,]+/)
            .map((word) => word.trim())
            .filter((word) => word.length > 0),
        ),
      ).slice(0, 6);

      const matchesWord = (word: string) => ({
        OR: [
          { property_title: { contains: word, mode: 'insensitive' } },
          { property_description: { contains: word, mode: 'insensitive' } },
          { city: { contains: word, mode: 'insensitive' } },
          { state: { contains: word, mode: 'insensitive' } },
          { address: { contains: word, mode: 'insensitive' } },
        ],
      });

      if (words.length === 1) {
        // Single word: keep the original flat `where.OR` shape.
        where.OR = matchesWord(words[0]).OR;
      } else if (words.length > 1) {
        where.AND = words.map(matchesWord);
      }
    }

    if (city) {
      where.city = {
        contains: city,
        mode: 'insensitive',
      };
    }

    if (state) {
      where.state = {
        contains: state,
        mode: 'insensitive',
      };
    }

    // Defaults to Nigeria unless a country_code is given. A
    // worldwide search (the AI assistant uses this when the user
    // names no country) drops the country restriction entirely,
    // matching how the map search endpoints already treat it.
    if (!options.ignoreCountry && !worldwide) {
      where.country_code = (country_code ?? 'NG').toUpperCase();
    }

    if (currency) {
      where.currency = currency.toUpperCase();
    }

    if (category) {
      where.property_category = category;
    }

    if (property_type) {
      where.property_type = {
        contains: property_type,
        mode: 'insensitive',
      };
    }

    if (bedrooms !== undefined) {
      where.bedrooms = bedrooms;
    }

    if (
      min_bedrooms !== undefined ||
      max_bedrooms !== undefined
    ) {
      where.bedrooms = {};

      if (min_bedrooms !== undefined) {
        where.bedrooms.gte = min_bedrooms;
      }

      if (max_bedrooms !== undefined) {
        where.bedrooms.lte = max_bedrooms;
      }
    }

    if (bathrooms) {
      where.bathrooms = bathrooms;
    }

    if (is_verified) {
      where.is_verified = is_verified === 'true';
    }

    if (availability_status) {
      where.availability_status = availability_status;
    }

    if (userId) {
      where.user_id = userId;
    }

    if (
      min_price !== undefined ||
      max_price !== undefined
    ) {
      where.price = {};

      if (min_price !== undefined) {
        where.price.gte = min_price.toString();
      }

      if (max_price !== undefined) {
        where.price.lte = max_price.toString();
      }
    }

    return where;
  }

  // ─────────────────────────────────────────────────────────
  // SHARED SORT BUILDER
  // ─────────────────────────────────────────────────────────
  private buildOrderBy(sort?: string): Record<string, string> {
    if (sort === 'price_asc') {
      return { price: 'asc' };
    }

    if (sort === 'price_desc') {
      return { price: 'desc' };
    }

    if (sort === 'oldest') {
      return { created_at: 'asc' };
    }

    return { created_at: 'desc' };
  }

  // ─────────────────────────────────────────────────────────
  // SHARED SELECT SHAPE
  // ─────────────────────────────────────────────────────────
  /**
   * `includeCoordinates` adds the map fields. The plain list
   * endpoint leaves them off so its response shape does not
   * change for existing frontend consumers.
   */
  private listSelect(includeCoordinates = false) {
    return {
      id: true,
      property_title: true,
      property_type: true,
      property_category: true,
      price: true,
      currency: true,
      address: true,
      city: true,
      state: true,
      country: true,
      country_code: true,
      status: true,
      bedrooms: true,
      bathrooms: true,
      is_verified: true,
      availability_status: true,
      view_count: true,
      created_at: true,

      ...(includeCoordinates
        ? {
            latitude: true,
            longitude: true,
            formatted_address: true,
          }
        : {}),

      images: {
        where: {
          is_primary: true,
        },
        take: 1,
      },

      reviews: {
        select: {
          rating: true,
        },
      },

      user: {
        select: {
          id: true,
          first_name: true,
          last_name: true,
        },
      },
    };
  }

  // ─────────────────────────────────────────────────────────
  // SHARED RATING / DECIMAL FORMATTER
  // ─────────────────────────────────────────────────────────
  private formatProperty(property: any) {
    const avgRating =
      property.reviews?.length > 0
        ? property.reviews.reduce(
            (sum: number, review: { rating: number }) =>
              sum + review.rating,
            0,
          ) / property.reviews.length
        : 0;

    return {
      ...property,
      price: property.price ? property.price.toString() : '0',
      avg_rating: Math.round(avgRating * 10) / 10,
      reviews: undefined,
    };
  }

  // ─────────────────────────────────────────────────────────
  // CREATE PROPERTY
  // ─────────────────────────────────────────────────────────
  async createProperty(
    userId: string,
    dto: CreatePropertyDto,
  ) {
    const { images, ...propertyData } = dto;

    this.validateRequiredFields(propertyData);
    const shortlet = resolveShortletFields(propertyData);
    const resolvedCountry = this.resolveCountry(
      propertyData.country,
      propertyData.country_code,
    );
    const currency = propertyData.currency?.trim().toUpperCase() ||
      (resolvedCountry.code === 'NG' ? 'NGN' : undefined);
    if (!currency) {
      throw new BadRequestException(
        'currency is required for properties outside Nigeria',
      );
    }
    if (!isISO4217CurrencyCode(currency)) {
      throw new BadRequestException('currency must be a valid ISO 4217 code');
    }
    const hasLatitude = propertyData.latitude !== undefined;
    const hasLongitude = propertyData.longitude !== undefined;
    if (hasLatitude !== hasLongitude) {
      throw new BadRequestException(
        'latitude and longitude must be provided together',
      );
    }

    // ─────────────────────────────────────────
    // RESOLVE COORDINATES
    // ─────────────────────────────────────────
    // If the frontend already used a map picker it will send
    // lat/lng directly and we trust those. Otherwise we ask
    // Google to geocode the address the lister typed.
    //
    // This is deliberately non-fatal: a listing must still be
    // creatable if Google is slow, rate-limited or down. Such a
    // property simply will not appear on the map until it is
    // backfilled.
    let geo: GeocodeResult | null = null;

    if (
      propertyData.latitude !== undefined &&
      propertyData.longitude !== undefined
    ) {
      if (propertyData.google_place_id) {
        const authoritativePlace = await this.geocoding.getPlaceDetails(
          propertyData.google_place_id,
        );
        if (!authoritativePlace?.country_code) {
          throw new BadRequestException(
            'The selected place country could not be verified',
          );
        }
        if (authoritativePlace.country_code !== resolvedCountry.code) {
          throw new BadRequestException(
            'The selected coordinates do not match the selected country',
          );
        }
        geo = {
          latitude: authoritativePlace.latitude,
          longitude: authoritativePlace.longitude,
          formatted_address:
            propertyData.formatted_address ?? authoritativePlace.formatted_address,
          google_place_id: authoritativePlace.google_place_id ?? propertyData.google_place_id,
          country_code: authoritativePlace.country_code,
        };
      } else {
        const authoritativeCoordinates =
          await this.geocoding.reverseGeocodeCoordinates(
            propertyData.latitude,
            propertyData.longitude,
          );
        if (!authoritativeCoordinates?.country_code) {
          throw new BadRequestException(
            'The supplied coordinates could not be verified',
          );
        }
        if (authoritativeCoordinates.country_code !== resolvedCountry.code) {
          throw new BadRequestException(
            'The supplied coordinates do not match the selected country',
          );
        }
        geo = authoritativeCoordinates;
      }
    } else {
      const fullAddress = [
        propertyData.address,
        propertyData.city,
        propertyData.state,
        resolvedCountry.name,
      ]
        .filter(Boolean)
        .join(', ');

      geo = await this.geocoding.geocodeAddress(
        fullAddress,
        resolvedCountry.code,
      );

      if (!geo) {
        this.logger.warn(
          `Property created without coordinates — geocoding failed for: ${fullAddress}`,
        );
      } else if (!geo.country_code) {
        throw new BadRequestException(
          'The geocoded address country could not be verified',
        );
      } else if (geo.country_code !== resolvedCountry.code) {
        throw new BadRequestException(
          'The geocoded address does not match the selected country',
        );
      }
    }

    const property =
      await this.prisma.property.create({
        data: {
          user_id: userId,

          property_title:
            propertyData.property_title!,

          property_type:
            propertyData.property_type!,

          property_category:
            propertyData.property_category!,

          is_shortlet: shortlet.is_shortlet,
          shortlet_price_per_night: shortlet.shortlet_price_per_night,

          // Drafts stay private until the lister publishes them.
          status: propertyData.save_as_draft ? 'draft' : 'pending',

          address: propertyData.address!,
          city: propertyData.city!,
          state: propertyData.state!,

          // ── GEOLOCATION ──
          latitude: geo?.latitude ?? null,
          longitude: geo?.longitude ?? null,
          formatted_address: geo?.formatted_address ?? null,
          google_place_id: geo?.google_place_id ?? null,

          property_description:
            propertyData.property_description!,

          price: String(propertyData.price),

          currency,

          price_usd:
            propertyData.price_usd?.toString() ??
            null,

          price_includes_tax:
            propertyData.price_includes_tax ??
            false,

          country: resolvedCountry.name,

          country_code: resolvedCountry.code,

          land_size:
            propertyData.land_size ?? null,

          bedrooms:
            propertyData.bedrooms ?? null,

          bathrooms:
            propertyData.bathrooms ?? null,

          parking_spaces:
            propertyData.parking_spaces ?? null,

          property_condition:
            propertyData.property_condition ??
            null,

          interior_features:
            propertyData.interior_features ?? [],

          outdoor_recreation_spaces:
            propertyData.outdoor_recreation_spaces ??
            [],

          power_security:
            propertyData.power_security ?? [],

          parking_accessibility:
            propertyData.parking_accessibility ??
            [],

          connectivity_entertainment:
            propertyData.connectivity_entertainment ??
            [],

          others:
            propertyData.others ?? [],

          virtual_tour:
            propertyData.virtual_tour ?? null,

          floor_plan:
            propertyData.floor_plan ?? null,

          ownership_proof:
            propertyData.ownership_proof ?? null,

          inspection_approval:
            propertyData.inspection_approval ??
            false,

          agency_fee:
            propertyData.agency_fee?.toString() ??
            null,

          seller_type:
            propertyData.seller_type ?? null,

          proof_of_authorization:
            propertyData.proof_of_authorization ??
            null,

          seller_full_name:
            propertyData.seller_full_name ?? null,

          seller_phone_number:
            propertyData.seller_phone_number ??
            null,

          seller_email:
            propertyData.seller_email ?? null,

          images: images?.length
            ? {
                create: images.map(
                  (url, index) => ({
                    image_url: url,
                    is_primary: index === 0,
                  }),
                ),
              }
            : undefined,
        },

        include: {
          images: true,

          user: {
            select: {
              id: true,
              first_name: true,
              last_name: true,
              email: true,
            },
          },
        },
      });

    await this.invalidatePropertyCache();

    return {
      message:
        'Property submitted successfully. Pending admin approval.',
      property,
    };
  }

  // ─────────────────────────────────────────────────────────
  // UPDATE PROPERTY DETAILS
  // ─────────────────────────────────────────────────────────
  async updateProperty(
    id: string,
    userId: string,
    userRole: string,
    dto: UpdatePropertyDto,
  ) {
    const existing = await this.prisma.property.findUnique({
      where: { id },
      include: { images: true },
    });

    if (!existing) {
      throw new NotFoundException('Property not found');
    }

    const isAdmin = userRole === 'admin';
    if (!isAdmin && existing.user_id !== userId) {
      throw new ForbiddenException(
        'You are not authorized to update this property',
      );
    }

    // save_as_draft only means something when creating; ignore it on edits.
    const { images, save_as_draft: _ignoredDraftFlag, ...fields } = dto;
    const locationFields = [
      'address', 'city', 'state', 'country', 'country_code',
      'latitude', 'longitude', 'google_place_id',
    ] as const;
    const locationChanged = locationFields.some(
      (field) => fields[field] !== undefined,
    );

    const data: Record<string, unknown> = { ...fields };

    // Re-check the shortlet rules against the merged (existing + changed) listing.
    if (
      fields.property_category !== undefined ||
      fields.is_shortlet !== undefined ||
      fields.shortlet_price_per_night !== undefined
    ) {
      const mergedCategory = fields.property_category ?? existing.property_category;
      const shortlet = resolveShortletFields({
        property_category: mergedCategory,
        // Only an explicit flag in this request can contradict the category.
        is_shortlet: fields.is_shortlet ?? (mergedCategory === 'shortlet' ? undefined : existing.is_shortlet),
        shortlet_price_per_night:
          fields.shortlet_price_per_night ??
          (existing.shortlet_price_per_night ? Number(existing.shortlet_price_per_night.toString()) : null),
      });
      data.is_shortlet = shortlet.is_shortlet;
      data.shortlet_price_per_night = shortlet.shortlet_price_per_night;
    }

    // Prisma Decimal columns are passed as strings, matching createProperty().
    for (const decimalField of ['price', 'price_usd', 'agency_fee', 'shortlet_price_per_night'] as const) {
      if (fields[decimalField] !== undefined) {
        data[decimalField] = fields[decimalField] === null
          ? null
          : String(fields[decimalField]);
      }
    }

    if (locationChanged) {
      const mergedAddress = String(fields.address ?? existing.address);
      const mergedCity = String(fields.city ?? existing.city);
      const mergedState = String(fields.state ?? existing.state);
      // If only one country field is supplied, derive the other from it
      // instead of accidentally comparing it with the old country value.
      const countryInput = fields.country !== undefined
        ? fields.country
        : fields.country_code !== undefined
          ? undefined
          : (existing.country ?? 'Nigeria');
      const countryCodeInput = fields.country_code !== undefined
        ? fields.country_code
        : fields.country !== undefined
          ? undefined
          : (existing.country_code ?? 'NG');
      const resolvedCountry = this.resolveCountry(countryInput, countryCodeInput);

      const hasLatitude = fields.latitude !== undefined;
      const hasLongitude = fields.longitude !== undefined;
      if (hasLatitude !== hasLongitude) {
        throw new BadRequestException(
          'latitude and longitude must be provided together',
        );
      }

      let geo: GeocodeResult | null = null;
      if (hasLatitude && hasLongitude) {
        const placeId = fields.google_place_id;
        if (placeId) {
          const place = await this.geocoding.getPlaceDetails(placeId);
          if (!place?.country_code || place.country_code !== resolvedCountry.code) {
            throw new BadRequestException(
              'The selected place does not match the selected country',
            );
          }
          geo = place;
        } else {
          geo = await this.geocoding.reverseGeocodeCoordinates(
            Number(fields.latitude),
            Number(fields.longitude),
          );
          if (!geo?.country_code || geo.country_code !== resolvedCountry.code) {
            throw new BadRequestException(
              'The supplied coordinates do not match the selected country',
            );
          }
        }
      } else {
        const fullAddress = [mergedAddress, mergedCity, mergedState, resolvedCountry.name]
          .filter(Boolean)
          .join(', ');
        geo = await this.geocoding.geocodeAddress(fullAddress, resolvedCountry.code);
        if (geo?.country_code && geo.country_code !== resolvedCountry.code) {
          throw new BadRequestException(
            'The updated address does not match the selected country',
          );
        }
      }

      data.address = mergedAddress;
      data.city = mergedCity;
      data.state = mergedState;
      data.country = resolvedCountry.name;
      data.country_code = resolvedCountry.code;
      // Never retain old coordinates for a changed address if geocoding fails.
      data.latitude = geo?.latitude ?? null;
      data.longitude = geo?.longitude ?? null;
      data.formatted_address =
        fields.formatted_address ?? geo?.formatted_address ?? null;
      data.google_place_id = geo?.google_place_id ?? fields.google_place_id ?? null;

      if (fields.currency === undefined && resolvedCountry.code !== existing.country_code) {
        if (resolvedCountry.code === 'NG') {
          data.currency = 'NGN';
        } else if (String(existing.currency).toUpperCase() === 'NGN') {
          throw new BadRequestException(
            'currency is required when changing a property to a country outside Nigeria',
          );
        }
      }
    }

    // A listing owner changing any details must resubmit for review. Admin
    // edits never approve/reject a listing; only the dedicated admin workflow
    // may change status. `status` is not part of UpdatePropertyDto.
    // A draft stays a draft while it is being edited; it is submitted explicitly.
    if (!isAdmin && existing.status !== 'draft') {
      data.status = 'pending';
    }

    const updateData: Prisma.PropertyUpdateInput = data as Prisma.PropertyUpdateInput;
    if (images !== undefined) {
      updateData.images = {
        deleteMany: {},
        ...(images.length > 0
          ? {
              create: images.map((image_url, index) => ({
                image_url,
                is_primary: index === 0,
              })),
            }
          : {}),
      };
    }

    const property = await this.prisma.property.update({
      where: { id },
      data: updateData,
      include: {
        images: true,
        user: {
          select: {
            id: true,
            first_name: true,
            last_name: true,
            email: true,
          },
        },
      },
    });

    await this.invalidatePropertyCache(id);

    return {
      message: 'Property details updated successfully.',
      property,
    };
  }

  // ─────────────────────────────────────────────────────────
  // FETCH PROPERTIES
  // ─────────────────────────────────────────────────────────
  async fetchProperties(
    dto: FetchPropertyDto,
  ): Promise<FetchPropertiesResponse> {
    const {
      page = 1,
      limit = 10,
      sort,
    } = dto;

    const cacheKey =
      await this.generateCacheKey(
        'properties',
        dto,
      );

    // ─────────────────────────────────────────
    // CHECK REDIS CACHE
    // ─────────────────────────────────────────

    const cached =
      await this.cacheManager.get(cacheKey);

    if (cached !== undefined && cached !== null) {
      this.logger.log(
        `Cache hit: ${cacheKey}`,
      );

      return cached as FetchPropertiesResponse;
    }

    this.logger.log(
      `Cache miss: ${cacheKey}`,
    );

    // ─────────────────────────────────────────
    // DATABASE QUERY
    // ─────────────────────────────────────────

    const skip = (page - 1) * limit;

    const where = this.buildWhereClause(dto);

    const orderBy = this.buildOrderBy(sort);

    const [
      properties,
      total,
    ] = await Promise.all([
      this.prisma.property.findMany({
        where,
        skip,
        take: limit,
        orderBy,
        select: this.listSelect(),
      }),

      this.prisma.property.count({
        where,
      }),
    ]);

    // ─────────────────────────────────────────
    // CALCULATE RATINGS & FORMAT RESPONSE
    // ─────────────────────────────────────────

    const propertiesWithRating = properties.map((property) =>
      this.formatProperty(property),
    );

    const result: FetchPropertiesResponse = {
      data: propertiesWithRating,

      meta: {
        total,
        page,
        limit,
        total_pages:
          Math.ceil(total / limit),
      },
    };

    // ─────────────────────────────────────────
    // SAVE TO REDIS
    // ─────────────────────────────────────────

    await this.cacheManager.set(
      cacheKey,
      result,
    );

    return result;
  }

  // ─────────────────────────────────────────────────────────
  // FETCH APPROVED PROPERTIES
  // ─────────────────────────────────────────────────────────
  async fetchApprovedProperties(
    dto: FetchPropertyDto,
  ): Promise<FetchPropertiesResponse> {
    return this.fetchProperties({
      ...dto,
    });
  }

  // ═════════════════════════════════════════════════════════
  // MAP SEARCH — PROPERTIES NEAR A LOCATION
  // ═════════════════════════════════════════════════════════
  /**
   * Answers "what is available around here?".
   *
   * Runs in two passes for speed:
   *
   *   Pass 1 — ask Postgres for everything inside a rough
   *            square around the centre point. This uses the
   *            (latitude, longitude) index, so it is cheap
   *            even on a large table.
   *
   *   Pass 2 — compute the true great-circle distance for that
   *            much smaller set in JavaScript, discard the
   *            corners of the square that fall outside the
   *            circle, then sort and paginate.
   */
  async fetchPropertiesNearby(
    dto: NearbyPropertyDto,
  ): Promise<MapSearchResponse> {
    const {
      page = 1,
      limit = 10,
      radius_km = 5,
      map_sort = MapSortDto.distance,
    } = dto;

    // ─────────────────────────────────────────
    // RESOLVE THE SEARCH CENTRE
    // ─────────────────────────────────────────

    const center = await this.resolveSearchCenter(dto);

    const cacheKey = await this.generateCacheKey('properties:nearby', {
      ...dto,
      resolved_lat: center.latitude,
      resolved_lng: center.longitude,
    });

    const cached = await this.cacheManager.get(cacheKey);

    if (cached !== undefined && cached !== null) {
      this.logger.log(`Cache hit: ${cacheKey}`);

      return cached as MapSearchResponse;
    }

    // ─────────────────────────────────────────
    // PASS 1 — BOUNDING BOX
    // ─────────────────────────────────────────

    const box = GeocodingService.boundingBox(
      center.latitude,
      center.longitude,
      radius_km,
    );

    const where = this.buildWhereClause(dto, {
      ignoreCountry: dto.worldwide === true,
    });

    where.latitude = {
      not: null,
      gte: box.minLat,
      lte: box.maxLat,
    };

    where.longitude = {
      not: null,
      gte: box.minLng,
      lte: box.maxLng,
    };

    const candidates = await this.prisma.property.findMany({
      where,
      take: this.MAX_BOUNDING_BOX_ROWS,
      select: this.listSelect(true),
    });

    this.logger.log(
      `Map search: ${candidates.length} candidates inside bounding box`,
    );

    // ─────────────────────────────────────────
    // PASS 2 — EXACT DISTANCE + SORT
    // ─────────────────────────────────────────

    const withDistance = candidates
      .map((property: any) => {
        const distance = GeocodingService.distanceKm(
          center.latitude,
          center.longitude,
          property.latitude as number,
          property.longitude as number,
        );

        return {
          ...this.formatProperty(property),
          distance_km: Math.round(distance * 100) / 100,
        };
      })
      .filter((property) => property.distance_km <= radius_km);

    const sorted = this.sortMapResults(withDistance, map_sort);

    // ─────────────────────────────────────────
    // PAGINATE IN MEMORY
    // ─────────────────────────────────────────

    const total = sorted.length;

    const skip = (page - 1) * limit;

    const paginated = sorted.slice(skip, skip + limit);

    const result: MapSearchResponse = {
      data: paginated as PropertyMapItem[],

      center: {
        latitude: center.latitude,
        longitude: center.longitude,
        formatted_address: center.formatted_address,
        radius_km,
      },

      meta: {
        total,
        page,
        limit,
        total_pages: Math.ceil(total / limit) || 0,
      },
    };

    await this.cacheManager.set(cacheKey, result);

    return result;
  }

  // ═════════════════════════════════════════════════════════
  // MAP SEARCH — PROPERTIES INSIDE THE VISIBLE VIEWPORT
  // ═════════════════════════════════════════════════════════
  /**
   * Answers "what is inside the rectangle the user is looking
   * at right now?" — the classic drag-and-search map behaviour.
   *
   * No radius and no centre point: the viewport corners ARE the
   * query, so this is a single indexed database call.
   */
  async fetchPropertiesInBounds(
    dto: MapBoundsDto,
  ): Promise<MapSearchResponse> {
    const {
      page = 1,
      limit = 10,
      ne_lat,
      ne_lng,
      sw_lat,
      sw_lng,
      sort,
    } = dto;

    if (ne_lat <= sw_lat || ne_lng <= sw_lng) {
      throw new BadRequestException(
        'Invalid map bounds: the north-east corner must be above and to the right of the south-west corner',
      );
    }

    const cacheKey = await this.generateCacheKey(
      'properties:bounds',
      dto,
    );

    const cached = await this.cacheManager.get(cacheKey);

    if (cached !== undefined && cached !== null) {
      this.logger.log(`Cache hit: ${cacheKey}`);

      return cached as MapSearchResponse;
    }

    const where = this.buildWhereClause(dto, {
      ignoreCountry: dto.worldwide === true,
    });

    where.latitude = {
      not: null,
      gte: sw_lat,
      lte: ne_lat,
    };

    where.longitude = {
      not: null,
      gte: sw_lng,
      lte: ne_lng,
    };

    const skip = (page - 1) * limit;

    const [properties, total] = await Promise.all([
      this.prisma.property.findMany({
        where,
        skip,
        take: limit,
        orderBy: this.buildOrderBy(sort),
        select: this.listSelect(true),
      }),

      this.prisma.property.count({ where }),
    ]);

    // The centre of the viewport, used only so each result can
    // report a sensible distance value.
    const centerLat = (ne_lat + sw_lat) / 2;

    const centerLng = (ne_lng + sw_lng) / 2;

    const data = properties.map((property: any) => ({
      ...this.formatProperty(property),
      distance_km:
        Math.round(
          GeocodingService.distanceKm(
            centerLat,
            centerLng,
            property.latitude as number,
            property.longitude as number,
          ) * 100,
        ) / 100,
    })) as PropertyMapItem[];

    const result: MapSearchResponse = {
      data,

      center: null,

      meta: {
        total,
        page,
        limit,
        total_pages: Math.ceil(total / limit) || 0,
      },
    };

    await this.cacheManager.set(cacheKey, result);

    return result;
  }

  // ─────────────────────────────────────────────────────────
  // LOCATION AUTOCOMPLETE
  // ─────────────────────────────────────────────────────────
  async autocompleteLocation(
    input: string,
    countryCode?: string,
    worldwide = false,
  ) {
    const suggestions = worldwide
      ? await this.geocoding.autocomplete(input, null)
      : countryCode
        ? await this.geocoding.autocomplete(input, countryCode)
        : await this.geocoding.autocomplete(input);

    return { suggestions };
  }

  // ─────────────────────────────────────────────────────────
  // NEARBY AMENITIES
  // ─────────────────────────────────────────────────────────
  async fetchNearbyAmenities(dto: {
    lat: number;
    lng: number;
    radius_m?: number;
    type?: string;
    keyword?: string;
  }) {
    const amenities = await this.geocoding.searchNearbyPlaces(
      dto.lat,
      dto.lng,
      dto.radius_m ?? 5000,
      dto.type,
      dto.keyword,
    );

    return {
      center: { latitude: dto.lat, longitude: dto.lng },
      radius_m: dto.radius_m ?? 5000,
      amenities,
    };
  }

  // ─────────────────────────────────────────────────────────
  // RESOLVE SEARCH CENTRE (private helper)
  // ─────────────────────────────────────────────────────────
  private async resolveSearchCenter(
    dto: NearbyPropertyDto,
  ): Promise<GeocodeResult> {
    const { place_id, lat, lng, location, country_code, worldwide } = dto;

    const effectiveCountryCode = worldwide
      ? null
      : this.resolveCountry(undefined, country_code).code;

    // 1. Explicit coordinates must agree with the effective country unless
    //    worldwide mode was explicitly requested. A Place ID is authoritative
    //    for both the country and the centre coordinates.
    if (lat !== undefined && lng !== undefined) {
      if (place_id) {
        const place = await this.geocoding.getPlaceDetails(place_id);
        if (!worldwide && !place.country_code) {
          throw new BadRequestException(
            'The selected place country could not be verified',
          );
        }
        if (
          effectiveCountryCode &&
          place.country_code?.toUpperCase() !== effectiveCountryCode
        ) {
          throw new BadRequestException(
            'The selected coordinates do not match the selected country',
          );
        }
        return place;
      }

      if (effectiveCountryCode) {
        const reverseGeocode =
          await this.geocoding.reverseGeocodeCoordinates(lat, lng);
        if (!reverseGeocode?.country_code) {
          throw new BadRequestException(
            'The supplied coordinates could not be verified',
          );
        }
        if (reverseGeocode.country_code !== effectiveCountryCode) {
          throw new BadRequestException(
            'The supplied coordinates do not match the selected country',
          );
        }
      }
      return {
        latitude: lat,
        longitude: lng,
        formatted_address: location ?? 'Selected location',
        google_place_id: place_id ?? null,
      };
    }

    if (lat !== undefined || lng !== undefined) {
      throw new BadRequestException(
        'Both lat and lng must be provided together',
      );
    }

    // 2. A place_id from the autocomplete dropdown.
    if (place_id) {
      const place = await this.geocoding.getPlaceDetails(place_id);
      if (!worldwide) {
        if (!place.country_code) {
          throw new BadRequestException(
            'The selected place country could not be verified',
          );
        }
        if (place.country_code.toUpperCase() !== effectiveCountryCode) {
          throw new BadRequestException(
            'The selected place does not match the selected country',
          );
        }
      }
      return place;
    }

    // 3. Free text we have to geocode.
    if (location) {
      if (worldwide) {
        return this.geocoding.geocodeSearchTerm(location, null);
      }
      return this.geocoding.geocodeSearchTerm(location, effectiveCountryCode);
    }

    throw new BadRequestException(
      'Provide a location: either place_id, lat and lng, or a location name',
    );
  }

  // ─────────────────────────────────────────────────────────
  // SORT MAP RESULTS (private helper)
  // ─────────────────────────────────────────────────────────
  private sortMapResults<T extends { distance_km: number }>(
    results: T[],
    sort: MapSortDto,
  ): T[] {
    const sorted = [...results];

    if (sort === MapSortDto.price_asc) {
      return sorted.sort(
        (a: any, b: any) => Number(a.price) - Number(b.price),
      );
    }

    if (sort === MapSortDto.price_desc) {
      return sorted.sort(
        (a: any, b: any) => Number(b.price) - Number(a.price),
      );
    }

    if (sort === MapSortDto.newest) {
      return sorted.sort(
        (a: any, b: any) =>
          new Date(b.created_at).getTime() -
          new Date(a.created_at).getTime(),
      );
    }

    if (sort === MapSortDto.oldest) {
      return sorted.sort(
        (a: any, b: any) =>
          new Date(a.created_at).getTime() -
          new Date(b.created_at).getTime(),
      );
    }

    // Default: nearest first.
    return sorted.sort((a, b) => a.distance_km - b.distance_km);
  }

  // ─────────────────────────────────────────────────────────
  // BACKFILL COORDINATES FOR EXISTING LISTINGS
  // ─────────────────────────────────────────────────────────
  /**
   * Every property created before this feature existed has no
   * coordinates, so it is invisible on the map. This walks
   * those rows and geocodes them.
   *
   * Exposed as an admin-only endpoint; safe to run repeatedly
   * because it only touches rows where latitude is still null.
   */
  async backfillCoordinates(batchSize = 50) {
    const pending = await this.prisma.property.findMany({
      where: {
        latitude: null,
      },
      take: batchSize,
      select: {
        id: true,
        address: true,
        city: true,
        state: true,
        country: true,
        country_code: true,
      },
    });

    let updated = 0;

    let failed = 0;

    for (const property of pending) {
      const fullAddress = [
        property.address,
        property.city,
        property.state,
        property.country,
      ]
        .filter(Boolean)
        .join(', ');

      const effectiveCountryCode = (property.country_code ?? 'NG').toUpperCase();
      const geo = await this.geocoding.geocodeAddress(
        fullAddress,
        effectiveCountryCode,
      );

      if (
        !geo ||
        !geo.country_code ||
        geo.country_code.toUpperCase() !== effectiveCountryCode
      ) {
        failed += 1;

        continue;
      }

      await this.prisma.property.update({
        where: { id: property.id },
        data: {
          latitude: geo.latitude,
          longitude: geo.longitude,
          formatted_address: geo.formatted_address,
          google_place_id: geo.google_place_id,
        },
      });

      updated += 1;

      // Gentle pacing so we stay well inside Google's
      // per-second quota.
      await new Promise((resolve) => setTimeout(resolve, 120));
    }

    const remaining = await this.prisma.property.count({
      where: { latitude: null },
    });

    if (updated > 0) {
      await this.invalidatePropertyCache();
    }

    return {
      message: 'Backfill batch complete',
      processed: pending.length,
      updated,
      failed,
      remaining,
    };
  }

  // ─────────────────────────────────────────────────────────
  // FETCH SINGLE PROPERTY
  // ─────────────────────────────────────────────────────────
  async fetchPropertyById(id: string) {
    const property =
      await this.prisma.property.findUnique({
        where: { id },

        include: {
          images: true,

          amenities: {
            include: {
              amenity: true,
            },
          },

          reviews: {
            include: {
              user: {
                select: {
                  id: true,
                  first_name: true,
                  last_name: true,
                  avatar: true,
                },
              },
            },
          },

          user: {
            select: {
              id: true,
              first_name: true,
              last_name: true,
              email: true,
              phone: true,
            },
          },
        },
      });

    // Drafts are private. The owner reads them through GET /property/mine and
    // GET /property/:id/readiness; the public detail page behaves as if they do not exist.
    if (!property || property.status === 'draft') {
      throw new NotFoundException(
        'Property not found',
      );
    }

    await this.prisma.property.update({
      where: { id },

      data: {
        view_count: {
          increment: 1,
        },
      },
    });

    const avgRating =
      property.reviews.length > 0
        ? property.reviews.reduce(
            (sum, review) =>
              sum + review.rating,
            0,
          ) /
          property.reviews.length
        : 0;

    return {
      ...property,
      price: property.price ? property.price.toString() : '0',
      view_count:
        property.view_count + 1,
      avg_rating:
        Math.round(
          avgRating * 10,
        ) / 10,
    };
  }

  // ─────────────────────────────────────────────────────────
  // ARCHIVE / RESTORE PROPERTY
  // ─────────────────────────────────────────────────────────
  private async getOwnedOrAdminProperty(id: string, userId: string, userRole: string) {
    const property = await this.prisma.property.findUnique({ where: { id } });
    if (!property) throw new NotFoundException('Property not found');
    if (userRole !== 'admin' && property.user_id !== userId) {
      throw new ForbiddenException('You are not authorized to manage this property');
    }
    return property;
  }

  async archiveProperty(id: string, userId: string, userRole: string) {
    const property = await this.getOwnedOrAdminProperty(id, userId, userRole);
    if (property.status === 'archived') {
      return { message: 'Property is already archived', property: { id, status: 'archived' } };
    }
    await this.prisma.property.update({ where: { id }, data: { status: 'archived' } });
    await this.invalidatePropertyCache(id);
    return { message: 'Property archived successfully', property: { id, status: 'archived' } };
  }

  async restoreProperty(id: string, userId: string, userRole: string) {
    const property = await this.getOwnedOrAdminProperty(id, userId, userRole);
    if (property.status !== 'archived') {
      throw new ConflictException('Only archived properties can be restored');
    }
    await this.prisma.property.update({ where: { id }, data: { status: 'approved' } });
    await this.invalidatePropertyCache(id);
    return { message: 'Property restored successfully', property: { id, status: 'approved' } };
  }

  // ─────────────────────────────────────────────────────────
  // PERMANENT DELETE PROPERTY (ADMIN ONLY)
  // ─────────────────────────────────────────────────────────
  async deleteProperty(id: string, _userId: string, userRole: string) {
    if (userRole !== 'admin') {
      throw new ForbiddenException('You are not authorized to permanently delete this property.');
    }

    const property = await this.prisma.property.findUnique({ where: { id } });
    if (!property) throw new NotFoundException('Property not found');

    await this.prisma.$transaction(async (tx) => {
      // Detach protected financial records before removing operational records.
      await tx.transaction.updateMany({
        where: { property_id: id },
        data: { property_id: null, booking_id: null, rental_application_id: null },
      });
      await tx.propertyValuation.updateMany({ where: { property_id: id }, data: { property_id: null } });
      await tx.propertyExpense.updateMany({ where: { property_id: id }, data: { property_id: null } });
      await tx.propertyIncome.updateMany({ where: { property_id: id }, data: { property_id: null } });
      await tx.investment.updateMany({ where: { property_id: id }, data: { property_id: null } });

      // Delete dependent operational records in FK-safe order.
      await tx.inspection.deleteMany({ where: { property_id: id } });
      await tx.viewingSchedule.deleteMany({ where: { property_id: id } });
      await tx.offer.deleteMany({ where: { property_id: id } });
      await tx.rentalApplication.deleteMany({ where: { property_id: id } });
      await tx.booking.deleteMany({ where: { property_id: id } });
      await tx.propertyNegotiation.deleteMany({ where: { property_id: id } });
      await tx.governanceProposal.deleteMany({ where: { property_id: id } });
      await tx.documentVault.deleteMany({ where: { property_id: id } });
      await tx.maintenanceTicket.deleteMany({ where: { property_id: id } });
      await tx.tenantProfile.deleteMany({ where: { property_id: id } });
      await tx.favorite.deleteMany({ where: { property_id: id } });
      await tx.review.deleteMany({ where: { property_id: id } });
      await tx.propertyImage.deleteMany({ where: { property_id: id } });
      await tx.propertyAmenity.deleteMany({ where: { property_id: id } });
      await tx.construction.deleteMany({ where: { property_id: id } });
      await tx.property.delete({ where: { id } });
    });

    await this.invalidatePropertyCache(id);
    return {
      message: 'Property and associated records deleted successfully',
      property_id: id,
      deleted: true,
      financial_records_preserved: true,
    };
  }

  // ─────────────────────────────────────────────
  // FETCH PROPERTIES BY USER
  // ─────────────────────────────────────────────
  async fetchUserProperties(
    userId: string,
    dto: FetchPropertyDto,
  ): Promise<FetchPropertiesResponse> {
    return this.fetchProperties({
      ...dto,
      userId,
    });
  }
}
