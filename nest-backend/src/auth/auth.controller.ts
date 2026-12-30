import {
  Controller,
  Post,
  Patch,
  Get,
  Body,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';

import { AuthService } from './auth.service';

import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { GoogleLoginDto } from './dto/google-login.dto';
import { VerifyOtpDto } from './dto/verify-otp.dto';
import { VerifyPhoneOtpDto } from './dto/verify-phone-otp.dto'; // ✅ ADDED
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { ResetPasswordPhoneDto } from './dto/reset-password-phone.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { ResendOtpDto } from './dto/resend-otp.dto';

import { JwtGuard } from '../common/guards/jwt.guard';
import { GetUser } from '../common/decorators/get-user.decorator';
import { ApiSuccessResponse } from '../common/decorators/api-success-response.decorator';

// Response DTOs
import { RegisterResponseDto } from './dto/responses/register-response.dto';
import { LoginResponseDto } from './dto/responses/login-response.dto';
import { AuthMessageResponseDto } from './dto/responses/message-response.dto';
import { RefreshTokenResponseDto } from './dto/responses/refresh-token-response.dto';
import { ResendOtpResponseDto } from './dto/responses/resend-otp-response.dto';

@ApiTags('Auth')
@Controller('user')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  // ── REGISTER ────────────────────────────────────────────────
  @Post('signup')
  @ApiOperation({ summary: 'Register a new user' })
  @ApiSuccessResponse(RegisterResponseDto, {
    status: 201,
    description: 'User registered successfully. OTP sent to email.',
  })
  @ApiResponse({
    status: 400,
    description: 'Validation error or terms not accepted',
  })
  @ApiResponse({
    status: 409,
    description: 'Email already in use',
  })
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  // ── LOGIN ───────────────────────────────────────────────────
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Login with email and password' })
  @ApiSuccessResponse(LoginResponseDto, {
    description: 'Login successful. Returns JWT tokens and user data.',
  })
  @ApiResponse({
    status: 401,
    description: 'Invalid credentials or email not verified',
  })
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  // ── GOOGLE LOGIN ────────────────────────────────────────────
  @Post('google')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Login or register with a Google ID token',
    description:
      'Client obtains a Google ID token via Google Sign-In and sends it here. ' +
      'Creates a new account on first login, or links Google to an existing ' +
      'account with the same email.',
  })
  @ApiSuccessResponse(LoginResponseDto, {
    description: 'Login successful. Returns JWT tokens and user data.',
  })
  @ApiResponse({
    status: 401,
    description: 'Invalid or unverified Google token, or account suspended',
  })
  googleLogin(@Body() dto: GoogleLoginDto) {
    return this.authService.googleLogin(dto);
  }

  // ── RESEND OTP ──────────────────────────────────────────────
  @Post('resend-otp')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Resend OTP via email or SMS' })
  @ApiSuccessResponse(ResendOtpResponseDto, {
    description: 'OTP resent successfully.',
  })
  @ApiResponse({
    status: 400,
    description: 'Email already verified, or no phone on file for SMS delivery',
  })
  @ApiResponse({
    status: 404,
    description: 'User not found',
  })
  resendOtp(@Body() dto: ResendOtpDto) {
    return this.authService.resendOtp(dto);
  }

  // ── SEND PHONE OTP ───────────────────────────────────────────
  @Post('send-phone-verification-otp')
  @UseGuards(JwtGuard)
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: 'Send a phone verification OTP to the authenticated user',
  })
  @ApiSuccessResponse(AuthMessageResponseDto, {
    description: 'Phone verification OTP sent successfully.',
  })
  @ApiResponse({
    status: 400,
    description: 'No phone number is set, or the phone is already verified',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  sendPhoneVerificationOtp(@GetUser('id') userId: string) {
    return this.authService.sendPhoneVerificationOtp(userId);
  }

  // ── VERIFY EMAIL ────────────────────────────────────────────
  @Patch('verify')
  @ApiOperation({ summary: 'Verify email with OTP after registration' })
  @ApiSuccessResponse(AuthMessageResponseDto, {
    description: 'Email verified successfully.',
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid OTP or OTP expired',
  })
  @ApiResponse({
    status: 404,
    description: 'User not found',
  })
  verifyEmail(@Body() dto: VerifyOtpDto) {
    return this.authService.verifyEmail(dto);
  }

  // ── VERIFY PHONE ────────────────────────────────────────────
  @Patch('verify-phone')
  @ApiOperation({ summary: 'Verify phone number with SMS OTP' })
  @ApiSuccessResponse(AuthMessageResponseDto, {
    description: 'Phone verified successfully.',
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid OTP, OTP expired, or phone already verified',
  })
  @ApiResponse({
    status: 404,
    description: 'User not found',
  })
  verifyPhoneOtp(@Body() dto: VerifyPhoneOtpDto) {
    return this.authService.verifyPhoneOtp(dto);
  }

  // ── VERIFY USER OTP ─────────────────────────────────────────
  @Patch('verify-user')
  @ApiOperation({ summary: 'Verify OTP for forgot password flow' })
  @ApiSuccessResponse(AuthMessageResponseDto, {
    description: 'OTP verified. User can now reset password.',
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid OTP or OTP expired',
  })
  @ApiResponse({
    status: 404,
    description: 'User not found',
  })
  verifyUserOtp(@Body() dto: VerifyOtpDto) {
    return this.authService.verifyUserOtp(dto);
  }

  // ── FORGOT PASSWORD ─────────────────────────────────────────
  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Send forgot password OTP via email or SMS' })
  @ApiSuccessResponse(AuthMessageResponseDto, {
    description: 'OTP sent if account exists.',
  })
  forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.authService.forgotPassword(dto);
  }

  // ── RESET PASSWORD ──────────────────────────────────────────
  @Patch('reset-password')
  @ApiOperation({ summary: 'Reset password using verified OTP' })
  @ApiSuccessResponse(AuthMessageResponseDto, {
    description: 'Password reset successfully.',
  })
  @ApiResponse({
    status: 404,
    description: 'User not found',
  })
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPassword(dto);
  }

  // ── RESET PASSWORD VIA PHONE ────────────────────────────────
  @Patch('reset-password-phone')
  @ApiOperation({ summary: 'Reset password using SMS OTP (combined verify + reset)' })
  @ApiSuccessResponse(AuthMessageResponseDto, {
    description: 'Password reset successfully.',
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid or expired OTP',
  })
  @ApiResponse({
    status: 404,
    description: 'User not found',
  })
  resetPasswordPhone(@Body() dto: ResetPasswordPhoneDto) {
    return this.authService.resetPasswordPhone(dto);
  }

  // ── REFRESH TOKEN ───────────────────────────────────────────
  @Post('refresh-token')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Refresh access token using refresh token' })
  @ApiSuccessResponse(RefreshTokenResponseDto, {
    description: 'New tokens issued.',
  })
  @ApiResponse({
    status: 401,
    description: 'Invalid or expired refresh token',
  })
  refreshToken(@Body() dto: RefreshTokenDto) {
    return this.authService.refreshToken(dto.refresh_token);
  }

  // ── LOGOUT ──────────────────────────────────────────────────
  @Post('logout')
  @UseGuards(JwtGuard)
  @ApiBearerAuth('access-token')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Logout and invalidate refresh token' })
  @ApiSuccessResponse(AuthMessageResponseDto, {
    description: 'Logged out successfully.',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized',
  })
  logout(
    @GetUser('id') userId: string,
    @Body() dto: RefreshTokenDto,
  ) {
    return this.authService.logout(userId, dto.refresh_token);
  }
}
