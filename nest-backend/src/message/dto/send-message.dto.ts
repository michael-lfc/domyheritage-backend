import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsOptional, IsString, MaxLength, ValidateNested } from 'class-validator';
import { MessageAttachmentDto } from './start-conversation.dto';

export class SendMessageDto {
  @ApiPropertyOptional({ example: 'Thanks, I will sign it today.', description: 'Required unless attachments are sent' })
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  body?: string;

  @ApiPropertyOptional({ type: [MessageAttachmentDto], description: 'Up to 5 files already uploaded via the upload API' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(5)
  @ValidateNested({ each: true })
  @Type(() => MessageAttachmentDto)
  attachments?: MessageAttachmentDto[];
}