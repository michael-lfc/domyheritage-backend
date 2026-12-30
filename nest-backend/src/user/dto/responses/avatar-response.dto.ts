import { ApiProperty } from '@nestjs/swagger';

export class AvatarResponseDto {
  @ApiProperty({
    example: 'Avatar updated successfully',
  })
  message!: string;

  @ApiProperty({
    example: {
      id: 'uuid',
      first_name: 'John',
      last_name: 'Doe',
      avatar: 'https://cloudinary.com/avatar.jpg',
    },
  })
  user!: {
    id: string;
    first_name: string;
    last_name: string;
    avatar: string | null;
  };
}