import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class SelfieLivenessResultDto {
  @ApiProperty({
    example: true,
    description: 'True when the provider decided the selfie shows a live person (not a photo of a photo or a screen).',
  })
  passed!: boolean;

  @ApiPropertyOptional({
    example: 0.97,
    description: 'Provider liveness probability between 0 and 1. Omitted when the provider did not return one.',
  })
  probability?: number;
}

export class SelfieFaceMatchResultDto {
  @ApiProperty({
    example: true,
    description: 'True when the selfie face matches the photo on the identity document you uploaded.',
  })
  passed!: boolean;

  @ApiPropertyOptional({
    example: 92.4,
    description: 'Provider match confidence (0 to 100). Omitted when the provider did not return one.',
  })
  confidence?: number;
}

export class SelfieVerificationResponseDto {
  @ApiProperty({
    example: false,
    description:
      'True only when every enabled selfie check passed and the identity was approved automatically. ' +
      'False means the document is waiting for an administrator (or the checks failed and you may retry).',
  })
  verified!: boolean;

  @ApiProperty({
    example: 'Selfie checks passed. Your document is pending administrator review.',
    description: 'Human-readable outcome that can be shown to the user.',
  })
  message!: string;

  @ApiPropertyOptional({
    type: SelfieLivenessResultDto,
    description: 'Present only when the liveness check is enabled for this account.',
  })
  liveness?: SelfieLivenessResultDto;

  @ApiPropertyOptional({
    type: SelfieFaceMatchResultDto,
    description: 'Present only when face matching ran (it is skipped if liveness failed).',
  })
  face_match?: SelfieFaceMatchResultDto;
}