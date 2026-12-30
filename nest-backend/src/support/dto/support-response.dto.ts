import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class SupportTicketResponseDto {
  @ApiProperty({
    example: 'ticket_123',
    description: 'Support ticket ID',
  })
  id!: string;

  @ApiProperty({
    example: 'user@example.com',
    description: 'Email associated with the support ticket',
  })
  email!: string;

  @ApiProperty({
    example: 'Unable to complete property payment',
    description: 'Support ticket title',
  })
  issue_title!: string;

  @ApiProperty({
    example: 'I received an error when trying to complete payment.',
    description: 'Detailed description of the issue',
  })
  issue_description!: string;

  @ApiProperty({
    example: 'user_123',
    nullable: true,
    description: 'ID of the user who created the ticket',
  })
  user_id!: string | null;

  @ApiProperty({
    example: 'open',
    description: 'Current support ticket status',
  })
  status!: string;

  @ApiProperty({
    example: '2026-08-17T20:00:00.000Z',
    description: 'Date the ticket was created',
  })
  created_at!: string;

  @ApiProperty({
    example: '2026-08-17T20:30:00.000Z',
    description: 'Date the ticket was last updated',
  })
  updated_at!: string;
}

export class SupportUserResponseDto {
  @ApiProperty({
    example: 'user_123',
  })
  id!: string;

  @ApiProperty({
    example: 'Michael',
  })
  first_name!: string;

  @ApiProperty({
    example: 'Agwogie',
  })
  last_name!: string;

  @ApiProperty({
    example: 'michael@example.com',
  })
  email!: string;
}

export class SupportTicketWithUserResponseDto
  extends SupportTicketResponseDto
{
  @ApiProperty({
    type: () => SupportUserResponseDto,
    description: 'User who created the ticket',
  })
  user!: SupportUserResponseDto;
}

// ── CREATE TICKET RESPONSE ───────────────────────────────────

export class CreateSupportTicketResponseDto {
  @ApiProperty({
    example: 'Support ticket created successfully',
    description: 'Result message',
  })
  message!: string;

  @ApiProperty({
    type: () => SupportTicketResponseDto,
    description: 'Created support ticket',
  })
  ticket!: SupportTicketResponseDto;
}

// ── PAGINATION META ──────────────────────────────────────────

export class SupportPaginationMetaDto {
  @ApiProperty({
    example: 25,
    description: 'Total number of tickets',
  })
  total!: number;

  @ApiProperty({
    example: 1,
    description: 'Current page',
  })
  page!: number;

  @ApiProperty({
    example: 10,
    description: 'Number of tickets per page',
  })
  limit!: number;

  @ApiProperty({
    example: 3,
    description: 'Total number of pages',
  })
  total_pages!: number;
}

// ── USER TICKETS RESPONSE ───────────────────────────────────

export class SupportTicketsResponseDto {
  @ApiProperty({
    type: () => [SupportTicketResponseDto],
    description: 'Support tickets',
  })
  data!: SupportTicketResponseDto[];

  @ApiProperty({
    type: () => SupportPaginationMetaDto,
    description: 'Pagination information',
  })
  meta!: SupportPaginationMetaDto;
}

// ── ADMIN TICKETS RESPONSE ──────────────────────────────────

export class AdminSupportTicketsResponseDto {
  @ApiProperty({
    type: () => [SupportTicketWithUserResponseDto],
    description: 'Support tickets with their associated users',
  })
  data!: SupportTicketWithUserResponseDto[];

  @ApiProperty({
    type: () => SupportPaginationMetaDto,
    description: 'Pagination information',
  })
  meta!: SupportPaginationMetaDto;
}

// ── SUPPORT METRICS ──────────────────────────────────────────

export class SupportMetricsResponseDto {
  @ApiProperty({
    example: 100,
    description: 'Total number of support tickets',
  })
  total!: number;

  @ApiProperty({
    example: 40,
    description: 'Number of open tickets',
  })
  open!: number;

  @ApiProperty({
    example: 20,
    description: 'Number of tickets currently in progress',
  })
  in_progress!: number;

  @ApiProperty({
    example: 30,
    description: 'Number of resolved tickets',
  })
  resolved!: number;

  @ApiProperty({
    example: 10,
    description: 'Number of closed tickets',
  })
  closed!: number;
}

// ── UPDATE STATUS RESPONSE ──────────────────────────────────

export class UpdateTicketStatusResponseDto {
  @ApiProperty({
    example: 'Ticket resolved successfully',
    description: 'Result message',
  })
  message!: string;
}