export type VerificationStepStatus = "complete" | "current" | "upcoming";

export interface VerificationStep {
  id: number;
  label: string;
  status: VerificationStepStatus;
}

export type VerificationDocument = File | null;
