import type { AIVerificationStep } from "../types";

export const aiVerificationSteps: AIVerificationStep[] = [
  {
    id: "document-scan",
    number: 1,
    title: "Identity Document",
    description:
      "AI will scan your government-issued identity document and verify its authenticity.",
    status: "completed",
    icon: "badge",
  },
  {
    id: "face-scan",
    number: 2,
    title: "Face Verification",
    description:
      "Use your camera to capture your face. Our AI compares your facial features with your identity document.",
    status: "active",
    icon: "face",
  },
  {
    id: "liveness-check",
    number: 3,
    title: "Liveness Check",
    description:
      "Complete a short guided movement to confirm that you are a real person and not a static image or recording.",
    status: "pending",
    icon: "visibility",
  },
  {
    id: "ai-review",
    number: 4,
    title: "AI Verification Review",
    description:
      "Our verification system will securely analyze the submitted information and provide your verification status.",
    status: "pending",
    icon: "smart_toy",
  },
];
