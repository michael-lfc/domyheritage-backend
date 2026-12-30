// import { ApiProperty } from '@nestjs/swagger';

// export class LoginUserResponseDto {
//   @ApiProperty({
//     example: 'uuid',
//   })
//   id!: string;

//   @ApiProperty({
//     example: 'John',
//   })
//   first_name!: string;

//   @ApiProperty({
//     example: 'Doe',
//   })
//   last_name!: string;

//   @ApiProperty({
//     example: 'john@example.com',
//   })
//   email!: string;

//   @ApiProperty({
//     example: 'user',
//   })
//   role!: string;

//   @ApiProperty({
//     example: null,
//     nullable: true,
//   })
//   avatar!: string | null;
// }

// export class LoginResponseDto {
//   @ApiProperty({
//     example: 'Login successful',
//   })
//   message!: string;

//   @ApiProperty({
//     type: LoginUserResponseDto,
//   })
//   user!: LoginUserResponseDto;

//   @ApiProperty({
//     example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
//   })
//   access_token!: string;

//   @ApiProperty({
//     example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
//   })
//   refresh_token!: string;
// }

import { ApiProperty } from '@nestjs/swagger';

export class LoginUserResponseDto {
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
    description: 'User role - determines permissions and access levels',
  })
  role!: string;

  @ApiProperty({
    example: null,
    nullable: true,
    description: 'User profile avatar URL',
  })
  avatar!: string | null;
}

export class LoginResponseDto {
  @ApiProperty({
    example: 'Login successful',
    description: 'Success message',
  })
  message!: string;

  @ApiProperty({
    type: LoginUserResponseDto,
    description: 'User data including role',
  })
  user!: LoginUserResponseDto;

  @ApiProperty({
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
    description: 'JWT access token - include in Authorization header',
  })
  access_token!: string;

  @ApiProperty({
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
    description: 'JWT refresh token - use to get new access token',
  })
  refresh_token!: string;
}