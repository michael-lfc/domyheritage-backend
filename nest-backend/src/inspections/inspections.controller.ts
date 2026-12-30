import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { JwtGuard } from '../common/guards/jwt.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { GetUser } from '../common/decorators/get-user.decorator';
import { ApiSuccessResponse } from '../common/decorators/api-success-response.decorator';
import { InspectionsService } from './inspections.service';
import { InspectionMediaService } from './inspection-media.service';
import { Actor } from './inspection-access';
import { CreateInspectionDto } from './dto/create-inspection.dto';
import { AssignInspectorDto } from './dto/assign-inspector.dto';
import { CheckInDto } from './dto/check-in.dto';
import { SubmitInspectionDto } from './dto/submit-inspection.dto';
import { ReviewInspectionDto } from './dto/review-inspection.dto';
import { CancelInspectionDto } from './dto/cancel-inspection.dto';
import { ListInspectionsQueryDto } from './dto/list-inspections-query.dto';
import { UploadSignatureDto } from './dto/upload-signature.dto';
import { RegisterMediaDto } from './dto/register-media.dto';
import {
  DeleteMediaResponseDto,
  InspectionErrorResponseDto,
  InspectionListResponseDto,
  InspectionMediaDto,
  InspectionMediaUrlDto,
  InspectionReportDto,
  UploadSignatureResponseDto,
} from './dto/responses/inspection-responses.dto';

const INSPECTION_ID = {
  name: 'id',
  format: 'uuid',
  example: 'b1f0a2c4-0000-4000-8000-000000000001',
  description: 'Inspection id.',
};

const MEDIA_ID = {
  name: 'mediaId',
  format: 'uuid',
  example: 'a1b2c3d4-0000-4000-8000-00000000aa01',
  description: 'Media id.',
};

/** Reusable error documentation, so every endpoint lists what it can return. */
const err = (status: number, description: string) =>
  ApiResponse({ status, description, type: InspectionErrorResponseDto });

const E401 = err(401, 'Missing, invalid or expired access token.');
const E403 = err(403, 'You are connected to this inspection but not allowed to do this.');
const E404 = err(
  404,
  'No such inspection, or you have no connection to it. (The API answers the same for both, so it never confirms that someone else\'s inspection exists.)',
);
const E409 = err(
  409,
  'The inspection is not in a status that allows this, or someone else changed it a moment ago. Reload it and try again.',
);

/**
 * Virtual property inspections.
 *
 * Lifecycle:
 *   requested -> assigned -> in_progress -> submitted -> approved
 *                                 ^              |
 *                                 +-- revision_requested
 *
 * Every endpoint needs a bearer token. Who may do what is decided on the
 * server and returned in `allowed_actions`, so the frontend only needs to
 * show the buttons listed there.
 */
@ApiTags('Inspections')
@ApiBearerAuth('access-token')
@UseGuards(JwtGuard)
@Controller('inspections')
export class InspectionsController {
  constructor(
    private readonly inspections: InspectionsService,
    private readonly media: InspectionMediaService,
  ) {}

  // ── REQUEST ─────────────────────────────────────────────────
  @Post()
  @ApiOperation({
    summary: 'Request an inspection for a property',
    description: [
      'Creates an inspection in status `requested`. An admin then assigns an inspector.',
      '',
      '**Who:** the property owner or landlord, or an admin.',
      '**Rule:** a property can have only one open inspection at a time (`requested`, `assigned`, `in_progress`, `submitted` or `revision_requested`).',
    ].join('\n'),
  })
  @ApiBody({
    type: CreateInspectionDto,
    examples: {
      basic: {
        summary: 'Request with a preferred time',
        value: {
          property_id: '3f6c1c52-7d2a-4b57-9d0e-2a4a8f6c9b11',
          scheduled_for: '2026-11-02T09:00:00Z',
          notes: 'Gate code is 4521. Please call the caretaker on arrival.',
        },
      },
      minimal: {
        summary: 'Only the property',
        value: { property_id: '3f6c1c52-7d2a-4b57-9d0e-2a4a8f6c9b11' },
      },
    },
  })
  @ApiSuccessResponse(InspectionReportDto, {
    status: 201,
    description: 'The new inspection (status `requested`).',
  })
  @ApiResponse({
    status: 400,
    type: InspectionErrorResponseDto,
    description: 'Invalid body: `property_id` is not a UUID, or `scheduled_for` is not a date or is in the past. `message` is a list of reasons.',
  })
  @E401
  @E403
  @ApiResponse({ status: 404, type: InspectionErrorResponseDto, description: 'The property does not exist.' })
  @ApiResponse({ status: 409, type: InspectionErrorResponseDto, description: 'The property already has an open inspection.' })
  create(@GetUser() user: Actor, @Body() dto: CreateInspectionDto) {
    return this.inspections.create(user, dto);
  }

  // ── LIST ────────────────────────────────────────────────────
  @Get()
  @ApiOperation({
    summary: 'List inspections',
    description: [
      'Admins see every inspection. Everyone else sees only the inspections of their own properties and the ones assigned to them.',
      '',
      'Filter with `status`, `property_id`, `inspector_id`, `scheduled_from` and `scheduled_to`. Sort with `sort_by` and `order`. Page with `page` and `limit` (max 100).',
      '',
      '`media_count` and `condition_rating` are `null` for owners until the report is submitted.',
    ].join('\n'),
  })
  @ApiSuccessResponse(InspectionListResponseDto, {
    status: 200,
    description: 'A page of inspections and paging details.',
  })
  @ApiResponse({ status: 400, type: InspectionErrorResponseDto, description: 'Invalid query: bad status, non-UUID id, bad date, `limit` above 100, and so on.' })
  @E401
  list(@GetUser() user: Actor, @Query() query: ListInspectionsQueryDto) {
    return this.inspections.list(user, query);
  }

  // ── READ ONE ────────────────────────────────────────────────
  @Get(':id')
  @ApiOperation({
    summary: 'Get an inspection report',
    description: [
      'The full report: property, people, check-in, summary, rating, media (with temporary links) and the status history.',
      '',
      '**Use `allowed_actions`** to decide which buttons to show, and `report_visible` to know whether the report content is hidden from you (owners see it only after submission).',
      '',
      'Media links expire after 10 minutes. Request a fresh one with `GET /inspections/{id}/media/{mediaId}/url`.',
    ].join('\n'),
  })
  @ApiParam(INSPECTION_ID)
  @ApiSuccessResponse(InspectionReportDto, { status: 200, description: 'The inspection report.' })
  @ApiResponse({ status: 400, type: InspectionErrorResponseDto, description: '`id` is not a UUID.' })
  @E401
  @E404
  getOne(@GetUser() user: Actor, @Param('id', new ParseUUIDPipe()) id: string) {
    return this.inspections.getReport(user, id);
  }

  // ── ASSIGN ──────────────────────────────────────────────────
  @Patch(':id/assign')
  @UseGuards(RolesGuard)
  @Roles('admin')
  @ApiOperation({
    summary: 'Assign (or reassign) an inspector',
    description: [
      '**Who:** admin only.',
      '**From:** `requested` (assign) or `assigned` (reassign). Once the inspector has checked in, reassigning is no longer allowed; cancel and request again instead.',
      '**To:** `assigned`.',
      '',
      'The inspector must be an active user with the role `agent` or `admin`.',
    ].join('\n'),
  })
  @ApiParam(INSPECTION_ID)
  @ApiBody({
    type: AssignInspectorDto,
    examples: {
      assign: {
        summary: 'Assign and set a time',
        value: {
          inspector_id: '7c2b8f0e-91a4-4d6e-b3a5-1f0e9d8c7b66',
          scheduled_for: '2026-11-02T09:00:00Z',
        },
      },
    },
  })
  @ApiSuccessResponse(InspectionReportDto, { status: 200, description: 'The inspection, now `assigned`.' })
  @ApiResponse({ status: 400, type: InspectionErrorResponseDto, description: 'Invalid body or `scheduled_for` in the past.' })
  @E401
  @E403
  @E404
  @E409
  @ApiResponse({ status: 422, type: InspectionErrorResponseDto, description: 'The chosen user is not an `agent` or `admin`, or is not active.' })
  assign(
    @GetUser() user: Actor,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: AssignInspectorDto,
  ) {
    return this.inspections.assign(user, id, dto);
  }

  // ── CHECK IN ────────────────────────────────────────────────
  @Post(':id/check-in')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Check in on site (start the inspection)',
    description: [
      '**Who:** the assigned inspector only.',
      '**From:** `assigned`, or `revision_requested` (to resume after changes were asked for).',
      '**To:** `in_progress`.',
      '',
      'Send the phone\'s current GPS position. The server calculates the distance to the property and sets `check_in_location_ok`. Checking in from far away is still allowed but is flagged (`false`).',
    ].join('\n'),
  })
  @ApiParam(INSPECTION_ID)
  @ApiBody({
    type: CheckInDto,
    examples: { onSite: { summary: 'At the property', value: { latitude: 6.4474, longitude: 3.4736 } } },
  })
  @ApiSuccessResponse(InspectionReportDto, { status: 200, description: 'The inspection, now `in_progress`.' })
  @ApiResponse({ status: 400, type: InspectionErrorResponseDto, description: 'Coordinates missing or out of range.' })
  @E401
  @E403
  @E404
  @E409
  checkIn(
    @GetUser() user: Actor,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: CheckInDto,
  ) {
    return this.inspections.checkIn(user, id, dto);
  }

  // ── MEDIA: SIGNATURE ────────────────────────────────────────
  @Post(':id/media/upload-signature')
  @HttpCode(200)
  @Throttle({ short: { limit: 5, ttl: 1000 }, long: { limit: 60, ttl: 60000 } })
  @ApiOperation({
    summary: 'Step 1 of an upload: get a signed pass for Cloudinary',
    description: [
      'Photos, drone files and 360° images are too big to send through this API, so the app uploads them **directly to Cloudinary** with a pass from this endpoint.',
      '',
      '**The 3 steps**',
      '1. Call this endpoint with the `media_type`.',
      '2. `POST` the file to `upload_url` as `multipart/form-data`, sending every entry of `fields` plus the file in a field called `file`. Add nothing else.',
      '3. Cloudinary answers with a `public_id`. Send it to `POST /inspections/{id}/media` together with the GPS position and capture time.',
      '',
      '**Who:** the assigned inspector, while the inspection is `in_progress`.',
      '**Good to know:** each call makes a new single-use file name. The pass is valid for 55 minutes. Check `max_file_bytes` in the app before uploading.',
    ].join('\n'),
  })
  @ApiParam(INSPECTION_ID)
  @ApiBody({
    type: UploadSignatureDto,
    examples: {
      photo: { summary: 'A photo', value: { media_type: 'photo' } },
      video: { summary: 'A drone video', value: { media_type: 'drone_video' } },
    },
  })
  @ApiSuccessResponse(UploadSignatureResponseDto, { status: 200, description: 'Where and how to upload.' })
  @ApiResponse({ status: 400, type: InspectionErrorResponseDto, description: '`media_type` is not one of photo, drone_photo, drone_video, photo_360.' })
  @E401
  @E403
  @E404
  @ApiResponse({ status: 409, type: InspectionErrorResponseDto, description: 'The inspection is not `in_progress`.' })
  @ApiResponse({ status: 422, type: InspectionErrorResponseDto, description: 'The inspection already has the maximum number of media files (100).' })
  uploadSignature(
    @GetUser() user: Actor,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UploadSignatureDto,
  ) {
    return this.media.createUploadSignature(user, id, dto);
  }

  // ── MEDIA: REGISTER ─────────────────────────────────────────
  @Post(':id/media')
  @ApiOperation({
    summary: 'Step 3 of an upload: register the uploaded file',
    description: [
      'Tells the backend that a file reached Cloudinary. The server then asks Cloudinary about the file and **rejects it** if it is not in this inspection\'s folder, is not private, has a wrong format, or is too big (the file is then deleted).',
      '',
      'The server also measures how far the capture position is from the property and returns `distance_from_property_m` and `location_verified`. Media taken far away is saved but flagged `false`.',
      '',
      '`captured_at` comes from the device, so it is stored as a claim. `provider_uploaded_at` is the trustworthy time.',
      '',
      '**Who:** the assigned inspector, while `in_progress`.',
    ].join('\n'),
  })
  @ApiParam(INSPECTION_ID)
  @ApiBody({
    type: RegisterMediaDto,
    examples: {
      photo: {
        summary: 'A photo',
        value: {
          public_id: 'domyheritage/inspections/b1f0a2c4-0000-4000-8000-000000000001/5d1e6c0a-3b2f-4f1e-9a77-0c2d4e6f8a10',
          media_type: 'photo',
          latitude: 6.4475,
          longitude: 3.4737,
          captured_at: '2026-11-02T09:14:30Z',
          caption: 'Kitchen, north wall: water stain near the window',
        },
      },
      drone: {
        summary: 'A drone video with altitude',
        value: {
          public_id: 'domyheritage/inspections/b1f0a2c4-0000-4000-8000-000000000001/9b7e1f20-aaaa-4bbb-8ccc-0d1e2f3a4b5c',
          media_type: 'drone_video',
          latitude: 6.4474,
          longitude: 3.4736,
          altitude_m: 42.5,
          captured_at: '2026-11-02T09:40:00Z',
        },
      },
    },
  })
  @ApiSuccessResponse(InspectionMediaDto, { status: 201, description: 'The saved media item.' })
  @ApiResponse({
    status: 400,
    type: InspectionErrorResponseDto,
    description:
      'Bad body; the upload is not in this inspection\'s folder; Cloudinary has no such file yet; wrong format or too big; `captured_at` in the future or older than 30 days.',
  })
  @E401
  @E403
  @E404
  @ApiResponse({ status: 409, type: InspectionErrorResponseDto, description: 'This upload was already registered, or the inspection is not `in_progress`.' })
  @ApiResponse({ status: 422, type: InspectionErrorResponseDto, description: 'The inspection already has the maximum number of media files (100).' })
  registerMedia(
    @GetUser() user: Actor,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: RegisterMediaDto,
  ) {
    return this.media.register(user, id, dto);
  }

  // ── MEDIA: FRESH LINK ───────────────────────────────────────
  @Get(':id/media/:mediaId/url')
  @ApiOperation({
    summary: 'Get a fresh temporary link for one media file',
    description:
      'Links in the report expire after 10 minutes. Call this to get a new one. Same visibility rules as the report: owners get a link only after the report is submitted.',
  })
  @ApiParam(INSPECTION_ID)
  @ApiParam(MEDIA_ID)
  @ApiSuccessResponse(InspectionMediaUrlDto, { status: 200, description: 'A new temporary link.' })
  @ApiResponse({ status: 400, type: InspectionErrorResponseDto, description: 'An id is not a UUID.' })
  @E401
  @ApiResponse({ status: 403, type: InspectionErrorResponseDto, description: 'The report is not available to you yet.' })
  @ApiResponse({ status: 404, type: InspectionErrorResponseDto, description: 'No such inspection or media, or no connection to it.' })
  mediaUrl(
    @GetUser() user: Actor,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('mediaId', new ParseUUIDPipe()) mediaId: string,
  ) {
    return this.media.getMediaUrl(user, id, mediaId);
  }

  // ── MEDIA: DELETE ───────────────────────────────────────────
  @Delete(':id/media/:mediaId')
  @ApiOperation({
    summary: 'Delete a media file',
    description: [
      '**Who:** the assigned inspector while `in_progress`, or an admin while `in_progress`, `submitted` or `revision_requested`.',
      'Each deletion adds a note to the inspection history.',
    ].join('\n'),
  })
  @ApiParam(INSPECTION_ID)
  @ApiParam(MEDIA_ID)
  @ApiSuccessResponse(DeleteMediaResponseDto, { status: 200, description: 'The file was deleted.' })
  @ApiResponse({ status: 400, type: InspectionErrorResponseDto, description: 'An id is not a UUID.' })
  @E401
  @E403
  @ApiResponse({ status: 404, type: InspectionErrorResponseDto, description: 'No such inspection or media, or no connection to it.' })
  deleteMedia(
    @GetUser() user: Actor,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('mediaId', new ParseUUIDPipe()) mediaId: string,
  ) {
    return this.media.deleteMedia(user, id, mediaId);
  }

  // ── SUBMIT ──────────────────────────────────────────────────
  @Post(':id/submit')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Submit the report',
    description: [
      '**Who:** the assigned inspector only.',
      '**From:** `in_progress`. **To:** `submitted`.',
      '**Needs:** a summary, a condition rating from 1 to 5, and at least one uploaded photo or video.',
      '',
      'After this the property owner can see the report. If an admin asks for changes, the inspector checks in again and re-submits (as many times as needed).',
    ].join('\n'),
  })
  @ApiParam(INSPECTION_ID)
  @ApiBody({
    type: SubmitInspectionDto,
    examples: {
      report: {
        summary: 'A finished report',
        value: {
          summary: 'Two-storey duplex in good structural condition. Minor damp on the kitchen north wall. Roof and plumbing are in order.',
          condition_rating: 4,
        },
      },
    },
  })
  @ApiSuccessResponse(InspectionReportDto, { status: 200, description: 'The inspection, now `submitted`.' })
  @ApiResponse({ status: 400, type: InspectionErrorResponseDto, description: 'Summary shorter than 20 characters, or rating not an integer from 1 to 5.' })
  @E401
  @E403
  @E404
  @E409
  @ApiResponse({ status: 422, type: InspectionErrorResponseDto, description: 'No media uploaded yet.' })
  submit(
    @GetUser() user: Actor,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: SubmitInspectionDto,
  ) {
    return this.inspections.submit(user, id, dto);
  }

  // ── REVIEW ──────────────────────────────────────────────────
  @Post(':id/review')
  @UseGuards(RolesGuard)
  @Roles('admin')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Approve a report or ask for changes',
    description: [
      '**Who:** admin only.',
      '**From:** `submitted`.',
      '- `approve` moves it to `approved` (final).',
      '- `request_revision` moves it to `revision_requested` and needs a `note`. The inspector then checks in again.',
    ].join('\n'),
  })
  @ApiParam(INSPECTION_ID)
  @ApiBody({
    type: ReviewInspectionDto,
    examples: {
      approve: { summary: 'Approve', value: { decision: 'approve', note: 'Approved. Thank you.' } },
      revision: {
        summary: 'Ask for changes',
        value: { decision: 'request_revision', note: 'Please add photos of the roof and the back fence.' },
      },
    },
  })
  @ApiSuccessResponse(InspectionReportDto, { status: 200, description: 'The inspection, now `approved` or `revision_requested`.' })
  @ApiResponse({ status: 400, type: InspectionErrorResponseDto, description: '`decision` is not valid, or `request_revision` was sent without a note of at least 5 characters.' })
  @E401
  @E403
  @E404
  @E409
  review(
    @GetUser() user: Actor,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: ReviewInspectionDto,
  ) {
    return this.inspections.review(user, id, dto);
  }

  // ── CANCEL ──────────────────────────────────────────────────
  @Post(':id/cancel')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Cancel an inspection',
    description: [
      '**Admin:** from `requested`, `assigned`, `in_progress` or `revision_requested`.',
      '**Property owner:** only from `requested` or `assigned` (before any work starts).',
      '',
      'A `submitted` or `approved` inspection cannot be cancelled. An admin sends a submitted report back for revision instead.',
    ].join('\n'),
  })
  @ApiParam(INSPECTION_ID)
  @ApiBody({
    type: CancelInspectionDto,
    examples: { cancel: { summary: 'Cancel with a reason', value: { reason: 'Property was sold before the inspection date.' } } },
  })
  @ApiSuccessResponse(InspectionReportDto, { status: 200, description: 'The inspection, now `cancelled`.' })
  @ApiResponse({ status: 400, type: InspectionErrorResponseDto, description: '`reason` is shorter than 3 characters.' })
  @E401
  @E403
  @E404
  @E409
  cancel(
    @GetUser() user: Actor,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: CancelInspectionDto,
  ) {
    return this.inspections.cancel(user, id, dto);
  }
}