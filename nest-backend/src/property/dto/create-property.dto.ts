import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PropertyCategory, SellerType } from '@prisma/client';
import {
  IsArray,
  IsBoolean,
  IsEmail,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';

/**
 * RECONSTRUCTED from property.service.ts (createProperty / validateRequiredFields)
 * and the spec fixture. Types and validators are best guesses. If you still
 * have your original create-property.dto.ts, keep the original instead.
 */
export class CreatePropertyDto {
  // ── Required (checked by validateRequiredFields) ──
  @ApiProperty({ example: 'Cozy 3-Bedroom Bungalow' })
  @IsString()
  property_title!: string;

  @ApiProperty({ example: 'bungalow' })
  @IsString()
  property_type!: string;

  @ApiProperty({ enum: PropertyCategory })
  @IsEnum(PropertyCategory)
  property_category!: PropertyCategory;

  @ApiProperty({ example: '12 Lekki Close' })
  @IsString()
  address!: string;

  @ApiProperty({ example: 'Lagos' })
  @IsString()
  city!: string;

  @ApiProperty({ example: 'Lagos' })
  @IsString()
  state!: string;

  @ApiProperty({ example: 'A lovely home near the water.' })
  @IsString()
  property_description!: string;

  @ApiProperty({ example: 50000000 })
  @IsNumber()
  @Min(0)
  price!: number;

  // ── Currency and country ──
  @ApiPropertyOptional({ example: 'NGN', description: 'Required outside Nigeria.' })
  @IsOptional()
  @IsString()
  currency?: string;

  @ApiPropertyOptional({ example: 35000 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  price_usd?: number;

  @ApiPropertyOptional({ example: false })
  @IsOptional()
  @IsBoolean()
  price_includes_tax?: boolean;

  @ApiPropertyOptional({ example: 'Nigeria' })
  @IsOptional()
  @IsString()
  country?: string;

  @ApiPropertyOptional({ example: 'NG' })
  @IsOptional()
  @IsString()
  country_code?: string;

  // ── Location ──
  @ApiPropertyOptional({ example: 6.4474 })
  @IsOptional()
  @IsNumber()
  latitude?: number;

  @ApiPropertyOptional({ example: 3.4736 })
  @IsOptional()
  @IsNumber()
  longitude?: number;

  @ApiPropertyOptional({ example: '12 Lekki Close, Lagos, Nigeria' })
  @IsOptional()
  @IsString()
  formatted_address?: string;

  @ApiPropertyOptional({ example: 'ChIJ_R4gWMuOOxARtHRMWMPGJ3E' })
  @IsOptional()
  @IsString()
  google_place_id?: string;

  // ── Details ──
  @ApiPropertyOptional({ example: '600 sqm', description: 'Stored as text.' })
  @IsOptional()
  @IsString()
  land_size?: string;

  @ApiPropertyOptional({ example: 3 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  bedrooms?: number;

  @ApiPropertyOptional({ example: 2 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  bathrooms?: number;

  @ApiPropertyOptional({ example: 2 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  parking_spaces?: number;

  @ApiPropertyOptional({ example: 'newly built' })
  @IsOptional()
  @IsString()
  property_condition?: string;

  // ── Feature lists ──
  @ApiPropertyOptional({ type: [String], example: ['Fitted kitchen'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  interior_features?: string[];

  @ApiPropertyOptional({ type: [String], example: ['Garden'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  outdoor_recreation_spaces?: string[];

  @ApiPropertyOptional({ type: [String], example: ['24/7 security'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  power_security?: string[];

  @ApiPropertyOptional({ type: [String], example: ['Ample parking'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  parking_accessibility?: string[];

  @ApiPropertyOptional({ type: [String], example: ['Fibre internet'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  connectivity_entertainment?: string[];

  @ApiPropertyOptional({ type: [String], example: [] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  others?: string[];

  // ── Media and documents ──
  @ApiPropertyOptional({ example: 'https://example.com/tour' })
  @IsOptional()
  @IsString()
  virtual_tour?: string;

  @ApiPropertyOptional({ example: 'https://example.com/floor-plan.pdf' })
  @IsOptional()
  @IsString()
  floor_plan?: string;

  @ApiPropertyOptional({ example: 'https://example.com/ownership.pdf' })
  @IsOptional()
  @IsString()
  ownership_proof?: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  images?: string[];

  // ── Listing terms and seller ──
  @ApiPropertyOptional({ example: false })
  @IsOptional()
  @IsBoolean()
  inspection_approval?: boolean;

  @ApiPropertyOptional({ example: 5000000 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  agency_fee?: number;

  @ApiPropertyOptional({ enum: SellerType })
  @IsOptional()
  @IsEnum(SellerType)
  seller_type?: SellerType;

  @ApiPropertyOptional({ example: 'https://example.com/authorization.pdf' })
  @IsOptional()
  @IsString()
  proof_of_authorization?: string;

  @ApiPropertyOptional({ example: 'Ada Obi' })
  @IsOptional()
  @IsString()
  seller_full_name?: string;

  @ApiPropertyOptional({ example: '+2348012345678' })
  @IsOptional()
  @IsString()
  seller_phone_number?: string;

  @ApiPropertyOptional({ example: 'ada@example.com' })
  @IsOptional()
  @IsEmail()
  seller_email?: string;

  // ── Shortlet (nightly stays booked through POST /booking/create) ──
  @ApiPropertyOptional({
    example: true,
    description:
      'Marks the listing as a nightly shortlet that guests can book. Requires `shortlet_price_per_night`. ' +
      'Listings with property_category "shortlet" are treated as shortlets automatically.',
  })
  @IsOptional()
  @IsBoolean()
  is_shortlet?: boolean;

  @ApiPropertyOptional({
    example: 50000,
    description: 'Price per night in the listing currency. Required for shortlets.',
  })
  @IsOptional()
  @IsNumber()
  @Min(1)
  shortlet_price_per_night?: number;

  // ── Draft ("Save Draft" on the Media & Documents step) ──
  @ApiPropertyOptional({
    example: true,
    description:
      'Save as a private draft instead of submitting for review. Publish it later with POST /property/:id/submit. ' +
      'Drafts are visible only to you.',
  })
  @IsOptional()
  @IsBoolean()
  save_as_draft?: boolean;
}