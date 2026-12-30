import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BadgeCheck,
  Bell,
  Fingerprint,
  LogOut,
  MailCheck,
  Monitor,
  Phone,
  ShieldCheck,
  UserCheck,
} from "lucide-react";

import SecurityHero from "./components/SecurityHero";
import SecurityActions from "./components/SecurityActions";
import SecurityScore from "./components/SecurityScore";
import SecurityStatusGrid from "./components/SecurityStatusGrid";
import LoginActivityList from "./components/LoginActivityList";
import TrustedDevices from "./components/TrustedDevices";
import ActiveSessions from "./components/ActiveSessions";
import PrivacySettings from "./components/PrivacySettings";
import SecurityTimeline from "./components/SecurityTimeline";
import EmergencyActions from "./components/EmergencyActions";

import { api } from "../../services/api";

import type {
  EmergencyAction,
  LoginActivity,
  PrivacySetting,
  SecurityEvent,
  SecurityStatusItem,
  Session,
  TrustedDevice,
} from "./types";

interface UserProfile {
  id: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  role?: string;
  status?: string;
  is_verified?: boolean;
  kyc_status?: string;
  avatar?: string | null;
  phone?: string | null;
  date_of_birth?: string | null;
  gender?: string | null;
  nationality?: string | null;
  state_of_origin?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  country?: string | null;
  bio?: string | null;
  agency_name?: string | null;
  agency_address?: string | null;
  years_experience?: number | null;
  license_number?: string | null;
  created_at?: string;
  updated_at?: string;
}

interface KycDocument {
  id: string;
  document_type: string;
  status: string;
  created_at: string;
}

interface KycStatus {
  kyc_status?: string;
  is_verified?: boolean;
  bvn_verified?: boolean;
  nin_verified?: boolean;
  documents?: KycDocument[];
}

interface Notification {
  id: string;
  title?: string;
  message?: string;
  type?: string;
  is_read?: boolean;
  created_at?: string;
}

interface UserResponse {
  success?: boolean;
  data?: UserProfile;
  message?: string;
}

interface KycResponse {
  success?: boolean;
  data?: KycStatus;
  message?: string;
  kyc_status?: string;
  is_verified?: boolean;
  bvn_verified?: boolean;
  nin_verified?: boolean;
  documents?: KycDocument[];
}

interface NotificationResponse {
  success?: boolean;
  data?: Notification[] | Notification;
  message?: string;
}

const formatDate = (value?: string) => {
  if (!value) {
    return "Unknown";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleString();
};

const getNotificationArray = (
  response: NotificationResponse,
): Notification[] => {
  if (Array.isArray(response.data)) {
    return response.data;
  }

  if (response.data) {
    return [response.data];
  }

  return [];
};

const getKycData = (response: KycResponse): KycStatus => {
  if (response.data) {
    return response.data;
  }

  return {
    kyc_status: response.kyc_status,
    is_verified: response.is_verified,
    bvn_verified: response.bvn_verified,
    nin_verified: response.nin_verified,
    documents: response.documents,
  };
};

export default function Security() {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [kyc, setKyc] = useState<KycStatus | null>(null);
  const [notifications, setNotifications] = useState<Notification[]>([]);

  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState("");

  const loadSecurityData = useCallback(
    async (showLoading = true) => {
      if (showLoading) {
        setLoading(true);
      }

      setError("");

      try {
        const [
          profileResponse,
          kycResponse,
          notificationsResponse,
        ] = await Promise.all([
          api<UserResponse>("/user/fetch-user"),
          api<KycResponse>("/verification/my-status"),
          api<NotificationResponse>("/user/my-notifications"),
        ]);

        setProfile(profileResponse.data ?? null);
        setKyc(getKycData(kycResponse));
        setNotifications(
          getNotificationArray(notificationsResponse),
        );
      } catch (err) {
        console.error(
          "Failed to load security information:",
          err,
        );

        setError(
          err instanceof Error
            ? err.message
            : "Unable to load security information.",
        );
      } finally {
        if (showLoading) {
          setLoading(false);
        }
      }
    },
    [],
  );

  useEffect(() => {
    void loadSecurityData();
  }, [loadSecurityData]);

  const handleSecurityCheck = useCallback(async () => {
    setChecking(true);

    try {
      await loadSecurityData(false);
    } finally {
      setChecking(false);
    }
  }, [loadSecurityData]);

  const markNotificationAsRead = useCallback(
    async (notificationId: string) => {
      try {
        await api(
          `/user/notifications/${notificationId}/read`,
          {
            method: "PATCH",
          },
        );

        setNotifications((current) =>
          current.map((notification) =>
            notification.id === notificationId
              ? {
                  ...notification,
                  is_read: true,
                }
              : notification,
          ),
        );
      } catch (err) {
        console.error(
          "Failed to mark notification as read:",
          err,
        );
      }
    },
    [],
  );

  const handleLogout = useCallback(async () => {
    const refreshToken =
      localStorage.getItem("refresh_token");

    try {
      await api("/user/logout", {
        method: "POST",
        body: JSON.stringify({
          refresh_token: refreshToken,
        }),
      });
    } catch (err) {
      console.error("Logout request failed:", err);
    } finally {
      localStorage.removeItem("access_token");
      localStorage.removeItem("refresh_token");
      window.location.href = "/login";
    }
  }, []);

  const securityScore = useMemo(() => {
    if (!profile || !kyc) {
      return 0;
    }

    const checks = [
      Boolean(profile.is_verified),
      Boolean(kyc.bvn_verified),
      Boolean(kyc.nin_verified),
      Boolean(kyc.is_verified),
      Boolean(profile.phone),
      Boolean(profile.email),
    ];

    const completed = checks.filter(Boolean).length;

    return Math.round(
      (completed / checks.length) * 100,
    );
  }, [profile, kyc]);

  const activeProtections = useMemo(() => {
    if (!profile || !kyc) {
      return 0;
    }

    const protections = [
      Boolean(profile.is_verified),
      Boolean(kyc.bvn_verified),
      Boolean(kyc.nin_verified),
      Boolean(kyc.is_verified),
      Boolean(profile.phone),
      Boolean(profile.email),
      profile.status === "active",
      profile.kyc_status === "approved",
    ];

    return protections.filter(Boolean).length;
  }, [profile, kyc]);

  const securityStatus = useMemo<
    SecurityStatusItem[]
  >(() => {
    if (!profile || !kyc) {
      return [];
    }

    return [
      {
        id: "account",
        title: "Account Status",
        description:
          profile.status === "active"
            ? "Your account is active."
            : "Your account requires attention.",
        label: profile.status || "Unknown",
        status:
          profile.status === "active"
            ? "secure"
            : "warning",
        icon: ShieldCheck,
      },
      {
        id: "email",
        title: "Email Verification",
        description: profile.email
          ? profile.is_verified
            ? "Your email address is verified."
            : "Your email address is not verified."
          : "No email address is available.",
        label: profile.is_verified
          ? "Verified"
          : "Not verified",
        status: profile.is_verified
          ? "secure"
          : "warning",
        icon: MailCheck,
      },
      {
        id: "bvn",
        title: "BVN Verification",
        description: kyc.bvn_verified
          ? "Your BVN has been verified."
          : "Your BVN has not been verified.",
        label: kyc.bvn_verified
          ? "Verified"
          : "Not verified",
        status: kyc.bvn_verified
          ? "secure"
          : "warning",
        icon: Fingerprint,
      },
      {
        id: "nin",
        title: "NIN Verification",
        description: kyc.nin_verified
          ? "Your NIN has been verified."
          : "Your NIN has not been verified.",
        label: kyc.nin_verified
          ? "Verified"
          : "Not verified",
        status: kyc.nin_verified
          ? "secure"
          : "warning",
        icon: UserCheck,
      },
      {
        id: "kyc",
        title: "KYC Status",
        description:
          kyc.kyc_status === "approved"
            ? "Your KYC verification is approved."
            : `KYC status: ${
                kyc.kyc_status || "Unknown"
              }.`,
        label: kyc.kyc_status || "Unknown",
        status:
          kyc.kyc_status === "approved"
            ? "secure"
            : "warning",
        icon: BadgeCheck,
      },
      {
        id: "phone",
        title: "Phone Verification",
        description: profile.phone
          ? "A phone number is attached to your account."
          : "No phone number is attached to your account.",
        label: profile.phone
          ? "Added"
          : "Not added",
        status: profile.phone
          ? "secure"
          : "warning",
        icon: Phone,
      },
    ];
  }, [profile, kyc]);

  const loginActivities = useMemo<
    LoginActivity[]
  >(() => {
    return notifications
      .filter((notification) => {
        const text =
          `${notification.type || ""} ${
            notification.title || ""
          } ${notification.message || ""}`.toLowerCase();

        return (
          text.includes("login") ||
          text.includes("sign in") ||
          text.includes("signin")
        );
      })
      .map((notification) => ({
        id: notification.id,
        device: "Web browser",
        browser: "Current browser",
        location: "Current location",
        time: formatDate(
          notification.created_at,
        ),
        current: false,
        icon: Monitor,
      }));
  }, [notifications]);

  const trustedDevices = useMemo<
    TrustedDevice[]
  >(() => {
    if (!profile) {
      return [];
    }

    return [
      {
        id: profile.id || "current-account",
        name: "Current device",
        platform: "Web browser",
        lastActive: "Current session",
        icon: Monitor,
      },
    ];
  }, [profile]);

  const activeSessions = useMemo<
    Session[]
  >(() => {
    if (!profile) {
      return [];
    }

    return [
      {
        id: profile.id || "current-session",
        device: "Current device",
        location: "Current location",
        status: "Current",
        lastSeen: "Active now",
        icon: Monitor,
      },
    ];
  }, [profile]);

  const privacySettings = useMemo<
    PrivacySetting[]
  >(() => {
    if (!profile || !kyc) {
      return [];
    }

    return [
      {
        id: "email",
        title: "Email Verification",
        description:
          "Your email verification status.",
        enabled: Boolean(profile.is_verified),
      },
      {
        id: "phone",
        title: "Phone Verification",
        description:
          "Your phone number is attached to your account.",
        enabled: Boolean(profile.phone),
      },
      {
        id: "bvn",
        title: "BVN Verification",
        description:
          "Your BVN verification status.",
        enabled: Boolean(kyc.bvn_verified),
      },
      {
        id: "nin",
        title: "NIN Verification",
        description:
          "Your NIN verification status.",
        enabled: Boolean(kyc.nin_verified),
      },
      {
        id: "kyc",
        title: "KYC Verification",
        description:
          "Your KYC verification status.",
        enabled:
        kyc.kyc_status === "approved" &&
        Boolean(kyc.is_verified),
      },
    ];
  }, [profile, kyc]);

  const securityEvents = useMemo<
    SecurityEvent[]
  >(() => {
    return notifications.map((notification) => {
      const text =
        `${notification.type || ""} ${
          notification.title || ""
        } ${notification.message || ""}`.toLowerCase();

      const severity = text.includes("failed")
        ? "Critical"
        : text.includes("warning")
          ? "Warning"
          : "Good";

      return {
        id: notification.id,
        title:
          notification.title || "Security event",
        description:
          notification.message ||
          "Security activity was recorded on your account.",
        time: formatDate(
          notification.created_at,
        ),
        severity,
        icon: Bell,
      };
    });
  }, [notifications]);

  const emergencyActions = useMemo<
    EmergencyAction[]
  >(
    () => [
      {
        id: "logout",
        title: "Log Out",
        description:
          "Immediately end your current account session.",
        icon: LogOut,
        destructive: true,
      },
    ],
    [],
  );

  if (loading) {
    return (
      <div className="w-full px-3 py-3 sm:px-4">
        <div className="mx-auto max-w-7xl">
          <div className="rounded-xl border border-gray-200 bg-white p-4 text-center shadow-sm">
            <p className="text-xs text-gray-600">
              Loading security information...
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (error && !profile) {
    return (
      <div className="w-full px-3 py-3 sm:px-4">
        <div className="mx-auto max-w-7xl">
          <div className="rounded-xl border border-red-200 bg-red-50 p-4">
            <p className="text-xs font-medium text-red-700">
              {error}
            </p>

            <button
              type="button"
              onClick={() => {
                void loadSecurityData();
              }}
              className="mt-2 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700"
            >
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full min-w-0 px-3 py-3 sm:px-4">
      <div className="mx-auto max-w-7xl space-y-3">
        {error && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2">
            <p className="text-xs text-amber-700">
              {error}
            </p>
          </div>
        )}

        <SecurityHero
          securityScore={securityScore}
          activeProtections={activeProtections}
          onSecurityCheck={handleSecurityCheck}
          checking={checking}
        />

        <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
          <SecurityScore
            score={securityScore}
          />

          <div className="min-w-0 lg:col-span-2">
            <SecurityStatusGrid
              items={securityStatus}
            />
          </div>
        </div>

        <SecurityActions />

        <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
          <LoginActivityList
            activities={loginActivities}
            onSelect={(activity) => {
              if (!activity.current) {
                void markNotificationAsRead(activity.id);
              }
            }}
          />

          <TrustedDevices
            devices={trustedDevices}
          />

          <ActiveSessions
            sessions={activeSessions}
          />

          <PrivacySettings
            settings={privacySettings}
          />

          <SecurityTimeline
            events={securityEvents}
          />

          <EmergencyActions
            actions={emergencyActions}
            onSelect={(action) => {
              if (action.id === "logout") {
                void handleLogout();
              }
            }}
          />
        </div>
      </div>
    </div>
  );
}
