import { ApiProperty } from '@nestjs/swagger';

export class UploadResponseDto {
  @ApiProperty({
    example:
      'https://res.cloudinary.com/demo/image/upload/v1234567890/domyheritage/file.jpg',
    description: 'Secure URL of the uploaded file',
  })
  url!: string;

  @ApiProperty({
    example: 'domyheritage/abc123',
    description: 'Cloudinary public ID of the uploaded file',
  })
  public_id!: string;
}