import { ApiProperty } from '@nestjs/swagger';

export class UserPropertyListResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  property_title!: string;

  @ApiProperty()
  status!: string;

  @ApiProperty()
  price!: string;

  @ApiProperty()
  city!: string;

  @ApiProperty({ type: [String] })
  images!: string[];

  @ApiProperty()
  created_at!: string;
}
