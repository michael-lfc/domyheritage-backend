import {
  Shield,
  Fingerprint,
  KeyRound,
  Smartphone,
  BadgeCheck,
  Mail,
  MapPin,
  Laptop,
  Smartphone as Phone,
  Monitor,
  Bell,
  Lock,
  ShieldAlert,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react";

import type {
  SecurityAction,
  SecurityStatusItem,
  LoginActivity,
  TrustedDevice,
  Session,
  PrivacySetting,
  SecurityEvent,
  EmergencyAction,
} from "../types";

export const securityActions: SecurityAction[] = [
  {
    id: "password",
    title: "Change Password",
    description: "Update your account password.",
    icon: KeyRound,
  },
  {
    id: "2fa",
    title: "Two-Factor Authentication",
    description: "Protect your account with 2FA.",
    icon: Shield,
  },
  {
    id: "biometric",
    title: "Biometric Login",
    description: "Use Face ID or Fingerprint.",
    icon: Fingerprint,
  },
  {
    id: "devices",
    title: "Trusted Devices",
    description: "Manage recognized devices.",
    icon: Smartphone,
  },
];

export const securityStatus: SecurityStatusItem[] = [
  {
    id: "password-strength",
    title: "Password Strength",
    description: "Strong password detected.",
    status: "secure",
    label: "Secure",
    icon: Lock,
  },
  {
    id: "email",
    title: "Email Address",
    description: "Email has been verified.",
    status: "secure",
    label: "Secure",
    icon: Mail,
  },
  {
    id: "phone",
    title: "Phone Number",
    description: "Phone number verified.",
    status: "secure",
    label: "Secure",
    icon: Smartphone,
  },
  {
    id: "identity",
    title: "Identity Verification",
    description: "KYC successfully completed.",
    status: "secure",
    label: "Secure",
    icon: BadgeCheck,
  },
  {
    id: "recovery",
    title: "Recovery Methods",
    description: "Recovery options configured.",
    status: "secure",
    label: "Secure",
    icon: ShieldCheck,
  },
  {
    id: "alerts",
    title: "Login Alerts",
    description: "Instant notifications enabled.",
    status: "secure",
    label: "Secure",
    icon: Bell,
  },
];

export const loginActivities: LoginActivity[] = [
  {
    id: "1",
    device: "Chrome on Windows",
    browser: "Chrome 138",
    location: "Lagos, Nigeria",
    time: "2 minutes ago",
    current: true,
    icon: Laptop,
  },
  {
    id: "2",
    device: "Safari on iPhone",
    browser: "Safari",
    location: "Abuja, Nigeria",
    time: "Yesterday",
    current: false,
    icon: Phone,
  },
  {
    id: "3",
    device: "Edge on Windows",
    browser: "Microsoft Edge",
    location: "Ibadan, Nigeria",
    time: "3 days ago",
    current: false,
    icon: Monitor,
  },
];

export const trustedDevices: TrustedDevice[] = [
  {
    id: "1",
    name: "MacBook Pro",
    platform: "macOS",
    lastActive: "Today",
    icon: Laptop,
  },
  {
    id: "2",
    name: "iPhone 16",
    platform: "iOS",
    lastActive: "Today",
    icon: Phone,
  },
  {
    id: "3",
    name: "Windows Desktop",
    platform: "Windows 11",
    lastActive: "2 days ago",
    icon: Monitor,
  },
];

export const activeSessions: Session[] = [
  {
    id: "1",
    device: "Chrome on Windows",
    location: "Lagos",
    status: "Current",
    lastSeen: "Now",
    icon: Laptop,
  },
  {
    id: "2",
    device: "Safari on iPhone",
    location: "Abuja",
    status: "Active",
    lastSeen: "20 mins ago",
    icon: Phone,
  },
  {
    id: "3",
    device: "Edge on Windows",
    location: "Ibadan",
    status: "Expired",
    lastSeen: "3 days ago",
    icon: Monitor,
  },
];

export const privacySettings: PrivacySetting[] = [
  {
    id: "balance",
    title: "Hide Wallet Balance",
    description: "Hide balances on the dashboard.",
    enabled: true,
  },
  {
    id: "biometric",
    title: "Biometric Authentication",
    description: "Require biometrics before access.",
    enabled: true,
  },
  {
    id: "notifications",
    title: "Security Notifications",
    description: "Receive alerts for every login.",
    enabled: true,
  },
  {
    id: "marketing",
    title: "Marketing Emails",
    description: "Receive product updates.",
    enabled: false,
  },
];

export const securityEvents: SecurityEvent[] = [
  {
    id: "1",
    title: "Password Changed",
    description: "Your password was successfully updated.",
    time: "Today • 10:32 AM",
    severity: "Excellent",
    icon: ShieldCheck,
  },
  {
    id: "2",
    title: "New Login",
    description: "Login from Chrome on Windows.",
    time: "Yesterday",
    severity: "Good",
    icon: Laptop,
  },
  {
    id: "3",
    title: "KYC Approved",
    description: "Identity verification completed.",
    time: "Last Week",
    severity: "Excellent",
    icon: BadgeCheck,
  },
  {
    id: "4",
    title: "Login Attempt Blocked",
    description: "Suspicious login was prevented.",
    time: "2 Weeks Ago",
    severity: "Warning",
    icon: TriangleAlert,
  },
];

export const emergencyActions: EmergencyAction[] = [
  {
    id: "freeze-wallet",
    title: "Freeze Wallet",
    description: "Temporarily disable wallet transactions.",
    icon: ShieldAlert,
    destructive: true,
  },
  {
    id: "lock-account",
    title: "Lock Account",
    description: "Prevent any new sign-ins.",
    icon: Lock,
    destructive: true,
  },
  {
    id: "report",
    title: "Report Suspicious Activity",
    description: "Notify our security team immediately.",
    icon: Shield,
  },
  {
    id: "find-device",
    title: "Locate Login",
    description: "Review login locations and devices.",
    icon: MapPin,
  },
];
