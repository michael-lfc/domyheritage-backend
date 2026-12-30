import { ApiProperty } from '@nestjs/swagger';

export class UpdateUserResponseDto {
  @ApiProperty({
    example: 'Profile updated successfully',
  })
  message!: string;

  @ApiProperty()
  user!: {
    id: string;
    first_name: string;
    last_name: string;
    email: string;
    avatar: string | null;
    phone: string | null;
    date_of_birth: Date | null;
    gender: string | null;
    nationality: string | null;
    state_of_origin: string | null;
    address: string | null;
    city: string | null;
    state: string | null;
    country: string | null;
    bio: string | null;
    agency_name: string | null;
    agency_address: string | null;
    years_experience: number | null;
    license_number: string | null;
    updated_at: Date;
  };
}