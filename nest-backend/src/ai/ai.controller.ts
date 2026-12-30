// src/ai/ai.controller.ts
import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { JwtGuard } from '../common/guards/jwt.guard';
import { GetUser } from '../common/decorators/get-user.decorator';
import { ApiSuccessResponse } from '../common/decorators/api-success-response.decorator';
import { AiService } from './ai.service';
import { AskAiDto } from './dto/ask-ai.dto';
import { AskAiResponseDto } from './dto/responses/ask-ai-response.dto';

@ApiTags('AI')
@Controller('ai')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  // Every call here costs money (Gemini) and hits the database, so this
  // route gets a much stricter limit than the app-wide default:
  //   - at most 1 request every 2 seconds  ("short" bucket)
  //   - at most 15 requests per minute     ("long" bucket)
  // The "short" / "long" names match the buckets registered in
  // ThrottlerModule.forRoot() inside app.module.ts.
  @Post('assistant')
  @UseGuards(JwtGuard)
  @Throttle({
    short: { limit: 1, ttl: 2000 },
    long: { limit: 15, ttl: 60000 },
  })
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: 'Ask the DomyHeritage AI Assistant a question',
    description:
      "Sends the user's message to the DomyHeritage AI Assistant (backed by Google Gemini). When the question is about actual DomyHeritage property listings (price, availability, bedrooms, location, etc.), Gemini asks the backend to run a property search (the search_properties tool). The backend validates the request, looks up matching approved properties in the database, and hands only those results back, so answers are grounded in real data — Gemini never accesses the database directly and never invents listings. Listings from any country are supported; when the user names no country, every country is searched. The assistant's persona/instructions are fixed server-side — the client only supplies the message. This endpoint is rate limited more strictly than the rest of the API (1 request per 2 seconds, 15 per minute).",
  })
  @ApiSuccessResponse(AskAiResponseDto, {
    description: 'AI response generated successfully',
  })
  async assistant(@Body() dto: AskAiDto, @GetUser('id') userId: string) {
    const response = await this.aiService.assistant(dto.prompt, userId);

    return { response };
  }
}