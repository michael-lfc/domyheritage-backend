import type { LucideIcon } from "lucide-react";

export type SecurityLevel =
  | "Excellent"
  | "Good"
  | "Warning"
  | "Critical";

export type VerificationStatus =
  | "Verified"
  | "Pending"
  | "Action Required";

export type SessionStatus =
  | "Current"
  | "Active"
  | "Expired";

export interface SecurityAction {
  id: string;
  title: string;
  description: string;
  icon: LucideIcon;
}

export type SecurityStatusLevel =
  | "secure"
  | "warning"
  | "critical";

export interface SecurityStatusItem {
  id: string;
  title: string;
  description: string;
  label: string;
  status: SecurityStatusLevel;
  icon: LucideIcon;
}

export interface LoginActivity {
  id: string;
  device: string;
  browser: string;
  location: string;
  time: string;
  current: boolean;
  icon: LucideIcon;
}

export interface TrustedDevice {
  id: string;
  name: string;
  platform: string;
  lastActive: string;
  icon: LucideIcon;
}

export interface Session {
  id: string;
  device: string;
  location: string;
  status: SessionStatus;
  lastSeen: string;
  icon: LucideIcon;
}

export interface PrivacySetting {
  id: string;
  title: string;
  description: string;
  enabled: boolean;
}

export interface SecurityEvent {
  id: string;
  title: string;
  description: string;
  time: string;
  severity: SecurityLevel;
  icon: LucideIcon;
}

export interface EmergencyAction {
  id: string;
  title: string;
  description: string;
  icon: LucideIcon;
  destructive?: boolean;
}
