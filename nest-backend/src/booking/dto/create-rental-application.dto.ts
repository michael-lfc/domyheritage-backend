import { IsOptional, IsUUID } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateRentalApplicationDto {
  @ApiProperty({ example: '7f6a6e2a-2f4c-4f6b-8a8d-0e7b9c2a1234' })
  @IsUUID()
  property_id!: string;

  @ApiPropertyOptional({
    example: '0c6f3a52-9d3e-4a65-8c0b-5f2b9a7d1e10',
    description: 'Accepted property-negotiation id. Omit to apply at the current advertised price.',
  })
  @IsOptional()
  @IsUUID()
  negotiation_id?: string;
}