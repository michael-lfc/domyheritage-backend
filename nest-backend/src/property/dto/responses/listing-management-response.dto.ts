import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class MyListingDto {
  @ApiProperty() id!: string;
  @ApiProperty({ example: 'The Heritage Heights' }) property_title!: string;
  @ApiProperty({ example: 'buy' }) property_category!: string;
  @ApiProperty({ example: 'Lekki' }) city!: string;
  @ApiProperty({ example: 'Lagos' }) state!: string;
  @ApiProperty({ example: '450000000' }) price!: string;
  @ApiProperty({ example: 'NGN' }) currency!: string;
  @ApiProperty({ enum: ['draft', 'pending', 'approved', 'rejected'] }) status!: string;
  @ApiProperty({ example: 'available' }) availability_status!: string;
  @ApiProperty() is_shortlet!: boolean;
  @ApiProperty() view_count!: number;
  @ApiPropertyOptional({ nullable: true }) cover_image!: string | null;
  @ApiProperty() created_at!: string;
}

export class StatusCountsDto {
  @ApiProperty({ example: 1 }) draft!: number;
  @ApiProperty({ example: 2 }) pending!: number;
  @ApiProperty({ example: 8 }) approved!: number;
  @ApiProperty({ example: 0 }) rejected!: number;
}

export class MyListingsMetaDto {
  @ApiProperty() total!: number;
  @ApiProperty() page!: number;
  @ApiProperty() limit!: number;
  @ApiProperty() total_pages!: number;
}

export class MyListingsResponseDto {
  @ApiProperty({ type: [MyListingDto] }) data!: MyListingDto[];
  @ApiProperty({ type: StatusCountsDto, description: 'Totals for the status tabs, ignoring the current filter' })
  status_counts!: StatusCountsDto;
  @ApiProperty({ type: MyListingsMetaDto }) meta!: MyListingsMetaDto;
}

export class ReadinessItemDto {
  @ApiProperty({ enum: ['details', 'photos', 'hero_image', 'ownership_documents', 'virtual_tour'] }) key!: string;
  @ApiProperty() label!: string;
  @ApiProperty({ description: 'Must be done before the listing can be published' }) required!: boolean;
  @ApiProperty() done!: boolean;
  @ApiProperty({ example: 20, description: 'How much of the completeness bar this item is worth' }) weight!: number;
  @ApiProperty() hint!: string;
}

export class ListingReadinessResponseDto {
  @ApiProperty() property_id!: string;
  @ApiProperty({ enum: ['draft', 'pending', 'approved', 'rejected'] }) status!: string;
  @ApiProperty({ example: 65 }) completeness_percent!: number;
  @ApiProperty({ description: 'True when the Publish Listing button may be pressed' }) can_submit!: boolean;
  @ApiProperty({ type: [String], example: ['photos'] }) missing_required!: string[];
  @ApiProperty({ type: [ReadinessItemDto] }) checklist!: ReadinessItemDto[];
}

export class SubmitListingResponseDto {
  @ApiProperty({ example: 'Listing submitted for verification.' }) message!: string;
  @ApiProperty() property_id!: string;
  @ApiProperty({ example: 'pending' }) status!: string;
  @ApiProperty({ example: 15 }) estimated_review_minutes!: number;
}

export class ListingFeeDto {
  @ApiProperty({ example: 'listing_fee' }) code!: string;
  @ApiProperty({ example: 'Listing Fee' }) label!: string;
  @ApiProperty({ enum: ['percent_of_value', 'percent_monthly', 'percent_per_booking', 'fixed', 'free'] }) model!: string;
  @ApiPropertyOptional({ example: 0.5 }) rate_percent?: number;
  @ApiPropertyOptional({ example: '299.00' }) fixed_amount?: string;
  @ApiPropertyOptional({ example: 'NGN' }) currency?: string;
  @ApiPropertyOptional({ example: '2250000.00' }) estimated_amount?: string;
}

export class ListingFeeQuoteResponseDto {
  @ApiProperty({ example: 'buy' }) property_category!: string;
  @ApiProperty({ type: [ListingFeeDto] }) fees!: ListingFeeDto[];
  @ApiProperty({ example: false }) charged_at_listing!: boolean;
  @ApiProperty() note!: string;
}