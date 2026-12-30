import { ApiProperty } from '@nestjs/swagger';

export class NotificationListResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty()
  message!: string;

  @ApiProperty()
  type!: string;

  @ApiProperty()
  is_read!: boolean;

  @ApiProperty()
  created_at!: string;
}