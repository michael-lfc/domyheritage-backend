import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';

export const PROPOSAL_FILTERS = ['all', 'live', 'completed', 'scheduled', 'active', 'approved', 'rejected', 'cancelled'] as const;
export type ProposalFilter = (typeof PROPOSAL_FILTERS)[number];

export class ListProposalsDto {
  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ default: 10 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number = 10;

  @ApiPropertyOptional({
    enum: PROPOSAL_FILTERS,
    default: 'all',
    description:
      '`live` = scheduled + active (the "Live" tab). `completed` = approved + rejected + cancelled (the "Completed" tab). ' +
      'Or filter by one exact status.',
  })
  @IsOptional()
  @IsIn(PROPOSAL_FILTERS as unknown as string[])
  status?: ProposalFilter;

  @ApiPropertyOptional({ description: 'Only proposals for this property' })
  @IsOptional()
  @IsUUID()
  property_id?: string;

  @ApiPropertyOptional({ description: 'Matches the title or the reference (e.g. PROP-2027-A7K9)' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;
}