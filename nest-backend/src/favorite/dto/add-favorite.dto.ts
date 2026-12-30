import { IsString, IsBoolean } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class AddFavoriteDto {
  @ApiProperty({ example: 'uuid-property-id' })
  @IsString()
  property_id!: string;

  @ApiProperty({ example: true })
  @IsBoolean()
  is_favorite!: boolean;
}