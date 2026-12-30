import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsNumber, IsString, Length, Min } from 'class-validator';

export class ExchangeQuoteQueryDto {
  @ApiProperty({ example: 'NGN' })
  @IsString()
  @Length(3, 3)
  from_currency!: string;

  @ApiProperty({ example: 'USD' })
  @IsString()
  @Length(3, 3)
  to_currency!: string;

  @ApiProperty({ example: 150000, description: 'Amount of from_currency to convert' })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  amount!: number;
}

export class ExchangeDto extends ExchangeQuoteQueryDto {}