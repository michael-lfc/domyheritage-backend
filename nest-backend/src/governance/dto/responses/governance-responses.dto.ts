import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

const STATUSES = ['scheduled', 'active', 'approved', 'rejected', 'cancelled'];

export class ProposalPropertyDto {
  @ApiProperty() id!: string;
  @ApiProperty({ example: 'The Regent Heights' }) property_title!: string;
  @ApiProperty({ example: 'Lekki' }) city!: string;
  @ApiProperty({ example: 'Lagos' }) state!: string;
}

export class ProposalPersonDto {
  @ApiProperty() id!: string;
  @ApiProperty({ example: 'Ada Obi' }) name!: string;
}

export class TimeRemainingDto {
  @ApiProperty({ example: 51720 }) total_seconds!: number;
  @ApiProperty({ example: 0 }) days!: number;
  @ApiProperty({ example: 14 }) hours!: number;
  @ApiProperty({ example: 22 }) minutes!: number;
  @ApiProperty({ example: 'Ends in: 14h 22m', description: 'Ready to show on the card' }) label!: string;
}

export class QuorumDto {
  @ApiProperty({ example: 60, description: 'Minimum % of total voting power that must vote' }) required_percent!: number;
  @ApiProperty({ example: 41, description: '% of total voting power that has voted so far' }) reached_percent!: number;
  @ApiProperty({ example: false }) met!: boolean;
}

export class ResultBucketDto {
  @ApiProperty({ example: 682, description: 'Voting power (shares) behind this choice' }) power!: number;
  @ApiProperty({ example: 68.2, description: 'Share of the power that has voted' }) percent!: number;
}

export class ProposalResultsDto {
  @ApiProperty({ type: ResultBucketDto, description: '"Approve (Yes)"' }) approve!: ResultBucketDto;
  @ApiProperty({ type: ResultBucketDto, description: '"Oppose (No)"' }) reject!: ResultBucketDto;
  @ApiProperty({ type: ResultBucketDto, description: '"Abstain"' }) abstain!: ResultBucketDto;
  @ApiProperty({ example: 1000, description: '"Total Stake Voted"' }) total_voted_power!: number;
  @ApiProperty({ example: 2000, description: 'All voting power in the property when the proposal was created' }) total_voting_power!: number;
  @ApiProperty({ example: 42, description: 'Number of people who voted (the "+42" chip)' }) voters_count!: number;
}

export class MyVotingStateDto {
  @ApiProperty({ example: 250, description: 'Your shares in this property = your voting power here' }) voting_power!: number;
  @ApiProperty({ example: 12.5, description: 'Your power as % of the property\'s total ("12.45% Power" chip)' }) voting_power_percent!: number;
  @ApiPropertyOptional({ enum: ['approve', 'reject', 'abstain'], nullable: true, description: 'Your current vote, or null if you have not voted' })
  vote!: string | null;
  @ApiPropertyOptional({ nullable: true, example: '0x8a3f…', description: 'Receipt of your current vote' }) receipt_hash!: string | null;
  @ApiProperty({ example: true, description: 'Show the vote buttons' }) can_vote!: boolean;
  @ApiProperty({ example: true, description: 'You already voted and may still change it' }) can_change_vote!: boolean;
  @ApiPropertyOptional({ nullable: true, example: 'Voting has closed', description: 'Why voting is unavailable, ready to show' })
  blocked_reason!: string | null;
}

export class ProposalOutcomeDto {
  @ApiProperty({ example: '2027-02-01T18:00:03.000Z' }) decided_at!: string;
  @ApiProperty({ example: 62.5 }) participation_percent!: number;
  @ApiProperty({ example: 78.4 }) approval_percent!: number;
  @ApiProperty({ example: 'Approved: 78.4% of decisive votes were in favour (75% required), with 62.5% participation.' })
  reason!: string;
}

export class ProposalDocumentViewDto {
  @ApiProperty() url!: string;
  @ApiProperty() name!: string;
}

export class ProposalViewDto {
  @ApiProperty() id!: string;
  @ApiProperty({ example: 'PROP-2027-A7K9' }) reference!: string;
  @ApiProperty({ example: 'Approve Luxury Penthouse Renovation Budget' }) title!: string;
  @ApiProperty() description!: string;
  @ApiProperty({ enum: ['renovation', 'budget', 'liquidation', 'policy', 'other'] }) category!: string;
  @ApiProperty({ enum: STATUSES, description: 'The CURRENT MODE of the proposal' }) status!: string;
  @ApiProperty({ example: 'Voting open', description: 'Ready-to-show text for the status badge' }) status_label!: string;
  @ApiProperty({ type: ProposalPropertyDto }) property!: ProposalPropertyDto;
  @ApiProperty({ type: ProposalPersonDto }) created_by!: ProposalPersonDto;
  @ApiProperty() starts_at!: string;
  @ApiProperty({ description: 'The deadline. Votes can be changed until this moment.' }) ends_at!: string;
  @ApiPropertyOptional({ type: TimeRemainingDto, nullable: true, description: 'null once voting is over' })
  time_remaining!: TimeRemainingDto | null;
  @ApiProperty({ type: QuorumDto }) quorum!: QuorumDto;
  @ApiProperty({ example: 75, description: '"Requires 75% consensus"' }) approval_threshold_percent!: number;
  @ApiProperty({ type: ProposalResultsDto }) results!: ProposalResultsDto;
  @ApiProperty({ type: MyVotingStateDto }) my!: MyVotingStateDto;
  @ApiPropertyOptional({ type: ProposalOutcomeDto, nullable: true, description: 'Present once the system has decided' })
  outcome!: ProposalOutcomeDto | null;
  @ApiPropertyOptional({ nullable: true, description: 'Why the proposal was cancelled, if it was' }) cancel_reason!: string | null;
  @ApiProperty({ type: [ProposalDocumentViewDto] }) documents!: ProposalDocumentViewDto[];
  @ApiProperty() created_at!: string;
}

export class ProposalListMetaDto {
  @ApiProperty({ example: 15 }) total!: number;
  @ApiProperty({ example: 1 }) page!: number;
  @ApiProperty({ example: 10 }) limit!: number;
  @ApiProperty({ example: 2 }) total_pages!: number;
}

export class ProposalListDto {
  @ApiProperty({ type: [ProposalViewDto] }) data!: ProposalViewDto[];
  @ApiProperty({ type: ProposalListMetaDto }) meta!: ProposalListMetaDto;
  @ApiProperty({ example: { live: 3, completed: 12 }, description: 'Numbers for the Live / Completed tabs (ignores the current filter)' })
  counts!: { live: number; completed: number };
}

export class HoldingDto {
  @ApiProperty() property_id!: string;
  @ApiProperty({ example: 'The Regent Heights' }) property_title!: string;
  @ApiProperty({ example: 250, description: 'Shares = voting power in this property' }) shares!: number;
  @ApiProperty({ example: 12.5 }) power_percent!: number;
}

export class GovernanceOverviewDto {
  @ApiProperty({ example: 3, description: '"3 Live"' }) live_proposals!: number;
  @ApiProperty({ example: 12, description: '"12 Completed"' }) completed_proposals!: number;
  @ApiProperty({ example: 2, description: '"Active in 3 Proposals": live proposals you have power on' }) active_in!: number;
  @ApiProperty({ example: 94, description: '"Participation Rate": % of proposals you were eligible for that you voted on' }) participation_rate!: number;
  @ApiProperty({ example: 88, description: '"Consensus Alignment": % of your decided votes that matched the final result' }) consensus_alignment!: number;
  @ApiProperty({ type: [HoldingDto], description: 'Your voting power, property by property' }) holdings!: HoldingDto[];
}

export class MyVoteDto {
  @ApiProperty({ enum: ['approve', 'reject', 'abstain'] }) choice!: string;
  @ApiProperty({ example: 250 }) weight!: number;
  @ApiProperty({ example: 12.5 }) voting_power_percent!: number;
  @ApiProperty({ example: '0x8a3f…', description: 'Show as the confirmation receipt' }) receipt_hash!: string;
  @ApiProperty({ description: 'True if this replaced an earlier vote' }) changed!: boolean;
  @ApiPropertyOptional({ enum: ['approve', 'reject', 'abstain'], nullable: true }) previous_choice!: string | null;
  @ApiProperty({ example: 1 }) change_count!: number;
  @ApiProperty() updated_at!: string;
}

export class CastVoteResultDto {
  @ApiProperty({ example: 'Vote recorded successfully.', description: '"Vote recorded", "Vote changed" or "Your vote is unchanged"' }) message!: string;
  @ApiProperty({ type: MyVoteDto }) vote!: MyVoteDto;
  @ApiProperty({ type: ProposalResultsDto, description: 'Fresh totals so the Live Results card can update' }) results!: ProposalResultsDto;
  @ApiProperty({ type: QuorumDto }) quorum!: QuorumDto;
}

export class CancelResultDto {
  @ApiProperty({ example: 'Proposal cancelled.' }) message!: string;
  @ApiProperty({ example: 'cancelled' }) status!: string;
}

export class FinalizeResultDto {
  @ApiProperty({ example: 2, description: 'How many proposals the system just decided' }) finalized!: number;
}

export class VoteRecordDto {
  @ApiProperty() user_id!: string;
  @ApiProperty({ example: 'Ada Obi' }) name!: string;
  @ApiProperty({ enum: ['approve', 'reject', 'abstain'] }) choice!: string;
  @ApiProperty() weight!: number;
  @ApiProperty() receipt_hash!: string;
  @ApiProperty() change_count!: number;
  @ApiProperty() updated_at!: string;
}

export class VoteLogEntryDto {
  @ApiProperty() user_id!: string;
  @ApiProperty({ enum: ['approve', 'reject', 'abstain'] }) choice!: string;
  @ApiPropertyOptional({ enum: ['approve', 'reject', 'abstain'], nullable: true }) previous!: string | null;
  @ApiProperty() weight!: number;
  @ApiProperty() receipt_hash!: string;
  @ApiProperty() created_at!: string;
}

export class ProposalRecordsDto {
  @ApiProperty({ type: ProposalViewDto }) proposal!: ProposalViewDto;
  @ApiProperty({ type: [VoteRecordDto], description: 'Everyone\'s current vote' }) votes!: VoteRecordDto[];
  @ApiProperty({ type: [VoteLogEntryDto], description: 'Every cast and change, oldest first' }) log!: VoteLogEntryDto[];
}