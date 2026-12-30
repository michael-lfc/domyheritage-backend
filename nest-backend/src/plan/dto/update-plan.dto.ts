import { IsString, IsNumber, IsBoolean, IsArray, IsOptional, Min } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';

export class UpdatePlanDto {
  @ApiPropertyOptional() @IsOptional() @IsString() name?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() description?: string;
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsNumber() @Min(0) price?: number;
  @ApiPropertyOptional() @IsOptional() @IsString() currency?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() duration?: string;
  @ApiPropertyOptional() @IsOptional() @IsArray() @IsString({ each: true }) features?: string[];
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsNumber() properties_limit?: number;
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsNumber() listing_duration?: number;
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsNumber() media_uploads?: number;
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsNumber() inquiries?: number;
  @ApiPropertyOptional() @IsOptional() @IsString() exposure?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() email_support?: boolean;
}