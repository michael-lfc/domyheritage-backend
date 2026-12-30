import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { Type } from 'class-transformer';

export const SECURITY_ACTIVITY_EVENT_TYPES = [
  'LOGIN',
  'GOOGLE_LOGIN',
  'TOKEN_REFRESH',
  'LOGOUT',
  'SESSION_REVOKED',
  'PASSWORD_CHANGED',
  'PASSWORD_RESET',
  'TWO_FACTOR_ENABLED',
  'TWO_FACTOR_DISABLED',
  'ACCOUNT_DELETED',
] as const;

export class SecurityActivityQueryDto {
  @ApiPropertyOptional({ example: 1, default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @ApiPropertyOptional({ example: 20, default: 20, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 20;

  @ApiPropertyOptional({ enum: SECURITY_ACTIVITY_EVENT_TYPES, example: 'LOGIN' })
  @IsOptional()
  @IsString()
  @IsIn(SECURITY_ACTIVITY_EVENT_TYPES)
  event_type?: (typeof SECURITY_ACTIVITY_EVENT_TYPES)[number];

  @ApiPropertyOptional({ enum: ['SUCCESS', 'FAILURE'], example: 'SUCCESS' })
  @IsOptional()
  @IsString()
  @IsIn(['SUCCESS', 'FAILURE'])
  status?: 'SUCCESS' | 'FAILURE';
}

export class SecurityActivityItemDto {
  @ApiProperty({ example: 'd6c0bb66-16f1-4cab-9f4c-7b2a8efb9d31' })
  id!: string;

  @ApiProperty({ enum: SECURITY_ACTIVITY_EVENT_TYPES, example: 'LOGIN' })
  event_type!: string;

  @ApiProperty({ enum: ['SUCCESS', 'FAILURE'], example: 'SUCCESS' })
  status!: string;

  @ApiProperty({ example: 'Successful password login' })
  description!: string;

  @ApiProperty({ example: 'Chrome' })
  browser!: string | null;

  @ApiProperty({ example: 'macOS' })
  operating_system!: string | null;

  @ApiProperty({ example: '192.0.2.10', nullable: true })
  ip_address!: string | null;

  @ApiProperty({ example: '8d4b7e7a-7e3b-4bb3-9a5c-3b59a3a9e7be', nullable: true })
  session_id!: string | null;

  @ApiProperty({ example: '2026-11-04T18:42:00.000Z' })
  occurred_at!: Date;
}

export class SecurityActivityPaginationDto {
  @ApiProperty({ example: 1 })
  page!: number;

  @ApiProperty({ example: 20 })
  limit!: number;

  @ApiProperty({ example: 3 })
  total!: number;

  @ApiProperty({ example: 1 })
  total_pages!: number;
}

export class SecurityActivityListResponseDto {
  @ApiProperty({ type: [SecurityActivityItemDto] })
  activities!: SecurityActivityItemDto[];

  @ApiProperty({ type: SecurityActivityPaginationDto })
  pagination!: SecurityActivityPaginationDto;
}
