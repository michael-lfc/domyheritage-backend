import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  INSPECTION_MEDIA_TYPES,
  INSPECTION_STATUSES,
  InspectionMediaType,
  InspectionStatus,
} from '../../inspection.constants';
import type { InspectionAction } from '../../inspection-access';

const ACTIONS: InspectionAction[] = [
  'assign',
  'reassign',
  'check_in',
  'upload_media',
  'delete_media',
  'submit',
  'approve',
  'request_revision',
  'cancel',
];

// ─────────────────────────────────────────────────────────
// SMALL SHARED PIECES
// ─────────────────────────────────────────────────────────

export class InspectionPropertyDto {
  @ApiProperty({ format: 'uuid', example: '3f6c1c52-7d2a-4b57-9d0e-2a4a8f6c9b11' })
  id!: string;

  @ApiProperty({ example: 'Cozy 3-Bedroom Bungalow' })
  title!: string;

  @ApiProperty({ example: '12 Lekki Close' })
  address!: string;

  @ApiProperty({ example: 'Lagos' })
  city!: string;

  @ApiProperty({ example: 'Lagos' })
  state!: string;

  @ApiProperty({ type: Number, nullable: true, example: 6.4474 })
  latitude!: number | null;

  @ApiProperty({ type: Number, nullable: true, example: 3.4736 })
  longitude!: number | null;
}

export class InspectionPersonDto {
  @ApiProperty({ format: 'uuid', example: '7c2b8f0e-91a4-4d6e-b3a5-1f0e9d8c7b66' })
  id!: string;

  @ApiProperty({ example: 'Ada' })
  first_name!: string;

  @ApiProperty({ example: 'Okafor' })
  last_name!: string;
}

// ─────────────────────────────────────────────────────────
// MEDIA
// ─────────────────────────────────────────────────────────

export class InspectionMediaDto {
  @ApiProperty({ format: 'uuid', example: 'a1b2c3d4-0000-4000-8000-00000000aa01' })
  id!: string;

  @ApiProperty({ enum: INSPECTION_MEDIA_TYPES, example: 'photo' })
  media_type!: InspectionMediaType;

  @ApiProperty({
    example: 'https://api.cloudinary.com/v1_1/demo/image/download?...',
    description:
      'Temporary link to the file. It stops working at `url_expires_at` (10 minutes). Do not store it: ask `GET /inspections/{id}/media/{mediaId}/url` for a fresh one.',
  })
  url!: string;

  @ApiProperty({ example: '2026-11-02T09:25:00.000Z' })
  url_expires_at!: string;

  @ApiProperty({ type: String, nullable: true, example: 'image/jpeg' })
  mime_type!: string | null;

  @ApiProperty({ type: Number, nullable: true, example: 2481920, description: 'Size in bytes.' })
  file_size!: number | null;

  @ApiProperty({ example: 6.4475, description: 'Where the device says it was captured.' })
  latitude!: number;

  @ApiProperty({ example: 3.4737 })
  longitude!: number;

  @ApiProperty({ type: Number, nullable: true, example: 42.5, description: 'Altitude in metres (drone media).' })
  altitude_m!: number | null;

  @ApiProperty({
    example: '2026-11-02T09:14:30.000Z',
    description: 'Capture time reported by the device (a claim, not proof).',
  })
  captured_at!: string;

  @ApiProperty({
    type: Number,
    nullable: true,
    example: 14.8,
    description: 'Distance from the property in metres, calculated by the server. `null` when the property has no coordinates.',
  })
  distance_from_property_m!: number | null;

  @ApiProperty({
    type: Boolean,
    nullable: true,
    example: true,
    description:
      'Calculated by the server. `true` = captured within the allowed distance of the property, `false` = outside it (show a warning), `null` = could not be checked.',
  })
  location_verified!: boolean | null;

  @ApiProperty({
    type: String,
    nullable: true,
    example: '2026-11-02T09:15:02.000Z',
    description: 'When Cloudinary received the file (server-verified).',
  })
  provider_uploaded_at!: string | null;

  @ApiProperty({ type: String, nullable: true, example: 'Kitchen, north wall' })
  caption!: string | null;

  @ApiProperty({ format: 'uuid', example: '7c2b8f0e-91a4-4d6e-b3a5-1f0e9d8c7b66' })
  uploaded_by!: string;

  @ApiProperty({ example: '2026-11-02T09:15:10.000Z' })
  created_at!: string;
}

export class InspectionMediaUrlDto {
  @ApiProperty({ format: 'uuid', example: 'a1b2c3d4-0000-4000-8000-00000000aa01' })
  media_id!: string;

  @ApiProperty({ example: 'https://api.cloudinary.com/v1_1/demo/image/download?...' })
  url!: string;

  @ApiProperty({ example: '2026-11-02T09:35:00.000Z' })
  url_expires_at!: string;
}

export class DeleteMediaResponseDto {
  @ApiProperty({ example: true })
  deleted!: boolean;

  @ApiProperty({ format: 'uuid', example: 'a1b2c3d4-0000-4000-8000-00000000aa01' })
  media_id!: string;
}

// ─────────────────────────────────────────────────────────
// UPLOAD SIGNATURE
// ─────────────────────────────────────────────────────────

export class UploadFieldsDto {
  @ApiProperty({ example: '123456789012345' })
  api_key!: string;

  @ApiProperty({ example: 1793611200, description: 'Unix time in seconds.' })
  timestamp!: number;

  @ApiProperty({ example: 'f3c2a1...e9' })
  signature!: string;

  @ApiProperty({
    example: 'domyheritage/inspections/b1f0a2c4-0000-4000-8000-000000000001/5d1e6c0a-3b2f-4f1e-9a77-0c2d4e6f8a10',
  })
  public_id!: string;

  @ApiProperty({ example: 'authenticated', description: 'Keeps the file private.' })
  type!: string;

  @ApiProperty({ example: 'jpg,jpeg,png,webp' })
  allowed_formats!: string;

  @ApiProperty({
    example: 'false',
    description:
      'Always the text "false". Send it as a form field like the others. It stops this pass from replacing a file that is already stored.',
  })
  overwrite!: string;
}

export class UploadSignatureResponseDto {
  @ApiProperty({
    example: 'https://api.cloudinary.com/v1_1/demo/image/upload',
    description: 'POST the file to this URL as multipart/form-data.',
  })
  upload_url!: string;

  @ApiProperty({
    type: UploadFieldsDto,
    description:
      'Send EXACTLY these as form fields together with the `file` field. Add no other fields: any extra or changed field makes the signature fail.',
  })
  fields!: UploadFieldsDto;

  @ApiProperty({ enum: ['image', 'video'], example: 'image' })
  resource_type!: 'image' | 'video';

  @ApiProperty({
    type: [String],
    example: ['jpg', 'jpeg', 'png', 'webp'],
    description: 'File formats accepted for this media type.',
  })
  allowed_formats!: string[];

  @ApiProperty({
    example: 15728640,
    description: 'Largest file in bytes. Check this in the app before uploading; bigger files are rejected when you register them.',
  })
  max_file_bytes!: number;

  @ApiProperty({ example: '2026-11-02T10:10:00.000Z', description: 'Upload before this time, then call register.' })
  expires_at!: string;
}

// ─────────────────────────────────────────────────────────
// HISTORY
// ─────────────────────────────────────────────────────────

export class InspectionHistoryDto {
  @ApiProperty({ format: 'uuid', example: 'e5f6a7b8-0000-4000-8000-00000000bb01' })
  id!: string;

  @ApiProperty({ enum: INSPECTION_STATUSES, nullable: true, example: 'assigned' })
  from_status!: InspectionStatus | null;

  @ApiProperty({ enum: INSPECTION_STATUSES, example: 'in_progress' })
  to_status!: InspectionStatus;

  @ApiProperty({ format: 'uuid', example: '7c2b8f0e-91a4-4d6e-b3a5-1f0e9d8c7b66' })
  changed_by!: string;

  @ApiProperty({ type: String, nullable: true, example: 'Checked in on site' })
  note!: string | null;

  @ApiProperty({ example: '2026-11-02T09:01:00.000Z' })
  created_at!: string;
}

// ─────────────────────────────────────────────────────────
// LIST ITEM AND FULL REPORT
// ─────────────────────────────────────────────────────────

export class InspectionListItemDto {
  @ApiProperty({ format: 'uuid', example: 'b1f0a2c4-0000-4000-8000-000000000001' })
  id!: string;

  @ApiProperty({ enum: INSPECTION_STATUSES, example: 'assigned' })
  status!: InspectionStatus;

  @ApiProperty({ type: InspectionPropertyDto })
  property!: InspectionPropertyDto;

  @ApiProperty({ type: InspectionPersonDto, nullable: true, description: '`null` until an inspector is assigned.' })
  inspector!: InspectionPersonDto | null;

  @ApiProperty({ type: String, nullable: true, example: '2026-11-02T09:00:00.000Z' })
  scheduled_for!: string | null;

  @ApiProperty({
    type: Number,
    nullable: true,
    example: 12,
    description: 'Number of media files. `null` when you are not allowed to see the report yet.',
  })
  media_count!: number | null;

  @ApiProperty({ type: Number, nullable: true, example: 4, description: 'Condition rating 1-5, or `null`.' })
  condition_rating!: number | null;

  @ApiProperty({ example: 0 })
  revision_count!: number;

  @ApiProperty({ example: '2026-10-30T12:00:00.000Z' })
  created_at!: string;

  @ApiProperty({ example: '2026-11-02T09:01:00.000Z' })
  updated_at!: string;
}

export class PaginationMetaDto {
  @ApiProperty({ example: 1 })
  page!: number;

  @ApiProperty({ example: 20 })
  limit!: number;

  @ApiProperty({ example: 57 })
  total!: number;

  @ApiProperty({ example: 3 })
  total_pages!: number;
}

export class InspectionListResponseDto {
  @ApiProperty({ type: [InspectionListItemDto] })
  items!: InspectionListItemDto[];

  @ApiProperty({ type: PaginationMetaDto })
  meta!: PaginationMetaDto;
}

export class InspectionReportDto {
  @ApiProperty({ format: 'uuid', example: 'b1f0a2c4-0000-4000-8000-000000000001' })
  id!: string;

  @ApiProperty({ enum: INSPECTION_STATUSES, example: 'submitted' })
  status!: InspectionStatus;

  @ApiProperty({
    enum: ['admin', 'owner', 'inspector'],
    isArray: true,
    example: ['owner'],
    description: 'How you relate to this inspection. You can be more than one.',
  })
  viewer_roles!: Array<'admin' | 'owner' | 'inspector'>;

  @ApiProperty({
    enum: ACTIONS,
    isArray: true,
    example: ['cancel'],
    description:
      'What you can do right now. Use it to show or hide buttons; the server enforces it too.',
  })
  allowed_actions!: InspectionAction[];

  @ApiProperty({
    example: true,
    description:
      'false = the summary, rating and media are hidden from you for now (owners see them only after the report is submitted).',
  })
  report_visible!: boolean;

  @ApiProperty({ type: InspectionPropertyDto })
  property!: InspectionPropertyDto;

  @ApiProperty({ type: InspectionPersonDto, nullable: true })
  requested_by!: InspectionPersonDto | null;

  @ApiProperty({ type: InspectionPersonDto, nullable: true })
  inspector!: InspectionPersonDto | null;

  @ApiProperty({ type: String, nullable: true, example: '2026-11-02T09:00:00.000Z' })
  scheduled_for!: string | null;

  @ApiProperty({ type: String, nullable: true, example: 'Gate code is 4521.' })
  request_notes!: string | null;

  // check-in
  @ApiProperty({ type: String, nullable: true, example: '2026-11-02T09:01:00.000Z' })
  checked_in_at!: string | null;

  @ApiProperty({ type: Number, nullable: true, example: 6.4474 })
  check_in_latitude!: number | null;

  @ApiProperty({ type: Number, nullable: true, example: 3.4736 })
  check_in_longitude!: number | null;

  @ApiProperty({ type: Number, nullable: true, example: 8.2, description: 'Metres from the property, calculated by the server.' })
  check_in_distance_m!: number | null;

  @ApiProperty({
    type: Boolean,
    nullable: true,
    example: true,
    description: '`true` = checked in on site, `false` = too far away, `null` = could not be checked.',
  })
  check_in_location_ok!: boolean | null;

  // report
  @ApiProperty({
    type: String,
    nullable: true,
    example: 'Two-storey duplex in good structural condition...',
    description: '`null` until submitted, or while hidden (see `report_visible`).',
  })
  summary!: string | null;

  @ApiProperty({ type: Number, nullable: true, example: 4 })
  condition_rating!: number | null;

  @ApiProperty({ type: String, nullable: true, example: '2026-11-02T10:00:00.000Z' })
  started_at!: string | null;

  @ApiProperty({ type: String, nullable: true, example: '2026-11-02T11:30:00.000Z' })
  submitted_at!: string | null;

  // review
  @ApiProperty({ type: String, nullable: true, example: '2026-11-03T08:00:00.000Z' })
  reviewed_at!: string | null;

  @ApiProperty({ type: String, nullable: true, example: 'Approved. Thank you.' })
  review_note!: string | null;

  @ApiProperty({ example: 1, description: 'How many times the report was sent back for changes.' })
  revision_count!: number;

  @ApiProperty({ type: [InspectionMediaDto], description: 'Empty when the report is hidden from you.' })
  media!: InspectionMediaDto[];

  @ApiProperty({ type: [InspectionHistoryDto], description: 'Every status change, oldest first.' })
  history!: InspectionHistoryDto[];

  @ApiProperty({ example: '2026-10-30T12:00:00.000Z' })
  created_at!: string;

  @ApiProperty({ example: '2026-11-03T08:00:00.000Z' })
  updated_at!: string;
}

// ─────────────────────────────────────────────────────────
// ERRORS (documentation only)
// ─────────────────────────────────────────────────────────

export class InspectionErrorResponseDto {
  @ApiProperty({ example: false })
  success!: false;

  @ApiProperty({ example: 409 })
  statusCode!: number;

  @ApiProperty({
    oneOf: [
      { type: 'string', example: 'An inspection cannot move from "submitted" to "in_progress"' },
      { type: 'array', items: { type: 'string' }, example: ['condition_rating must not be greater than 5'] },
    ],
    description: 'A sentence, or a list of sentences for validation errors (400).',
  })
  message!: string | string[];

  @ApiProperty({ example: '2026-11-02T09:15:30.123Z' })
  timestamp!: string;

  @ApiProperty({ example: '/api/v1/inspections/b1f0a2c4-0000-4000-8000-000000000001/submit' })
  path!: string;
}