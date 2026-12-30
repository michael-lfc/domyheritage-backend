import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  RevokeOtherSessionsResponseDto,
  SessionListResponseDto,
  SessionResponseDto,
  SessionRevokeResponseDto,
} from './dto/session.dto';

@Injectable()
export class SessionService {
  constructor(private readonly prisma: PrismaService) {}

  async list(userId: string, currentSessionId?: string): Promise<SessionListResponseDto> {
    const sessions = await this.prisma.refreshToken.findMany({
      where: { user_id: userId, expires_at: { gt: new Date() } },
      orderBy: { last_used_at: 'desc' },
      distinct: ['session_id'],
    });

    return {
      sessions: sessions.map((session) => this.toResponse(session, currentSessionId)),
    };
  }

  async revoke(userId: string, sessionId: string): Promise<SessionRevokeResponseDto> {
    const result = await this.prisma.refreshToken.deleteMany({
      where: { user_id: userId, session_id: sessionId },
    });
    if (result.count === 0) {
      throw new NotFoundException('Session not found');
    }
    return { message: 'Session revoked successfully', session_id: sessionId };
  }

  async revokeOthers(userId: string, currentSessionId: string): Promise<RevokeOtherSessionsResponseDto> {
    if (!currentSessionId) {
      return { message: 'All other sessions revoked successfully', revoked_count: 0 };
    }
    const result = await this.prisma.refreshToken.deleteMany({
      where: { user_id: userId, session_id: { not: currentSessionId } },
    });
    return {
      message: 'All other sessions revoked successfully',
      revoked_count: result.count,
    };
  }

  private toResponse(session: any, currentSessionId?: string): SessionResponseDto {
    const parsed = this.parseUserAgent(session.user_agent);
    return {
      id: session.session_id,
      device_name: session.device_name || `${parsed.browser} on ${parsed.operating_system}`,
      browser: parsed.browser,
      operating_system: parsed.operating_system,
      ip_address: session.ip_address ?? null,
      created_at: session.created_at,
      last_used_at: session.last_used_at ?? session.created_at,
      expires_at: session.expires_at,
      is_current: Boolean(currentSessionId && currentSessionId === session.session_id),
      is_trusted: Boolean(session.is_trusted),
    };
  }

  private parseUserAgent(userAgent?: string | null): { browser: string; operating_system: string } {
    const value = userAgent || '';
    const browser = value.includes('Edg/') ? 'Edge' : value.includes('Chrome/') ? 'Chrome' : value.includes('Firefox/') ? 'Firefox' : value.includes('Safari/') ? 'Safari' : 'Unknown browser';
    const operating_system = value.includes('Windows') ? 'Windows' : value.includes('Mac OS X') ? 'macOS' : value.includes('Android') ? 'Android' : value.includes('iPhone') || value.includes('iPad') ? 'iOS' : value.includes('Linux') ? 'Linux' : 'Unknown OS';
    return { browser, operating_system };
  }
}
