import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ChatUserDto {
  @ApiProperty() id!: string;
  @ApiProperty() first_name!: string;
  @ApiProperty() last_name!: string;
  @ApiPropertyOptional({ nullable: true }) avatar!: string | null;
  @ApiProperty({ example: 'agent' }) role!: string;
}

export class MessageDto {
  @ApiProperty() id!: string;
  @ApiProperty() conversation_id!: string;
  @ApiProperty() sender_id!: string;
  @ApiProperty() body!: string;
  @ApiPropertyOptional({ description: '[{ url, name, size_bytes, mime_type }]', nullable: true })
  attachments!: unknown[] | null;
  @ApiProperty() created_at!: string;
  @ApiProperty({ description: 'True when the current user sent this message' }) is_mine!: boolean;
}

export class ConversationDto {
  @ApiProperty() id!: string;
  @ApiProperty({ enum: ['general', 'agent', 'legal', 'institutional'] }) category!: string;
  @ApiPropertyOptional({ nullable: true }) subject!: string | null;
  @ApiPropertyOptional({ nullable: true }) reference!: string | null;
  @ApiProperty({ type: ChatUserDto, description: 'The other person in the chat' }) participant!: ChatUserDto;
  @ApiPropertyOptional({ type: MessageDto, nullable: true }) last_message!: MessageDto | null;
  @ApiProperty({ example: 2 }) unread_count!: number;
  @ApiProperty() last_message_at!: string;
}

export class ConversationListMetaDto {
  @ApiProperty() total!: number;
  @ApiProperty() page!: number;
  @ApiProperty() limit!: number;
  @ApiProperty() total_pages!: number;
}

export class ConversationListDto {
  @ApiProperty({ type: [ConversationDto] }) data!: ConversationDto[];
  @ApiProperty({ type: ConversationListMetaDto }) meta!: ConversationListMetaDto;
}

export class MessageListDto {
  @ApiProperty({ type: [MessageDto], description: 'Oldest first, ready to render top to bottom' }) data!: MessageDto[];
  @ApiPropertyOptional({ nullable: true, description: 'Pass as `before` to load older messages; null when there are no more' })
  next_cursor!: string | null;
}

export class SentMessageDto {
  @ApiProperty() message!: string;
  @ApiProperty({ type: MessageDto }) data!: MessageDto;
}

export class UnreadCountDto {
  @ApiProperty({ example: 4 }) unread_count!: number;
}

export class ConversationActionDto {
  @ApiProperty() message!: string;
  @ApiProperty({ type: ConversationDto }) conversation!: ConversationDto;
}