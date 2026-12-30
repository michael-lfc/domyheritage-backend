import { ApiProperty } from '@nestjs/swagger';

export class SelfieViewResponseDto {
  @ApiProperty({
    example: 'https://api.cloudinary.com/v1_1/your-cloud/image/download?...',
    description:
      'Temporary signed link to the stored selfie. Anyone holding it can open the image until it expires, ' +
      'so open it in the review screen and never store, log or share it.',
  })
  url!: string;

  @ApiProperty({
    example: '2026-10-29T10:05:00.000Z',
    description: 'ISO 8601 time when the link stops working (5 minutes after it was issued). Request a new link after this.',
  })
  expires_at!: string;
}