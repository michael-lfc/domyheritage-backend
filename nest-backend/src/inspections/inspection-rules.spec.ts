import {
  allowedActions,
  canCancel,
  canDeleteMedia,
  canSeeReport,
  hasAnyRelation,
  relationOf,
} from './inspection-access';
import {
  ACTIVE_STATUSES,
  ALLOWED_TRANSITIONS,
  canTransition,
  INSPECTION_STATUSES,
  inspectionFolder,
  InspectionStatus,
  MEDIA_RULES,
} from './inspection.constants';

const property = { user_id: 'owner-1', landlord_id: 'landlord-1' };

const admin = { isAdmin: true, isOwner: false, isInspector: false };
const owner = { isAdmin: false, isOwner: true, isInspector: false };
const inspector = { isAdmin: false, isOwner: false, isInspector: true };
const nobody = { isAdmin: false, isOwner: false, isInspector: false };

describe('status transitions', () => {
  it('allows exactly the documented moves', () => {
    expect(ALLOWED_TRANSITIONS).toEqual({
      requested: ['assigned', 'cancelled'],
      assigned: ['assigned', 'in_progress', 'cancelled'],
      in_progress: ['submitted', 'cancelled'],
      submitted: ['approved', 'revision_requested'],
      revision_requested: ['in_progress', 'cancelled'],
      approved: [],
      cancelled: [],
    });
  });

  it('treats approved and cancelled as final', () => {
    for (const to of INSPECTION_STATUSES) {
      expect(canTransition('approved', to)).toBe(false);
      expect(canTransition('cancelled', to)).toBe(false);
    }
  });

  it.each<[InspectionStatus, InspectionStatus]>([
    ['requested', 'in_progress'],
    ['requested', 'submitted'],
    ['requested', 'approved'],
    ['assigned', 'submitted'],
    ['in_progress', 'approved'],
    ['in_progress', 'revision_requested'],
    ['submitted', 'cancelled'],
    ['submitted', 'in_progress'],
    ['revision_requested', 'approved'],
  ])('refuses %s -> %s', (from, to) => {
    expect(canTransition(from, to)).toBe(false);
  });

  it('only a requested or assigned inspection can be (re)assigned', () => {
    expect(INSPECTION_STATUSES.filter((s) => canTransition(s, 'assigned'))).toEqual([
      'requested',
      'assigned',
    ]);
  });

  it('keeps every open status in the "one open inspection per property" list', () => {
    expect(ACTIVE_STATUSES).toEqual([
      'requested',
      'assigned',
      'in_progress',
      'submitted',
      'revision_requested',
    ]);
  });
});

describe('relationOf', () => {
  it('recognises an admin by role', () => {
    const relation = relationOf(
      { id: 'a', role: 'admin' },
      { inspector_id: null, property },
    );
    expect(relation.isAdmin).toBe(true);
  });

  it('recognises the property owner and the landlord', () => {
    const input = { inspector_id: null, property };
    expect(relationOf({ id: 'owner-1', role: 'user' }, input).isOwner).toBe(true);
    expect(relationOf({ id: 'landlord-1', role: 'landlord' }, input).isOwner).toBe(true);
  });

  it('makes an agent an inspector ONLY for their own assignment', () => {
    const assigned = { inspector_id: 'agent-1', property };
    expect(relationOf({ id: 'agent-1', role: 'agent' }, assigned).isInspector).toBe(true);
    expect(relationOf({ id: 'agent-2', role: 'agent' }, assigned).isInspector).toBe(false);
  });

  it('gives a stranger no relation at all', () => {
    const relation = relationOf(
      { id: 'x', role: 'user' },
      { inspector_id: 'agent-1', property },
    );
    expect(hasAnyRelation(relation)).toBe(false);
  });
});

describe('canSeeReport', () => {
  it('always shows the report to admins and the inspector', () => {
    for (const status of INSPECTION_STATUSES) {
      expect(canSeeReport(admin, status)).toBe(true);
      expect(canSeeReport(inspector, status)).toBe(true);
    }
  });

  it('shows owners the report only once submitted or approved', () => {
    const visible = INSPECTION_STATUSES.filter((s) => canSeeReport(owner, s));
    expect(visible).toEqual(['submitted', 'approved']);
  });

  it('never shows it to a stranger', () => {
    for (const status of INSPECTION_STATUSES) {
      expect(canSeeReport(nobody, status)).toBe(false);
    }
  });
});

describe('canCancel', () => {
  it('lets an owner cancel only before work starts', () => {
    const cancellable = INSPECTION_STATUSES.filter((s) => canCancel(owner, s));
    expect(cancellable).toEqual(['requested', 'assigned']);
  });

  it('lets an admin cancel until the report is submitted', () => {
    const cancellable = INSPECTION_STATUSES.filter((s) => canCancel(admin, s));
    expect(cancellable).toEqual([
      'requested',
      'assigned',
      'in_progress',
      'revision_requested',
    ]);
  });

  it('never lets the inspector cancel', () => {
    for (const status of INSPECTION_STATUSES) {
      expect(canCancel(inspector, status)).toBe(false);
    }
  });
});

describe('canDeleteMedia', () => {
  it('lets the inspector delete only while in progress', () => {
    expect(INSPECTION_STATUSES.filter((s) => canDeleteMedia(inspector, s))).toEqual([
      'in_progress',
    ]);
  });

  it('lets an admin delete while in progress, submitted or in revision', () => {
    expect(INSPECTION_STATUSES.filter((s) => canDeleteMedia(admin, s))).toEqual([
      'in_progress',
      'submitted',
      'revision_requested',
    ]);
  });

  it('never lets an owner delete', () => {
    for (const status of INSPECTION_STATUSES) {
      expect(canDeleteMedia(owner, status)).toBe(false);
    }
  });
});

describe('allowedActions', () => {
  it('shows the admin assign, then reassign, then review', () => {
    expect(allowedActions(admin, 'requested')).toEqual(['assign', 'cancel']);
    expect(allowedActions(admin, 'assigned')).toEqual(['reassign', 'cancel']);
    expect(allowedActions(admin, 'submitted')).toEqual([
      'approve',
      'request_revision',
      'delete_media',
    ]);
  });

  it('guides the inspector through the job', () => {
    expect(allowedActions(inspector, 'requested')).toEqual([]);
    expect(allowedActions(inspector, 'assigned')).toEqual(['check_in']);
    expect(allowedActions(inspector, 'in_progress')).toEqual([
      'upload_media',
      'submit',
      'delete_media',
    ]);
    expect(allowedActions(inspector, 'revision_requested')).toEqual(['check_in']);
    expect(allowedActions(inspector, 'approved')).toEqual([]);
  });

  it('gives an owner only cancel, and only early', () => {
    expect(allowedActions(owner, 'requested')).toEqual(['cancel']);
    expect(allowedActions(owner, 'assigned')).toEqual(['cancel']);
    expect(allowedActions(owner, 'in_progress')).toEqual([]);
    expect(allowedActions(owner, 'submitted')).toEqual([]);
  });

  it('gives a stranger nothing', () => {
    for (const status of INSPECTION_STATUSES) {
      expect(allowedActions(nobody, status)).toEqual([]);
    }
  });

  it('combines actions for an admin who is also the inspector', () => {
    const both = { isAdmin: true, isOwner: false, isInspector: true };
    expect(allowedActions(both, 'assigned')).toEqual(['reassign', 'check_in', 'cancel']);
  });
});

describe('media rules', () => {
  it('puts videos on the video endpoint and everything else on image', () => {
    expect(MEDIA_RULES.drone_video.resource_type).toBe('video');
    expect(MEDIA_RULES.photo.resource_type).toBe('image');
    expect(MEDIA_RULES.drone_photo.resource_type).toBe('image');
    expect(MEDIA_RULES.photo_360.resource_type).toBe('image');
  });

  it('allows the biggest files for 360 photos and video', () => {
    expect(MEDIA_RULES.photo_360.max_bytes).toBeGreaterThan(MEDIA_RULES.photo.max_bytes);
    expect(MEDIA_RULES.drone_video.max_bytes).toBeGreaterThan(MEDIA_RULES.photo_360.max_bytes);
  });

  it('builds a folder that contains the inspection id', () => {
    expect(inspectionFolder('abc')).toBe('domyheritage/inspections/abc');
  });
});