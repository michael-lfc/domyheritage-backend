import { ApiProperty } from '@nestjs/swagger';

export class UserFavoriteListResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  property!: {
    id: string;
    property_title: string;
    price: string;
    city: string;
    images: string[];
  };

  @ApiProperty()
  created_at!: string;
}
