import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

class UpdatedPropertyImageDto {
  @ApiProperty({ example: 'b7d1c1f0-3f0a-4c55-9a39-5f0d1f6a1e21' })
  id!: string;

  @ApiProperty({
    example: 'https://res.cloudinary.com/example/image/upload/property-1.jpg',
  })
  image_url!: string;

  @ApiProperty({
    example: true,
    description: 'True for the first image in the list sent in the request.',
  })
  is_primary!: boolean;
}

class UpdatedPropertyOwnerDto {
  @ApiProperty({ example: 'f2a4e6c8-1b3d-4f5a-8c7e-9d0b1a2c3d4e' })
  id!: string;

  @ApiProperty({ example: 'Ada' })
  first_name!: string;

  @ApiProperty({ example: 'Obi' })
  last_name!: string;

  @ApiProperty({ example: 'ada@example.com' })
  email!: string;
}

class UpdatedPropertyDto {
  @ApiProperty({ example: '3c9d8e7f-6a5b-4c3d-9e1f-0a2b4c6d8e0f' })
  id!: string;

  @ApiProperty({ example: 'f2a4e6c8-1b3d-4f5a-8c7e-9d0b1a2c3d4e' })
  user_id!: string;

  @ApiProperty({
    example: 'pending',
    description:
      'Owner edits always return the listing to "pending". Admin edits keep the existing status.',
  })
  status!: string;

  @ApiProperty({ example: 'Updated 4-Bedroom Duplex' })
  property_title!: string;

  @ApiPropertyOptional({ example: 'Updated property description' })
  property_description?: string;

  @ApiProperty({
    example: '135000000',
    description: 'Decimal value, serialised as a string.',
  })
  price!: string;

  @ApiProperty({ example: 'NGN' })
  currency!: string;

  @ApiProperty({ example: '12 Lekki Close' })
  address!: string;

  @ApiProperty({ example: 'Lagos' })
  city!: string;

  @ApiProperty({ example: 'Lagos' })
  state!: string;

  @ApiProperty({ example: 'Nigeria' })
  country!: string;

  @ApiProperty({ example: 'NG' })
  country_code!: string;

  @ApiPropertyOptional({
    example: 6.4474,
    nullable: true,
    description: 'Cleared to null if the changed address could not be geocoded.',
  })
  latitude?: number | null;

  @ApiPropertyOptional({ example: 3.4736, nullable: true })
  longitude?: number | null;

  @ApiPropertyOptional({
    example: '12 Lekki Close, Lagos, Nigeria',
    nullable: true,
  })
  formatted_address?: string | null;

  @ApiPropertyOptional({
    example: 'ChIJ_R4gWMuOOxARtHRMWMPGJ3E',
    nullable: true,
  })
  google_place_id?: string | null;

  @ApiProperty({ type: [UpdatedPropertyImageDto] })
  images!: UpdatedPropertyImageDto[];

  @ApiProperty({ type: UpdatedPropertyOwnerDto })
  user!: UpdatedPropertyOwnerDto;
}

export class UpdatePropertyResponseDto {
  @ApiProperty({ example: 'Property details updated successfully.' })
  message!: string;

  @ApiProperty({
    type: UpdatedPropertyDto,
    description:
      'The updated listing with its images and owner. Amenities, reviews and avg_rating are not included; use GET /property/:id for those.',
  })
  property!: UpdatedPropertyDto;
}