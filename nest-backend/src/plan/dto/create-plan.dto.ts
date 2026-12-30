import { IsString, IsNumber, IsBoolean, IsArray, IsOptional, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';

export class CreatePlanDto {
  @ApiProperty({ example: 'Basic' })
  @IsString()
  name!: string;

  @ApiProperty({ example: 'Basic listing plan' })
  @IsString()
  description!: string;

  @ApiProperty({ example: 10000 })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  price!: number;

  @ApiPropertyOptional({ example: 'NGN' })
  @IsOptional()
  @IsString()
  currency?: string;

  @ApiProperty({ example: '30 days' })
  @IsString()
  duration!: string;

  @ApiProperty({ example: ['Featured listing', 'Email support'] })
  @IsArray()
  @IsString({ each: true })
  features!: string[];

  @ApiProperty({ example: 5 })
  @Type(() => Number)
  @IsNumber()
  properties_limit!: number;

  @ApiProperty({ example: 30 })
  @Type(() => Number)
  @IsNumber()
  listing_duration!: number;

  @ApiProperty({ example: 10 })
  @Type(() => Number)
  @IsNumber()
  media_uploads!: number;

  @ApiProperty({ example: 50 })
  @Type(() => Number)
  @IsNumber()
  inquiries!: number;

  @ApiProperty({ example: 'Local' })
  @IsString()
  exposure!: string;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  email_support?: boolean;
}