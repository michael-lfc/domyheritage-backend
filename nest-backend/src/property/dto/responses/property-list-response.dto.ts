import { ApiProperty } from '@nestjs/swagger';

export class PropertyListMetaDto {
  @ApiProperty({ example: 100 })
  total!: number;

  @ApiProperty({ example: 1 })
  page!: number;

  @ApiProperty({ example: 10 })
  limit!: number;

  @ApiProperty({ example: 10 })
  total_pages!: number;
}

export class PropertyListItemDto {
  @ApiProperty({ example: 'uuid' })
  id!: string;

  @ApiProperty({ example: '4-Bedroom Semi-Detached Duplex' })
  property_title!: string;

  @ApiProperty({ example: 'Duplex' })
  property_type!: string;

  @ApiProperty({ example: 'buy' })
  property_category!: string;

  @ApiProperty({ example: '130000000' })
  price!: string;

  @ApiProperty({ example: 'NGN' })
  currency!: string;

  @ApiProperty({ example: '15 Admiralty Way' })
  address!: string;

  @ApiProperty({ example: 'Lagos' })
  city!: string;

  @ApiProperty({ example: 'Lagos' })
  state!: string;

  @ApiProperty({ example: 'Nigeria' })
  country!: string;

  @ApiProperty({ example: 'NG' })
  country_code!: string;

  @ApiProperty({ enum: ['draft', 'pending', 'approved', 'rejected'], example: 'approved' })
  status!: 'draft' | 'pending' | 'approved' | 'rejected';

  @ApiProperty({ example: 4 })
  bedrooms!: number;

  @ApiProperty({ example: 3 })
  bathrooms!: number;

  @ApiProperty({ example: false })
  is_verified!: boolean;

  @ApiProperty({ example: 'available' })
  availability_status!: string;

  @ApiProperty({ example: 5 })
  view_count!: number;

  @ApiProperty({ example: 4.5 })
  avg_rating!: number;

  @ApiProperty({
    example: [
      {
        id: 'uuid',
        image_url: 'https://cloudinary.com/img.jpg',
        is_primary: true,
      },
    ],
  })
  images!: Record<string, unknown>[];

  @ApiProperty({
    example: {
      id: 'uuid',
      first_name: 'John',
      last_name: 'Doe',
    },
  })
  user!: Record<string, unknown>;

  @ApiProperty({ example: '2026-07-01T00:00:00.000Z' })
  created_at!: string;
}

export class PropertyListDataDto {
  @ApiProperty({
    type: [PropertyListItemDto],
  })
  data!: PropertyListItemDto[];

  @ApiProperty({
    type: PropertyListMetaDto,
  })
  meta!: PropertyListMetaDto;
}

export class PropertyListResponseDto {
  @ApiProperty({ example: true })
  success!: boolean;

  @ApiProperty({
    type: PropertyListDataDto,
  })
  data!: PropertyListDataDto;
}
