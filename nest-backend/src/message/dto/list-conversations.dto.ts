import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';
import { CONVERSATION_CATEGORIES, ConversationCategoryValue } from './start-conversation.dto';

export class ListConversationsDto {
  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number = 20;

  @ApiPropertyOptional({ enum: CONVERSATION_CATEGORIES, description: 'Omit for the "All" tab' })
  @IsOptional()
  @IsIn(CONVERSATION_CATEGORIES as unknown as string[])
  category?: ConversationCategoryValue;

  @ApiPropertyOptional({ description: 'Matches the other person\'s name or the subject' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;
}

export class ListMessagesDto {
  @ApiPropertyOptional({ default: 30 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 30;

  @ApiPropertyOptional({ description: 'Message id to load older messages before (use next_cursor from the previous page)' })
  @IsOptional()
  @IsUUID()
  before?: string;
}