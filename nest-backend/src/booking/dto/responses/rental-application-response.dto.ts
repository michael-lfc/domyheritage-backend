import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

// These DTOs describe the `data` field. At runtime the global ResponseInterceptor
// wraps every success response in `{ success: true, data }`.

export enum RentalApplicationStatusDto {
  pending = 'pending',
  approved = 'approved',
  rejected = 'rejected',
  payment_pending = 'payment_pending',
  paid = 'paid',
  cancelled = 'cancelled',
}

export class RentalApplicationPropertyDto {
  @ApiProperty({ example: '7f6a6e2a-2f4c-4f6b-8a8d-0e7b9c2a1234' })
  id!: string;

  @ApiProperty({ example: '3 Bedroom Flat, Lekki Phase 1' })
  property_title!: string;

  @ApiPropertyOptional({ example: '12 Admiralty Way' })
  address?: string;

  @ApiPropertyOptional({ example: 'Lekki' })
  city?: string;

  @ApiPropertyOptional({ example: 'Lagos' })
  state?: string;

  @ApiPropertyOptional({
    example: '1500000.00',
    description: 'Current advertised price (decimal string). May differ from the application snapshot.',
  })
  price?: string;

  @ApiPropertyOptional({ example: 'NGN' })
  currency?: string;
}

export class RentalApplicantDto {
  @ApiProperty({ example: 'b1c0d5a0-5d1e-4a41-9a53-0e6a7f0c9f11' })
  id!: string;

  @ApiProperty({ example: 'Ada' })
  first_name!: string;

  @ApiProperty({ example: 'Okafor' })
  last_name!: string;

  @ApiProperty({ example: 'ada@example.com' })
  email!: string;

  @ApiPropertyOptional({ example: '+2348012345678', description: 'Only returned to the landlord/admin list' })
  phone?: string;
}


export class RentalApplicationNegotiationDto {
  @ApiProperty({ example: '0c6f3a52-9d3e-4a65-8c0b-5f2b9a7d1e10' })
  id!: string;

  @ApiProperty({ enum: ['open', 'agreed', 'closed'], example: 'agreed' })
  status!: string;

  @ApiPropertyOptional({ example: '4800000.00', nullable: true })
  agreed_amount?: string | null;

  @ApiProperty({ example: 'NGN' })
  currency!: string;
}

export class RentalApplicationDto {
  @ApiProperty({ example: '0c6f3a52-9d3e-4a65-8c0b-5f2b9a7d1e10' })
  id!: string;

  @ApiProperty({ example: 'b1c0d5a0-5d1e-4a41-9a53-0e6a7f0c9f11', description: 'Tenant user id' })
  applicant_id!: string;

  @ApiProperty({ example: 'e2a4d7f1-3b8c-4c9d-9f10-2a6b8c1d3e55' })
  landlord_id!: string;

  @ApiProperty({ example: '7f6a6e2a-2f4c-4f6b-8a8d-0e7b9c2a1234' })
  property_id!: string;

  @ApiPropertyOptional({ example: '0c6f3a52-9d3e-4a65-8c0b-5f2b9a7d1e10', nullable: true, description: 'Accepted property negotiation used to calculate the agreed price, if any.' })
  negotiation_id?: string | null;

  @ApiProperty({
    example: '1500000.00',
    description: 'Final rental price snapshot: accepted negotiated amount, or advertised price when applying directly. This is the amount charged on payment.',
  })
  listed_price!: string;

  @ApiProperty({ example: 'NGN' })
  currency!: string;

  @ApiProperty({
    enum: RentalApplicationStatusDto,
    example: RentalApplicationStatusDto.pending,
    description:
      'pending = awaiting landlord · approved = tenant may pay · rejected = declined (or property rented by someone else) · ' +
      'payment_pending = checkout started, awaiting verified payment · paid = payment verified · cancelled = superseded/cancelled',
  })
  status!: RentalApplicationStatusDto;

  @ApiPropertyOptional({ example: '2026-10-31T09:30:00.000Z', nullable: true })
  reviewed_at?: string | null;

  @ApiPropertyOptional({ example: 'The property is no longer available.', nullable: true })
  rejection_reason?: string | null;

  @ApiPropertyOptional({ example: null, nullable: true, description: 'Set when payment is verified' })
  paid_at?: string | null;

  @ApiProperty({ example: '2026-10-31T08:15:00.000Z' })
  created_at!: string;

  @ApiProperty({ example: '2026-10-31T09:30:00.000Z' })
  updated_at!: string;

  @ApiPropertyOptional({ type: RentalApplicationPropertyDto })
  property?: RentalApplicationPropertyDto;

  @ApiPropertyOptional({ type: RentalApplicationNegotiationDto, description: 'Negotiation used to calculate the final rental price, when applicable.' })
  negotiation?: RentalApplicationNegotiationDto;

  @ApiPropertyOptional({ type: RentalApplicantDto, description: 'Returned on landlord views and single-application view' })
  applicant?: RentalApplicantDto;
}

export class SubmitRentalApplicationResponseDto {
  @ApiProperty({ example: 'Rental application submitted. Payment is unavailable until the landlord approves it.' })
  message!: string;

  @ApiProperty({ type: RentalApplicationDto })
  application!: RentalApplicationDto;
}

export class DecideRentalApplicationResponseDto {
  @ApiProperty({ example: 'Rental application approved. The applicant can now proceed to payment.' })
  message!: string;

  @ApiProperty({ type: RentalApplicationDto })
  application!: RentalApplicationDto;
}