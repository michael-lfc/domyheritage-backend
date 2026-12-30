import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsDateString,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

export const PROPOSAL_CATEGORIES = ['renovation', 'budget', 'liquidation', 'policy', 'other'] as const;
export type ProposalCategoryValue = (typeof PROPOSAL_CATEGORIES)[number];

export class ProposalDocumentDto {
  @ApiProperty({ example: 'https://res.cloudinary.com/demo/raw/upload/renovation-budget.pdf' })
  @IsUrl({ protocols: ['https'], require_protocol: true })
  url!: string;

  @ApiProperty({ example: 'Renovation budget.pdf' })
  @IsString()
  @MaxLength(200)
  name!: string;
}

export class CreateProposalDto {
  @ApiProperty({
    description:
      'The property this proposal is about. Every proposal belongs to exactly one fractional property, ' +
      'so the decision is always on record against the asset.',
  })
  @IsUUID()
  property_id!: string;

  @ApiProperty({ example: 'Approve Luxury Penthouse Renovation Budget' })
  @IsString()
  @MinLength(5)
  @MaxLength(200)
  title!: string;

  @ApiProperty({
    example:
      'Proposed allocation of $1.2M from the reserve fund for the completion of the 88th floor penthouse series.',
  })
  @IsString()
  @MinLength(20)
  @MaxLength(5000)
  description!: string;

  @ApiPropertyOptional({ enum: PROPOSAL_CATEGORIES, default: 'other' })
  @IsOptional()
  @IsIn(PROPOSAL_CATEGORIES as unknown as string[])
  category?: ProposalCategoryValue;

  @ApiProperty({
    example: '2027-02-01T18:00:00.000Z',
    description: 'The deadline. Voters can cast and change their vote until this moment, then the system decides.',
  })
  @IsDateString()
  ends_at!: string;

  @ApiPropertyOptional({
    example: '2027-01-25T09:00:00.000Z',
    description: 'When voting opens. Defaults to now. If it is in the future the proposal starts as "scheduled".',
  })
  @IsOptional()
  @IsDateString()
  starts_at?: string;

  @ApiPropertyOptional({
    example: 60,
    default: 50,
    description: 'Minimum share (%) of the property\'s total voting power that must vote, or the proposal is rejected.',
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(1)
  @Max(100)
  quorum_percent?: number;

  @ApiPropertyOptional({
    example: 75,
    default: 50,
    description:
      'Share (%) of approve + reject power that must be "approve" for the proposal to pass. Abstentions are not counted.',
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(1)
  @Max(100)
  approval_threshold_percent?: number;

  @ApiPropertyOptional({ type: [ProposalDocumentDto], description: 'Supporting documents kept with the record (max 5)' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(5)
  @ValidateNested({ each: true })
  @Type(() => ProposalDocumentDto)
  documents?: ProposalDocumentDto[];
}