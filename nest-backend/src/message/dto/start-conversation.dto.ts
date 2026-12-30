import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export const CONVERSATION_CATEGORIES = ['general', 'agent', 'legal', 'institutional'] as const;
export type ConversationCategoryValue = (typeof CONVERSATION_CATEGORIES)[number];

export class MessageAttachmentDto {
  @ApiProperty({ example: 'https://res.cloudinary.com/demo/raw/upload/addendum-b.pdf' })
  @IsUrl({ protocols: ['https'], require_protocol: true })
  url!: string;

  @ApiProperty({ example: 'Deed_Addendum_B_Draft.pdf' })
  @IsString()
  @MaxLength(200)
  name!: string;

  @ApiPropertyOptional({ example: 1258291 })
  @IsOptional()
  @IsInt()
  @Min(0)
  size_bytes?: number;

  @ApiPropertyOptional({ example: 'application/pdf' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  mime_type?: string;
}

export class StartConversationDto {
  @ApiProperty({ description: 'The user you want to chat with' })
  @IsUUID()
  recipient_id!: string;

  @ApiPropertyOptional({ enum: CONVERSATION_CATEGORIES, default: 'general', description: 'Tab on the Messaging Hub' })
  @IsOptional()
  @IsIn(CONVERSATION_CATEGORIES as unknown as string[])
  category?: ConversationCategoryValue;

  @ApiPropertyOptional({ example: 'Fractional Deed Verification - Asset 49B' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  subject?: string;

  @ApiPropertyOptional({ example: 'FRAC-8829-A' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  reference?: string;

  @ApiPropertyOptional({ example: 'Hello, is the property still available?', description: 'Optional first message' })
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  message?: string;

  @ApiPropertyOptional({ type: [MessageAttachmentDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(5)
  @ValidateNested({ each: true })
  @Type(() => MessageAttachmentDto)
  attachments?: MessageAttachmentDto[];
}
