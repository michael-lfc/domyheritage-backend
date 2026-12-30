import { IsEnum } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export enum KycVerificationMethodDto {
  identity_number = 'identity_number',
  document = 'document',
}

export class KycVerificationMethodRequestDto {
  @ApiProperty({
    enum: KycVerificationMethodDto,
    example: KycVerificationMethodDto.identity_number,
    description: 'Choose exactly one KYC route: BVN/NIN or manual identity document review.',
  })
  @IsEnum(KycVerificationMethodDto)
  method!: KycVerificationMethodDto;
}