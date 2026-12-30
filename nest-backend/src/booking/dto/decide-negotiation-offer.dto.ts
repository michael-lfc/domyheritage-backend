import { IsIn } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class DecideNegotiationOfferDto {
  @ApiProperty({ enum: ['accepted', 'rejected'], example: 'accepted' })
  @IsIn(['accepted', 'rejected'])
  decision!: 'accepted' | 'rejected';
}