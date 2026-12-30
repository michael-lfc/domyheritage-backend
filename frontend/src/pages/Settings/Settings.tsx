import { useCallback, useEffect, useState } from "react";
import type { ElementType } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Bell,
  CheckCircle2,
  ChevronRight,
  Globe,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  Moon,
  ShieldCheck,
  Smartphone,
  Trash2,
  User,
  Wallet,
  X,
} from "lucide-react";

import { api } from "../../services/api";

type SettingItemProps = {
  icon: ElementType;
  title: string;
  description: string;
  onClick: () => void;
};

type ToggleProps = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
};

type StoredUser = {
  email?: string;
  data?: {
    email?: string;
  };
  user?: {
    email?: string;
  };
};

type UserResponse = {
  email?: string;
  data?: {
    email?: string;
  };
};

type Notice = {
  type: "success" | "error" | "info";
  message: string;
};

const getStoredUserEmail = (): string => {
  try {
    const rawUser = localStorage.getItem("user");

    if (!rawUser) {
      return "";
    }

    const user = JSON.parse(rawUser) as StoredUser;

    return (
      user.email ||
      user.data?.email ||
      user.user?.email ||
      ""
    );
  } catch {
    return "";
  }
};

const getStoredBoolean = (
  key: string,
  defaultValue: boolean,
): boolean => {
  const value = localStorage.getItem(key);

  if (value === null) {
    return defaultValue;
  }

  return value === "true";
};

function SettingItem({
  icon: Icon,
  title,
  description,
  onClick,
}: SettingItemProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex w-full items-center gap-4 border-b border-outline-variant/40 px-5 py-5 text-left transition-colors last:border-b-0 hover:bg-surface-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary sm:px-6"
    >
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
        <Icon size={20} aria-hidden="true" />
      </span>

      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-on-surface">
          {title}
        </span>

        <span className="mt-1 block text-sm leading-6 text-on-surface-variant">
          {description}
        </span>
      </span>

      <ChevronRight
        size={19}
        aria-hidden="true"
        className="shrink-0 text-on-surface-variant transition-transform group-hover:translate-x-1"
      />
    </button>
  );
}

function Toggle({
  checked,
  onChange,
  label,
}: ToggleProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-label={label}
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${
        checked ? "bg-primary" : "bg-outline-variant"
      }`}
    >
      <span
        className={`pointer-events-none absolute left-1 top-1 h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-200 ease-in-out ${
          checked ? "translate-x-5" : "translate-x-0"
        }`}
      />
    </button>
  );
}

function SectionHeading({
  icon: Icon,
  title,
  description,
}: {
  icon: ElementType;
  title: string;
  description: string;
}) {
  return (
    <div className="flex items-center gap-3">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
        <Icon size={19} aria-hidden="true" />
      </span>

      <div>
        <h2 className="font-bold text-on-surface">{title}</h2>
        <p className="mt-1 text-sm leading-6 text-on-surface-variant">
          {description}
        </p>
      </div>
    </div>
  );
}

function PreferenceRow({
  icon: Icon,
  title,
  description,
  children,
  border = true,
}: {
  icon?: ElementType;
  title: string;
  description: string;
  children: React.ReactNode;
  border?: boolean;
}) {
  return (
    <div
      className={`flex flex-col gap-4 px-5 py-5 sm:flex-row sm:items-center sm:px-6 ${
        border ? "border-b border-outline-variant/40" : ""
      }`}
    >
      {Icon && (
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Icon size={20} aria-hidden="true" />
        </span>
      )}

      <div className="min-w-0 flex-1">
        <p className="font-semibold text-on-surface">{title}</p>
        <p className="mt-1 text-sm leading-6 text-on-surface-variant">
          {description}
        </p>
      </div>

      <div className="flex shrink-0 items-center self-start sm:self-center">
        {children}
      </div>
    </div>
  );
}

function SettingsNotice({
  notice,
  onDismiss,
}: {
  notice: Notice;
  onDismiss?: () => void;
}) {
  const styles = {
    success:
      "border-emerald-200 bg-emerald-50 text-emerald-800",
    error: "border-red-200 bg-red-50 text-red-800",
    info: "border-blue-200 bg-blue-50 text-blue-800",
  };

  return (
    <div
      role={notice.type === "error" ? "alert" : "status"}
      className={`flex items-start gap-3 rounded-xl border p-4 text-sm leading-6 ${styles[notice.type]}`}
    >
      {notice.type === "success" ? (
        <CheckCircle2 size={19} className="mt-0.5 shrink-0" />
      ) : notice.type === "error" ? (
        <X size={19} className="mt-0.5 shrink-0" />
      ) : (
        <ShieldCheck size={19} className="mt-0.5 shrink-0" />
      )}

      <p className="min-w-0 flex-1">{notice.message}</p>

      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss message"
          className="shrink-0 rounded-md p-1 hover:bg-black/5"
        >
          <X size={16} />
        </button>
      )}
    </div>
  );
}

const SETTINGS_SECTIONS = [
  { id: "account", label: "Account", icon: User },
  { id: "preferences", label: "Preferences", icon: Globe },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "security", label: "Security", icon: ShieldCheck },
  { id: "privacy", label: "Privacy", icon: Lock },
] as const;

export default function Settings() {
  const navigate = useNavigate();

  const [emailNotifications, setEmailNotifications] = useState(
    () => getStoredBoolean("email_notifications", true),
  );

  const [pushNotifications, setPushNotifications] = useState(
    () => getStoredBoolean("push_notifications", true),
  );

  const [marketingNotifications, setMarketingNotifications] =
    useState(() =>
      getStoredBoolean("marketing_notifications", false),
    );

  const [darkMode, setDarkMode] = useState(
    () => getStoredBoolean("dark_mode", false),
  );

  const [currency, setCurrency] = useState(() => {
    const savedCurrency = localStorage.getItem("currency");
    const supportedCurrencies = ["NGN", "USD", "GBP", "EUR"];

    return savedCurrency &&
      supportedCurrencies.includes(savedCurrency)
      ? savedCurrency
      : "NGN";
  });

  const [language, setLanguage] = useState(
    () => localStorage.getItem("language") || "English",
  );

  const [email, setEmail] = useState(getStoredUserEmail);
  const [newsletterLoading, setNewsletterLoading] = useState(false);
  const [newsletterNotice, setNewsletterNotice] =
    useState<Notice | null>(null);
  const [newsletterUnsubscribed, setNewsletterUnsubscribed] = useState(
    () => {
      const savedEmail = getStoredUserEmail().trim().toLowerCase();
      return Boolean(
        savedEmail &&
          localStorage.getItem(
            `domyheritage_newsletter_unsubscribed:${savedEmail}`,
          ) === "true",
      );
    },
  );

  const [activeSection, setActiveSection] = useState("account");
  const [showDeleteInfo, setShowDeleteInfo] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode);
  }, [darkMode]);

  useEffect(() => {
    let cancelled = false;

    const loadAccountEmail = async () => {
      if (getStoredUserEmail()) {
        return;
      }

      if (!localStorage.getItem("access_token")) {
        return;
      }

      try {
        const response = await api<UserResponse>("/user/fetch-user");

        const resolvedEmail =
          response.data?.email || response.email || "";

        if (!cancelled && resolvedEmail) {
          setEmail(resolvedEmail);
        }
      } catch (error) {
        console.warn(
          "Could not load the account email for newsletter settings.",
          error,
        );
      }
    };

    void loadAccountEmail();

    return () => {
      cancelled = true;
    };
  }, []);

  const saveBooleanPreference = useCallback(
    (
      key: string,
      value: boolean,
      setter: (nextValue: boolean) => void,
    ) => {
      setter(value);
      localStorage.setItem(key, String(value));
    },
    [],
  );

  const handleDarkMode = (value: boolean) => {
    saveBooleanPreference("dark_mode", value, setDarkMode);
  };

  const handleCurrencyChange = (value: string) => {
    setCurrency(value);
    localStorage.setItem("currency", value);
  };

  const handleLanguageChange = (value: string) => {
    setLanguage(value);
    localStorage.setItem("language", value);
  };

  const handleSectionNavigation = (sectionId: string) => {
    setActiveSection(sectionId);

    document.getElementById(sectionId)?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });

    if (window.location.hash !== `#${sectionId}`) {
      window.history.replaceState(null, "", `#${sectionId}`);
    }
  };

  const handleNewsletterUnsubscribe = async () => {
    const normalizedEmail = email.trim().toLowerCase();

    setNewsletterNotice(null);

    if (
      normalizedEmail &&
      localStorage.getItem(
        `domyheritage_newsletter_unsubscribed:${normalizedEmail}`,
      ) === "true"
    ) {
      setNewsletterUnsubscribed(true);
      return;
    }

    if (!normalizedEmail) {
      setNewsletterNotice({
        type: "error",
        message:
          "We couldn't find the email address for your account. Open Personal Information to check your account details, then try again.",
      });
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setNewsletterNotice({
        type: "error",
        message: "Your account email address does not appear to be valid.",
      });
      return;
    }

    setNewsletterLoading(true);

    try {
      const endpoint =
        `/newsletter/unsubscribe?email=${encodeURIComponent(normalizedEmail)}`;

      await api<{ message?: string }>(endpoint, {
        method: "DELETE",
      });

      localStorage.setItem(
        `domyheritage_newsletter_unsubscribed:${normalizedEmail}`,
        "true",
      );
      setNewsletterUnsubscribed(true);
      setNewsletterNotice(null);
    } catch (error) {
      console.error("Newsletter unsubscribe failed:", error);

      setNewsletterNotice({
        type: "error",
        message:
          error instanceof Error
            ? error.message
            : "We couldn't unsubscribe you right now. Please try again.",
      });
    } finally {
      setNewsletterLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("access_token");
    localStorage.removeItem("refresh_token");
    localStorage.removeItem("user");
    localStorage.removeItem("role");
    localStorage.removeItem("domyheritage_backend_role");
    localStorage.removeItem("domyheritage_role");
    localStorage.removeItem("remember_me");

    sessionStorage.removeItem("domyheritage_pending_login");

    window.dispatchEvent(new Event("domyheritage:logout"));

    navigate("/login", { replace: true });
  };

  return (
    <main className="min-h-screen bg-background">
      <div className="mx-auto w-full max-w-[1280px] px-4 py-8 sm:px-6 md:px-10 lg:px-12 lg:py-10">
        <header className="mb-8">
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-primary">
            Account preferences
          </p>

          <h1 className="text-3xl font-bold tracking-tight text-on-surface md:text-4xl">
            Settings
          </h1>

          <p className="mt-2 max-w-2xl text-sm leading-6 text-on-surface-variant md:text-base">
            Manage your account, appearance, notifications, security,
            and privacy preferences.
          </p>
        </header>

        <div className="mb-6 lg:hidden">
          <label
            htmlFor="settings-section"
            className="mb-2 block text-sm font-semibold text-on-surface"
          >
            Jump to section
          </label>

          <select
            id="settings-section"
            value={activeSection}
            onChange={(event) =>
              handleSectionNavigation(event.target.value)
            }
            className="w-full rounded-xl border border-outline-variant bg-surface px-4 py-3 text-sm text-on-surface outline-none focus:border-primary"
          >
            {SETTINGS_SECTIONS.map((section) => (
              <option key={section.id} value={section.id}>
                {section.label}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-8">
          <aside className="hidden lg:block">
            <div className="sticky top-6 rounded-2xl border border-outline-variant/50 bg-surface p-2 shadow-sm">
              <nav
                aria-label="Settings sections"
                className="space-y-1"
              >
                {SETTINGS_SECTIONS.map((section) => {
                  const Icon = section.icon;
                  const active = activeSection === section.id;

                  return (
                    <button
                      key={section.id}
                      type="button"
                      onClick={() =>
                        handleSectionNavigation(section.id)
                      }
                      aria-current={active ? "location" : undefined}
                      className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm transition-colors ${
                        active
                          ? "bg-primary/10 font-semibold text-primary"
                          : "font-medium text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
                      }`}
                    >
                      <Icon size={18} aria-hidden="true" />
                      {section.label}
                    </button>
                  );
                })}
              </nav>
            </div>
          </aside>

          <div className="min-w-0 space-y-6">
            {/* ACCOUNT */}
            <section
              id="account"
              className="scroll-mt-6 overflow-hidden rounded-2xl border border-outline-variant/50 bg-surface shadow-sm"
            >
              <div className="border-b border-outline-variant/40 px-5 py-5 sm:px-6">
                <SectionHeading
                  icon={User}
                  title="Account"
                  description="Manage your personal account information."
                />
              </div>

              <SettingItem
                icon={User}
                title="Personal Information"
                description="Update your name, phone number, address, and other profile information."
                onClick={() => navigate("/profile")}
              />

              <SettingItem
                icon={Mail}
                title="Email Address"
                description={
                  email
                    ? `Your account email is ${email}. Open your profile to review your account details.`
                    : "Review the email address associated with your DomyHeritage account."
                }
                onClick={() => navigate("/profile")}
              />

              <SettingItem
                icon={KeyRound}
                title="Password"
                description="Use the password recovery flow to reset your account password."
                onClick={() => navigate("/forgot-password")}
              />
            </section>

            {/* PREFERENCES */}
            <section
              id="preferences"
              className="scroll-mt-6 overflow-hidden rounded-2xl border border-outline-variant/50 bg-surface shadow-sm"
            >
              <div className="border-b border-outline-variant/40 px-5 py-5 sm:px-6">
                <SectionHeading
                  icon={Globe}
                  title="Preferences"
                  description="Customize your local application preferences."
                />
              </div>

              <PreferenceRow
                icon={Globe}
                title="Language"
                description="Choose your preferred language. English is currently the available option."
              >
                <select
                  aria-label="Preferred language"
                  value={language}
                  onChange={(event) =>
                    handleLanguageChange(event.target.value)
                  }
                  className="w-full rounded-xl border border-outline-variant bg-background px-3 py-2 text-sm font-medium text-on-surface outline-none focus:border-primary sm:w-auto"
                >
                  <option value="English">English</option>
                </select>
              </PreferenceRow>

              <PreferenceRow
                icon={Wallet}
                title="Currency"
                description="Save your preferred currency. This preference does not itself convert property prices or payment amounts."
              >
                <select
                  aria-label="Preferred currency"
                  value={currency}
                  onChange={(event) =>
                    handleCurrencyChange(event.target.value)
                  }
                  className="w-full rounded-xl border border-outline-variant bg-background px-3 py-2 text-sm font-medium text-on-surface outline-none focus:border-primary sm:w-auto"
                >
                  <option value="NGN">NGN ₦</option>
                  <option value="USD">USD $</option>
                  <option value="GBP">GBP £</option>
                  <option value="EUR">EUR €</option>
                </select>
              </PreferenceRow>

              <PreferenceRow
                icon={Moon}
                title="Dark Mode"
                description="Use a darker appearance across the application."
                border={false}
              >
                <Toggle
                  label="Dark mode"
                  checked={darkMode}
                  onChange={handleDarkMode}
                />
              </PreferenceRow>
            </section>

            {/* NOTIFICATIONS */}
            <section
              id="notifications"
              className="scroll-mt-6 overflow-hidden rounded-2xl border border-outline-variant/50 bg-surface shadow-sm"
            >
              <div className="border-b border-outline-variant/40 px-5 py-5 sm:px-6">
                <SectionHeading
                  icon={Bell}
                  title="Notifications"
                  description="Save your notification preferences on this device."
                />
              </div>

              <PreferenceRow
                title="Email Notifications"
                description="Save your preference for account and transaction email updates. This setting is stored locally and does not change server-side delivery."
              >
                <Toggle
                  label="Email notifications"
                  checked={emailNotifications}
                  onChange={(value) =>
                    saveBooleanPreference(
                      "email_notifications",
                      value,
                      setEmailNotifications,
                    )
                  }
                />
              </PreferenceRow>

              <PreferenceRow
                title="Push Notifications"
                description="Save your preference for device notifications. Actual push delivery also depends on browser and platform support."
              >
                <Toggle
                  label="Push notifications"
                  checked={pushNotifications}
                  onChange={(value) =>
                    saveBooleanPreference(
                      "push_notifications",
                      value,
                      setPushNotifications,
                    )
                  }
                />
              </PreferenceRow>

              <PreferenceRow
                title="Marketing & Offers"
                description="Save your preference for promotional content on this device."
                border={false}
              >
                <Toggle
                  label="Marketing and offers"
                  checked={marketingNotifications}
                  onChange={(value) =>
                    saveBooleanPreference(
                      "marketing_notifications",
                      value,
                      setMarketingNotifications,
                    )
                  }
                />
              </PreferenceRow>

              <div className="border-t border-outline-variant/40 bg-background/50 px-5 py-5 sm:px-6">
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Mail size={19} aria-hidden="true" />
                  </span>

                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold text-on-surface">
                      Newsletter Subscription
                    </h3>

                    <p className="mt-1 text-sm leading-6 text-on-surface-variant">
                      Unsubscribe the email address associated with your
                      account from the DomyHeritage newsletter.
                    </p>

                    {email && (
                      <p className="mt-2 break-all text-sm font-medium text-on-surface">
                        {email}
                      </p>
                    )}
                  </div>
                </div>

                {!newsletterUnsubscribed && newsletterNotice && (
                  <div className="mt-4">
                    <SettingsNotice
                      notice={newsletterNotice}
                      onDismiss={() => setNewsletterNotice(null)}
                    />
                  </div>
                )}

                {newsletterUnsubscribed ? (
                  <p className="mt-4 text-sm font-semibold text-on-surface-variant">
                    Newsletter subscription inactive.
                  </p>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleNewsletterUnsubscribe()}
                    disabled={newsletterLoading}
                    className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-outline-variant px-4 py-3 text-sm font-semibold text-on-surface transition-colors hover:bg-surface-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
                  >
                    {newsletterLoading ? (
                      <>
                        <span
                          className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
                          aria-hidden="true"
                        />
                        Unsubscribing...
                      </>
                    ) : (
                      <>
                        Unsubscribe from Newsletter
                        <ArrowRight size={16} aria-hidden="true" />
                      </>
                    )}
                  </button>
                )}
              </div>
            </section>

            {/* SECURITY */}
            <section
              id="security"
              className="scroll-mt-6 overflow-hidden rounded-2xl border border-outline-variant/50 bg-surface shadow-sm"
            >
              <div className="border-b border-outline-variant/40 px-5 py-5 sm:px-6">
                <SectionHeading
                  icon={ShieldCheck}
                  title="Security"
                  description="Review your account protection and security activity."
                />
              </div>

              <SettingItem
                icon={ShieldCheck}
                title="Two-Factor Authentication"
                description="Review your account security options. No separate two-factor setup action is exposed here."
                onClick={() => navigate("/security")}
              />

              <SettingItem
                icon={Smartphone}
                title="Trusted Devices"
                description="Open the security page to review available device and session information."
                onClick={() => navigate("/security")}
              />

              <SettingItem
                icon={Lock}
                title="Security Activity"
                description="Review recent login activity, active sessions, and security status."
                onClick={() => navigate("/security")}
              />
            </section>

            {/* PRIVACY */}
            <section
              id="privacy"
              className="scroll-mt-6 overflow-hidden rounded-2xl border border-outline-variant/50 bg-surface shadow-sm"
            >
              <div className="border-b border-outline-variant/40 px-5 py-5 sm:px-6">
                <SectionHeading
                  icon={Lock}
                  title="Privacy"
                  description="Learn how your information is used and protected."
                />
              </div>

              <SettingItem
                icon={Lock}
                title="Privacy Settings"
                description="Review the DomyHeritage privacy policy and information-handling practices."
                onClick={() => navigate("/privacy")}
              />

              <SettingItem
                icon={User}
                title="Data & Personalization"
                description="Review your profile information and the privacy policy for information-management details."
                onClick={() => navigate("/profile")}
              />

              <SettingItem
                icon={ShieldCheck}
                title="Help & Support"
                description="Contact support if you need help with your account or personal information."
                onClick={() => navigate("/support")}
              />
            </section>

            {/* SESSION */}
            <section className="overflow-hidden rounded-2xl border border-outline-variant/50 bg-surface shadow-sm">
              <div className="border-b border-outline-variant/40 px-5 py-5 sm:px-6">
                <h2 className="font-bold text-on-surface">
                  Account Session
                </h2>

                <p className="mt-1 text-sm leading-6 text-on-surface-variant">
                  Sign out of your DomyHeritage account on this device.
                </p>
              </div>

              <SettingItem
                icon={LogOut}
                title="Sign Out"
                description="End your current session and return to the sign-in page."
                onClick={handleLogout}
              />
            </section>

            {/* DANGER ZONE */}
            <section className="overflow-hidden rounded-2xl border border-red-200 bg-red-50/50">
              <div className="border-b border-red-200 px-5 py-5 sm:px-6">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-100 text-red-600">
                    <Trash2 size={19} aria-hidden="true" />
                  </span>

                  <div>
                    <h2 className="font-bold text-red-700">
                      Danger Zone
                    </h2>

                    <p className="mt-1 text-sm leading-6 text-red-600/80">
                      Account deletion is permanent and requires an
                      explicitly supported account-deletion service.
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-4 px-5 py-5 sm:flex-row sm:items-center sm:px-6">
                <div className="flex-1">
                  <p className="font-semibold text-red-700">
                    Delete Account
                  </p>

                  <p className="mt-1 text-sm leading-6 text-red-600/80">
                    Account deletion is not enabled from this page
                    because a verified user-account deletion endpoint
                    has not been configured here.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setShowDeleteInfo(true)}
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-red-300 px-4 py-2.5 text-sm font-semibold text-red-600 transition-colors hover:bg-red-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
                >
                  <Trash2 size={17} aria-hidden="true" />
                  Delete Account
                </button>
              </div>
            </section>
          </div>
        </div>
      </div>

      {showDeleteInfo && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setShowDeleteInfo(false);
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-account-dialog-title"
            className="w-full max-w-lg rounded-2xl border border-outline-variant/50 bg-surface p-6 shadow-2xl"
          >
            <div className="flex items-start gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-red-100 text-red-600">
                <Trash2 size={21} aria-hidden="true" />
              </span>

              <div className="min-w-0 flex-1">
                <h2
                  id="delete-account-dialog-title"
                  className="text-lg font-bold text-on-surface"
                >
                  Account deletion unavailable
                </h2>

                <p className="mt-3 text-sm leading-6 text-on-surface-variant">
                  Your account has not been deleted. This application
                  does not currently expose a verified user-account
                  deletion endpoint through Settings.
                </p>

                <p className="mt-2 text-sm leading-6 text-on-surface-variant">
                  Contact support if you want to request account
                  deletion or information about your personal data.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowDeleteInfo(false)}
                aria-label="Close account deletion information"
                className="rounded-lg p-2 text-on-surface-variant hover:bg-surface-container"
              >
                <X size={19} />
              </button>
            </div>

            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setShowDeleteInfo(false)}
                className="rounded-xl border border-outline-variant px-4 py-2.5 text-sm font-semibold text-on-surface hover:bg-surface-container"
              >
                Close
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowDeleteInfo(false);
                  navigate("/support");
                }}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
              >
                Contact Support
                <ArrowRight size={16} aria-hidden="true" />
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
