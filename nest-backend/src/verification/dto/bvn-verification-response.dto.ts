import { ApiProperty } from '@nestjs/swagger';

export class BvnVerificationDataDto {
  @ApiProperty({ example: 'Michael' })
  first_name!: string;

  @ApiProperty({ example: 'Agwogie' })
  last_name!: string;
}

export class BvnVerificationResponseDto {
  @ApiProperty({ example: 'BVN verified successfully' })
  message!: string;

  @ApiProperty({
    enum: ['pending', 'submitted', 'verified', 'rejected'],
    example: 'verified',
  })
  kyc_status!: string;

  @ApiProperty({ type: BvnVerificationDataDto })
  data!: BvnVerificationDataDto;
}