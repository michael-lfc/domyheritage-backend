import { IsString, IsNumber, Min } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';

export class CreateInvestmentDto {
  @ApiProperty({ example: 'uuid-property-id' })
  @IsString()
  property_id!: string;

  @ApiProperty({ example: 5, description: 'Number of shares to purchase' })
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  shares!: number;
}