import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  SecurityActivityItemDto,
  SecurityActivityListResponseDto,
  SecurityActivityQueryDto,
} from './dto/security-activity.dto';

export type SecurityActivityEvent = {
  user_id: string;
  event_type: string;
  status?: 'SUCCESS' | 'FAILURE';
  description: string;
  ip_address?: string | null;
  user_agent?: string | null;
  session_id?: string | null;
  metadata?: Record<string, unknown>;
};

@Injectable()
export class SecurityActivityService {
  constructor(private readonly prisma: PrismaService) {}

  async record(event: SecurityActivityEvent): Promise<void> {
    try {
      await this.prisma.securityActivity.create({
        data: {
          user_id: event.user_id,
          event_type: event.event_type,
          status: event.status ?? 'SUCCESS',
          description: event.description,
          ip_address: event.ip_address || null,
          user_agent: event.user_agent || null,
          session_id: event.session_id || null,
          metadata: event.metadata as any,
        },
      });
    } catch {
      // Security history must never make login/logout fail. The failed write
      // is intentionally isolated from the authentication transaction.
    }
  }

  async list(
    userId: string,
    query: SecurityActivityQueryDto,
  ): Promise<SecurityActivityListResponseDto> {
    const page = query.page || 1;
    const limit = query.limit || 20;
    const where = {
      user_id: userId,
      ...(query.event_type ? { event_type: query.event_type } : {}),
      ...(query.status ? { status: query.status } : {}),
    };

    const [rows, total] = await Promise.all([
      this.prisma.securityActivity.findMany({
        where,
        orderBy: { occurred_at: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.securityActivity.count({ where }),
    ]);

    return {
      activities: rows.map((row: any) => this.toResponse(row)),
      pagination: {
        page,
        limit,
        total,
        total_pages: Math.ceil(total / limit),
      },
    };
  }

  private toResponse(row: any): SecurityActivityItemDto {
    const parsed = this.parseUserAgent(row.user_agent);
    return {
      id: row.id,
      event_type: row.event_type,
      status: row.status,
      description: row.description,
      browser: parsed.browser,
      operating_system: parsed.operating_system,
      ip_address: row.ip_address ?? null,
      session_id: row.session_id ?? null,
      occurred_at: row.occurred_at,
    };
  }

  private parseUserAgent(userAgent?: string | null): {
    browser: string | null;
    operating_system: string | null;
  } {
    if (!userAgent) return { browser: null, operating_system: null };
    const browser = userAgent.includes('Edg/')
      ? 'Edge'
      : userAgent.includes('Chrome/')
        ? 'Chrome'
        : userAgent.includes('Firefox/')
          ? 'Firefox'
          : userAgent.includes('Safari/')
            ? 'Safari'
            : 'Unknown browser';
    const operating_system = userAgent.includes('Windows')
      ? 'Windows'
      : userAgent.includes('Mac OS X')
        ? 'macOS'
        : userAgent.includes('Android')
          ? 'Android'
          : userAgent.includes('iPhone') || userAgent.includes('iPad')
            ? 'iOS'
            : userAgent.includes('Linux')
              ? 'Linux'
              : 'Unknown OS';
    return { browser, operating_system };
  }
}
