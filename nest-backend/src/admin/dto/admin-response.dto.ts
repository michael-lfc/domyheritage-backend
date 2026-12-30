import { ApiProperty } from '@nestjs/swagger';

/**
 * Admin user returned by GET /admin
 */
export class AdminUserResponseDto {
  @ApiProperty({
    example: 'cladmin123',
    description: 'Admin user ID',
  })
  id!: string;

  @ApiProperty({
    example: 'Michael',
    description: 'Admin first name',
  })
  first_name!: string;

  @ApiProperty({
    example: 'Agwogie',
    description: 'Admin last name',
  })
  last_name!: string;

  @ApiProperty({
    example: 'admin@example.com',
    description: 'Admin email address',
  })
  email!: string;

  @ApiProperty({
    example: 'active',
    description: 'Admin account status',
  })
  status!: string;

  @ApiProperty({
    example: '2026-08-01T10:30:00.000Z',
    description: 'Date the admin account was created',
  })
  created_at!: string;
}

/**
 * Customer returned in admin customer listing.
 */
export class AdminCustomerResponseDto {
  @ApiProperty({
    example: 'cluser123',
    description: 'User ID',
  })
  id!: string;

  @ApiProperty({
    example: 'Michael',
    description: 'User first name',
  })
  first_name!: string;

  @ApiProperty({
    example: 'Agwogie',
    description: 'User last name',
  })
  last_name!: string;

  @ApiProperty({
    example: 'michael@example.com',
    description: 'User email address',
  })
  email!: string;

  @ApiProperty({
    example: 'user',
    description: 'User role',
  })
  role!: string;

  @ApiProperty({
    example: 'active',
    description: 'Account status',
  })
  status!: string;

  @ApiProperty({
    example: true,
    description: 'Whether the user has verified their account',
  })
  is_verified!: boolean;

  @ApiProperty({
    example: '+2348012345678',
    nullable: true,
    description: 'User phone number',
  })
  phone!: string | null;

  @ApiProperty({
    example: 'https://res.cloudinary.com/demo/avatar.jpg',
    nullable: true,
    description: 'User avatar URL',
  })
  avatar!: string | null;

  @ApiProperty({
    example: '2026-08-10T12:30:00.000Z',
    description: 'Date the user account was created',
  })
  created_at!: string;
}

/**
 * Pagination metadata used by admin list endpoints.
 */
export class AdminPaginationMetaDto {
  @ApiProperty({
    example: 100,
    description: 'Total number of matching records',
  })
  total!: number;

  @ApiProperty({
    example: 1,
    description: 'Current page',
  })
  page!: number;

  @ApiProperty({
    example: 10,
    description: 'Number of records per page',
  })
  limit!: number;

  @ApiProperty({
    example: 10,
    description: 'Total number of pages',
  })
  total_pages!: number;
}

/**
 * Paginated customer response.
 */
export class AdminCustomersResponseDto {
  @ApiProperty({
    type: () => [AdminCustomerResponseDto],
    description: 'Customers and agents',
  })
  data!: AdminCustomerResponseDto[];

  @ApiProperty({
    type: () => AdminPaginationMetaDto,
    description: 'Pagination information',
  })
  meta!: AdminPaginationMetaDto;
}

/**
 * User metrics returned by the admin dashboard.
 */
export class AdminUserMetricsResponseDto {
  @ApiProperty({
    example: 1250,
    description: 'Total number of users',
  })
  total_users!: number;

  @ApiProperty({
    example: 125,
    description: 'Total number of agents',
  })
  total_agents!: number;

  @ApiProperty({
    example: 1100,
    description: 'Number of active users',
  })
  active_users!: number;

  @ApiProperty({
    example: 25,
    description: 'Number of suspended users',
  })
  suspended_users!: number;

  @ApiProperty({
    example: 900,
    description: 'Number of verified users',
  })
  verified_users!: number;

  @ApiProperty({
    example: 75,
    description: 'Number of new users registered this month',
  })
  new_users_this_month!: number;
}

/**
 * Property image returned with pending property listings.
 */
export class AdminPropertyImageResponseDto {
  @ApiProperty({
    example: 'climage123',
    description: 'Property image ID',
  })
  id!: string;

  @ApiProperty({
    example: 'https://res.cloudinary.com/demo/image/upload/property.jpg',
    description: 'Property image URL',
  })
  url!: string;

  @ApiProperty({
    example: true,
    description: 'Whether this is the primary property image',
  })
  is_primary!: boolean;
}

/**
 * User/owner information attached to a pending property.
 */
export class AdminPropertyUserResponseDto {
  @ApiProperty({
    example: 'cluser123',
    description: 'User ID',
  })
  id!: string;

  @ApiProperty({
    example: 'Michael',
    description: 'Owner first name',
  })
  first_name!: string;

  @ApiProperty({
    example: 'Agwogie',
    description: 'Owner last name',
  })
  last_name!: string;

  @ApiProperty({
    example: 'michael@example.com',
    description: 'Owner email',
  })
  email!: string;

  @ApiProperty({
    example: '+2348012345678',
    nullable: true,
    description: 'Owner phone number',
  })
  phone!: string | null;
}

/**
 * Pending property returned to administrators.
 *
 * This uses a flexible property object because the service currently
 * returns the complete Prisma property model with its images and user.
 */
export class AdminPendingPropertyResponseDto {
  @ApiProperty({
    example: 'clproperty123',
    description: 'Property ID',
  })
  id!: string;

  @ApiProperty({
    example: 'Luxury 4 Bedroom Duplex',
    description: 'Property title',
  })
  property_title!: string;

  @ApiProperty({
    example: 'pending',
    description: 'Property approval status',
  })
  status!: string;

  @ApiProperty({
    type: () => [AdminPropertyImageResponseDto],
    description: 'Property images',
  })
  images!: AdminPropertyImageResponseDto[];

  @ApiProperty({
    type: () => AdminPropertyUserResponseDto,
    description: 'Property owner',
  })
  user!: AdminPropertyUserResponseDto;
}

/**
 * Paginated pending properties response.
 */
export class AdminPendingPropertiesResponseDto {
  @ApiProperty({
    type: () => [AdminPendingPropertyResponseDto],
    description: 'Pending properties awaiting approval',
  })
  data!: AdminPendingPropertyResponseDto[];

  @ApiProperty({
    type: () => AdminPaginationMetaDto,
    description: 'Pagination information',
  })
  meta!: AdminPaginationMetaDto;
}

/**
 * Response returned after updating a user's status.
 */
export class UpdateUserStatusResponseDto {
  @ApiProperty({
    example: 'User suspended successfully',
    description: 'Result message',
  })
  message!: string;

  @ApiProperty({
    type: () => AdminCustomerResponseDto,
    description: 'Updated user information',
  })
  user!: AdminCustomerResponseDto;
}

/**
 * Updated property information.
 */
export class UpdatedPropertyStatusDto {
  @ApiProperty({
    example: 'clproperty123',
    description: 'Property ID',
  })
  id!: string;

  @ApiProperty({
    example: 'Luxury 4 Bedroom Duplex',
    description: 'Property title',
  })
  property_title!: string;

  @ApiProperty({
    example: 'approved',
    description: 'Updated property status',
  })
  status!: string;

  @ApiProperty({
    example: '2026-08-17T20:30:00.000Z',
    description: 'Date the property was last updated',
  })
  updated_at!: string;
}

/**
 * Response returned after updating a property status.
 */
export class UpdatePropertyStatusResponseDto {
  @ApiProperty({
    example: 'Property approved successfully',
    description: 'Result message',
  })
  message!: string;

  @ApiProperty({
    type: () => UpdatedPropertyStatusDto,
    description: 'Updated property information',
  })
  property!: UpdatedPropertyStatusDto;
}