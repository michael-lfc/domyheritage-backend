import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsBoolean, IsEnum, IsOptional, IsString } from 'class-validator';

export enum DeletionType {
  SOFT = 'soft',
  HARD = 'hard',
}

export class AdminDeleteAccountDto {
  @ApiProperty({
    description: 'Reason for deleting the account',
    example: 'User violated terms of service - multiple fraudulent listings',
    required: true,
  })
  @IsNotEmpty()
  @IsString()
  reason: string;

  @ApiProperty({
    description: 'Confirm deletion - must be explicitly set to true',
    example: true,
    default: false,
  })
  @IsBoolean()
  confirm: boolean = false;

  @ApiProperty({
    description: 'Type of deletion - soft (can be reactivated) or hard (permanent)',
    enum: DeletionType,
    default: DeletionType.SOFT,
  })
  @IsEnum(DeletionType)
  @IsOptional()
  type: DeletionType = DeletionType.SOFT;
}