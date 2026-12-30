import { Body, Controller, Headers, Post } from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AdminRegistrationService } from './admin-registration.service';
import { RegisterAdminDto } from './dto/register-admin.dto';

// Deliberately NOT inside AdminController: that controller requires an
// already-logged-in admin (JwtGuard + @Roles('admin')), so the first admin
// could never be created through it. This route is protected by a secret
// header instead.
@ApiTags('Admin Registration')
@Controller('admin/registration')
export class AdminRegistrationController {
  constructor(private readonly registration: AdminRegistrationService) {}

  @Post()
  @Throttle({ long: { limit: 5, ttl: 60000 } })
  @ApiOperation({
    summary: 'Register an admin account',
    description:
      'The only route that can create an admin. Requires the x-admin-registration-secret header to match ADMIN_REGISTRATION_SECRET. Public signup (POST /user/signup) never accepts the admin role.',
  })
  @ApiHeader({
    name: 'x-admin-registration-secret',
    required: true,
    description: 'Value of ADMIN_REGISTRATION_SECRET',
  })
  @ApiResponse({ status: 201, description: 'Admin created' })
  @ApiResponse({ status: 401, description: 'Invalid registration secret' })
  @ApiResponse({ status: 404, description: 'Admin registration is disabled' })
  @ApiResponse({ status: 409, description: 'Email or phone already in use' })
  register(
    @Body() dto: RegisterAdminDto,
    @Headers('x-admin-registration-secret') secret?: string,
  ) {
    return this.registration.register(dto, secret);
  }
}