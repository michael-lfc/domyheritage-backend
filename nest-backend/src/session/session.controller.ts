import { Controller, Delete, Get, Headers, Param, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import { JwtGuard } from '../common/guards/jwt.guard';
import { GetUser } from '../common/decorators/get-user.decorator';
import { ApiSuccessResponse } from '../common/decorators/api-success-response.decorator';
import { SessionService } from './session.service';
import { RevokeOtherSessionsResponseDto, SessionListResponseDto, SessionRevokeResponseDto } from './dto/session.dto';

@ApiTags('Account & security')
@ApiBearerAuth('access-token')
@UseGuards(JwtGuard)
@Controller('user/sessions')
export class SessionController {
  constructor(private readonly sessionService: SessionService) {}

  @Get()
  @ApiOperation({ summary: 'List active sessions and trusted devices', description: 'Returns the authenticated user’s non-expired sessions. The current session is identified from the sid claim in the access token.' })
  @ApiHeader({ name: 'Authorization', required: true, description: 'Bearer access token returned by login.' })
  @ApiSuccessResponse(SessionListResponseDto, { description: 'Active sessions returned successfully.' })
  @ApiResponse({ status: 401, description: 'Missing, invalid, or expired access token.' })
  list(@GetUser('id') userId: string, @GetUser('session_id') sessionId?: string) {
    return this.sessionService.list(userId, sessionId);
  }

  @Delete(':sessionId')
  @ApiOperation({ summary: 'Revoke one active session', description: 'Revokes every refresh token belonging to the selected session. The access token currently in use remains valid until its normal expiry.' })
  @ApiParam({ name: 'sessionId', description: 'The session_id returned by GET /api/v1/user/sessions.', example: '8d4b7e7a-7e3b-4bb3-9a5c-3b59a3a9e7be' })
  @ApiSuccessResponse(SessionRevokeResponseDto, { description: 'Session revoked successfully.' })
  @ApiResponse({ status: 401, description: 'Missing, invalid, or expired access token.' })
  @ApiResponse({ status: 404, description: 'Session not found for the authenticated user.' })
  revoke(@GetUser('id') userId: string, @Param('sessionId') sessionId: string) {
    return this.sessionService.revoke(userId, sessionId);
  }

  @Delete()
  @ApiOperation({ summary: 'Revoke all other sessions', description: 'Keeps the current session and revokes all other non-expired sessions. This is the Security UI “sign out everywhere else” action.' })
  @ApiSuccessResponse(RevokeOtherSessionsResponseDto, { description: 'All other sessions revoked successfully.' })
  @ApiResponse({ status: 401, description: 'Missing, invalid, or expired access token.' })
  revokeOthers(@GetUser('id') userId: string, @GetUser('session_id') sessionId?: string) {
    return this.sessionService.revokeOthers(userId, sessionId || '');
  }
}
