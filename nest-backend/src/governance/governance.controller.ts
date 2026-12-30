import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiHeader, ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { JwtGuard } from '../common/guards/jwt.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { CronSecretGuard } from '../common/guards/cron-secret.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { GetUser } from '../common/decorators/get-user.decorator';
import { ApiSuccessResponse } from '../common/decorators/api-success-response.decorator';
import { ApiErrorResponses } from '../common/decorators/api-error-responses.decorator';
import { GovernanceService } from './governance.service';
import { CreateProposalDto } from './dto/create-proposal.dto';
import { CastVoteDto } from './dto/cast-vote.dto';
import { ListProposalsDto } from './dto/list-proposals.dto';
import { CancelProposalDto } from './dto/cancel-proposal.dto';
import {
  CancelResultDto,
  CastVoteResultDto,
  FinalizeResultDto,
  GovernanceOverviewDto,
  ProposalListDto,
  ProposalRecordsDto,
  ProposalViewDto,
} from './dto/responses/governance-responses.dto';

@ApiTags('Governance')
@Controller('governance')
export class GovernanceController {
  constructor(private readonly governance: GovernanceService) {}

  // ── Portal header ───────────────────────────────────────────

  @Get('overview')
  @UseGuards(JwtGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: 'Voting portal summary: Live / Completed counts, participation and your voting power per property',
    description:
      'Powers the header cards of the Fractional Governance portal. Only verified users can use governance.',
  })
  @ApiSuccessResponse(GovernanceOverviewDto)
  @ApiErrorResponses({ 401: true, 403: 'Only verified users can take part in governance. Complete your KYC verification first.' })
  overview(@GetUser('id') userId: string, @GetUser('role') role: string) {
    return this.governance.getOverview(userId, role);
  }

  // ── Proposals ───────────────────────────────────────────────

  @Get('proposals')
  @UseGuards(JwtGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: 'List proposals with live results (the Active / Completed tabs)',
    description:
      'You see the proposals of every property you hold shares in. Admins see all. ' +
      'Use `status=live` for the Live tab and `status=completed` for the Completed tab; `counts` gives both tab numbers.',
  })
  @ApiSuccessResponse(ProposalListDto)
  @ApiErrorResponses({ 400: 'status must be one of the following values: all, live, completed, …', 401: true, 403: true })
  list(@GetUser('id') userId: string, @GetUser('role') role: string, @Query() query: ListProposalsDto) {
    return this.governance.listProposals(userId, role, query);
  }

  @Post('proposals')
  @UseGuards(JwtGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: 'Send a proposal for a property',
    description:
      'Every proposal belongs to ONE fractional property, so the decision is on record against the asset. ' +
      'Only the property owner or an admin can create it. The voters are the verified shareholders of that property, ' +
      'each weighted by their shares at the moment the proposal is created. When the deadline passes the system ' +
      'decides approved or rejected by itself (quorum, then approval threshold).',
  })
  @ApiBody({ type: CreateProposalDto })
  @ApiSuccessResponse(ProposalViewDto, { status: 201 })
  @ApiErrorResponses({
    400: 'Governance is only available for fractional properties',
    401: true,
    403: 'Only the property owner or an admin can create a proposal for this property',
    404: 'Property not found',
  })
  async create(@GetUser('id') userId: string, @GetUser('role') role: string, @Body() dto: CreateProposalDto) {
    const result = await this.governance.createProposal(userId, role, dto);
    return result.proposal;
  }

  // Static routes live ABOVE the ":id" routes so ":id" cannot swallow them.

  @Post('proposals/finalize-expired')
  @HttpCode(200)
  @UseGuards(CronSecretGuard)
  @ApiOperation({
    summary: '[Scheduler only] Decide every proposal whose deadline has passed',
    description:
      'Call this every few minutes from your scheduler (the same one that calls rent reconciliation). ' +
      'It is optional for correctness, because every read also finalizes overdue proposals, but it makes results appear on time.',
  })
  @ApiHeader({ name: 'x-cron-secret', description: 'The CRON_SECRET (or send it as a Bearer token)', required: true })
  @ApiSuccessResponse(FinalizeResultDto)
  @ApiErrorResponses({ 401: 'Invalid cron secret' })
  finalizeExpired() {
    return this.governance.finalizeDueProposals();
  }

  @Get('proposals/:id')
  @UseGuards(JwtGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: 'One proposal: details, live results, quorum and your own voting state',
    description: 'The `my` block tells the screen whether to show the vote buttons (`can_vote`) and your current vote.',
  })
  @ApiParam({ name: 'id', description: 'Proposal UUID' })
  @ApiSuccessResponse(ProposalViewDto)
  @ApiErrorResponses({ 401: true, 403: true, 404: 'Proposal not found' })
  getOne(@GetUser('id') userId: string, @GetUser('role') role: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.governance.getProposal(userId, role, id);
  }

  @Post('proposals/:id/vote')
  @HttpCode(201)
  @UseGuards(JwtGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: 'Cast your vote, or change it before the deadline',
    description:
      'Your weight is your shares in the proposal\'s property. Calling this again with a DIFFERENT `choice` changes your vote ' +
      '(until the deadline). The same choice again changes nothing. The response includes a receipt and fresh totals.',
  })
  @ApiParam({ name: 'id', description: 'Proposal UUID' })
  @ApiBody({ type: CastVoteDto })
  @ApiSuccessResponse(CastVoteResultDto, { status: 201 })
  @ApiErrorResponses({
    400: 'Voting has closed for this proposal',
    401: true,
    403: 'You hold no shares in this property, so you have no voting power on this proposal',
    404: 'Proposal not found',
  })
  vote(
    @GetUser('id') userId: string,
    @GetUser('role') role: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CastVoteDto,
  ) {
    return this.governance.castVote(userId, role, id, dto);
  }

  @Post('proposals/:id/cancel')
  @HttpCode(200)
  @UseGuards(JwtGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: 'Cancel a proposal before its deadline (creator or admin)',
  })
  @ApiParam({ name: 'id', description: 'Proposal UUID' })
  @ApiBody({ type: CancelProposalDto, required: false })
  @ApiSuccessResponse(CancelResultDto)
  @ApiErrorResponses({
    400: 'Only proposals that are still open can be cancelled',
    401: true,
    403: 'Only the person who created this proposal, or an admin, can cancel it',
    404: 'Proposal not found',
  })
  cancel(
    @GetUser('id') userId: string,
    @GetUser('role') role: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CancelProposalDto,
  ) {
    return this.governance.cancelProposal(userId, role, id, dto ?? {});
  }

  @Get('proposals/:id/records')
  @UseGuards(JwtGuard, RolesGuard)
  @Roles('admin')
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: '[Admin] Full audit record: who voted what, and every change',
    description: 'The permanent record kept for each property decision.',
  })
  @ApiParam({ name: 'id', description: 'Proposal UUID' })
  @ApiSuccessResponse(ProposalRecordsDto)
  @ApiErrorResponses({ 401: true, 403: true, 404: 'Proposal not found' })
  records(@Param('id', ParseUUIDPipe) id: string) {
    return this.governance.getRecords(id);
  }
}