import {
  ADMIN_CANCELLABLE_STATUSES,
  InspectionStatus,
  OWNER_CANCELLABLE_STATUSES,
  OWNER_VISIBLE_REPORT_STATUSES,
} from './inspection.constants';

/** The person making the request (the JWT strategy returns the user row). */
export type Actor = { id: string; role: string };

export type InspectionRelation = {
  isAdmin: boolean;
  isOwner: boolean;
  isInspector: boolean;
};

export type InspectionAction =
  | 'assign'
  | 'reassign'
  | 'check_in'
  | 'upload_media'
  | 'delete_media'
  | 'submit'
  | 'approve'
  | 'request_revision'
  | 'cancel';

export type RelationInput = {
  inspector_id: string | null;
  property: { user_id: string; landlord_id: string | null };
};

/**
 * How the caller relates to one inspection. Everything the API allows is
 * decided from this, never from the role alone: being an `agent` does not
 * let you touch an inspection that is not assigned to you.
 */
export function relationOf(
  actor: Actor,
  inspection: RelationInput,
): InspectionRelation {
  return {
    isAdmin: actor.role === 'admin',
    isOwner:
      inspection.property.user_id === actor.id ||
      inspection.property.landlord_id === actor.id,
    isInspector: inspection.inspector_id === actor.id,
  };
}

export function hasAnyRelation(relation: InspectionRelation): boolean {
  return relation.isAdmin || relation.isOwner || relation.isInspector;
}

/** Can this caller see the summary, rating and media of the report? */
export function canSeeReport(
  relation: InspectionRelation,
  status: InspectionStatus,
): boolean {
  if (relation.isAdmin || relation.isInspector) {
    return true;
  }
  return relation.isOwner && OWNER_VISIBLE_REPORT_STATUSES.includes(status);
}

export function canDeleteMedia(
  relation: InspectionRelation,
  status: InspectionStatus,
): boolean {
  if (relation.isInspector && status === 'in_progress') {
    return true;
  }
  return (
    relation.isAdmin &&
    ['in_progress', 'submitted', 'revision_requested'].includes(status)
  );
}

export function canCancel(
  relation: InspectionRelation,
  status: InspectionStatus,
): boolean {
  if (relation.isAdmin && ADMIN_CANCELLABLE_STATUSES.includes(status)) {
    return true;
  }
  return relation.isOwner && OWNER_CANCELLABLE_STATUSES.includes(status);
}

/**
 * The buttons the frontend may show for this caller right now. Returned in
 * the API so the UI never has to re-implement these rules.
 */
export function allowedActions(
  relation: InspectionRelation,
  status: InspectionStatus,
): InspectionAction[] {
  const actions = new Set<InspectionAction>();

  if (relation.isAdmin) {
    if (status === 'requested') actions.add('assign');
    if (status === 'assigned') actions.add('reassign');
    if (status === 'submitted') {
      actions.add('approve');
      actions.add('request_revision');
    }
  }

  if (relation.isInspector) {
    if (status === 'assigned' || status === 'revision_requested') {
      actions.add('check_in');
    }
    if (status === 'in_progress') {
      actions.add('upload_media');
      actions.add('submit');
    }
  }

  if (canDeleteMedia(relation, status)) actions.add('delete_media');
  if (canCancel(relation, status)) actions.add('cancel');

  return [...actions];
}