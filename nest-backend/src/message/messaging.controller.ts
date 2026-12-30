import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { JwtGuard } from '../common/guards/jwt.guard';
import { GetUser } from '../common/decorators/get-user.decorator';
import { ApiSuccessResponse } from '../common/decorators/api-success-response.decorator';
import { ApiErrorResponses } from '../common/decorators/api-error-responses.decorator';
import { MessagingService } from './messaging.service';
import { StartConversationDto } from './dto/start-conversation.dto';
import { SendMessageDto } from './dto/send-message.dto';
import { ListConversationsDto, ListMessagesDto } from './dto/list-conversations.dto';
import {
  ConversationActionDto,
  ConversationDto,
  ConversationListDto,
  MessageListDto,
  SentMessageDto,
  UnreadCountDto,
} from './dto/responses/messaging-responses.dto';

@ApiTags('Messaging')
@ApiBearerAuth('access-token')
@UseGuards(JwtGuard)
@Controller('messaging')
export class MessagingController {
  constructor(private readonly messaging: MessagingService) {}

  @Post('conversations')
  @ApiOperation({
    summary: 'Start a chat with another user (or reopen the existing one)',
    description:
      'Two users only ever share one chat, so calling this again returns the same conversation. ' +
      'Send `message` to deliver a first message in the same call (e.g. the "Chat Agent" button on a listing).',
  })
  @ApiBody({ type: StartConversationDto })
  @ApiSuccessResponse(ConversationActionDto, { status: 201 })
  @ApiErrorResponses({ 400: 'Cannot message yourself or recipient unavailable', 401: true, 404: 'Recipient not found' })
  start(@GetUser('id') userId: string, @Body() dto: StartConversationDto) {
    return this.messaging.startConversation(userId, dto);
  }

  @Get('conversations')
  @ApiOperation({
    summary: 'Messaging Hub: my conversations with last message and unread count',
    description: 'Use `category` for the All / Agents / Legal / Institutional tabs and `search` for the search box.',
  })
  @ApiSuccessResponse(ConversationListDto)
  @ApiErrorResponses({ 401: true })
  list(@GetUser('id') userId: string, @Query() query: ListConversationsDto) {
    return this.messaging.listConversations(userId, query);
  }

  @Get('unread-count')
  @ApiOperation({ summary: 'Total unread messages across all conversations (for the nav badge)' })
  @ApiSuccessResponse(UnreadCountDto)
  @ApiErrorResponses({ 401: true })
  unreadCount(@GetUser('id') userId: string) {
    return this.messaging.getUnreadCount(userId);
  }

  @Get('conversations/:id')
  @ApiOperation({ summary: 'Get one conversation (thread header details)' })
  @ApiParam({ name: 'id', description: 'Conversation UUID' })
  @ApiSuccessResponse(ConversationDto)
  @ApiErrorResponses({ 401: true, 404: 'Conversation not found' })
  getOne(@GetUser('id') userId: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.messaging.getConversation(userId, id);
  }

  @Get('conversations/:id/messages')
  @ApiOperation({
    summary: 'Messages in a conversation, oldest first',
    description: 'Loads the latest page. Pass `before=<next_cursor>` to load older messages.',
  })
  @ApiParam({ name: 'id', description: 'Conversation UUID' })
  @ApiSuccessResponse(MessageListDto)
  @ApiErrorResponses({ 401: true, 404: 'Conversation not found' })
  messages(
    @GetUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: ListMessagesDto,
  ) {
    return this.messaging.listMessages(userId, id, query);
  }

  @Post('conversations/:id/messages')
  @ApiOperation({ summary: 'Send a message (text and/or attachments)' })
  @ApiParam({ name: 'id', description: 'Conversation UUID' })
  @ApiBody({ type: SendMessageDto })
  @ApiSuccessResponse(SentMessageDto, { status: 201 })
  @ApiErrorResponses({ 400: 'Empty message', 401: true, 403: 'Recipient cannot receive messages', 404: 'Conversation not found' })
  send(
    @GetUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SendMessageDto,
  ) {
    return this.messaging.sendMessage(userId, id, dto);
  }

  @Post('conversations/:id/read')
  @ApiOperation({ summary: 'Mark everything in a conversation as read' })
  @ApiParam({ name: 'id', description: 'Conversation UUID' })
  @ApiErrorResponses({ 401: true, 404: 'Conversation not found' })
  markRead(@GetUser('id') userId: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.messaging.markRead(userId, id);
  }
}