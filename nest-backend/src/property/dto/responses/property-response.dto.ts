import { ApiProperty } from '@nestjs/swagger';

export class PropertyResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  property_title!: string;

  @ApiProperty()
  property_type!: string;

  @ApiProperty()
  property_category!: string;

  @ApiProperty()
  price!: string;

  @ApiProperty()
  currency!: string;

  @ApiProperty()
  address!: string;

  @ApiProperty()
  city!: string;

  @ApiProperty()
  state!: string;

  @ApiProperty()
  country!: string;

  @ApiProperty({ required: false })
  bedrooms?: number;

  @ApiProperty({ required: false })
  bathrooms?: number;

  @ApiProperty({ required: false })
  parking_spaces?: number;

  @ApiProperty({ required: false })
  property_description?: string;

  @ApiProperty({ type: [String], required: false })
  interior_features?: string[];

  @ApiProperty({ type: [Object] })
  images!: object[];

  @ApiProperty({ type: [Object] })
  amenities!: object[];

  @ApiProperty({ type: [Object] })
  reviews!: object[];

  @ApiProperty()
  avg_rating!: number;

  @ApiProperty()
  view_count!: number;

  @ApiProperty()
  status!: string;

  @ApiProperty()
  availability_status!: string;

  @ApiProperty()
  is_verified!: boolean;

  @ApiProperty({ type: Object })
  user!: object;

  @ApiProperty()
  created_at!: string;
}