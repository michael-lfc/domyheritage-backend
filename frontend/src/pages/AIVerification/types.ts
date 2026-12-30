export type AIVerificationStepStatus =
  | "completed"
  | "active"
  | "pending";

export interface AIVerificationStep {
  id: string;
  number: number;
  title: string;
  description: string;
  status: AIVerificationStepStatus;
  icon: string;
}
