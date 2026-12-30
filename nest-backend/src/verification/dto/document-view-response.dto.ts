import { ApiProperty } from '@nestjs/swagger';

export class DocumentViewResponseDto {
  @ApiProperty({
    example: 'https://api.cloudinary.com/v1_1/your-cloud/image/download?...',
    description:
      'Signed link to the private file. Anyone holding it can open the file until it expires, so do not store, log or share it.',
  })
  url!: string;

  @ApiProperty({
    example: '2026-10-12T10:05:00.000Z',
    description: 'When the link stops working. Request a new one after this time.',
  })
  expires_at!: string;
}