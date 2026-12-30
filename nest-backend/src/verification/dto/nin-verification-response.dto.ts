import { ApiProperty } from '@nestjs/swagger';

export class NinVerificationDataDto {
  @ApiProperty({ example: 'Michael' })
  first_name!: string;

  @ApiProperty({ example: 'Agwogie' })
  last_name!: string;
}

export class NinVerificationResponseDto {
  @ApiProperty({ example: 'NIN verified successfully' })
  message!: string;

  @ApiProperty({
    enum: ['pending', 'submitted', 'verified', 'rejected'],
    example: 'verified',
  })
  kyc_status!: string;

  @ApiProperty({ type: NinVerificationDataDto })
  data!: NinVerificationDataDto;
}