/** Shared verification result contracts used by the active provider adapter. */
export interface IdentityRecord {
  first_name: string;
  middle_name: string;
  last_name: string;
}

export interface DocumentAnalysisResult {
  passed: boolean;
  detected_document_type?: string;
  issuing_country?: string;
  document_number?: string;
  first_name?: string;
  last_name?: string;
  date_of_birth?: string;
  expiry_date?: string;
  reason?: string;
  provider_reference?: string;
  raw_status?: Record<string, unknown>;
}

export interface LivenessResult {
  passed: boolean;
  probability?: number;
  provider_reference?: string;
}

export interface FaceMatchResult {
  passed: boolean;
  confidence?: number;
  provider_reference?: string;
  inconclusive?: boolean;
  reason?: string;
}

export interface AmlResult {
  passed: boolean;
  match_status?: string;
  risk_level?: string;
  provider_reference?: string;
  status?: 'clear' | 'review' | 'pending' | 'incomplete';
  reason?: string;
  evidence?: Record<string, unknown>;
}

export interface ForeignIdentityResult {
  passed: boolean;
  first_name?: string;
  middle_name?: string;
  last_name?: string;
  provider_reference?: string;
  reason?: string;
  name_validated?: boolean;
}