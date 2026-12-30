import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class NegotiationOfferDto {
  @ApiProperty({ example: 'offer-uuid' })
  id!: string;

  @ApiProperty({ example: 'tenant-uuid' })
  user_id!: string;

  @ApiProperty({ example: '4800000.00' })
  amount!: string;

  @ApiProperty({ example: 'NGN' })
  currency!: string;

  @ApiProperty({ enum: ['pending', 'accepted', 'rejected', 'countered', 'withdrawn'] })
  status!: string;

  @ApiPropertyOptional({ example: 'I can proceed at this amount.' })
  message?: string | null;

  @ApiPropertyOptional({ example: 'previous-offer-uuid', nullable: true })
  parent_offer_id?: string | null;
}

export class NegotiationMessageDto {
  @ApiProperty({ example: 'message-uuid' })
  id!: string;

  @ApiProperty({ example: 'tenant-uuid' })
  sender_id!: string;

  @ApiProperty({ example: 'Would you consider this amount?' })
  body!: string;

  @ApiProperty({ example: '2026-10-31T09:30:00.000Z' })
  created_at!: string;

  @ApiPropertyOptional({ description: 'Sender profile included when messages are loaded.' })
  sender?: Record<string, unknown>;
}

export class NegotiationDto {
  @ApiProperty({ example: '0c6f3a52-9d3e-4a65-8c0b-5f2b9a7d1e10' })
  id!: string;

  @ApiProperty({ example: '7f6a6e2a-2f4c-4f6b-8a8d-0e7b9c2a1234' })
  property_id!: string;

  @ApiProperty({ example: 'b1c0d5a0-5d1e-4a41-9a53-0e6a7f0c9f11' })
  tenant_id!: string;

  @ApiProperty({ example: 'e2a4d7f1-3b8c-4c9d-9f10-2a6b8c1d3e55' })
  landlord_id!: string;

  @ApiProperty({ enum: ['open', 'agreed', 'closed'], example: 'open' })
  status!: 'open' | 'agreed' | 'closed';

  @ApiPropertyOptional({ example: '4800000.00', nullable: true })
  agreed_amount?: string | null;

  @ApiProperty({ example: 'NGN' })
  currency!: string;

  @ApiPropertyOptional({ example: '2026-10-31T09:30:00.000Z', nullable: true })
  agreed_at?: string | null;

  @ApiPropertyOptional({ description: 'Property details included by the negotiation read endpoints.' })
  property?: Record<string, unknown>;

  @ApiPropertyOptional({ type: [NegotiationOfferDto] })
  offers?: NegotiationOfferDto[];

  @ApiPropertyOptional({ type: [NegotiationMessageDto] })
  messages?: NegotiationMessageDto[];
}

export class NegotiationActionResponseDto {
  @ApiProperty({ example: 'Offer submitted.' })
  message!: string;

  @ApiProperty({ type: NegotiationDto })
  negotiation!: NegotiationDto;

  @ApiPropertyOptional({ description: 'Created offer, present when an offer is submitted.' })
  offer?: NegotiationOfferDto;
}