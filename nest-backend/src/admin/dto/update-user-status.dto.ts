import { IsString, IsEnum } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export enum UserStatusDto {
  active = 'active',
  suspended = 'suspended',
}

export class UpdateUserStatusDto {
  @ApiProperty({ example: 'uuid-user-id' })
  @IsString()
  id?: string;

  @ApiProperty({ enum: UserStatusDto, example: 'suspended' })
  @IsEnum(UserStatusDto)
  status?: UserStatusDto;
}