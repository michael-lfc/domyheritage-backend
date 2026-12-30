/**
 * Roles a person may choose on PUBLIC signup (POST /user/signup and the
 * first-time Google login).
 *
 * `admin` is intentionally NOT here. It exists in the Prisma `Role` enum
 * (so admins can be stored, log in and pass RolesGuard), but it can only be
 * created through the separate, secret-protected route
 * POST /admin/registration.
 */
export enum SignupRole {
  USER = 'user',
  AGENT = 'agent',
  LANDLORD = 'landlord',
  TENANT = 'tenant',
  DEVELOPER = 'developer',
  INVESTOR = 'investor',
}