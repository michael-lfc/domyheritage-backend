export enum VaultDocumentType {
  // ── Property / land documents ─────────────────────────────────
  // Only an admin, the property owner or the landlord may attach these.
  title_deed = 'title_deed',
  survey_plan = 'survey_plan',
  certificate_of_occupancy = 'certificate_of_occupancy',
  deed_of_assignment = 'deed_of_assignment',
  power_of_attorney = 'power_of_attorney',
  governors_consent = 'governors_consent',
  allocation_letter = 'allocation_letter',
  registered_title = 'registered_title',
  other = 'other',

  // ── Participant / transaction documents ───────────────────────
  // Also allowed for someone with an offer, booking or payment on the property.
  proof_of_payment = 'proof_of_payment',
  proof_of_funds = 'proof_of_funds',
  identification_document = 'identification_document',
  signed_agreement = 'signed_agreement',
  application_document = 'application_document',
  transaction_receipt = 'transaction_receipt',
}