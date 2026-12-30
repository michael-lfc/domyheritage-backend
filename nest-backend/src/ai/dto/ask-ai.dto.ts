import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsString, IsNotEmpty, MaxLength, Matches } from 'class-validator';

// context/persona is intentionally NOT a field here — the
// DomyHeritage AI Assistant's instructions are owned by the backend
// (see AiService's DOMYHERITAGE_SYSTEM_INSTRUCTION), not by whatever
// a client sends. The frontend only ever supplies the user's message.
export class AskAiDto {
  @ApiProperty({
    example: 'What properties are available in Lekki?',
    maxLength: 4000,
  })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty()
  @Matches(/\S/, { message: 'prompt must contain non-whitespace characters' })
  @MaxLength(4000)
  prompt!: string;
}
