import {
  DOCUMENT_CATEGORY_BY_TYPE,
  DocumentCategory,
  PARTICIPANT_DOCUMENT_TYPES,
  PROPERTY_DOCUMENT_TYPES,
  getDocumentCategory,
} from './document-category';
import { VaultDocumentType } from './dto/document-type.enum';
import { DocumentType as PrismaDocumentType } from '@prisma/client';

describe('document categories', () => {
  const ALL_TYPES = Object.values(VaultDocumentType);

  it('puts every land/property document in the PROPERTY category', () => {
    expect([...PROPERTY_DOCUMENT_TYPES].sort()).toEqual(
      [
        'title_deed',
        'survey_plan',
        'certificate_of_occupancy',
        'deed_of_assignment',
        'power_of_attorney',
        'governors_consent',
        'allocation_letter',
        'registered_title',
        'other',
      ].sort(),
    );
  });

  it('puts every transaction document in the PARTICIPANT category', () => {
    expect([...PARTICIPANT_DOCUMENT_TYPES].sort()).toEqual(
      [
        'proof_of_payment',
        'proof_of_funds',
        'identification_document',
        'signed_agreement',
        'application_document',
        'transaction_receipt',
      ].sort(),
    );
  });

  it('gives every document type exactly one category', () => {
    for (const type of ALL_TYPES) {
      expect(Object.values(DocumentCategory)).toContain(DOCUMENT_CATEGORY_BY_TYPE[type]);
    }
    expect(PROPERTY_DOCUMENT_TYPES.length + PARTICIPANT_DOCUMENT_TYPES.length).toBe(ALL_TYPES.length);
  });

  it.each(ALL_TYPES)('getDocumentCategory(%s) matches the table', (type) => {
    expect(getDocumentCategory(type)).toBe(DOCUMENT_CATEGORY_BY_TYPE[type]);
  });

  it('treats "other" as a restricted property document', () => {
    expect(getDocumentCategory('other')).toBe(DocumentCategory.PROPERTY);
  });

  it.each(['', 'selfie', 'TITLE_DEED', undefined, null, 'constructor', '__proto__', 'toString', 'hasOwnProperty'])(
    'treats an unknown type (%s) as a restricted property document',
    (type) => {
      expect(getDocumentCategory(type as any)).toBe(DocumentCategory.PROPERTY);
    },
  );

  // The API accepts VaultDocumentType; the database only accepts Prisma's enum.
  // If these drift apart, an upload passes validation and then fails with a 500.
  it('accepts exactly the same document types as the database enum', () => {
    expect([...ALL_TYPES].sort()).toEqual(Object.values(PrismaDocumentType).sort());
  });
});