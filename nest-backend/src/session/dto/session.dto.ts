import { ApiProperty } from '@nestjs/swagger';

export class SessionResponseDto {
  @ApiProperty({ example: '8d4b7e7a-7e3b-4bb3-9a5c-3b59a3a9e7be' })
  id!: string;

  @ApiProperty({ example: 'Chrome on macOS' })
  device_name!: string;

  @ApiProperty({ example: 'Chrome' })
  browser!: string;

  @ApiProperty({ example: 'macOS' })
  operating_system!: string;

  @ApiProperty({ example: '192.0.2.10', nullable: true })
  ip_address!: string | null;

  @ApiProperty({ example: '2026-11-04T18:10:00.000Z' })
  created_at!: Date;

  @ApiProperty({ example: '2026-11-04T18:42:00.000Z' })
  last_used_at!: Date;

  @ApiProperty({ example: '2026-11-11T18:10:00.000Z' })
  expires_at!: Date;

  @ApiProperty({ example: true, description: 'True when this is the session used for the current request.' })
  is_current!: boolean;

  @ApiProperty({ example: false })
  is_trusted!: boolean;
}

export class SessionListResponseDto {
  @ApiProperty({ type: [SessionResponseDto] })
  sessions!: SessionResponseDto[];
}

export class SessionRevokeResponseDto {
  @ApiProperty({ example: 'Session revoked successfully' })
  message!: string;

  @ApiProperty({ example: '8d4b7e7a-7e3b-4bb3-9a5c-3b59a3a9e7be' })
  session_id!: string;
}

export class RevokeOtherSessionsResponseDto {
  @ApiProperty({ example: 'All other sessions revoked successfully' })
  message!: string;

  @ApiProperty({ example: 2 })
  revoked_count!: number;
}
