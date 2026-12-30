import { VaultDocumentType } from './dto/document-type.enum';

/**
 * The two kinds of document in the vault.
 *
 *  PROPERTY     Documents that establish or support the legal ownership or status
 *               of a property or land (title deed, C of O, survey plan, ...).
 *  PARTICIPANT  Documents about a person's part in a property transaction
 *               (proof of payment, proof of funds, ID, signed agreement, ...).
 */
export enum DocumentCategory {
  PROPERTY = 'property',
  PARTICIPANT = 'participant',
}

/**
 * Every document type must be listed here. The Record type makes the compiler
 * refuse to build if a new VaultDocumentType is added without choosing its
 * category, so a new type can never silently become uploadable by everyone.
 */
export const DOCUMENT_CATEGORY_BY_TYPE: Record<VaultDocumentType, DocumentCategory> = {
  [VaultDocumentType.title_deed]: DocumentCategory.PROPERTY,
  [VaultDocumentType.survey_plan]: DocumentCategory.PROPERTY,
  [VaultDocumentType.certificate_of_occupancy]: DocumentCategory.PROPERTY,
  [VaultDocumentType.deed_of_assignment]: DocumentCategory.PROPERTY,
  [VaultDocumentType.power_of_attorney]: DocumentCategory.PROPERTY,
  [VaultDocumentType.governors_consent]: DocumentCategory.PROPERTY,
  [VaultDocumentType.allocation_letter]: DocumentCategory.PROPERTY,
  [VaultDocumentType.registered_title]: DocumentCategory.PROPERTY,
  // "Other official land/property documents": restricted, so a document that
  // does not fit a participant type is never open to everyone by accident.
  [VaultDocumentType.other]: DocumentCategory.PROPERTY,

  [VaultDocumentType.proof_of_payment]: DocumentCategory.PARTICIPANT,
  [VaultDocumentType.proof_of_funds]: DocumentCategory.PARTICIPANT,
  [VaultDocumentType.identification_document]: DocumentCategory.PARTICIPANT,
  [VaultDocumentType.signed_agreement]: DocumentCategory.PARTICIPANT,
  [VaultDocumentType.application_document]: DocumentCategory.PARTICIPANT,
  [VaultDocumentType.transaction_receipt]: DocumentCategory.PARTICIPANT,
};

/** Fails safe: anything not listed above is treated as a (restricted) property document. */
export function getDocumentCategory(documentType: string): DocumentCategory {
  return Object.prototype.hasOwnProperty.call(DOCUMENT_CATEGORY_BY_TYPE, documentType)
    ? DOCUMENT_CATEGORY_BY_TYPE[documentType as VaultDocumentType]
    : DocumentCategory.PROPERTY;
}

const typesIn = (category: DocumentCategory) =>
  (Object.keys(DOCUMENT_CATEGORY_BY_TYPE) as VaultDocumentType[]).filter(
    (type) => DOCUMENT_CATEGORY_BY_TYPE[type] === category,
  );

export const PROPERTY_DOCUMENT_TYPES = typesIn(DocumentCategory.PROPERTY);
export const PARTICIPANT_DOCUMENT_TYPES = typesIn(DocumentCategory.PARTICIPANT);