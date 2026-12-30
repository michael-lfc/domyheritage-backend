import { ApiProperty } from '@nestjs/swagger';

export class RegisterUserResponseDto {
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
    example: 'user',
    description: 'User role',
  })
  role!: string;
}

export class RegisterResponseDto {
  @ApiProperty({
    example: 'Registration successful. Check your email for the OTP.',
    description: 'Success message',
  })
  message!: string;

  @ApiProperty({
    example: 'john@example.com',
    description: 'User email address',
  })
  email!: string;

  @ApiProperty({
    type: RegisterUserResponseDto,
    description: 'User data including role',
  })
  user!: RegisterUserResponseDto;
}