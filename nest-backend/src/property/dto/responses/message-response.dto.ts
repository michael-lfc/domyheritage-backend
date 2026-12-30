import { ApiProperty } from '@nestjs/swagger';

export class PropertyMessageDataDto {
  @ApiProperty({
    example: 'Property deleted successfully',
  })
  message!: string;
}

export class PropertyMessageResponseDto {
  @ApiProperty({ example: true })
  success!: boolean;

  @ApiProperty({ type: PropertyMessageDataDto })
  data!: PropertyMessageDataDto;
}