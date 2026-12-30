import { ApiProperty } from '@nestjs/swagger';

export class CreatePropertyDataDto {
  @ApiProperty()
  message!: string;

  @ApiProperty({
    example: {
      id: 'uuid',
      property_title: '4-Bedroom Semi-Detached Duplex',
      property_type: 'Duplex',
      property_category: 'buy',
      price: '130000000',
      currency: 'NGN',
      address: '15 Admiralty Way',
      city: 'Lagos',
      state: 'Lagos',
      latitude: 6.4474,
      longitude: 3.4736,
      formatted_address: '15 Admiralty Way, Lekki Phase 1, Lagos, Nigeria',
      status: 'pending',
      availability_status: 'available',
      images: [],
      created_at: '2026-07-01T00:00:00.000Z',
    },
  })
  property!: Record<string, unknown>;
}

export class CreatePropertyResponseDto {
  @ApiProperty({ example: true })
  success!: boolean;

  @ApiProperty({ type: CreatePropertyDataDto })
  data!: CreatePropertyDataDto;
}