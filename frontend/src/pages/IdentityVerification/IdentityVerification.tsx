import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, BadgeCheck, Check, CheckCircle2, ChevronRight, Clock3, FileCheck2, FileImage, FileText, Fingerprint, IdCard, LoaderCircle, LockKeyhole, RefreshCw, ShieldCheck, Upload, UserRound, XCircle } from "lucide-react";

import { api } from "../../services/api";
import SelfieVerificationCard from "./components/SelfieVerificationCard";

type VerificationMethod = "identity_number" | "document";

type DocumentStatus = {
  id?: string;
  document_type?: string;
  document_purpose?: string;
  status?: string;
  rejection_reason?: string | null;
  created_at?: string;
  mime_type?: string;
  file_size?: number;
};

type VerificationStatus = {
  verification_method?: VerificationMethod | string | null;
  kyc_status?: string | null;
  kyc_status_detail?: string | null;
  kyc_verified_at?: string | null;
  is_verified?: boolean;
  account_verified?: boolean;
  bvn_verified?: boolean;
  bvn_status?: string | null;
  bvn_last4?: string | null;
  nin_verified?: boolean;
  nin_status?: string | null;
  nin_last4?: string | null;
  foreign_identity_verified?: boolean;
  documents?: DocumentStatus[];
  next_step?: string | null;
  [key: string]: unknown;
};

type ApiResponse<T> = {
  data?: T | { data?: T };
  message?: string;
  next_step?: string;
  document?: DocumentStatus;
  success?: boolean;
};

type Notice = {
  type: "success" | "error" | "info";
  text: string;
};

const DOCUMENT_TYPES = [
  { value: "national_id", label: "National Identity Card" },
  { value: "drivers_license", label: "Driver's Licence" },
  { value: "international_passport", label: "International Passport" },
  { value: "voters_card", label: "Voter's Card" },
  { value: "proof_of_address", label: "Proof of Address" },
  { value: "utility_bill", label: "Utility Bill" },
  { value: "bank_statement", label: "Bank Statement" },
] as const;

const DOCUMENT_SIDE_OPTIONS = [
  {
    value: "identity_page",
    label: "Single identity page",
    description: "Upload one page containing your identity details.",
  },
  {
    value: "front_back",
    label: "Front and back",
    description: "Use this when your document requires both sides.",
  },
] as const;


const STEPS = [
  { title: "Basic Info", description: "Your verification details" },
  { title: "Method", description: "Choose your verification route" },
  { title: "Verification", description: "Submit your identity details" },
  { title: "Review", description: "Check your submitted information" },
  { title: "Status", description: "View the server's decision" },
];

function unwrap<T>(response: unknown): T {
  let value = response as Record<string, unknown>;

  for (let index = 0; index < 3; index += 1) {
    if (
      value &&
      typeof value === "object" &&
      "data" in value &&
      value.data &&
      typeof value.data === "object"
    ) {
      value = value.data as Record<string, unknown>;
    } else {
      break;
    }
  }

  return value as T;
}

function normalizeStatus(value: unknown): string {
  return String(value ?? "not_started").trim().toLowerCase();
}

function humanize(value: unknown): string {
  return String(value ?? "Not available")
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function isCompletedDocument(document: DocumentStatus): boolean {
  const status = normalizeStatus(document.status);
  return ["verified", "approved", "accepted"].includes(status);
}

function isPendingDocument(document: DocumentStatus): boolean {
  const status = normalizeStatus(document.status);
  return ["pending", "submitted", "processing", "under_review", "in_review"].includes(
    status,
  );
}

function isRejectedDocument(document: DocumentStatus): boolean {
  return normalizeStatus(document.status) === "rejected";
}

function isTerminalKycStatus(status: string): boolean {
  return ["verified", "approved"].includes(status);
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  if (error && typeof error === "object" && "message" in error) {
    return String((error as { message?: unknown }).message ?? "Request failed.");
  }

  return "The request could not be completed. Please try again.";
}

function StatusPill({ status }: { status: string }) {
  const normalized = normalizeStatus(status);

  const styles = isTerminalKycStatus(normalized)
    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
    : normalized === "rejected"
      ? "border-red-200 bg-red-50 text-red-700"
      : normalized === "not_started"
        ? "border-slate-200 bg-slate-100 text-slate-600"
        : "border-amber-200 bg-amber-50 text-amber-800";

  return (
    <span
      className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${styles}`}
    >
      {humanize(normalized)}
    </span>
  );
}

function StepIndicator({
  currentStep,
  complete,
}: {
  currentStep: number;
  complete: boolean;
}) {
  return (
    <div className="grid grid-cols-5 gap-2">
      {STEPS.map((step, index) => {
        const stepNumber = index + 1;
        const finished = complete || stepNumber < currentStep;
        const active = !complete && stepNumber === currentStep;

        return (
          <div className="min-w-0" key={step.title}>
            <div
              className={`flex h-9 w-9 items-center justify-center rounded-full border text-sm font-bold ${
                finished
                  ? "border-[#00366c] bg-[#00366c] text-white"
                  : active
                    ? "border-[#00366c] bg-white text-[#00366c] ring-4 ring-blue-50"
                    : "border-slate-200 bg-slate-50 text-slate-400"
              }`}
            >
              {finished ? <Check size={17} /> : stepNumber}
            </div>
            <p
              className={`mt-2 truncate text-[10px] font-semibold sm:text-xs ${
                active || finished ? "text-[#00366c]" : "text-slate-400"
              }`}
            >
              {step.title}
            </p>
          </div>
        );
      })}
    </div>
  );
}

export default function IdentityVerification() {
  const navigate = useNavigate();
  const documentInputRef = useRef<HTMLInputElement>(null);

  const [verificationStatus, setVerificationStatus] =
    useState<VerificationStatus | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);

  const [selectedMethod, setSelectedMethod] =
    useState<VerificationMethod | null>(null);
  const [selectedDocumentType, setSelectedDocumentType] = useState(
    "national_id",
  );
  const [selectedDocumentSides, setSelectedDocumentSides] = useState<
    "identity_page" | "front_back"
  >("identity_page");
  const [selectedDocument, setSelectedDocument] = useState<File | null>(null);
  const [identityType, setIdentityType] = useState<"bvn" | "nin">("nin");
  const [identityNumber, setIdentityNumber] = useState("");

  const [currentStep, setCurrentStep] = useState(1);
    const [restartMode, setRestartMode] = useState(false);

  const documents = useMemo(
    () => verificationStatus?.documents ?? [],
    [verificationStatus?.documents],
  );

  const primaryDocument = useMemo(
    () =>
      [...documents]
        .filter(
          (document) =>
            !document.document_purpose ||
            document.document_purpose === "primary_identity",
        )
        .sort((first, second) =>
          String(second.created_at ?? "").localeCompare(
            String(first.created_at ?? ""),
          ),
        )[0] ?? null,
    [documents],
  );

  const kycStatus = normalizeStatus(verificationStatus?.kyc_status);

  // An explicit KYC status takes precedence over generic account verification.
  // Never show KYC as complete when the server explicitly reports pending,
  // rejected, processing, or another non-terminal KYC status.
  const hasExplicitKycStatus = Boolean(
    verificationStatus?.kyc_status?.trim(),
  );

  // KYC completion is determined exclusively by the explicit KYC status.
  // Generic account verification flags must not substitute for kyc_status.
  const isKycVerified =
    hasExplicitKycStatus &&
    ["verified", "approved"].includes(kycStatus);

  const accountVerified = verificationStatus?.account_verified === true;

  const isIdentityNumberVerified =
    verificationStatus?.bvn_verified === true ||
    verificationStatus?.nin_verified === true ||
    verificationStatus?.foreign_identity_verified === true;

  const documentVerified =
    !restartMode &&
    Boolean(primaryDocument && isCompletedDocument(primaryDocument));

  const documentPending =
    !restartMode &&
    Boolean(primaryDocument && isPendingDocument(primaryDocument));

  const documentRejected =
    !restartMode &&
    Boolean(primaryDocument && isRejectedDocument(primaryDocument));

  const methodLocked =
    !restartMode &&
    Boolean(
      verificationStatus?.verification_method ||
        isIdentityNumberVerified ||
        documents.length > 0 ||
        !["not_started", "pending", "null", "undefined"].includes(kycStatus),
    );

  const effectiveMethod = useMemo<VerificationMethod | null>(() => {
    if (restartMode) {
      return selectedMethod;
    }

    const method = verificationStatus?.verification_method;

    if (method === "identity_number" || method === "document") {
      return method;
    }

    return selectedMethod;
  }, [restartMode, verificationStatus?.verification_method, selectedMethod]);

// Keep the selfie step accessible after an identity document is submitted,
  // even when the server currently reports admin_review or pending.
  // The server remains authoritative for the actual verification result.
  const showSelfieStep =
    effectiveMethod === "document" &&
    !isKycVerified &&
    Boolean(primaryDocument);

  const isWaitingForReview =
    documentPending ||
    ["pending", "submitted", "under_review", "in_review", "processing"].includes(
      kycStatus,
    );

  const getStepFromServer = useCallback(
    (status: VerificationStatus) => {
      const normalizedKyc = normalizeStatus(status.kyc_status);
      const method = status.verification_method;
      const serverDocuments = status.documents ?? [];
      const latestDocument =
        [...serverDocuments].sort((first, second) =>
          String(second.created_at ?? "").localeCompare(
            String(first.created_at ?? ""),
          ),
        )[0] ?? null;

      const hasExplicitKycStatus = Boolean(
        status.kyc_status?.trim(),
      );

      // Only an explicit verified/approved KYC status completes the workflow.
      if (
        hasExplicitKycStatus &&
        ["verified", "approved"].includes(normalizedKyc)
      ) {
        return 5;
      }

      if (method === "document") {
        const normalizedNextStep = String(status.next_step ?? "")
          .trim()
          .toLowerCase()
          .replace(/[\\s-]+/g, "_");

        if (normalizedNextStep === "selfie") {
          return 3;
        }

        if (latestDocument && isRejectedDocument(latestDocument)) {
          return 3;
        }

        // A pending document means the server is still processing KYC.
        // Keep the workflow on its status/review step without claiming completion.
        if (latestDocument && isPendingDocument(latestDocument)) {
          return 4;
        }

        // A verified document alone does not prove that the entire KYC flow
        // is complete; only the explicit KYC status above can do that.
        if (latestDocument && isCompletedDocument(latestDocument)) {
          return status.next_step === "selfie" ? 3 : 4;
        }

        return 3;
      }

      if (method === "identity_number") {
        if (
          status.bvn_verified === true ||
          status.nin_verified === true ||
          status.foreign_identity_verified === true
        ) {
          return 5;
        }

        if (status.bvn_status || status.nin_status) {
          return 3;
        }

        return 3;
      }

      if (normalizedKyc !== "not_started") {
        return 3;
      }

      return 1;
    },
    [],
  );

  const refreshServerStatus = useCallback(
    async (quiet = false) => {
      if (quiet) {
        setRefreshing(true);
      } else {
        setLoadingStatus(true);
      }

      try {
        const response = await api<ApiResponse<VerificationStatus>>(
          "/verification/my-status",
          { method: "GET" },
        );

        const status = unwrap<VerificationStatus>(response);

        if (!status || typeof status !== "object") {
          throw new Error("The server returned an invalid verification status.");
        }

        setVerificationStatus(status);

        if (!restartMode) {
          if (
            status.verification_method === "identity_number" ||
            status.verification_method === "document"
          ) {
            setSelectedMethod(status.verification_method);
          } else if (
            status.verification_method !== null &&
            status.verification_method !== undefined
          ) {
            setSelectedMethod(null);
          }

          setCurrentStep(getStepFromServer(status));
        }

        if (
          typeof status.next_step === "string" &&
          status.next_step.trim()
        ) {
        }

        if (quiet) {
          setNotice({
            type: "success",
            text: "Verification status refreshed from the server.",
          });
        }
      } catch (error) {
        setNotice({
          type: "error",
          text: `Unable to load your saved verification progress. ${getErrorMessage(error)}`,
        });
      } finally {
        setLoadingStatus(false);
        setRefreshing(false);
      }
    },
    [getStepFromServer, restartMode],
  );

  useEffect(() => {
    void refreshServerStatus();
  }, [refreshServerStatus]);

  const chooseMethod = async (method: VerificationMethod) => {
    if ((methodLocked && !restartMode) || submitting) {
      return;
    }

    setSubmitting(true);
    setNotice(null);

    try {
      if (!restartMode) {
        await api("/verification/method", {
          method: "POST",
          body: JSON.stringify({ method }),
        });
      }

      setSelectedMethod(method);
      setCurrentStep(3);

      if (!restartMode) {
        await refreshServerStatus();
      }

      setNotice({
        type: "success",
        text: restartMode
          ? "New verification attempt started. Continue with the selected method."
          : "Verification method saved. Your selection will be restored from the server when you return.",
      });
    } catch (error) {
      setNotice({
        type: "error",
        text: getErrorMessage(error),
      });

      await refreshServerStatus();
    } finally {
      setSubmitting(false);
    }
  };

  const submitIdentityNumber = async () => {
    const digits = identityNumber.replace(/\D/g, "");

    if (digits.length !== 11) {
      setNotice({
        type: "error",
        text: `${identityType.toUpperCase()} must contain exactly 11 digits.`,
      });
      return;
    }

    setSubmitting(true);
    setNotice(null);

    try {
      if (!methodLocked && !restartMode) {
        await api("/verification/method", {
          method: "POST",
          body: JSON.stringify({ method: "identity_number" }),
        });
      }

      const endpoint =
        identityType === "bvn" ? "/verification/bvn" : "/verification/nin";

      const payload =
        identityType === "bvn" ? { bvn: digits } : { nin: digits };

      const response = await api<ApiResponse<Record<string, unknown>>>(
        endpoint,
        {
          method: "POST",
          body: JSON.stringify(payload),
        },
      );

      const result = unwrap<Record<string, unknown>>(response);
      const returnedStatus = normalizeStatus(result.kyc_status);

      setIdentityNumber("");
      await refreshServerStatus();

      if (
        result.is_verified === true ||
        returnedStatus === "verified" ||
        result[`${identityType}_verified`] === true
      ) {
        setNotice({
          type: "success",
          text: "The server confirmed your identity check. The KYC status shown below is still taken from the server's KYC status.",
        });
      } else {
        setNotice({
          type: "info",
          text:
            typeof result.message === "string"
              ? result.message
              : "Your identity request was submitted. Check the refreshed server status for the next step.",
        });
      }
    } catch (error) {
      setNotice({
        type: "error",
        text: getErrorMessage(error),
      });

      await refreshServerStatus();
    } finally {
      setSubmitting(false);
    }
  };

  const onDocumentSelected = (file?: File) => {
    setNotice(null);

    if (!file) {
      return;
    }

    const allowedTypes = [
      "application/pdf",
      "image/jpeg",
      "image/png",
    ];

    if (!allowedTypes.includes(file.type)) {
      setNotice({
        type: "error",
        text: "Choose a PDF, JPEG, or PNG identity document.",
      });
      return;
    }

    if (file.size > 4 * 1024 * 1024) {
      setNotice({
        type: "error",
        text: "Your document must be no larger than 4 MB.",
      });
      return;
    }

    setSelectedDocument(file);
  };

  const uploadDocument = async () => {
    if (!selectedDocument) {
      setNotice({
        type: "error",
        text: "Select your identity document first.",
      });
      return;
    }

    setSubmitting(true);
    setNotice(null);

    try {
      if (!methodLocked && !restartMode) {
        await api("/verification/method", {
          method: "POST",
          body: JSON.stringify({ method: "document" }),
        });
      }

      const formData = new FormData();
      formData.append("file", selectedDocument);
      formData.append("document_type", selectedDocumentType);
      formData.append("issuing_country", "NG");
      formData.append("document_sides", selectedDocumentSides);
      formData.append("document_purpose", "primary_identity");

      const response = await api<ApiResponse<Record<string, unknown>>>(
        "/verification/document/upload",
        {
          method: "POST",
          body: formData,
        },
      );

      const result = unwrap<Record<string, unknown>>(response);
      const nextStep =
        typeof result.next_step === "string" ? result.next_step : null;

      setSelectedMethod("document");
      setSelectedDocument(null);

      // The refreshed server status decides the actual workflow step.
      // Unknown next_step values must never imply successful verification.
      setCurrentStep(
        nextStep === "selfie"
          ? 3
          : nextStep === "admin_review"
            ? 4
            : 3,
      );

      await refreshServerStatus();

      if (nextStep === "selfie") {
        setNotice({
          type: "info",
          text: "Your document was uploaded. The server says a selfie verification step is required next.",
        });
      } else if (nextStep === "admin_review") {
        setNotice({
          type: "success",
          text: "Your document was submitted for review. Your KYC remains pending until the server confirms completion.",
        });
      } else {
        setNotice({
          type: "info",
          text:
            typeof result.message === "string"
              ? result.message
              : "The document upload response was received. Check the refreshed KYC status below.",
        });
      }
    } catch (error) {
      setNotice({
        type: "error",
        text: getErrorMessage(error),
      });

      await refreshServerStatus();
    } finally {
      setSubmitting(false);
    }
  };

  const submitCapturedSelfie = async (image: Blob): Promise<void> => {
    const MAX_SELFIE_SIZE = 4 * 1024 * 1024;
    const ALLOWED_SELFIE_TYPES = [
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    if (image.size === 0) {
      setNotice({
        type: "error",
        text: "The captured selfie is empty. Please capture it again.",
      });
      return;
    }

    if (!ALLOWED_SELFIE_TYPES.includes(image.type.toLowerCase())) {
      setNotice({
        type: "error",
        text: "Your selfie must be a JPEG, PNG, or WebP image. Please capture it again.",
      });
      return;
    }

    if (image.size > MAX_SELFIE_SIZE) {
      setNotice({
        type: "error",
        text: "Your selfie must be no larger than 4 MB. Please retake the photo.",
      });
      return;
    }

    if (submitting) {
      return;
    }

    setSubmitting(true);
    setNotice(null);

    try {
      const extension =
        image.type.toLowerCase() === "image/png"
          ? "png"
          : image.type.toLowerCase() === "image/webp"
            ? "webp"
            : "jpg";

      const selfieFile = new File(
        [image],
        `identity-selfie.${extension}`,
        { type: image.type.toLowerCase() },
      );

      // The backend matches this selfie against the identity document
      // already uploaded privately. Never attach another document image.
      const formData = new FormData();
      formData.append("file", selfieFile);

      const response = await api<
        ApiResponse<{
          verified?: boolean;
          message?: string;
          next_step?: string;
          kyc_status?: string;
          liveness?: {
            passed?: boolean;
            probability?: number;
          };
          face_match?: {
            passed?: boolean;
            confidence?: number;
          };
        }>
      >("/verification/selfie/verify", {
        method: "POST",
        body: formData,
      });

      const result = unwrap<{
        verified?: boolean;
        message?: string;
        next_step?: string;
        kyc_status?: string;
        liveness?: {
          passed?: boolean;
          probability?: number;
        };
        face_match?: {
          passed?: boolean;
          confidence?: number;
        };
      }>(response);

      if (typeof result.next_step === "string") {
      }

      // Always refresh from the backend; the selfie response alone
      // must not be used to manufacture a verified KYC status.
      await refreshServerStatus();

      const livenessPassed = result.liveness?.passed === true;
      const faceMatchPassed = result.face_match?.passed === true;
      const checksPassed =
        result.verified === true &&
        livenessPassed &&
        faceMatchPassed;

      if (checksPassed) {
        setNotice({
          type: "success",
          text:
            result.message ||
            "Selfie checks passed. Your identity has been verified.",
        });
      } else {
        setNotice({
          type: "info",
          text:
            result.message ||
            "Your selfie checks have not all passed. Your identity document remains pending if verification is incomplete. Please try again with a clearer, well-lit selfie.",
        });
      }
    } catch (error) {
      const message = getErrorMessage(error);

      setNotice({
        type: "error",
        text: `${message} If your selfie checks did not complete, try again with a clear, well-lit selfie. Your KYC status is determined by the server.`,
      });

      // The server may have processed the request before a network
      // interruption, so re-read its authoritative status.
      await refreshServerStatus();
    } finally {
      setSubmitting(false);
    }
  };

  // Restart the frontend workflow without deleting server-side records.
  const restartVerification = () => {
    if (submitting || refreshing) {
      return;
    }

    setRestartMode(true);
    setCurrentStep(1);
    setSelectedMethod(null);
    setIdentityNumber("");
    setIdentityType("nin");
    setSelectedDocument(null);
    setSelectedDocumentType("national_id");
    setSelectedDocumentSides("identity_page");
    setNotice({
      type: "info",
      text: "Verification has restarted at Step 1. Choose a method to begin a new attempt. Previous server records have not been deleted.",
    });

    if (documentInputRef.current) {
      documentInputRef.current.value = "";
    }
  };

  const goToMethod = () => {
    if (methodLocked && !restartMode) {
      setNotice({
        type: "info",
        text: "Your verification method has already been selected or verification activity has started. The method cannot be changed.",
      });
      return;
    }

    setCurrentStep(2);
  };

  const displayedStatus = loadingStatus
    ? "Loading"
    : humanize(kycStatus);

  if (loadingStatus && !verificationStatus) {
    return (
      <main className="min-h-screen bg-[#f7f9fc] px-4 py-10">
        <div className="mx-auto flex max-w-3xl items-center justify-center rounded-3xl border border-slate-200 bg-white p-10 shadow-sm">
          <LoaderCircle className="mr-3 animate-spin text-[#00366c]" />
          <p className="text-sm font-medium text-slate-600">
            Loading your saved identity verification progress…
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#f7f9fc] px-4 py-6 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-5xl">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="mb-5 inline-flex items-center gap-2 rounded-xl border border-[#00366c] bg-white px-4 py-2.5 text-sm font-semibold text-[#00366c] transition hover:bg-blue-50"
        >
          <ArrowLeft size={17} />
          Back
        </button>

        <header className="mb-7 flex items-start gap-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#00366c] text-white shadow-sm">
            <ShieldCheck size={28} />
          </div>

          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#0b4d91]">
              DomyHeritage
            </p>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl">
              Identity Verification
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
              Complete your identity checks to protect your account and
              investments. Your saved verification progress is retrieved from
              the server.
            </p>
          </div>
        </header>

        <section className="mb-6 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <StepIndicator
            currentStep={currentStep}
            complete={isKycVerified}
          />

          <div className="mt-5 flex justify-end border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={restartVerification}
              disabled={submitting || refreshing}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#00366c] bg-white px-4 py-2.5 text-sm font-semibold text-[#00366c] transition hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RefreshCw size={16} />
              Restart Verification
            </button>
          </div>
        </section>

        {notice && (
          <div
            role="status"
            className={`mb-6 flex items-start gap-3 rounded-2xl border p-4 text-sm ${
              notice.type === "error"
                ? "border-red-200 bg-red-50 text-red-800"
                : notice.type === "success"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-blue-200 bg-blue-50 text-blue-900"
            }`}
          >
            {notice.type === "error" ? (
              <XCircle className="mt-0.5 shrink-0" size={19} />
            ) : notice.type === "success" ? (
              <CheckCircle2 className="mt-0.5 shrink-0" size={19} />
            ) : (
              <Clock3 className="mt-0.5 shrink-0" size={19} />
            )}
            <p>{notice.text}</p>
          </div>
        )}

        <section className="mb-6 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          <div className="bg-gradient-to-r from-[#00366c] to-[#0b4d91] px-5 py-6 text-white sm:px-7">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/20 bg-white/10">
                {isKycVerified ? (
                  <BadgeCheck size={25} />
                ) : (
                  <LockKeyhole size={24} />
                )}
              </div>

              <div className="min-w-0 flex-1">
                <h2 className="text-xl font-bold">
                  {isKycVerified
                    ? "Identity verification complete"
                    : documentRejected
                      ? "Action required"
                      : isWaitingForReview
                        ? "Verification in progress"
                        : "Secure Your Account"}
                </h2>

                <p className="mt-2 max-w-2xl text-sm leading-6 text-blue-100">
                  {isKycVerified
                    ? "The server has confirmed your KYC verification."
                    : documentRejected
                      ? "Your submitted identity document was rejected. Review the reason and submit a corrected document."
                      : isWaitingForReview
                        ? "Your verification is not yet complete. Check the saved status and continue with any outstanding steps."
                        : "To comply with financial regulations and protect your investments, provide a valid government-issued ID and complete the verification steps required by the server."}
                </p>

                <div className="mt-4 flex flex-wrap gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold">
                    <LockKeyhole size={13} />
                    Encrypted &amp; Protected
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold">
                    <RefreshCw size={13} />
                    Server-synced progress
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="grid gap-4 p-5 sm:grid-cols-2 sm:p-7">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                KYC status
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <StatusPill status={displayedStatus} />
              </div>
              <p className="mt-3 text-xs leading-5 text-slate-500">
                This is the server-reported identity verification status.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Account verification
              </p>
              <div className="mt-2 flex items-center gap-2">
                {accountVerified ? (
                  <>
                    <CheckCircle2 size={19} className="text-emerald-600" />
                    <span className="text-sm font-bold text-emerald-700">
                      Confirmed
                    </span>
                  </>
                ) : (
                  <>
                    <Clock3 size={19} className="text-amber-600" />
                    <span className="text-sm font-bold text-amber-800">
                      Not confirmed
                    </span>
                  </>
                )}
              </div>
              <p className="mt-3 text-xs leading-5 text-slate-500">
                Signup verification is separate from KYC identity verification.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-5 py-4 sm:px-7">
            <p className="text-xs text-slate-500">
              {verificationStatus?.kyc_verified_at
                ? `KYC verified on ${new Date(
                    verificationStatus.kyc_verified_at,
                  ).toLocaleString()}`
                : "Completion is shown only when confirmed by the server."}
            </p>

            <button
              type="button"
              onClick={() => void refreshServerStatus(true)}
              disabled={refreshing}
              className="inline-flex items-center gap-2 rounded-xl border border-[#00366c] bg-white px-4 py-2.5 text-sm font-semibold text-[#00366c] transition hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <RefreshCw
                size={16}
                className={refreshing ? "animate-spin" : ""}
              />
              {refreshing ? "Refreshing…" : "Refresh server status"}
            </button>
          </div>
        </section>

        {!isKycVerified && (
          <>
            {!effectiveMethod && (
              <section className="mb-6 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
                <div className="mb-5 flex items-start gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#00366c]">
                    <Fingerprint size={22} />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-slate-950">
                      Choose your verification method
                    </h2>
                    <p className="mt-1 text-sm leading-6 text-slate-600">
                      Choose the route you want to use. Once verification
                      activity begins, the backend locks your choice.
                    </p>
                  </div>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <button
                    type="button"
                    disabled={submitting || methodLocked}
                    onClick={() => void chooseMethod("identity_number")}
                    className="group rounded-2xl border border-slate-200 p-5 text-left transition hover:border-[#00366c] hover:bg-blue-50/50 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <div className="flex items-center justify-between">
                      <Fingerprint className="text-[#00366c]" size={27} />
                      <ChevronRight
                        size={19}
                        className="text-slate-400 transition group-hover:text-[#00366c]"
                      />
                    </div>
                    <h3 className="mt-4 font-bold text-slate-950">
                      Identity number
                    </h3>
                    <p className="mt-2 text-sm leading-6 text-slate-600">
                      Verify using your Bank Verification Number (BVN) or
                      National Identification Number (NIN).
                    </p>
                  </button>

                  <button
                    type="button"
                    disabled={submitting || methodLocked}
                    onClick={() => void chooseMethod("document")}
                    className="group rounded-2xl border border-slate-200 p-5 text-left transition hover:border-[#00366c] hover:bg-blue-50/50 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <div className="flex items-center justify-between">
                      <IdCard className="text-[#00366c]" size={27} />
                      <ChevronRight
                        size={19}
                        className="text-slate-400 transition group-hover:text-[#00366c]"
                      />
                    </div>
                    <h3 className="mt-4 font-bold text-slate-950">
                      Government-issued document
                    </h3>
                    <p className="mt-2 text-sm leading-6 text-slate-600">
                      Submit an accepted identity document and complete any
                      additional checks requested by the server.
                    </p>
                  </button>
                </div>

                {submitting && (
                  <p className="mt-4 flex items-center gap-2 text-sm text-slate-500">
                    <LoaderCircle size={16} className="animate-spin" />
                    Saving your verification method…
                  </p>
                )}
              </section>
            )}

            {effectiveMethod === "identity_number" && (
              <section className="mb-6 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#00366c]">
                    <Fingerprint size={22} />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-slate-950">
                      Verify your identity number
                    </h2>
                    <p className="mt-1 text-sm leading-6 text-slate-600">
                      Your number is sent to the verification API. This form
                      does not save your full identity number in browser storage.
                    </p>
                  </div>
                </div>

                <div className="mt-6 grid gap-4 sm:grid-cols-[180px_1fr]">
                  <label className="block">
                    <span className="mb-2 block text-sm font-semibold text-slate-700">
                      Identity type
                    </span>
                    <select
                      value={identityType}
                      onChange={(event) =>
                        setIdentityType(event.target.value as "bvn" | "nin")
                      }
                      disabled={submitting}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm outline-none focus:border-[#00366c] focus:ring-2 focus:ring-blue-100"
                    >
                      <option value="nin">NIN</option>
                      <option value="bvn">BVN</option>
                    </select>
                  </label>

                  <label className="block">
                    <span className="mb-2 block text-sm font-semibold text-slate-700">
                      {identityType.toUpperCase()} number
                    </span>
                    <input
                      type="password"
                      inputMode="numeric"
                      autoComplete="off"
                      maxLength={11}
                      value={identityNumber}
                      onChange={(event) =>
                        setIdentityNumber(
                          event.target.value.replace(/\D/g, "").slice(0, 11),
                        )
                      }
                      disabled={submitting}
                      placeholder="Enter 11 digits"
                      className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm outline-none focus:border-[#00366c] focus:ring-2 focus:ring-blue-100"
                    />
                    <span className="mt-1 block text-xs text-slate-500">
                      {identityNumber.length}/11 digits
                    </span>
                  </label>
                </div>

                <div className="mt-5 flex flex-wrap gap-3">
                  <button
                    type="button"
                    disabled={submitting || identityNumber.length !== 11}
                    onClick={() => void submitIdentityNumber()}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00366c] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#0b4d91] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {submitting ? (
                      <LoaderCircle size={17} className="animate-spin" />
                    ) : (
                      <ShieldCheck size={17} />
                    )}
                    {submitting ? "Submitting…" : "Verify identity"}
                  </button>

                  <button
                    type="button"
                    onClick={() => void refreshServerStatus(true)}
                    disabled={refreshing || submitting}
                    className="rounded-xl border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    Check saved progress
                  </button>
                </div>

                {(verificationStatus?.bvn_verified ||
                  verificationStatus?.nin_verified) && (
                  <div className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
                    <p className="flex items-center gap-2 text-sm font-bold text-emerald-800">
                      <CheckCircle2 size={18} />
                      Identity-number check confirmed
                    </p>
                    <p className="mt-1 text-sm leading-6 text-emerald-700">
                      {verificationStatus.bvn_verified
                        ? `BVN ending in ${verificationStatus.bvn_last4 ?? "****"} has been verified.`
                        : `NIN ending in ${verificationStatus.nin_last4 ?? "****"} has been verified.`}
                    </p>
                    <p className="mt-2 text-xs leading-5 text-emerald-700">
                      This result does not override the separate KYC status
                      shown above.
                    </p>
                  </div>
                )}
              </section>
            )}

            {effectiveMethod === "document" && (
              <section className="mb-6 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#00366c]">
                    <FileCheck2 size={22} />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-slate-950">
                      Government-issued identity document
                    </h2>
                    <p className="mt-1 text-sm leading-6 text-slate-600">
                      Upload a clear PDF, JPEG, or PNG file up to 4 MB. Existing
                      documents and their review status are restored from the
                      server.
                    </p>
                  </div>
                </div>

                {primaryDocument && (
                  <div
                    className={`mt-5 rounded-2xl border p-4 ${
                      documentRejected
                        ? "border-red-200 bg-red-50"
                        : documentPending
                          ? "border-amber-200 bg-amber-50"
                          : documentVerified
                            ? "border-emerald-200 bg-emerald-50"
                            : "border-slate-200 bg-slate-50"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <FileText className="mt-0.5 shrink-0 text-[#00366c]" size={22} />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-semibold text-slate-900">
                            {humanize(primaryDocument.document_type)}
                          </p>
                          <StatusPill status={primaryDocument.status ?? "pending"} />
                        </div>

                        <p className="mt-1 text-xs text-slate-500">
                          Submitted{" "}
                          {primaryDocument.created_at
                            ? new Date(
                                primaryDocument.created_at,
                              ).toLocaleString()
                            : "date unavailable"}
                        </p>

                        {primaryDocument.rejection_reason && (
                          <p className="mt-3 text-sm leading-6 text-red-800">
                            <strong>Review feedback:</strong>{" "}
                            {primaryDocument.rejection_reason}
                          </p>
                        )}

                        {documentPending && (
                          <p className="mt-2 text-sm leading-6 text-amber-900">
                            Your document is saved and awaiting review. You do
                            not need to upload it again unless requested.
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {documentRejected && (
                  <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4">
                    <p className="text-sm leading-6 text-red-800">
                      Your document was rejected. Review the feedback above,
                      then select a corrected document to submit again if the
                      server permits another upload.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedDocument(null);
                        setNotice({
                          type: "info",
                          text: "Select a corrected identity document. Your saved server-side verification status has not been reset.",
                        });
                        documentInputRef.current?.click();
                      }}
                      disabled={submitting}
                      className="mt-3 inline-flex items-center gap-2 rounded-xl border border-[#00366c] bg-white px-4 py-2.5 text-sm font-semibold text-[#00366c] hover:bg-blue-50 disabled:opacity-50"
                    >
                      <RefreshCw size={16} />
                      Retry with another document
                    </button>
                  </div>
                )}

                {!documentPending && !documentVerified && (
                  <>
                    <div className="mt-6 grid gap-4 sm:grid-cols-2">
                      <label className="block">
                        <span className="mb-2 block text-sm font-semibold text-slate-700">
                          Document type
                        </span>
                        <select
                          value={selectedDocumentType}
                          onChange={(event) =>
                            setSelectedDocumentType(event.target.value)
                          }
                          disabled={submitting}
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm outline-none focus:border-[#00366c] focus:ring-2 focus:ring-blue-100"
                        >
                          {DOCUMENT_TYPES.map((documentType) => (
                            <option
                              key={documentType.value}
                              value={documentType.value}
                            >
                              {documentType.label}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="block">
                        <span className="mb-2 block text-sm font-semibold text-slate-700">
                          Document sides
                        </span>
                        <select
                          value={selectedDocumentSides}
                          onChange={(event) =>
                            setSelectedDocumentSides(
                              event.target.value as
                                | "identity_page"
                                | "front_back",
                            )
                          }
                          disabled={submitting}
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm outline-none focus:border-[#00366c] focus:ring-2 focus:ring-blue-100"
                        >
                          {DOCUMENT_SIDE_OPTIONS.map((option) => (
                            <option key={option.value} value={option.value}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                        <span className="mt-2 block text-xs leading-5 text-slate-500">
                          {DOCUMENT_SIDE_OPTIONS.find(
                            (option) => option.value === selectedDocumentSides,
                          )?.description}
                        </span>
                      </label>

                      <div>
                        <span className="mb-2 block text-sm font-semibold text-slate-700">
                          Select document
                        </span>
                        <input
                          ref={documentInputRef}
                          type="file"
                          accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                          className="hidden"
                          onChange={(event) =>
                            onDocumentSelected(event.target.files?.[0])
                          }
                        />
                        <button
                          type="button"
                          onClick={() => documentInputRef.current?.click()}
                          disabled={submitting}
                          className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-dashed border-[#00366c] bg-blue-50/50 px-4 py-3 text-sm font-semibold text-[#00366c] hover:bg-blue-50 disabled:opacity-50"
                        >
                          <Upload size={17} />
                          Choose file
                        </button>
                      </div>
                    </div>

                    {selectedDocument && (
                      <div className="mt-4 flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
                        <FileImage size={20} className="shrink-0 text-[#00366c]" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-slate-800">
                            {selectedDocument.name}
                          </p>
                          <p className="text-xs text-slate-500">
                            {(selectedDocument.size / 1024).toFixed(0)} KB
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedDocument(null)}
                          disabled={submitting}
                          aria-label="Remove selected document"
                          className="rounded-lg p-2 text-slate-500 hover:bg-white hover:text-red-600"
                        >
                          <XCircle size={18} />
                        </button>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => void uploadDocument()}
                      disabled={!selectedDocument || submitting}
                      className="mt-5 inline-flex items-center justify-center gap-2 rounded-xl bg-[#00366c] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#0b4d91] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {submitting ? (
                        <LoaderCircle size={17} className="animate-spin" />
                      ) : (
                        <Upload size={17} />
                      )}
                      {submitting ? "Uploading…" : "Upload identity document"}
                    </button>
                  </>
                )}

                {showSelfieStep && (
                  <div className="mt-6">
                    <SelfieVerificationCard
                      onCaptured={submitCapturedSelfie}
                      busy={submitting}
                    />
                  </div>
                )}
              </section>
            )}

            <section className="mb-6 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
              <div className="flex items-start gap-3">
                <UserRound size={22} className="mt-0.5 shrink-0 text-[#00366c]" />
                <div className="min-w-0 flex-1">
                  <h2 className="font-bold text-slate-950">
                    Your saved verification progress
                  </h2>
                  <p className="mt-1 text-sm leading-6 text-slate-600">
                    These details are reconstructed from the current server
                    response. Information that has not been saved by the server
                    cannot be recovered by refreshing the page.
                  </p>

                  <dl className="mt-5 divide-y divide-slate-100">
                    <div className="flex flex-wrap items-center justify-between gap-3 py-3">
                      <dt className="text-sm text-slate-600">
                        Selected method
                      </dt>
                      <dd className="text-sm font-semibold text-slate-900">
                        {effectiveMethod
                          ? humanize(effectiveMethod)
                          : "Not selected"}
                      </dd>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 py-3">
                      <dt className="text-sm text-slate-600">
                        Identity-number check
                      </dt>
                      <dd className="text-sm font-semibold text-slate-900">
                        {isIdentityNumberVerified
                          ? "Verified"
                          : "Not confirmed"}
                      </dd>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 py-3">
                      <dt className="text-sm text-slate-600">
                        Identity document
                      </dt>
                      <dd className="text-sm font-semibold text-slate-900">
                        {primaryDocument
                          ? humanize(primaryDocument.status)
                          : "Not submitted"}
                      </dd>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 py-3">
                      <dt className="text-sm text-slate-600">
                        KYC completion
                      </dt>
                      <dd>
                        <StatusPill
                          status={isKycVerified ? "verified" : kycStatus}
                        />
                      </dd>
                    </div>
                  </dl>

                  {methodLocked && (
                    <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-900">
                      Your verification method is locked because the server
                      reports a selected method or existing verification
                      activity. Continue using that method.
                    </p>
                  )}

                  {!methodLocked && (
                    <button
                      type="button"
                      onClick={goToMethod}
                      className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-[#00366c] hover:underline"
                    >
                      Choose verification method
                      <ArrowRight size={16} />
                    </button>
                  )}
                </div>
              </div>
            </section>
          </>
        )}

        {isKycVerified && (
          <section className="mb-6 rounded-3xl border border-emerald-200 bg-emerald-50 p-6 sm:p-8">
            <div className="flex items-start gap-4">
              <CheckCircle2
                size={30}
                className="mt-0.5 shrink-0 text-emerald-600"
              />
              <div>
                <h2 className="text-xl font-bold text-emerald-950">
                  KYC verification confirmed
                </h2>
                <p className="mt-2 text-sm leading-6 text-emerald-800">
                  The server reports that your KYC verification is complete.
                  This confirmation is based on the KYC-specific status, not
                  your account signup verification.
                </p>
                <button
                  type="button"
                  onClick={() => navigate("/dashboard")}
                  className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#00366c] px-5 py-3 text-sm font-semibold text-white hover:bg-[#0b4d91]"
                >
                  Go to dashboard
                  <ArrowRight size={17} />
                </button>
              </div>
            </div>
          </section>
        )}

        <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="flex items-start gap-3">
            <LockKeyhole size={21} className="mt-0.5 shrink-0 text-[#00366c]" />
            <div>
              <h2 className="font-bold text-slate-950">
                Verification and privacy
              </h2>
              <p className="mt-1 text-sm leading-6 text-slate-600">
                Never share your full BVN or NIN with anyone. Identity numbers
                are not stored in this page's browser state after a successful
                submission. Uploaded documents and verification results are
                displayed using the API response.
              </p>
            </div>
          </div>
        </section>

        <footer className="mt-6 flex flex-wrap items-center justify-between gap-3 pb-5 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <LockKeyhole size={13} />
            Secure identity verification
          </span>
          <button
            type="button"
            onClick={() => void refreshServerStatus(true)}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 font-semibold text-[#00366c] hover:underline disabled:opacity-50"
          >
            <RefreshCw size={13} className={refreshing ? "animate-spin" : ""} />
            Refresh progress
          </button>
        </footer>
      </div>
    </main>
  );
}
