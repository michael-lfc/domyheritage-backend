import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';

export const VOTE_CHOICES = ['approve', 'reject', 'abstain'] as const;
export type VoteChoiceInput = (typeof VOTE_CHOICES)[number];

export class CastVoteDto {
  @ApiProperty({
    enum: VOTE_CHOICES,
    example: 'approve',
    description:
      'Approve / Reject / Abstain. Sending a different choice later CHANGES your vote, until the deadline. ' +
      'Your power is your shares in the proposal\'s property.',
  })
  @IsIn(VOTE_CHOICES as unknown as string[])
  choice!: VoteChoiceInput;
}