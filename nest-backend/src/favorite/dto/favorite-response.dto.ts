import { ApiProperty } from '@nestjs/swagger';

/**
 * Property image returned with a favorite property.
 */
export class FavoritePropertyImageResponseDto {
  @ApiProperty({
    example: 'image_123',
    description: 'Property image ID',
  })
  id!: string;

  @ApiProperty({
    example: 'https://res.cloudinary.com/example/image/upload/property.jpg',
    description: 'Property image URL',
  })
  url!: string;

  @ApiProperty({
    example: true,
    description: 'Whether this is the primary property image',
  })
  is_primary!: boolean;
}

/**
 * Property returned inside a favorite.
 *
 * The service currently returns the full Prisma property object.
 */
export class FavoritePropertyResponseDto {
  @ApiProperty({
    example: 'property_123',
    description: 'Property ID',
  })
  id!: string;

  @ApiProperty({
    example: 'Luxury 4 Bedroom Duplex',
    description: 'Property title',
  })
  property_title!: string;

  @ApiProperty({
    example: 'Lekki',
    description: 'Property city',
  })
  city!: string;

  @ApiProperty({
    example: 'Lagos',
    description: 'Property state',
  })
  state!: string;

  @ApiProperty({
    example: 'duplex',
    description: 'Property type',
  })
  property_type!: string;

  @ApiProperty({
    example: '85000000',
    description: 'Property price',
  })
  price!: string;

  @ApiProperty({
    example: 'available',
    description: 'Property availability status',
  })
  availability_status!: string;

  @ApiProperty({
    type: () => [FavoritePropertyImageResponseDto],
    description: 'Primary property images',
  })
  images!: FavoritePropertyImageResponseDto[];
}

/**
 * Response returned when a property is added or removed
 * from favorites.
 */
export class AddRemoveFavoriteResponseDto {
  @ApiProperty({
    example: 'Property added to favorites',
    description: 'Result message',
  })
  message!: string;
}

/**
 * Response returned when checking whether a property
 * is in the user's favorites.
 */
export class FavoriteStatusResponseDto {
  @ApiProperty({
    example: true,
    description: 'Whether the property is currently in the user favorites',
  })
  is_favorite!: boolean;
}

/**
 * A single favorite record.
 */
export class FavoriteItemResponseDto {
  @ApiProperty({
    example: 'favorite_123',
    description: 'Favorite record ID',
  })
  id!: string;

  @ApiProperty({
    example: 'user_123',
    description: 'ID of the user who favorited the property',
  })
  user_id!: string;

  @ApiProperty({
    example: 'property_123',
    description: 'ID of the favorited property',
  })
  property_id!: string;

  @ApiProperty({
    example: '2026-08-17T18:30:00.000Z',
    description: 'Date the property was added to favorites',
  })
  created_at!: string;

  @ApiProperty({
    type: () => FavoritePropertyResponseDto,
    description: 'The favorited property',
  })
  property!: FavoritePropertyResponseDto;
}

/**
 * Pagination metadata for favorites.
 */
export class FavoritePaginationMetaDto {
  @ApiProperty({
    example: 25,
    description: 'Total number of favorite properties',
  })
  total!: number;

  @ApiProperty({
    example: 1,
    description: 'Current page number',
  })
  page!: number;

  @ApiProperty({
    example: 10,
    description: 'Number of records per page',
  })
  limit!: number;

  @ApiProperty({
    example: 3,
    description: 'Total number of pages',
  })
  total_pages!: number;
}

/**
 * Paginated favorite properties response.
 */
export class FavoriteListResponseDto {
  @ApiProperty({
    type: () => [FavoriteItemResponseDto],
    description: 'Favorite properties',
  })
  data!: FavoriteItemResponseDto[];

  @ApiProperty({
    type: () => FavoritePaginationMetaDto,
    description: 'Pagination information',
  })
  meta!: FavoritePaginationMetaDto;
}