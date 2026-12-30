import { useEffect, useMemo, useState } from "react";
import type { ChangeEvent } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Bell,
  Check,
  CheckCircle2,
  ChevronDown,
  FileCheck2,
  FileText,
  Globe2,
  Menu,
  MessageCircle,
  Upload,
  User,
  X,
} from "lucide-react";
import { api } from "../../services/api";

type Currency = "USD" | "EUR" | "GBP";

type UserProfile = {
  id?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  role?: string;
  status?: string;
  is_verified?: boolean;
  kyc_status?: string;
  avatar?: string | null;
  phone?: string;
};

type VerificationDocument = {
  id: string;
  document_type: string;
  status: string;
  created_at: string;
};

type VerificationStatus = {
  kyc_status?: string;
  is_verified?: boolean;
  bvn_verified?: boolean;
  nin_verified?: boolean;
  documents?: VerificationDocument[];
};

type ApiResponse<T> = {
  success?: boolean;
  data?: T;
  message?: string;
};

type UploadedFileResponse = {
  url?: string;
  secure_url?: string;
  file_url?: string;
  document_url?: string;
  data?: {
    url?: string;
    secure_url?: string;
    file_url?: string;
    document_url?: string;
  };
};

type ChecklistItem = {
  label: string;
  documentTypes: string[];
};

const checklistItems: ChecklistItem[] = [
  {
    label: "Proof of Identity (Passport)",
    documentTypes: ["passport", "identity", "proof_of_identity"],
  },
  {
    label: "Proof of Income (3 Months)",
    documentTypes: ["proof_of_income", "income", "payslip"],
  },
  {
    label: "Proof of Address (Utility Bill)",
    documentTypes: ["proof_of_address", "utility_bill", "address"],
  },
  {
    label: "Bank Statements",
    documentTypes: ["bank_statement", "bank_statements"],
  },
];

const formatDocumentType = (value: string) =>
  value
    .replace(/[_-]/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());

const getInitials = (profile: UserProfile | null) => {
  const first = profile?.first_name?.charAt(0) ?? "";
  const last = profile?.last_name?.charAt(0) ?? "";

  return `${first}${last}`.toUpperCase() || "U";
};

const getUploadedUrl = (response: UploadedFileResponse): string => {
  return (
    response.url ||
    response.secure_url ||
    response.file_url ||
    response.document_url ||
    response.data?.url ||
    response.data?.secure_url ||
    response.data?.file_url ||
    response.data?.document_url ||
    ""
  );
};

const normalize = (value: string) =>
  value.toLowerCase().replace(/[\s-]/g, "_");

const matchesChecklistItem = (
  documentType: string,
  checklistItem: ChecklistItem,
) => {
  const normalizedType = normalize(documentType);

  return checklistItem.documentTypes.some(
    (type) => normalize(type) === normalizedType,
  );
};

const getErrorMessage = (error: unknown, fallback: string) => {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  if (typeof error === "string" && error) {
    return error;
  }

  return fallback;
};

export default function DiasporaMortgageSupport() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [loanAmount, setLoanAmount] = useState("250000");
  const [currency, setCurrency] = useState<Currency>("USD");
  const [term, setTerm] = useState("20");
  const [monthlyPayment, setMonthlyPayment] = useState<number | null>(null);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [verification, setVerification] =
    useState<VerificationStatus | null>(null);

  const [loadingProfile, setLoadingProfile] = useState(true);
  const [loadingVerification, setLoadingVerification] = useState(true);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [selectedDocumentType, setSelectedDocumentType] = useState(
    "proof_of_identity",
  );

  const [uploading, setUploading] = useState(false);
  const [uploadMessage, setUploadMessage] = useState("");
  const [uploadError, setUploadError] = useState("");

  const [notice, setNotice] = useState("");

  const fetchProfile = async () => {
    try {
      setLoadingProfile(true);

      const response = await api("/user/fetch-user");

      const payload = response as ApiResponse<UserProfile>;

      setProfile(payload?.data ?? null);
    } catch (error) {
      setNotice(
        getErrorMessage(
          error,
          "Unable to load your profile. Please try again.",
        ),
      );
    } finally {
      setLoadingProfile(false);
    }
  };

  const fetchVerificationStatus = async () => {
    try {
      setLoadingVerification(true);

      const response = await api("/verification/my-status");

      const payload = response as ApiResponse<VerificationStatus>;

      setVerification(payload?.data ?? null);
    } catch (error) {
      setNotice(
        getErrorMessage(
          error,
          "Unable to load your document verification status.",
        ),
      );
    } finally {
      setLoadingVerification(false);
    }
  };

  useEffect(() => {
    void fetchProfile();
    void fetchVerificationStatus();
  }, []);

  const documentStatus = useMemo(() => {
    return checklistItems.map((item) => {
      const matchingDocuments =
        verification?.documents?.filter((document) =>
          matchesChecklistItem(document.document_type, item),
        ) ?? [];

      const approved = matchingDocuments.some(
        (document) =>
          normalize(document.status) === "approved" ||
          normalize(document.status) === "verified",
      );

      const pending = matchingDocuments.some(
        (document) => normalize(document.status) === "pending",
      );

      return {
        ...item,
        approved,
        pending,
        uploaded: matchingDocuments.length > 0,
      };
    });
  }, [verification]);

  const completedDocuments = documentStatus.filter(
    (item) => item.approved || item.pending,
  ).length;

  const calculateRepayment = () => {
    const principal = Number(loanAmount.replace(/,/g, ""));

    if (!Number.isFinite(principal) || principal <= 0) {
      setNotice("Enter a valid loan amount.");
      return;
    }

    const years = Number(term);
    const annualRate = 0.045;
    const monthlyRate = annualRate / 12;
    const numberOfPayments = years * 12;

    const payment =
      (principal *
        monthlyRate *
        Math.pow(1 + monthlyRate, numberOfPayments)) /
      (Math.pow(1 + monthlyRate, numberOfPayments) - 1);

    setMonthlyPayment(payment);
    setNotice("Mortgage estimate calculated successfully.");
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;

    setUploadError("");
    setUploadMessage("");

    if (!file) {
      setSelectedFile(null);
      return;
    }

    const allowedTypes = ["application/pdf", "image/jpeg", "image/png"];

    if (!allowedTypes.includes(file.type)) {
      setSelectedFile(null);
      setUploadError("Please select a PDF, JPG, or PNG file.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setSelectedFile(null);
      setUploadError("The selected file must not exceed 5MB.");
      return;
    }

    setSelectedFile(file);
  };

  const uploadDocument = async () => {
    if (!selectedFile) {
      setUploadError("Please select a document first.");
      return;
    }

    if (!selectedDocumentType) {
      setUploadError("Please select a document type.");
      return;
    }

    try {
      setUploading(true);
      setUploadError("");
      setUploadMessage("");

      const formData = new FormData();
      formData.append("file", selectedFile);

      const uploadResponse = (await api("/upload", {
        method: "POST",
        body: formData,
      })) as UploadedFileResponse;

      const documentUrl = getUploadedUrl(uploadResponse);

      if (!documentUrl) {
        throw new Error(
          "The file was uploaded, but no document URL was returned by the server.",
        );
      }

      await api("/verification/document", {
        method: "POST",
        body: JSON.stringify({
          document_type: selectedDocumentType,
          document_url: documentUrl,
        }),
      });

      setSelectedFile(null);
      setUploadMessage(
        "Document uploaded successfully and submitted for verification.",
      );

      const fileInput = document.getElementById(
        "diaspora-document-upload",
      ) as HTMLInputElement | null;

      if (fileInput) {
        fileInput.value = "";
      }

      await fetchVerificationStatus();
    } catch (error) {
      setUploadError(
        getErrorMessage(
          error,
          "Unable to upload the document. Please try again.",
        ),
      );
    } finally {
      setUploading(false);
    }
  };

  const profileName = loadingProfile
    ? "Diaspora Member"
    : `${profile?.first_name ?? ""} ${profile?.last_name ?? ""}`.trim() ||
      "Diaspora Member";

  const avatarUrl = profile?.avatar ?? "";

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-slate-900">
      <header className="sticky top-0 z-50 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#00366c] text-white">
              <Globe2 size={20} />
            </div>

            <div>
              <p className="text-base font-bold tracking-tight text-[#00366c]">
                DomyHeritage
              </p>
              <p className="text-[10px] font-medium uppercase tracking-widest text-slate-500">
                Diaspora Finance Desk
              </p>
            </div>
          </Link>

          <nav className="hidden items-center gap-7 md:flex">
            <Link
              to="/"
              className="text-sm font-medium text-slate-600 transition hover:text-[#00366c]"
            >
              Home
            </Link>

            <Link
              to="/diaspora-services"
              className="text-sm font-medium text-slate-600 transition hover:text-[#00366c]"
            >
              Diaspora Services
            </Link>

            <Link
              to="/explore-properties"
              className="text-sm font-medium text-slate-600 transition hover:text-[#00366c]"
            >
              Explore Properties
            </Link>

            <Link
              to="/investment"
              className="text-sm font-medium text-slate-600 transition hover:text-[#00366c]"
            >
              Investment
            </Link>

            <Link
              to="/shared-documents"
              className="text-sm font-medium text-slate-600 transition hover:text-[#00366c]"
            >
              Shared Documents
            </Link>

            <Link
              to="/profile"
              className="flex items-center gap-2 rounded-full border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700"
            >
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={profileName}
                  className="h-7 w-7 rounded-full object-cover"
                />
              ) : (
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#00366c] text-[10px] font-bold text-white">
                  {getInitials(profile)}
                </span>
              )}

              <span>{profileName}</span>
            </Link>

            <button
              type="button"
              aria-label="Notifications"
              className="rounded-full p-2 text-slate-500 transition hover:bg-slate-100 hover:text-[#00366c]"
              onClick={() => setNotice("Notifications are available in your profile.")}
            >
              <Bell size={19} />
            </button>
          </nav>

          <button
            type="button"
            aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
            className="rounded-lg p-2 text-slate-700 md:hidden"
            onClick={() => setMobileMenuOpen((value) => !value)}
          >
            {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-4 md:hidden">
            <div className="flex flex-col gap-1">
              <Link
                to="/"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg px-3 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Home
              </Link>

              <Link
                to="/diaspora-services"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg px-3 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Diaspora Services
              </Link>

              <Link
                to="/explore-properties"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg px-3 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Explore Properties
              </Link>

              <Link
                to="/investment"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg px-3 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Investment
              </Link>

              <Link
                to="/shared-documents"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg px-3 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Shared Documents
              </Link>

              <Link
                to="/profile"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg px-3 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Profile
              </Link>
            </div>
          </div>
        )}
      </header>

      <main className="mx-auto max-w-7xl px-4 pb-32 pt-8 sm:px-6 lg:px-8 lg:pb-12">
        <section className="overflow-hidden rounded-3xl bg-[#00366c] shadow-sm">
          <div className="grid gap-8 px-6 py-10 sm:px-10 lg:grid-cols-[1.3fr_0.7fr] lg:px-14 lg:py-14">
            <div>
              <div className="mb-5 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-white">
                <Globe2 size={14} />
                Built for Nigerians abroad
              </div>

              <h1 className="max-w-3xl text-3xl font-bold leading-tight text-white sm:text-4xl lg:text-5xl">
                Diaspora Finance Desk
              </h1>

              <p className="mt-5 max-w-2xl text-sm leading-7 text-blue-100 sm:text-base">
                Access mortgage guidance, document verification and property
                financing support while investing in Nigerian real estate from
                anywhere in the world.
              </p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <a
                  href="#estimator"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#ffc641] px-5 py-3 text-sm font-bold text-[#00366c] transition hover:brightness-95"
                >
                  Start Mortgage Estimate
                  <ArrowRight size={17} />
                </a>

                <Link
                  to="/diaspora-services"
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 py-3 text-sm font-bold text-white transition hover:bg-white/15"
                >
                  View Diaspora Services
                </Link>
              </div>
            </div>

            <div className="rounded-2xl border border-white/15 bg-white/10 p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-blue-100">
                    Verification status
                  </p>
                  <p className="mt-1 text-lg font-bold text-white">
                    {verification?.is_verified
                      ? "Verified"
                      : verification?.kyc_status
                        ? formatDocumentType(verification.kyc_status)
                        : "Pending"}
                  </p>
                </div>

                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-white">
                  <FileCheck2 size={21} />
                </div>
              </div>

              <div className="mt-5 h-2 overflow-hidden rounded-full bg-white/15">
                <div
                  className="h-full rounded-full bg-[#ffc641] transition-all"
                  style={{
                    width: `${Math.min(
                      100,
                      (completedDocuments / checklistItems.length) * 100,
                    )}%`,
                  }}
                />
              </div>

              <p className="mt-2 text-xs text-blue-100">
                {loadingVerification
                  ? "Checking your documents..."
                  : `${completedDocuments} of ${checklistItems.length} documents submitted`}
              </p>
            </div>
          </div>
        </section>

        {notice && (
          <div className="mt-6 flex items-start justify-between gap-4 rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-sm text-[#00366c]">
            <p>{notice}</p>
            <button
              type="button"
              aria-label="Dismiss notice"
              onClick={() => setNotice("")}
              className="shrink-0 rounded-md p-1 hover:bg-blue-100"
            >
              <X size={16} />
            </button>
          </div>
        )}

        <section
          id="estimator"
          className="mt-8 grid gap-6 lg:grid-cols-[1.05fr_0.95fr]"
        >
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#00366c]">
                  Mortgage planning
                </p>
                <h2 className="mt-2 text-2xl font-bold text-slate-900">
                  Estimate your monthly repayment
                </h2>
                <p className="mt-2 text-sm leading-6 text-slate-500">
                  Get a quick estimate before speaking with a mortgage advisor.
                </p>
              </div>

              <div className="hidden h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-[#00366c] sm:flex">
                <FileText size={21} />
              </div>
            </div>

            <div className="mt-7 grid gap-5 sm:grid-cols-2">
              <label className="block">
                <span className="mb-2 block text-sm font-semibold text-slate-700">
                  Loan amount
                </span>
                <input
                  type="number"
                  min="0"
                  value={loanAmount}
                  onChange={(event) => setLoanAmount(event.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-[#00366c] focus:ring-2 focus:ring-blue-100"
                />
              </label>

              <label className="block">
                <span className="mb-2 block text-sm font-semibold text-slate-700">
                  Currency
                </span>
                <div className="relative">
                  <select
                    value={currency}
                    onChange={(event) =>
                      setCurrency(event.target.value as Currency)
                    }
                    className="w-full appearance-none rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-[#00366c] focus:ring-2 focus:ring-blue-100"
                  >
                    <option value="USD">USD</option>
                    <option value="EUR">EUR</option>
                    <option value="GBP">GBP</option>
                  </select>
                  <ChevronDown
                    size={17}
                    className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                </div>
              </label>

              <label className="block">
                <span className="mb-2 block text-sm font-semibold text-slate-700">
                  Repayment term
                </span>
                <div className="relative">
                  <select
                    value={term}
                    onChange={(event) => setTerm(event.target.value)}
                    className="w-full appearance-none rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-[#00366c] focus:ring-2 focus:ring-blue-100"
                  >
                    <option value="10">10 years</option>
                    <option value="15">15 years</option>
                    <option value="20">20 years</option>
                    <option value="25">25 years</option>
                    <option value="30">30 years</option>
                  </select>
                  <ChevronDown
                    size={17}
                    className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                </div>
              </label>

              <div>
                <span className="mb-2 block text-sm font-semibold text-slate-700">
                  Indicative APR
                </span>
                <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-700">
                  4.5%
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={calculateRepayment}
              className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#00366c] px-5 py-3.5 text-sm font-bold text-white transition hover:bg-[#0b4d91]"
            >
              Calculate Repayment
              <ArrowRight size={17} />
            </button>

            {monthlyPayment !== null && (
              <div className="mt-5 rounded-2xl bg-blue-50 p-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#00366c]">
                  Estimated monthly repayment
                </p>
                <p className="mt-2 text-3xl font-bold text-[#00366c]">
                  {currency}{" "}
                  {monthlyPayment.toLocaleString(undefined, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Indicative estimate based on 4.5% APR over {term} years.
                </p>
              </div>
            )}
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#00366c]">
                Global Partners
              </p>
              <h2 className="mt-2 text-2xl font-bold text-slate-900">
                Financing support
              </h2>
              <p className="mt-2 text-sm leading-6 text-slate-500">
                Explore financing guidance designed around the needs of
                Nigerians living abroad.
              </p>
            </div>

            <div className="mt-6 space-y-3">
              {[
                "Standard Chartered",
                "Barclays International",
                "DomyHeritage Finance Desk",
              ].map((partner) => (
                <div
                  key={partner}
                  className="flex items-center justify-between rounded-2xl border border-slate-200 p-4"
                >
                  <div>
                    <p className="text-sm font-bold text-slate-800">
                      {partner}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Diaspora financing option
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setNotice(
                        `${partner} financing options can be discussed with a mortgage advisor.`,
                      )
                    }
                    className="text-xs font-bold text-[#00366c] hover:underline"
                  >
                    Explore option
                  </button>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="mt-8 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#00366c]">
                Document checklist
              </p>
              <h2 className="mt-2 text-2xl font-bold text-slate-900">
                Prepare your mortgage documents
              </h2>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
                Upload outstanding documents for KYC review. Files must be PDF,
                JPG, or PNG and no larger than 5MB.
              </p>
            </div>

            <div className="rounded-xl bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-700">
              {loadingVerification
                ? "Checking..."
                : `${completedDocuments}/${checklistItems.length} submitted`}
            </div>
          </div>

          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            {documentStatus.map((item) => (
              <div
                key={item.label}
                className="flex items-center justify-between gap-4 rounded-2xl border border-slate-200 p-4"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                      item.approved
                        ? "bg-green-50 text-green-600"
                        : item.pending
                          ? "bg-amber-50 text-amber-600"
                          : "bg-slate-50 text-slate-400"
                    }`}
                  >
                    {item.approved ? (
                      <CheckCircle2 size={19} />
                    ) : item.pending ? (
                      <FileCheck2 size={19} />
                    ) : (
                      <FileText size={19} />
                    )}
                  </div>

                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-slate-800">
                      {item.label}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {item.approved
                        ? "Verified"
                        : item.pending
                          ? "Pending review"
                          : "Required"}
                    </p>
                  </div>
                </div>

                {(item.approved || item.pending) && (
                  <Check
                    size={18}
                    className={
                      item.approved
                        ? "shrink-0 text-green-600"
                        : "shrink-0 text-amber-600"
                    }
                  />
                )}
              </div>
            ))}
          </div>

          <div className="mt-8 rounded-2xl bg-slate-50 p-5">
            <div className="grid gap-4 lg:grid-cols-[1fr_1fr_auto] lg:items-end">
              <label className="block">
                <span className="mb-2 block text-sm font-semibold text-slate-700">
                  Document type
                </span>

                <div className="relative">
                  <select
                    value={selectedDocumentType}
                    onChange={(event) =>
                      setSelectedDocumentType(event.target.value)
                    }
                    className="w-full appearance-none rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-[#00366c] focus:ring-2 focus:ring-blue-100"
                  >
                    <option value="proof_of_identity">
                      Proof of Identity
                    </option>
                    <option value="proof_of_income">
                      Proof of Income
                    </option>
                    <option value="proof_of_address">
                      Proof of Address
                    </option>
                    <option value="bank_statement">
                      Bank Statement
                    </option>
                  </select>

                  <ChevronDown
                    size={17}
                    className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                </div>
              </label>

              <label
                htmlFor="diaspora-document-upload"
                className="block cursor-pointer"
              >
                <span className="mb-2 block text-sm font-semibold text-slate-700">
                  Select document
                </span>

                <div className="flex min-h-[46px] items-center gap-3 rounded-xl border border-dashed border-slate-300 bg-white px-4 py-3 text-sm text-slate-600 transition hover:border-[#00366c]">
                  <Upload size={17} className="shrink-0 text-[#00366c]" />
                  <span className="truncate">
                    {selectedFile?.name ?? "Choose PDF, JPG or PNG"}
                  </span>
                </div>

                <input
                  id="diaspora-document-upload"
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>

              <button
                type="button"
                onClick={uploadDocument}
                disabled={uploading || !selectedFile}
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#00366c] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#0b4d91] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Upload size={17} />
                {uploading ? "Uploading..." : "Upload Document"}
              </button>
            </div>

            {uploadError && (
              <div className="mt-4 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
                {uploadError}
              </div>
            )}

            {uploadMessage && (
              <div className="mt-4 rounded-xl border border-green-100 bg-green-50 px-4 py-3 text-sm text-green-700">
                {uploadMessage}
              </div>
            )}
          </div>
        </section>

        <section className="mt-8 grid gap-6 lg:grid-cols-2">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-[#00366c]">
              <User size={21} />
            </div>

            <h2 className="mt-5 text-xl font-bold text-slate-900">
              Guided mortgage support
            </h2>

            <p className="mt-2 text-sm leading-6 text-slate-500">
              Get help understanding eligibility, financing requirements,
              document preparation and your next steps.
            </p>

            <div className="mt-5 space-y-3">
              {[
                "Review your diaspora financing profile",
                "Understand document requirements",
                "Plan your property financing journey",
              ].map((item) => (
                <div
                  key={item}
                  className="flex items-center gap-3 text-sm text-slate-700"
                >
                  <CheckCircle2
                    size={17}
                    className="shrink-0 text-[#00366c]"
                  />
                  {item}
                </div>
              ))}
            </div>

            <Link
              to="/messages"
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#00366c] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#0b4d91]"
            >
              Speak With a Mortgage Advisor
              <MessageCircle size={17} />
            </Link>
          </div>

          <div className="rounded-3xl bg-[#00366c] p-6 text-white shadow-sm sm:p-8">
            <p className="text-xs font-bold uppercase tracking-wider text-blue-200">
              Your next step
            </p>

            <h2 className="mt-3 text-2xl font-bold">
              Find a property that fits your plan.
            </h2>

            <p className="mt-3 text-sm leading-7 text-blue-100">
              Explore available properties and keep your supporting documents
              organized in one secure workflow.
            </p>

            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <Link
                to="/explore-properties"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#ffc641] px-5 py-3 text-sm font-bold text-[#00366c]"
              >
                Explore Properties
                <ArrowRight size={17} />
              </Link>

              <Link
                to="/shared-documents"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-5 py-3 text-sm font-bold text-white"
              >
                Shared Documents
                <FileText size={17} />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <nav className="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 bg-white/95 px-3 py-2 backdrop-blur md:hidden">
        <div className="mx-auto grid max-w-lg grid-cols-4 gap-1">
          <Link
            to="/diaspora-services-concierge"
            className="flex flex-col items-center gap-1 rounded-xl px-2 py-2 text-[10px] font-semibold text-slate-500"
          >
            <Globe2 size={18} />
            Services
          </Link>

          <Link
            to="/explore-properties"
            className="flex flex-col items-center gap-1 rounded-xl px-2 py-2 text-[10px] font-semibold text-slate-500"
          >
            <ArrowRight size={18} />
            Properties
          </Link>

          <Link
            to="/shared-documents"
            className="flex flex-col items-center gap-1 rounded-xl px-2 py-2 text-[10px] font-semibold text-slate-500"
          >
            <FileText size={18} />
            Documents
          </Link>

          <Link
            to="/profile"
            className="flex flex-col items-center gap-1 rounded-xl px-2 py-2 text-[10px] font-semibold text-[#00366c]"
          >
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={profileName}
                className="h-[18px] w-[18px] rounded-full object-cover"
              />
            ) : (
              <User size={18} />
            )}
            Profile
          </Link>
        </div>
      </nav>
    </div>
  );
}
