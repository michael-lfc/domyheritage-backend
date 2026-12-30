import { ApiProperty } from '@nestjs/swagger';

export class UserProfileResponseDto {
  @ApiProperty({
    example: '550e8400-e29b-41d4-a716-446655440000',
    description: 'User UUID',
  })
  id!: string;

  @ApiProperty({
    example: 'John',
    description: 'User first name',
  })
  first_name!: string;

  @ApiProperty({
    example: 'Doe',
    description: 'User last name',
  })
  last_name!: string;

  @ApiProperty({
    example: 'john@example.com',
    description: 'User email address',
  })
  email!: string;

  @ApiProperty({
    enum: ['user', 'agent', 'landlord', 'tenant', 'developer', 'investor', 'admin'],
    example: 'user',  // ✅ Changed from 'USER' to 'user'
    description: 'User role - determines permissions and access levels',
  })
  role!: string;

  @ApiProperty({
    enum: ['pending', 'active', 'suspended'],
    example: 'active',  // ✅ Changed from 'ACTIVE' to 'active'
    description: 'User account status',
  })
  status!: string;

  @ApiProperty({
    example: true,
    description: 'Whether email is verified',
  })
  is_verified!: boolean;

  @ApiProperty({
    enum: ['pending', 'verified', 'rejected'],
    example: 'pending',  // ✅ Changed from 'PENDING' to 'pending'
    description: 'KYC verification status',
  })
  kyc_status!: string;

  @ApiProperty({
    example: null,
    nullable: true,
    description: 'User avatar URL',
  })
  avatar!: string | null;

  @ApiProperty({
    example: '+2348012345678',
    nullable: true,
    description: 'Phone number',
  })
  phone!: string | null;

  @ApiProperty({
    example: '1995-01-15T00:00:00.000Z',
    nullable: true,
    description: 'Date of birth',
  })
  date_of_birth!: Date | null;

  @ApiProperty({
    enum: ['Male', 'Female', 'Other'],
    example: 'Male',  // ✅ Changed from 'MALE' to 'Male'
    nullable: true,
    description: 'Gender',
  })
  gender!: string | null;

  @ApiProperty({
    example: 'Nigerian',
    nullable: true,
    description: 'Nationality',
  })
  nationality!: string | null;

  @ApiProperty({
    example: 'Delta',
    nullable: true,
    description: 'State of origin',
  })
  state_of_origin!: string | null;

  @ApiProperty({
    example: '15 Admiralty Way',
    nullable: true,
    description: 'Address',
  })
  address!: string | null;

  @ApiProperty({
    example: 'Lekki',
    nullable: true,
    description: 'City',
  })
  city!: string | null;

  @ApiProperty({
    example: 'Lagos',
    nullable: true,
    description: 'State',
  })
  state!: string | null;

  @ApiProperty({
    example: 'Nigeria',
    nullable: true,
    description: 'Country',
  })
  country!: string | null;

  @ApiProperty({
    example: 'Experienced real estate professional',
    nullable: true,
    description: 'User bio',
  })
  bio!: string | null;

  @ApiProperty({
    example: 'John Doe Properties',
    nullable: true,
    description: 'Agency name (for agents/landlords)',
  })
  agency_name!: string | null;

  @ApiProperty({
    example: '15 Admiralty Way, Lagos',
    nullable: true,
    description: 'Agency address',
  })
  agency_address!: string | null;

  @ApiProperty({
    example: 5,
    nullable: true,
    description: 'Years of experience (for agents)',
  })
  years_experience!: number | null;

  @ApiProperty({
    example: 'LIC-123456',
    nullable: true,
    description: 'License number (for agents)',
  })
  license_number!: string | null;

  @ApiProperty({
    example: '2026-07-01T00:00:00.000Z',
    description: 'Account creation date',
  })
  created_at!: Date;

  @ApiProperty({
    example: '2026-07-01T00:00:00.000Z',
    description: 'Last update date',
  })
  updated_at!: Date;
}