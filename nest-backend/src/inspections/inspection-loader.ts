import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  Actor,
  hasAnyRelation,
  InspectionRelation,
  relationOf,
} from './inspection-access';
import { InspectionStatus } from './inspection.constants';

export type LoadedInspection = {
  id: string;
  status: InspectionStatus;
  inspector_id: string | null;
  property_id: string;
  property: {
    id: string;
    property_title: string;
    user_id: string;
    landlord_id: string | null;
    latitude: number | null;
    longitude: number | null;
  };
};

export const NOT_FOUND_MESSAGE = 'Inspection not found';

/**
 * Loads one inspection together with how the caller relates to it.
 *
 * Callers with no connection to the inspection (not an admin, not the
 * property owner, not the assigned inspector) get the SAME 404 as for an
 * id that does not exist, so the API never confirms that an inspection
 * exists to someone who may not know about it.
 */
export async function loadInspectionWithAccess(
  prisma: PrismaService,
  id: string,
  actor: Actor,
): Promise<{ inspection: LoadedInspection; relation: InspectionRelation }> {
  const inspection = (await prisma.inspection.findUnique({
    where: { id },
    select: {
      id: true,
      status: true,
      inspector_id: true,
      property_id: true,
      property: {
        select: {
          id: true,
          property_title: true,
          user_id: true,
          landlord_id: true,
          latitude: true,
          longitude: true,
        },
      },
    },
  })) as LoadedInspection | null;

  if (!inspection) {
    throw new NotFoundException(NOT_FOUND_MESSAGE);
  }

  const relation = relationOf(actor, inspection);

  if (!hasAnyRelation(relation)) {
    throw new NotFoundException(NOT_FOUND_MESSAGE);
  }

  return { inspection, relation };
}