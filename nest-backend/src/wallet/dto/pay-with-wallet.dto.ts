import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsUUID, ValidateIf } from 'class-validator';

export class PayWithWalletDto {
  @ApiProperty({ enum: ['rent_payment', 'booking_payment'], description: 'What is being paid for' })
  @IsIn(['rent_payment', 'booking_payment'])
  type!: 'rent_payment' | 'booking_payment';

  @ApiPropertyOptional({
    description: 'Required when type is rent_payment. The landlord must have approved the application.',
  })
  @ValidateIf((o) => o.type === 'rent_payment')
  @IsUUID()
  rental_application_id?: string;

  @ApiPropertyOptional({ description: 'Required when type is booking_payment. The booking must still be pending.' })
  @ValidateIf((o) => o.type === 'booking_payment')
  @IsUUID()
  booking_id?: string;
}