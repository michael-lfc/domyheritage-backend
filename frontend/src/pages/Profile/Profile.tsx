import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../../services/api";

interface UserProfile {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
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
}

interface Wallet {
  id: string;
  user_id: string;
  balance: string;
  currency: string;
  is_active: boolean;
  created_at: string;
}

interface PropertyImage {
  id: string;
  image_url: string;
  is_primary: boolean;
}

interface Property {
  id: string;
  property_title: string;
  property_type: string;
  property_category: string;
  price: string;
  currency: string;
  address: string;
  city: string;
  state: string;
  bedrooms?: number;
  bathrooms?: number;
  is_verified: boolean;
  availability_status: string;
  view_count: number;
  avg_rating?: number;
  images?: PropertyImage[];
  created_at: string;
}

interface KycDocument {
  id: string;
  document_type: string;
  status: string;
  created_at: string;
}

interface KycStatus {
  kyc_status?: string;
  verification_status?: string;
  kycStatus?: string;
  verificationStatus?: string;
  status?: string;
  is_verified?: boolean;
  bvn_verified?: boolean;
  nin_verified?: boolean;
  documents?: KycDocument[];
}


type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Unwraps API response envelopes such as:
 * { success: true, data: user }
 * { success: true, data: { user: user } }
 * { success: true, data: { data: { user: user } } }
 */
function unwrapApiData<T>(value: unknown): T {
  let current: unknown = value;

  for (let depth = 0; depth < 5; depth += 1) {
    if (!isRecord(current)) {
      break;
    }

    if ("user" in current && isRecord(current.user)) {
      current = current.user;
      continue;
    }

    if ("data" in current && current.data !== undefined) {
      current = current.data;
      continue;
    }

    break;
  }

  return current as T;
}

function normalizeProfile(value: unknown): UserProfile {
  const candidate = unwrapApiData<unknown>(value);

  if (!isRecord(candidate)) {
    throw new Error("The profile API returned an invalid user record.");
  }

  return candidate as unknown as UserProfile;
}

function normalizeWallet(value: unknown): Wallet | null {
  const candidate = unwrapApiData<unknown>(value);

  if (!isRecord(candidate)) {
    return null;
  }

  if (
    typeof candidate.id !== "string" ||
    candidate.balance === undefined
  ) {
    return null;
  }

  return candidate as unknown as Wallet;
}

function normalizeProperties(value: unknown): Property[] {
  let candidate: unknown = value;

  // The documented endpoint can return:
  // data.data.data = property array.
  for (let depth = 0; depth < 5; depth += 1) {
    if (Array.isArray(candidate)) {
      return candidate as Property[];
    }

    if (!isRecord(candidate)) {
      return [];
    }

    if (Array.isArray(candidate.data)) {
      return candidate.data as Property[];
    }

    if (!("data" in candidate)) {
      return [];
    }

    candidate = candidate.data;
  }

  return [];
}


interface UpdateProfileForm {
  first_name: string;
  last_name: string;
  phone: string;
  date_of_birth: string;
  gender: string;
  nationality: string;
  state_of_origin: string;
  address: string;
  city: string;
  state: string;
  country: string;
  bio: string;
  agency_name: string;
  agency_address: string;
  years_experience: string;
  license_number: string;
}

type PreferenceItemProps = {
  icon: string;
  label: string;
  to?: string;
  onClick?: () => void;
  danger?: boolean;
};

function PreferenceItem({
  icon,
  label,
  to,
  onClick,
  danger = false,
}: PreferenceItemProps) {
  const content = (
    <>
      <div className="flex items-center gap-3">
        <span
          className={`material-symbols-outlined text-[21px] ${
            danger ? "text-[#ba1a1a]" : "text-[#00366c]"
          }`}
        >
          {icon}
        </span>

        <span
          className={`text-sm font-medium ${
            danger ? "text-[#ba1a1a]" : "text-[#00366c]"
          }`}
        >
          {label}
        </span>
      </div>

      {!danger && (
        <span className="material-symbols-outlined text-[20px] text-[#737782]">
          chevron_right
        </span>
      )}
    </>
  );

  if (to) {
    return (
      <Link
        to={to}
        className="flex items-center justify-between rounded-lg p-2.5 transition-colors hover:bg-[#eceef1]"
      >
        {content}
      </Link>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center justify-between rounded-lg p-2.5 text-left transition-colors hover:bg-[#eceef1]"
    >
      {content}
    </button>
  );
}

type QuickCardProps = {
  icon: string;
  iconTone: "primary" | "gold";
  title: string;
  description: string;
  to: string;
};

function QuickCard({
  icon,
  iconTone,
  title,
  description,
  to,
}: QuickCardProps) {
  const gold = iconTone === "gold";

  return (
    <Link
      to={to}
      className={`group rounded-[20px] border border-[#e2e8f0] border-l-4 bg-white/80 p-6 backdrop-blur-md transition-all duration-300 hover:-translate-y-0.5 hover:shadow-xl ${
        gold ? "border-l-[#d4a017]" : "border-l-[#00366c]"
      }`}
    >
      <div className="mb-4 flex items-start justify-between">
        <div
          className={`flex h-12 w-12 items-center justify-center rounded-xl ${
            gold ? "bg-[#ffc641]/20" : "bg-[#00366c]/10"
          }`}
        >
          <span
            className={`material-symbols-outlined ${
              gold ? "text-[#795900]" : "text-[#00366c]"
            }`}
          >
            {icon}
          </span>
        </div>

        <span className="material-symbols-outlined text-[#737782] transition-transform group-hover:translate-x-1">
          arrow_forward
        </span>
      </div>

      <h3 className="text-xl font-semibold text-[#00366c]">{title}</h3>

      <p className="mt-1 text-sm leading-6 text-[#424751]">
        {description}
      </p>
    </Link>
  );
}

function formatProfileKycStatus(value?: string | null): string {
  const normalized = (value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[\\s-]+/g, "_");

  if (!normalized) {
    return "Unavailable";
  }

  return normalized
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function isProfileKycVerified(value?: string | null): boolean {
  const normalized = (value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[\\s-]+/g, "_");

  return normalized === "verified" || normalized === "approved";
}

function ProfileHero({
  profile,
  onAvatarChange,
  uploadingAvatar,
}: {
  profile: UserProfile;
  onAvatarChange: (file: File) => void;
  uploadingAvatar: boolean;
}) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const fullName =
    `${profile.first_name || ""} ${profile.last_name || ""}`.trim() ||
    "Heritage Member";

  const avatar =
    profile.avatar ||
    `https://ui-avatars.com/api/?name=${encodeURIComponent(
      fullName,
    )}&background=00366c&color=fff&size=256`;

  return (
    <section className="mb-10 flex flex-col items-center gap-6 md:flex-row md:items-end">
      <div className="relative shrink-0">
        <div className="absolute inset-[-18px] -z-0 rounded-full bg-[#0b4d91]/20 blur-2xl" />

        <div className="relative z-10 h-32 w-32 overflow-hidden rounded-full border-4 border-white shadow-xl">
          <img
            src={avatar}
            alt={fullName}
            className="h-full w-full object-cover"
          />
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];

            if (file) {
              onAvatarChange(file);
            }

            event.target.value = "";
          }}
        />

        <button
          type="button"
          aria-label="Edit profile photo"
          disabled={uploadingAvatar}
          onClick={() => fileInputRef.current?.click()}
          className="absolute bottom-1 right-1 z-20 inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#00366c] bg-white text-[#00366c] shadow-sm transition hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-[#00366c] focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <span className="material-symbols-outlined text-[19px]">
            {uploadingAvatar ? "progress_activity" : "edit"}
          </span>
        </button>
      </div>

      <div className="flex-1 text-center md:text-left">
        <div className="mb-2 flex flex-col items-center gap-2 md:flex-row">
          <h1 className="text-3xl font-bold tracking-tight text-[#00366c] md:text-[40px]">
            {fullName}
          </h1>

          {isProfileKycVerified(profile.kyc_status) && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#ffc641] px-3 py-1 text-xs font-semibold text-[#715300] shadow-sm">
              <span
                className="material-symbols-outlined text-[16px]"
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                verified
              </span>
              Verified Identity
            </span>
          )}
        </div>

        <p className="mb-3 text-base text-[#424751] md:text-lg">
          {profile.bio || "Exclusive Investment Grade Access"}
        </p>

        <div className="flex flex-wrap justify-center gap-2 md:justify-start">
          {profile.role && (
            <span className="rounded-lg border border-[#c2c6d2] bg-[#eceef1] px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#00366c]">
              {profile.role}
            </span>
          )}

          {profile.status && (
            <span className="rounded-lg border border-[#c2c6d2] bg-[#eceef1] px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#00366c]">
              {profile.status}
            </span>
          )}

          {profile.kyc_status && (
            <span className="rounded-lg border border-[#c2c6d2] bg-[#eceef1] px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#00366c]">
              KYC: {formatProfileKycStatus(profile.kyc_status)}
            </span>
          )}
        </div>
      </div>

      <div className="flex w-full gap-2 md:w-auto">
        <Link
          to="/investment-opportunities"
          className="inline-flex flex-1 items-center justify-center rounded-xl border border-[#00366c] bg-white px-5 py-2.5 text-center text-sm font-semibold text-[#00366c] shadow-sm transition hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-[#00366c] focus:ring-offset-2 md:flex-none"
        >
          Manage Assets
        </Link>

        <Link
          to="/help"
          className="flex-1 rounded-xl border-2 border-[#00366c] px-5 py-3 text-center text-sm font-semibold text-[#00366c] transition-colors hover:bg-[#00366c]/5 md:flex-none"
        >
          Support
        </Link>
      </div>
    </section>
  );
}

function WalletCard({ wallet }: { wallet: Wallet | null }) {
  if (!wallet) {
    return (
      <section className="rounded-[20px] border border-[#e2e8f0] bg-white/80 p-6 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#00366c]/10">
            <span className="material-symbols-outlined text-[#00366c]">
              account_balance_wallet
            </span>
          </div>

          <div>
            <h2 className="text-xl font-semibold text-[#00366c]">
              Digital Wallet
            </h2>
            <p className="text-sm text-[#737782]">
              Wallet information unavailable.
            </p>
          </div>
        </div>
      </section>
    );
  }

  const balance = Number(wallet.balance || 0);

  const formattedBalance = new Intl.NumberFormat("en-NG", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(balance);

  return (
    <section className="rounded-[20px] border border-[#e2e8f0] bg-white/80 p-6 backdrop-blur-md">
      <div className="mb-5 flex items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.15em] text-[#737782]">
            Digital Wallet
          </p>

          <h2 className="mt-1 text-2xl font-bold text-[#00366c]">
            {wallet.currency} {formattedBalance}
          </h2>
        </div>

        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#00366c]/10">
          <span className="material-symbols-outlined text-[#00366c]">
            account_balance_wallet
          </span>
        </div>
      </div>

      <div className="flex items-center justify-between rounded-xl bg-[#f2f4f7] p-4">
        <span className="text-sm text-[#424751]">Wallet status</span>

        <span
          className={`rounded px-2 py-1 text-[10px] font-bold uppercase ${
            wallet.is_active
              ? "bg-[#dcfce7] text-[#15803d]"
              : "bg-[#ffdad6] text-[#ba1a1a]"
          }`}
        >
          {wallet.is_active ? "Active" : "Inactive"}
        </span>
      </div>

      <Link
        to="/wallet"
        className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#00366c] bg-white px-5 py-2.5 text-sm font-semibold text-[#00366c] shadow-sm transition hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-[#00366c] focus:ring-offset-2"
      >
        View Wallet
        <span className="material-symbols-outlined text-[18px]">
          arrow_forward
        </span>
      </Link>
    </section>
  );
}


function normalizeKycStatus(value: unknown): KycStatus | null {
  const statusKeys = [
    "kyc_status",
    "verification_status",
    "kycStatus",
    "verificationStatus",
    "status",
    "role",
  ];

  const validStatuses = new Set([
    "verified",
    "approved",
    "pending",
    "submitted",
    "rejected",
    "declined",
    "in_review",
    "under_review",
    "processing",
  ]);

  const visited = new Set<object>();
  const queue: Array<{ value: unknown; depth: number }> = [
    { value, depth: 0 },
  ];

  let fallback: KycStatus | null = null;

  while (queue.length > 0) {
    const currentItem = queue.shift()!;
    const currentValue = currentItem.value;
    const depth = currentItem.depth;

    if (!isRecord(currentValue) || visited.has(currentValue)) {
      continue;
    }

    visited.add(currentValue);

    const rawStatus = statusKeys
      .map((key) => currentValue[key])
      .find(
        (item) =>
          typeof item === "string" &&
          item.trim() !== "" &&
          validStatuses.has(
            item.trim().toLowerCase().replace(/[\s-]+/g, "_"),
          ),
      );

    const normalizedStatus =
      typeof rawStatus === "string"
        ? rawStatus.trim().toLowerCase().replace(/[\s-]+/g, "_")
        : undefined;

    const bvnVerified =
      typeof currentValue.bvn_verified === "boolean"
        ? currentValue.bvn_verified
        : undefined;

    const ninVerified =
      typeof currentValue.nin_verified === "boolean"
        ? currentValue.nin_verified
        : undefined;

    const documents = Array.isArray(currentValue.documents)
      ? currentValue.documents.filter(
          (item): item is KycDocument =>
            isRecord(item) &&
            typeof item.id === "string" &&
            typeof item.document_type === "string" &&
            typeof item.status === "string" &&
            typeof item.created_at === "string",
        )
      : undefined;

    if (normalizedStatus) {
      return {
        kyc_status: normalizedStatus,
        verification_status: normalizedStatus,
        status: normalizedStatus,
        is_verified:
          typeof currentValue.is_verified === "boolean"
            ? currentValue.is_verified
            : undefined,
        bvn_verified: bvnVerified,
        nin_verified: ninVerified,
        documents,
      };
    }

    if (
      !fallback &&
      (bvnVerified !== undefined ||
        ninVerified !== undefined ||
        documents !== undefined)
    ) {
      fallback = {
        bvn_verified: bvnVerified,
        nin_verified: ninVerified,
        documents,
      };
    }

    if (depth < 8) {
      for (const nested of Object.values(currentValue)) {
        if (nested !== null && typeof nested === "object") {
          queue.push({
            value: nested,
            depth: depth + 1,
          });
        }
      }
    }
  }

  return fallback;
}

function KycCard({
  kyc,
  profileKycStatus,
}: {
  kyc: KycStatus | null;
  profileKycStatus?: string;
}) {
  const statusLabel = formatProfileKycStatus(profileKycStatus);

  return (
    <section className="relative overflow-hidden rounded-[20px] bg-gradient-to-br from-[#00366c] to-[#0b4d91] p-6 text-white shadow-xl">
      <div className="relative z-10">
        <div className="mb-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.15em] text-[#d5e3ff]">
              Identity Verification
            </p>

            <h2 className="mt-1 text-xl font-semibold">KYC Status</h2>
          </div>

          <span className="material-symbols-outlined text-[#ffc641]">
            verified_user
          </span>
        </div>

        <div className="mb-4 rounded-xl bg-white/10 p-4">
          <div className="flex items-center justify-between">
            <span className="text-sm text-[#d5e3ff]">Status</span>

            <span className="rounded bg-[#ffc641] px-2 py-1 text-[10px] font-bold uppercase text-[#715300]">
              {statusLabel}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-white/10 p-3">
            <p className="text-xs text-[#d5e3ff]">BVN</p>
            <p className="mt-1 font-semibold">
              {kyc?.bvn_verified === true
                ? "Verified"
                : kyc?.bvn_verified === false
                  ? "Pending"
                  : "Unavailable"}
            </p>
          </div>

          <div className="rounded-xl bg-white/10 p-3">
            <p className="text-xs text-[#d5e3ff]">NIN</p>
            <p className="mt-1 font-semibold">
              {kyc?.nin_verified === true
                ? "Verified"
                : kyc?.nin_verified === false
                  ? "Pending"
                  : "Unavailable"}
            </p>
          </div>
        </div>

        <Link
          to="/identity-verification"
          className="mt-5 block w-full rounded-lg border border-white/20 bg-white/10 py-2.5 text-center text-sm font-semibold transition-colors hover:bg-white/20"
        >
          View Verification
        </Link>
      </div>

      <div className="absolute -bottom-10 -right-8 opacity-10">
        <span className="material-symbols-outlined text-[130px]">
          shield
        </span>
      </div>
    </section>
  );
}

function AccountPreferences({
  onTerminateSession,
}: {
  onTerminateSession: () => void;
}) {
  return (
    <section className="rounded-[20px] border border-[#e2e8f0] bg-white/80 p-4 backdrop-blur-md">
      <h2 className="mb-3 px-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#737782]">
        Account Preferences
      </h2>

      <div className="space-y-1">
        <PreferenceItem
          icon="person"
          label="Personal Information"
          to="/settings"
        />

        <PreferenceItem
          icon="notifications"
          label="Notifications"
          to="/notifications"
        />

        <PreferenceItem
          icon="language"
          label="Region & Currency"
          to="/settings"
        />

        <PreferenceItem
          icon="logout"
          label="Terminate Session"
          danger
          onClick={onTerminateSession}
        />
      </div>
    </section>
  );
}

function PropertyShowcase({ property }: { property: Property | null }) {
  if (!property) {
    return (
      <Link
        to="/properties"
        className="group relative block h-48 overflow-hidden rounded-[20px] border border-[#c2c6d2] bg-[#00366c] shadow-lg"
      >
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="text-center text-white">
            <span className="material-symbols-outlined text-4xl">
              home_work
            </span>

            <p className="mt-2 text-sm font-medium">No properties yet</p>
          </div>
        </div>
      </Link>
    );
  }

  const primaryImage =
    property.images?.find((image) => image.is_primary)?.image_url ||
    property.images?.[0]?.image_url;

  return (
    <Link
      to="/properties"
      className="group relative block h-48 overflow-hidden rounded-[20px] border border-[#c2c6d2] bg-[#00366c] shadow-lg"
    >
      {primaryImage ? (
        <img
          src={primaryImage}
          alt={property.property_title}
          className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
        />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="material-symbols-outlined text-6xl text-white/30">
            home_work
          </span>
        </div>
      )}

      <div className="absolute inset-0 bg-gradient-to-t from-[#00366c]/90 via-[#00366c]/20 to-transparent" />

      <div className="absolute bottom-4 left-4 z-10 text-white">
        <p className="text-[11px] uppercase tracking-wider opacity-80">
          Latest Property
        </p>

        <h3 className="mt-1 line-clamp-1 text-xl font-semibold">
          {property.property_title}
        </h3>

        <p className="mt-1 text-xs opacity-80">
          {property.city}, {property.state}
        </p>
      </div>

      <span className="material-symbols-outlined absolute right-4 top-4 z-10 text-white opacity-0 transition-opacity group-hover:opacity-100">
        arrow_forward
      </span>
    </Link>
  );
}

function ProfileDetails({
  profile,
  onEdit,
}: {
  profile: UserProfile;
  onEdit: () => void;
}) {
  return (
    <section className="rounded-[20px] border border-[#e2e8f0] bg-white/80 p-6 backdrop-blur-md">
      <div className="mb-5 flex items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.15em] text-[#737782]">
            Account
          </p>

          <h2 className="mt-1 text-xl font-semibold text-[#00366c]">
            Personal Information
          </h2>
        </div>

        <button
          type="button"
          onClick={onEdit}
          className="flex items-center gap-1 rounded-lg border border-[#00366c] px-3 py-2 text-sm font-semibold text-[#00366c] hover:bg-[#00366c]/5"
        >
          <span className="material-symbols-outlined text-[18px]">edit</span>
          Edit
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Detail label="First Name" value={profile.first_name} />
        <Detail label="Last Name" value={profile.last_name} />
        <Detail label="Email" value={profile.email} />
        <Detail label="Phone" value={profile.phone} />
        <Detail label="Nationality" value={profile.nationality} />
        <Detail label="State of Origin" value={profile.state_of_origin} />
        <Detail label="City" value={profile.city} />
        <Detail label="State" value={profile.state} />
      </div>
    </section>
  );
}

function Detail({
  label,
  value,
}: {
  label: string;
  value?: string | number | null;
}) {
  return (
    <div className="rounded-xl bg-[#f2f4f7] p-4">
      <p className="text-xs font-medium text-[#737782]">{label}</p>

      <p className="mt-1 truncate text-sm font-semibold text-[#00366c]">
        {value || "Not provided"}
      </p>
    </div>
  );
}

function EditProfileModal({
  profile,
  onClose,
  onSaved,
}: {
  profile: UserProfile;
  onClose: () => void;
  onSaved: (profile: UserProfile) => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [form, setForm] = useState<UpdateProfileForm>({
    first_name: profile.first_name || "",
    last_name: profile.last_name || "",
    phone: profile.phone || "",
    date_of_birth: profile.date_of_birth
      ? profile.date_of_birth.slice(0, 10)
      : "",
    gender: profile.gender || "",
    nationality: profile.nationality || "",
    state_of_origin: profile.state_of_origin || "",
    address: profile.address || "",
    city: profile.city || "",
    state: profile.state || "",
    country: profile.country || "",
    bio: profile.bio || "",
    agency_name: profile.agency_name || "",
    agency_address: profile.agency_address || "",
    years_experience:
      profile.years_experience !== null &&
      profile.years_experience !== undefined
        ? String(profile.years_experience)
        : "",
    license_number: profile.license_number || "",
  });

  const updateField = (
    field: keyof UpdateProfileForm,
    value: string,
  ) => {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError("");

    try {
      const yearsExperience = form.years_experience.trim()
        ? Number(form.years_experience)
        : undefined;

      if (
        yearsExperience !== undefined &&
        (!Number.isFinite(yearsExperience) || yearsExperience < 0)
      ) {
        throw new Error("Years of experience must be a valid non-negative number.");
      }

      const gender = form.gender.trim().toLowerCase();

      if (gender && !["male", "female"].includes(gender)) {
        throw new Error("Please select Male or Female for gender.");
      }

      // Match the documented PATCH contract. Required identity fields are
      // always sent; optional empty fields are omitted.
      const payload = {
        first_name: form.first_name.trim(),
        last_name: form.last_name.trim(),
        phone: form.phone.trim(),
        ...(form.date_of_birth.trim()
          ? { date_of_birth: form.date_of_birth.trim() }
          : {}),
        ...(gender ? { gender } : {}),
        ...(form.nationality.trim()
          ? { nationality: form.nationality.trim() }
          : {}),
        ...(form.state_of_origin.trim()
          ? { state_of_origin: form.state_of_origin.trim() }
          : {}),
        ...(form.address.trim() ? { address: form.address.trim() } : {}),
        ...(form.city.trim() ? { city: form.city.trim() } : {}),
        ...(form.state.trim() ? { state: form.state.trim() } : {}),
        ...(form.country.trim() ? { country: form.country.trim() } : {}),
        ...(form.bio.trim() ? { bio: form.bio.trim() } : {}),
        ...(form.agency_name.trim()
          ? { agency_name: form.agency_name.trim() }
          : {}),
        ...(form.agency_address.trim()
          ? { agency_address: form.agency_address.trim() }
          : {}),
        ...(yearsExperience !== undefined
          ? { years_experience: yearsExperience }
          : {}),
        ...(form.license_number.trim()
          ? { license_number: form.license_number.trim() }
          : {}),
      };

      const response = await api<unknown>("/user/update-me", {
        method: "PATCH",
        body: JSON.stringify(payload),
      });

      // The documented response is { success, data: { message, user } }.
      // Some responses may contain only a partial user object.
      const responseProfile = normalizeProfile(response);
      const updatedProfile: UserProfile = {
        ...profile,
        ...payload,
        ...responseProfile,
        id: responseProfile.id || profile.id,
        email: responseProfile.email || profile.email,
      };

      onSaved(updatedProfile);
      onClose();
    } catch (err) {
      const requestError = err as {
        status?: number;
        data?: { message?: string | string[]; error?: string };
        message?: string;
      };

      const status = requestError.status;
      const serverMessage = requestError.data?.message;
      const message = Array.isArray(serverMessage)
        ? serverMessage.join(" ")
        : serverMessage || requestError.data?.error || requestError.message || "";

      console.error("[Profile] Update failed", {
        status,
        message,
        response: requestError.data,
      });

      if (status && status >= 500) {
        setError(
          message && message.length < 300
            ? `Profile update failed (HTTP ${status}): ${message}`
            : `Profile update failed (HTTP ${status}). Check the browser console and Network response for details.`,
        );
      } else if (
        /date_of_birth|date of birth|invalid date|gender/i.test(message)
      ) {
        setError(
          message || "Please check your date of birth and select a valid gender before saving.",
        );
      } else if (message) {
        setError(message);
      } else {
        setError(
          status
            ? `Profile update failed (HTTP ${status}). Please check the submitted details.`
            : "Unable to update your profile. Check your connection and try again.",
        );
      }
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    "w-full rounded-lg border border-[#c2c6d2] bg-white px-3 py-2.5 text-sm text-[#191c1e] outline-none focus:border-[#00366c] focus:ring-2 focus:ring-[#00366c]/10";

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center bg-[#001b3c]/50 p-4 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-[#00366c]">
              Edit Personal Information
            </h2>

            <p className="mt-1 text-sm text-[#737782]">
              Update the information stored on your account.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-[#f2f4f7]"
          >
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        {error && (
          <div className="mb-5 rounded-lg border border-[#fecaca] bg-[#fef2f2] p-3 text-sm text-[#b91c1c]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField
              label="First Name"
              value={form.first_name}
              onChange={(value) => updateField("first_name", value)}
              inputClass={inputClass}
            />

            <FormField
              label="Last Name"
              value={form.last_name}
              onChange={(value) => updateField("last_name", value)}
              inputClass={inputClass}
            />

            <FormField
              label="Phone"
              value={form.phone}
              onChange={(value) => updateField("phone", value)}
              inputClass={inputClass}
            />

            <FormField
              label="Date of Birth"
              type="date"
              value={form.date_of_birth}
              onChange={(value) => updateField("date_of_birth", value)}
              inputClass={inputClass}
            />

            <div className="space-y-1.5">
              <label
                htmlFor="profile-gender"
                className="block text-sm font-medium text-[#30343b]"
              >
                Gender
              </label>
              <select
                id="profile-gender"
                value={form.gender.toLowerCase()}
                onChange={(event) => updateField("gender", event.target.value)}
                className={inputClass}
              >
                <option value="">Select gender</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
              </select>
            </div>

            <FormField
              label="Nationality"
              value={form.nationality}
              onChange={(value) => updateField("nationality", value)}
              inputClass={inputClass}
            />

            <FormField
              label="State of Origin"
              value={form.state_of_origin}
              onChange={(value) => updateField("state_of_origin", value)}
              inputClass={inputClass}
            />

            <FormField
              label="City"
              value={form.city}
              onChange={(value) => updateField("city", value)}
              inputClass={inputClass}
            />

            <FormField
              label="State"
              value={form.state}
              onChange={(value) => updateField("state", value)}
              inputClass={inputClass}
            />

            <FormField
              label="Country"
              value={form.country}
              onChange={(value) => updateField("country", value)}
              inputClass={inputClass}
            />

            <FormField
              label="Agency Name"
              value={form.agency_name}
              onChange={(value) => updateField("agency_name", value)}
              inputClass={inputClass}
            />

            <FormField
              label="Years of Experience"
              type="number"
              value={form.years_experience}
              onChange={(value) =>
                updateField("years_experience", value)
              }
              inputClass={inputClass}
            />

            <FormField
              label="License Number"
              value={form.license_number}
              onChange={(value) =>
                updateField("license_number", value)
              }
              inputClass={inputClass}
            />

            <div className="sm:col-span-2">
              <FormField
                label="Address"
                value={form.address}
                onChange={(value) => updateField("address", value)}
                inputClass={inputClass}
              />
            </div>

            <div className="sm:col-span-2">
              <FormField
                label="Agency Address"
                value={form.agency_address}
                onChange={(value) =>
                  updateField("agency_address", value)
                }
                inputClass={inputClass}
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-sm font-medium text-[#424751]">
                Bio
              </label>

              <textarea
                value={form.bio}
                onChange={(event) =>
                  updateField("bio", event.target.value)
                }
                rows={4}
                className={inputClass}
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 border-t border-[#e2e8f0] pt-5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#c2c6d2] px-5 py-2.5 text-sm font-semibold text-[#424751]"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center justify-center rounded-xl border border-[#00366c] bg-white px-5 py-2.5 text-sm font-semibold text-[#00366c] shadow-sm transition hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-[#00366c] focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function FormField({
  label,
  value,
  onChange,
  inputClass,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  inputClass: string;
  type?: string;
}) {
  return (
    <div>
      <label className="mb-1.5 block text-sm font-medium text-[#424751]">
        {label}
      </label>

      <input
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={inputClass}
      />
    </div>
  );
}

export default function Profile() {
  const navigate = useNavigate();

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [properties, setProperties] = useState<Property[]>([]);
  const [kyc, setKyc] = useState<KycStatus | null>(null);

  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState("");
  const [signedOut, setSignedOut] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [editingProfile, setEditingProfile] = useState(false);

  useEffect(() => {
    let mounted = true;

    const loadProfilePage = async () => {
      setLoading(true);
      setPageError("");

      try {
        const [
          profileResponse,
          walletResponse,
          propertiesResponse,
          kycResponse,
        ] = await Promise.all([
          api<unknown>("/user/fetch-user"),
          api<unknown>("/user/my-wallet"),
          api<unknown>("/user/my-properties"),
          api<KycStatus>("/verification/my-status"),
        ]);

        if (!mounted) {
          return;
        }

        setProfile(normalizeProfile(profileResponse));
        setWallet(normalizeWallet(walletResponse));
        setProperties(normalizeProperties(propertiesResponse));
        console.log(
          "[Profile KYC] Raw /verification/my-status response:",
          kycResponse,
        );
        console.log(
          "[Profile KYC] Normalized status:",
          normalizeKycStatus(kycResponse),
        );
        setKyc(normalizeKycStatus(kycResponse));
      } catch (error) {
        if (!mounted) {
          return;
        }

        const status =
          error instanceof Error
            ? (
                error as Error & {
                  status?: number;
                }
              ).status
            : undefined;

        if (status === 401) {
          localStorage.removeItem("access_token");
          localStorage.removeItem("refresh_token");
          navigate("/login", { replace: true });
          return;
        }

        setPageError(
          error instanceof Error
            ? error.message
            : "Unable to load your profile.",
        );
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    loadProfilePage();

    return () => {
      mounted = false;
    };
  }, [navigate]);

  const handleAvatarChange = async (file: File) => {
    if (file.size > 2 * 1024 * 1024) {
      setPageError("Avatar image must not exceed 2MB.");
      return;
    }

    setUploadingAvatar(true);
    setPageError("");

    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await api<unknown>("/user/update-avatar", {
        method: "POST",
        body: formData,
      });

      const updatedProfile = normalizeProfile(response);

      setProfile((current) => ({
        ...current,
        ...updatedProfile,
      }));
    } catch (error) {
      setPageError(
        error instanceof Error
          ? error.message
          : "Unable to update your avatar.",
      );
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleProfileSaved = (updatedProfile: UserProfile) => {
    setProfile((current) =>
      current
        ? { ...current, ...updatedProfile }
        : updatedProfile,
    );
  };

  const handleLogout = async () => {
    const refreshToken = localStorage.getItem("refresh_token");

    setSigningOut(true);

    try {
      if (refreshToken) {
        await api("/user/logout", {
          method: "POST",
          body: JSON.stringify({
            refresh_token: refreshToken,
          }),
        });
      }
    } catch (error) {
      console.error("Logout API request failed:", error);
    } finally {
      localStorage.removeItem("access_token");
      localStorage.removeItem("refresh_token");
      sessionStorage.removeItem("password_reset_email");

      navigate("/login", { replace: true });
    }
  };

  if (loading) {
    return (
      <main className="min-h-screen bg-[#f7f9fc] px-5 py-8 md:px-12 md:py-10">
        <div className="mx-auto max-w-[1280px]">
          <div className="animate-pulse">
            <div className="mb-10 flex items-center gap-6">
              <div className="h-32 w-32 rounded-full bg-[#e2e8f0]" />

              <div className="flex-1">
                <div className="h-10 w-64 rounded bg-[#e2e8f0]" />
                <div className="mt-3 h-5 w-80 rounded bg-[#e2e8f0]" />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
              <div className="space-y-6 md:col-span-8">
                <div className="h-48 rounded-[20px] bg-[#e2e8f0]" />
                <div className="h-48 rounded-[20px] bg-[#e2e8f0]" />
              </div>

              <div className="space-y-6 md:col-span-4">
                <div className="h-48 rounded-[20px] bg-[#e2e8f0]" />
                <div className="h-48 rounded-[20px] bg-[#e2e8f0]" />
              </div>
            </div>
          </div>
        </div>
      </main>
    );
  }

  if (!profile) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f7f9fc] px-5">
        <div className="w-full max-w-md rounded-2xl bg-white p-8 text-center shadow-xl">
          <span className="material-symbols-outlined text-5xl text-[#ba1a1a]">
            error
          </span>

          <h1 className="mt-4 text-xl font-bold text-[#00366c]">
            Unable to load profile
          </h1>

          <p className="mt-2 text-sm text-[#737782]">
            {pageError || "Please log in again and try again."}
          </p>

          <button
            type="button"
            onClick={() => navigate("/login")}
            className="mt-5 inline-flex items-center justify-center rounded-xl border border-[#00366c] bg-white px-5 py-2.5 text-sm font-semibold text-[#00366c] shadow-sm transition hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-[#00366c] focus:ring-offset-2"
          >
            Go to Login
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#f7f9fc] px-5 py-8 pb-24 md:px-12 md:py-10">
      <div className="mx-auto max-w-[1280px]">
        {pageError && (
          <div className="mb-6 flex items-center justify-between gap-4 rounded-xl border border-[#fecaca] bg-[#fef2f2] p-4 text-sm text-[#b91c1c]">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[20px]">
                error
              </span>
              {pageError}
            </div>

            <button
              type="button"
              onClick={() => setPageError("")}
              className="text-[#b91c1c]"
            >
              <span className="material-symbols-outlined text-[20px]">
                close
              </span>
            </button>
          </div>
        )}

        <ProfileHero
          profile={profile}
          onAvatarChange={handleAvatarChange}
          uploadingAvatar={uploadingAvatar}
        />

        <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
          <div className="space-y-6 md:col-span-8">
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
              <QuickCard
                icon="description"
                iconTone="gold"
                title="Document Vault"
                description="Access your active legal deeds, property titles, and verification documents."
                to="/document-vault"
              />

              <QuickCard
                icon="trending_up"
                iconTone="primary"
                title="Investment Portfolio"
                description="View your real estate holdings and investment performance."
                to="/investment-opportunities"
              />
            </div>

            <ProfileDetails
              profile={profile}
              onEdit={() => setEditingProfile(true)}
            />

            <WalletCard wallet={wallet} />

            <section className="rounded-[20px] border border-[#e2e8f0] bg-white/80 p-6 backdrop-blur-md">
              <div className="mb-5 flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.15em] text-[#737782]">
                    Properties
                  </p>

                  <h2 className="mt-1 text-xl font-semibold text-[#00366c]">
                    My Properties
                  </h2>
                </div>

                <span className="rounded-full bg-[#00366c]/10 px-3 py-1 text-xs font-bold text-[#00366c]">
                  {properties.length}
                </span>
              </div>

              {properties.length === 0 ? (
                <div className="rounded-xl bg-[#f2f4f7] p-6 text-center">
                  <span className="material-symbols-outlined text-4xl text-[#737782]">
                    home_work
                  </span>

                  <p className="mt-2 text-sm font-medium text-[#424751]">
                    You have not listed any properties yet.
                  </p>

                  <Link
                    to="/explore-properties"
                    className="mt-4 inline-flex items-center justify-center rounded-xl border border-[#00366c] bg-white px-5 py-2.5 text-sm font-semibold text-[#00366c] shadow-sm transition hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-[#00366c] focus:ring-offset-2"
                  >
                    Explore Properties
                  </Link>
                </div>
              ) : (
                <div className="space-y-3">
                  {properties.slice(0, 3).map((property) => (
                    <div
                      key={property.id}
                      className="flex items-center justify-between gap-4 rounded-xl border border-[#c2c6d2]/40 bg-[#f2f4f7] p-4"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#00366c]">
                          {property.property_title}
                        </p>

                        <p className="mt-1 text-xs text-[#424751]">
                          {property.city}, {property.state}
                        </p>
                      </div>

                      <div className="shrink-0 text-right">
                        <p className="text-sm font-bold text-[#00366c]">
                          {property.currency}{" "}
                          {Number(property.price || 0).toLocaleString(
                            "en-NG",
                          )}
                        </p>

                        <span
                          className={`mt-1 inline-block rounded px-2 py-1 text-[10px] font-bold uppercase ${
                            property.is_verified
                              ? "bg-[#dcfce7] text-[#15803d]"
                              : "bg-[#fef3c7] text-[#92400e]"
                          }`}
                        >
                          {property.is_verified
                            ? "Verified"
                            : "Pending"}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          <aside className="space-y-6 md:col-span-4">
            <KycCard kyc={kyc} profileKycStatus={profile.kyc_status} />

            <AccountPreferences
              onTerminateSession={() => setSignedOut(true)}
            />

            <PropertyShowcase
              property={properties.length > 0 ? properties[0] : null}
            />
          </aside>
        </div>
      </div>

      {signedOut && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#001b3c]/40 p-5 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#ffdad6]">
              <span className="material-symbols-outlined text-[#ba1a1a]">
                logout
              </span>
            </div>

            <h2 className="mt-4 text-center text-lg font-semibold text-[#191c1e]">
              Terminate Session?
            </h2>

            <p className="mt-2 text-center text-sm leading-6 text-[#424751]">
              You will be signed out of this device.
            </p>

            <div className="mt-5 flex gap-3">
              <button
                type="button"
                disabled={signingOut}
                onClick={() => setSignedOut(false)}
                className="flex-1 rounded-lg border border-[#c2c6d2] px-4 py-2.5 text-sm font-semibold text-[#424751] disabled:opacity-60"
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={signingOut}
                onClick={handleLogout}
                className="flex-1 rounded-lg bg-[#ba1a1a] px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
              >
                {signingOut ? "Signing Out..." : "Sign Out"}
              </button>
            </div>
          </div>
        </div>
      )}

      {editingProfile && (
        <EditProfileModal
          profile={profile}
          onClose={() => setEditingProfile(false)}
          onSaved={handleProfileSaved}
        />
      )}
    </main>
  );
}
