import { IsString, IsEnum } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export enum PropertyStatusDto {
  approved = 'approved',
  rejected = 'rejected',
}

export class UpdatePropertyStatusDto {
  @ApiProperty({ example: 'uuid-property-id' })
  @IsString()
  id?: string;

  @ApiProperty({ enum: PropertyStatusDto, example: 'approved' })
  @IsEnum(PropertyStatusDto)
  status?: PropertyStatusDto;
}