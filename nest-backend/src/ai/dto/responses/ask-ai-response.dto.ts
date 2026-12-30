import { ApiProperty } from '@nestjs/swagger';

// This represents ONLY the `data` payload — ApiSuccessResponse()
// wraps it in { success, data } for the Swagger schema, and the
// global ResponseInterceptor does the same at runtime.
export class AskAiResponseDto {
  @ApiProperty({
    example:
      'This 4-bedroom duplex in Lekki offers spacious family living with a private pool and round-the-clock power supply — ideal for those seeking comfort and reliability.',
  })
  response!: string;
}