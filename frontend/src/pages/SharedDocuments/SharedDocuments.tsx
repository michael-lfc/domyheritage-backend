import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Archive,
  Bell,
  CheckCircle2,
  ChevronRight,
  Download,
  FileCheck2,
  FileSignature,
  FileText,
  FolderOpen,
  HelpCircle,
  Menu,
  MoreVertical,
  Search,
  Settings,
  Share2,
  ShieldCheck,
  Upload,
  Users,
  X,
} from "lucide-react";
import { api } from "../../services/api";

type Property = {
  id?: string;
  property_title?: string;
  city?: string;
  state?: string;
};

type DocumentType =
  | "title_deed"
  | "survey_plan"
  | "certificate_of_occupancy"
  | "deed_of_assignment"
  | "power_of_attorney"
  | "governors_consent"
  | "allocation_letter"
  | "registered_title"
  | "other"
  | "proof_of_payment"
  | "proof_of_funds"
  | "identification_document"
  | "signed_agreement"
  | "application_document"
  | "transaction_receipt";

const DOCUMENT_TYPES: DocumentType[] = [
  "title_deed",
  "survey_plan",
  "certificate_of_occupancy",
  "deed_of_assignment",
  "power_of_attorney",
  "governors_consent",
  "allocation_letter",
  "registered_title",
  "other",
  "proof_of_payment",
  "proof_of_funds",
  "identification_document",
  "signed_agreement",
  "application_document",
  "transaction_receipt",
];

const isValidUUID = (value: string): boolean =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  );

const formatOptionLabel = (value: string): string =>
  value
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());

type PropertyDocument = {
  id?: string;
  property_title?: string;
  city?: string;
  state?: string;
};

type DocumentItem = {
  id: string;
  user_id?: string;
  property_id?: string;
  document_name?: string;
  document_type?: string;
  document_url?: string;
  qr_code?: string;
  is_verified?: boolean;
  status?: string;
  approval_status?: string;
  verified_at?: string;
  qr_token?: string;
  created_at?: string;
  property?: PropertyDocument;
};

type DocumentsResponse = {
  success?: boolean;
  data?: {
    data?: DocumentItem[];
    total?: number;
  };
};

type DocumentResponse = {
  success?: boolean;
  data?: DocumentItem;
};

type VerificationResponse = {
  success?: boolean;
  data?: {
    verified?: boolean;
    is_admin_verified?: boolean;
    status?: string;
    message?: string;
    document_name?: string;
    document_type?: string;
    owner_name?: string;
    owner?: {
      id?: string;
      first_name?: string;
      last_name?: string;
    };
    property?: Property;
    uploaded_at?: string;
    verified_at?: string;
    status_changed_at?: string;
  };
};

type UploadResponse = {
  success?: boolean;
  data?: {
    message?: string;
    document?: DocumentItem;
  };
};

type StatusAction = "reject" | "revoke" | "restore";

type DocumentCardProps = {
  document: DocumentItem;
  onOpen: (document: DocumentItem) => void;
  onDownload: (document: DocumentItem) => void;
  onShare: (document: DocumentItem) => void;
};

const formatDocumentName = (document: DocumentItem) => {
  if (document.document_name) {
    return document.document_name
      .replace(/[_-]+/g, " ")
      .replace(/\b\w/g, (character) => character.toUpperCase());
  }

  return "Untitled Document";
};

const formatDocumentType = (document: DocumentItem) => {
  if (!document.document_type) {
    return "Document";
  }

  return document.document_type
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
};

const getDocumentStatus = (document: DocumentItem): string => {
  const explicitStatus = (
    document.status ||
    document.approval_status ||
    ""
  )
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");

  if (
    ["verified", "pending", "rejected", "revoked"].includes(explicitStatus)
  ) {
    return explicitStatus;
  }

  return document.is_verified === true ? "verified" : "pending";
};

const statusLabel = (status: string): string => {
  switch (status) {
    case "verified":
      return "Verified";
    case "rejected":
      return "Rejected";
    case "revoked":
      return "Revoked";
    default:
      return "Pending Review";
  }
};

const statusClass = (status: string): string => {
  switch (status) {
    case "verified":
      return "bg-emerald-50 text-emerald-700";
    case "rejected":
      return "bg-red-50 text-red-700";
    case "revoked":
      return "bg-slate-100 text-slate-700";
    default:
      return "bg-amber-50 text-amber-800";
  }
};

const extractDownloadUrl = (payload: unknown): string | undefined => {
  let current: unknown = payload;

  for (let i = 0; i < 6; i += 1) {
    if (!current || typeof current !== "object" || Array.isArray(current)) {
      break;
    }

    const record = current as Record<string, unknown>;

    for (const candidate of [
      record.download_url,
      record.signed_url,
      record.secure_url,
      record.url,
    ]) {
      if (typeof candidate !== "string" || !candidate.trim()) continue;

      try {
        const parsed = new URL(candidate);
        if (parsed.protocol === "https:" || parsed.protocol === "http:") {
          return parsed.href;
        }
      } catch {
        // Ignore invalid or relative URLs.
      }
    }

    if ("data" in record) current = record.data;
    else if ("result" in record) current = record.result;
    else break;
  }

  return undefined;
};

const getVerificationToken = (document: DocumentItem): string | undefined => {
  const raw = document.qr_token || document.qr_code;
  if (!raw) return undefined;

  try {
    const parsed = new URL(raw, window.location.origin);
    const parts = parsed.pathname.split("/").filter(Boolean);
    const verifyIndex = parts.lastIndexOf("verify");
    const token = verifyIndex >= 0 ? parts[verifyIndex + 1] : parts.at(-1);
    return token || undefined;
  } catch {
    const parts = raw.split("/").filter(Boolean);
    return parts.at(-1) || undefined;
  }
};

const formatDate = (value?: string) => {
  if (!value) return "Date unavailable";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Date unavailable";

  return date.toLocaleDateString("en-NG", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const DocumentCard = ({
  document,
  onOpen,
  onDownload,
  onShare,
}: DocumentCardProps) => {
  const status = getDocumentStatus(document);

  return (
    <article className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md">
      <button
        type="button"
        onClick={() => onOpen(document)}
        className="flex w-full items-start gap-4 text-left"
      >
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#00366c]">
          <FileText size={22} />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="truncate font-semibold text-slate-900">
                {formatDocumentName(document)}
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                {formatDocumentType(document)}
              </p>
            </div>

            <span
              className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${statusClass(status)}`}
            >
              <CheckCircle2 size={13} />
              {statusLabel(status)}
            </span>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
            <span>{formatDate(document.created_at)}</span>
            {document.property?.property_title && (
              <span>{document.property.property_title}</span>
            )}
          </div>
        </div>
      </button>

      <div className="mt-4 flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
        <button
          type="button"
          onClick={() => onDownload(document)}
          className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-[#00366c] transition hover:bg-blue-50"
        >
          <Download size={16} />
          Download
        </button>

        <button
          type="button"
          onClick={() => onShare(document)}
          className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100"
        >
          <Share2 size={16} />
          Share
        </button>
      </div>
    </article>
  );
};

type PendingDocumentProps = {
  document: DocumentItem;
  canVerify: boolean;
  verifying: boolean;
  onVerify: (document: DocumentItem) => void;
  onOpen: (document: DocumentItem) => void;
  onReject?: (document: DocumentItem) => void;
};

const PendingDocument = ({
  document,
  canVerify,
  verifying,
  onVerify,
  onOpen,
  onReject,
}: PendingDocumentProps) => {
  return (
    <article className="rounded-[20px] border border-amber-200 bg-amber-50/50 p-5">
      <button
        type="button"
        onClick={() => onOpen(document)}
        className="flex w-full items-start gap-4 text-left"
      >
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white text-amber-600 shadow-sm">
          <FileSignature size={22} />
        </div>

        <div className="min-w-0 flex-1">
          <h3 className="truncate font-semibold text-slate-900">
            {formatDocumentName(document)}
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            {formatDocumentType(document)}
          </p>

          <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-slate-500">
            <span>Uploaded {formatDate(document.created_at)}</span>
            <span
              className={`rounded-full px-2.5 py-1 font-medium ${statusClass(getDocumentStatus(document))}`}
            >
              {statusLabel(getDocumentStatus(document))}
            </span>
          </div>
        </div>
      </button>

      <div className="mt-4 flex flex-wrap justify-end gap-2 border-t border-amber-100 pt-4">
        {canVerify ? (
          <>
            <button
              type="button"
              onClick={() => onVerify(document)}
              disabled={verifying}
              className="inline-flex items-center gap-2 rounded-lg bg-[#00366c] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#0b4d91] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <ShieldCheck size={16} />
              {verifying ? "Processing..." : "Verify"}
            </button>

            <button
              type="button"
              onClick={() => onReject?.(document)}
              disabled={verifying}
              className="inline-flex items-center gap-2 rounded-lg border border-red-200 bg-white px-4 py-2 text-sm font-semibold text-red-700 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              Reject
            </button>
          </>
        ) : (
          <span className="inline-flex items-center gap-2 rounded-lg bg-white px-3 py-2 text-xs font-medium text-amber-700">
            Awaiting admin verification
          </span>
        )}
      </div>
    </article>
  );
};

const SharedDocuments = () => {
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedDocument, setSelectedDocument] =
    useState<DocumentItem | null>(null);
  const [verification, setVerification] =
    useState<VerificationResponse["data"]>();
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [statusActionId, setStatusActionId] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [showUpload, setShowUpload] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadPropertyId, setUploadPropertyId] = useState("");
  const [uploadDocumentName, setUploadDocumentName] = useState("");
  const [uploadDocumentType, setUploadDocumentType] =
    useState<DocumentType | "">("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const isAdmin =
    (localStorage.getItem("domyheritage_role") || "")
      .trim()
      .toLowerCase() === "admin";

  const showFeedback = (message: string) => {
    setFeedback(message);

    window.setTimeout(() => {
      setFeedback((current) => (current === message ? null : current));
    }, 3500);
  };

  const loadDocuments = async (isRefresh = false) => {
    try {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      const response = await api<DocumentsResponse>(
        "/document-vault/my-documents",
      );

      setDocuments(response?.data?.data ?? []);
    } catch (error) {
      console.error("Failed to load documents:", error);

      showFeedback(
        error instanceof Error
          ? error.message
          : "Unable to load your documents.",
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    void loadDocuments();
  }, []);

  const finalizedDocuments = useMemo(
    () =>
      documents.filter(
        (document) => getDocumentStatus(document) === "verified",
      ),
    [documents],
  );

  const pendingDocuments = useMemo(
    () =>
      documents.filter(
        (document) => getDocumentStatus(document) === "pending",
      ),
    [documents],
  );

  const actionDocuments = useMemo(
    () =>
      documents.filter((document) =>
        ["rejected", "revoked"].includes(getDocumentStatus(document)),
      ),
    [documents],
  );

  const storageCount = documents.length;

  const refreshSelectedDocument = async (documentId: string) => {
    try {
      const response = await api<DocumentResponse>(
        `/document-vault/${encodeURIComponent(documentId)}`,
      );

      if (response?.data) {
        setSelectedDocument(response.data);
      }
    } catch (error) {
      console.error("Failed to refresh document details:", error);
    }
  };

  const handleOpenDocument = async (document: DocumentItem) => {
    setSelectedDocument(document);
    setVerification(undefined);

    try {
      const response = await api<DocumentResponse>(
        `/document-vault/${encodeURIComponent(document.id)}`,
      );

      if (response?.data) {
        setSelectedDocument(response.data);
      }
    } catch (error) {
      console.error("Failed to load document details:", error);

      showFeedback(
        error instanceof Error
          ? error.message
          : "Unable to load document details.",
      );
    }
  };

  const handleDownload = async (document: DocumentItem) => {
    if (!document.id) {
      showFeedback("This document does not have a valid ID.");
      return;
    }

    try {
      const response = await api<unknown>(
        `/document-vault/${encodeURIComponent(document.id)}/download`,
      );
      const url = extractDownloadUrl(response);

      if (!url) {
        throw new Error("No valid download URL was returned.");
      }

      window.open(url, "_blank", "noopener,noreferrer");
    } catch (error) {
      showFeedback(
        error instanceof Error
          ? error.message
          : "Unable to download document.",
      );
    }
  };

  const handleShare = async (document: DocumentItem) => {
    const token = getVerificationToken(document);

    if (!token) {
      showFeedback("This document has no public verification token.");
      return;
    }

    const url = `${window.location.origin}/document-vault/verify/${encodeURIComponent(token)}`;

    try {
      if (navigator.share) {
        await navigator.share({ title: formatDocumentName(document), url });
      } else {
        await navigator.clipboard.writeText(url);
        showFeedback("Verification link copied.");
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      showFeedback("Unable to share verification link.");
    }
  };

  const handleVerify = async (document: DocumentItem) => {
    if (!isAdmin) {
      showFeedback("Only administrators can verify documents.");
      return;
    }

    try {
      setVerifyingId(document.id);

      await api(`/document-vault/${encodeURIComponent(document.id)}/verify`, {
        method: "PATCH",
      });

      showFeedback("Document verification request completed.");
      await loadDocuments(true);
      await refreshSelectedDocument(document.id);
    } catch (error) {
      console.error("Failed to verify document:", error);

      showFeedback(
        error instanceof Error
          ? error.message
          : "Unable to verify this document.",
      );
    } finally {
      setVerifyingId(null);
    }
  };

  const handleStatusAction = async (
    document: DocumentItem,
    action: StatusAction,
  ) => {
    if (!isAdmin) {
      showFeedback("Only administrators can change document status.");
      return;
    }

    const prompts: Record<StatusAction, string> = {
      reject: "Enter the reason for rejecting this document:",
      revoke: "Enter the reason for revoking this document:",
      restore: "Enter the reason for restoring this document to pending review:",
    };

    const reason = window.prompt(prompts[action])?.trim();

    if (!reason) {
      showFeedback(
        "A reason is required. The document status was not changed.",
      );
      return;
    }

    try {
      setStatusActionId(`${document.id}:${action}`);

      await api(
        `/document-vault/${encodeURIComponent(document.id)}/${action}`,
        {
          method: "PATCH",
          body: JSON.stringify({ reason }),
        },
      );

      const messages: Record<StatusAction, string> = {
        reject: "Document rejection request completed.",
        revoke: "Document revocation request completed.",
        restore: "Document restoration request completed.",
      };

      showFeedback(messages[action]);
      await loadDocuments(true);
      await refreshSelectedDocument(document.id);
    } catch (error) {
      console.error(`Failed to ${action} document:`, error);

      showFeedback(
        error instanceof Error
          ? error.message
          : `Unable to ${action} this document.`,
      );
    } finally {
      setStatusActionId(null);
    }
  };

  const handlePublicVerification = async (document: DocumentItem) => {
    const token = getVerificationToken(document);

    if (!token || !/^[a-f0-9]{64}$/i.test(token)) {
      showFeedback("This document has no valid public verification token.");
      return;
    }

    try {
      const response = await api<VerificationResponse>(
        `/document-vault/verify/${encodeURIComponent(token)}`,
      );

      setVerification(response?.data);
      setSelectedDocument(document);
    } catch (error) {
      showFeedback(
        error instanceof Error
          ? error.message
          : "Unable to verify document.",
      );
    }
  };

  const handleUpload = async () => {
    if (!uploadFile) {
      showFeedback("Select a document first.");
      return;
    }

    if (!uploadDocumentName.trim() || !uploadDocumentType) {
      showFeedback("Enter the document name and select a document type.");
      return;
    }

    const propertyId = uploadPropertyId.trim();

    if (propertyId && !isValidUUID(propertyId)) {
      showFeedback("Property ID must be a valid UUID.");
      return;
    }

    if (!DOCUMENT_TYPES.includes(uploadDocumentType)) {
      showFeedback("Select a valid document type.");
      return;
    }

    const allowedTypes = new Set([
      "application/pdf",
      "image/jpeg",
      "image/png",
      "image/webp",
    ]);

    if (!allowedTypes.has(uploadFile.type)) {
      showFeedback("Only PDF, JPEG, PNG, and WebP files are supported.");
      return;
    }

    if (uploadFile.size > 25 * 1024 * 1024) {
      showFeedback("The maximum document size is 25 MB.");
      return;
    }

    try {
      setUploading(true);

      const formData = new FormData();
      formData.append("file", uploadFile);
      formData.append("document_name", uploadDocumentName.trim());
      formData.append("document_type", uploadDocumentType);

      if (propertyId) {
        formData.append("property_id", propertyId);
      }

      await api<UploadResponse>("/document-vault/upload-private", {
        method: "POST",
        body: formData,
      });

      showFeedback(
        "Document uploaded successfully and sent for admin verification.",
      );

      setShowUpload(false);
      setUploadFile(null);
      setUploadPropertyId("");
      setUploadDocumentName("");
      setUploadDocumentType("");

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }

      await loadDocuments(true);
    } catch (error) {
      console.error("Failed to upload private document:", error);

      showFeedback(
        error instanceof Error
          ? error.message
          : "Unable to upload document.",
      );
    } finally {
      setUploading(false);
    }
  };

  const handleUnsupportedAction = (message: string) => {
    showFeedback(message);
  };

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-slate-900">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 border-r border-slate-200 bg-white lg:block">
        <div className="flex h-full flex-col">
          <div className="flex h-16 items-center border-b border-slate-100 px-6">
            <Link
              to="/"
              className="text-lg font-bold tracking-tight text-[#00366c]"
            >
              DomyHeritage
            </Link>
          </div>

          <div className="border-b border-slate-100 p-4">
            <p className="px-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
              Collaboration
            </p>

            <nav className="mt-3 space-y-1">
              <Link
                to="/messages"
                className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
              >
                <Bell size={18} />
                Active Chats
              </Link>

              <button
                type="button"
                onClick={() =>
                  handleUnsupportedAction(
                    "Archive is not connected to a backend API yet.",
                  )
                }
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-slate-600 transition hover:bg-slate-50"
              >
                <Archive size={18} />
                Archive
              </button>

              <button
                type="button"
                className="flex w-full items-center gap-3 rounded-xl bg-blue-50 px-3 py-2.5 text-left text-sm font-semibold text-[#00366c]"
              >
                <FileText size={18} />
                Collaboration Hub
              </button>

              <button
                type="button"
                onClick={() =>
                  handleUnsupportedAction(
                    "Team Hub is not connected to a backend API yet.",
                  )
                }
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-slate-600 transition hover:bg-slate-50"
              >
                <Users size={18} />
                Team Hub
              </button>

              <Link
                to="/help"
                className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
              >
                <HelpCircle size={18} />
                Help Center
              </Link>
            </nav>
          </div>

          <div className="mt-auto p-4">
            <button
              type="button"
              onClick={() =>
                handleUnsupportedAction(
                  "Settings navigation is not connected on this page.",
                )
              }
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
            >
              <Settings size={18} />
              Settings
            </button>
          </div>
        </div>
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
          <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen((value) => !value)}
                className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
                aria-label="Toggle menu"
              >
                {mobileMenuOpen ? <X size={21} /> : <Menu size={21} />}
              </button>

              <div>
                <p className="text-xs text-slate-400">Workspace</p>
                <p className="text-sm font-semibold text-[#00366c]">
                  Primary Agent
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  handleUnsupportedAction(
                    "Settings navigation is not connected on this page.",
                  )
                }
                className="rounded-xl p-2.5 text-slate-600 transition hover:bg-slate-100"
                aria-label="Settings"
              >
                <Settings size={19} />
              </button>

              <button
                type="button"
                className="rounded-xl p-2.5 text-slate-600 transition hover:bg-slate-100"
                aria-label="More options"
              >
                <MoreVertical size={19} />
              </button>
            </div>
          </div>

          {mobileMenuOpen && (
            <div className="border-t border-slate-100 bg-white px-4 py-3 lg:hidden">
              <nav className="space-y-1">
                <Link
                  to="/messages"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
                >
                  <Bell size={18} />
                  Active Chats
                </Link>

                <button
                  type="button"
                  onClick={() =>
                    handleUnsupportedAction(
                      "Archive is not connected to a backend API yet.",
                    )
                  }
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-slate-600 hover:bg-slate-50"
                >
                  <Archive size={18} />
                  Archive
                </button>

                <button
                  type="button"
                  className="flex w-full items-center gap-3 rounded-xl bg-blue-50 px-3 py-2.5 text-left text-sm font-semibold text-[#00366c]"
                >
                  <FileText size={18} />
                  Collaboration Hub
                </button>
              </nav>
            </div>
          )}
        </header>

        <main className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6 lg:px-8">
          <div className="mb-6 flex flex-wrap items-center gap-2 text-sm">
            <Link
              to="/messages"
              className="font-medium text-[#00366c] hover:underline"
            >
              Messages
            </Link>

            <ChevronRight size={16} className="text-slate-400" />

            <button
              type="button"
              onClick={() =>
                handleUnsupportedAction(
                  "Thread navigation is not connected to a backend API on this page.",
                )
              }
              className="font-medium text-slate-500 hover:text-[#00366c]"
            >
              Thread
            </button>

            <ChevronRight size={16} className="text-slate-400" />

            <span className="font-medium text-slate-900">Documents</span>
          </div>

          <div className="mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-[#00366c] sm:text-3xl">
                Shared Documents
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
                Access finalized property documents and review documents
                awaiting verification.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void loadDocuments(true)}
                disabled={loading || refreshing}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Search size={17} />
                {refreshing ? "Refreshing..." : "Refresh"}
              </button>

              <button
                type="button"
                onClick={() => setShowUpload(true)}
                className="inline-flex items-center gap-2 rounded-xl bg-[#00366c] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0b4d91]"
              >
                <Upload size={17} />
                Upload Document
              </button>
            </div>
          </div>

          {loading ? (
            <div className="rounded-[20px] border border-slate-200 bg-white p-10 text-center shadow-sm">
              <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-slate-200 border-t-[#00366c]" />
              <p className="mt-4 text-sm text-slate-500">
                Loading your documents...
              </p>
            </div>
          ) : (
            <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
              <section className="space-y-8">
                <div>
                  <div className="mb-4 flex items-center justify-between gap-4">
                    <div>
                      <h2 className="text-lg font-bold text-slate-900">
                        Signed &amp; Finalized
                      </h2>
                      <p className="mt-1 text-sm text-slate-500">
                        Verified documents available in your vault.
                      </p>
                    </div>

                    <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-[#00366c]">
                      {finalizedDocuments.length}
                    </span>
                  </div>

                  {finalizedDocuments.length === 0 ? (
                    <div className="rounded-[20px] border border-dashed border-slate-300 bg-white p-8 text-center">
                      <FileCheck2
                        size={28}
                        className="mx-auto text-slate-400"
                      />
                      <p className="mt-3 font-medium text-slate-700">
                        No finalized documents yet
                      </p>
                      <p className="mt-1 text-sm text-slate-500">
                        Verified documents will appear here.
                      </p>
                    </div>
                  ) : (
                    <div className="grid gap-4 md:grid-cols-2">
                      {finalizedDocuments.map((document) => (
                        <DocumentCard
                          key={document.id}
                          document={document}
                          onOpen={handleOpenDocument}
                          onDownload={handleDownload}
                          onShare={handleShare}
                        />
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <div className="mb-4 flex items-center justify-between gap-4">
                    <div>
                      <h2 className="text-lg font-bold text-slate-900">
                        Pending Review
                      </h2>
                      <p className="mt-1 text-sm text-slate-500">
                        Documents awaiting administrator verification.
                      </p>
                    </div>

                    <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">
                      {pendingDocuments.length}
                    </span>
                  </div>

                  {pendingDocuments.length === 0 ? (
                    <div className="rounded-[20px] border border-dashed border-slate-300 bg-white p-8 text-center">
                      <ShieldCheck
                        size={28}
                        className="mx-auto text-slate-400"
                      />
                      <p className="mt-3 font-medium text-slate-700">
                        No pending documents
                      </p>
                      <p className="mt-1 text-sm text-slate-500">
                        Documents awaiting review will appear here.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {pendingDocuments.map((document) => (
                        <PendingDocument
                          key={document.id}
                          document={document}
                          canVerify={isAdmin}
                          verifying={
                            verifyingId === document.id ||
                            statusActionId?.startsWith(`${document.id}:`) ===
                              true
                          }
                          onVerify={handleVerify}
                          onReject={(item) =>
                            void handleStatusAction(item, "reject")
                          }
                          onOpen={handleOpenDocument}
                        />
                      ))}
                    </div>
                  )}
                </div>

                {actionDocuments.length > 0 && (
                  <div>
                    <div className="mb-4 flex items-center justify-between gap-4">
                      <div>
                        <h2 className="text-lg font-bold text-slate-900">
                          Rejected &amp; Revoked
                        </h2>
                        <p className="mt-1 text-sm text-slate-500">
                          Documents whose approval was rejected or withdrawn.
                        </p>
                      </div>

                      <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                        {actionDocuments.length}
                      </span>
                    </div>

                    <div className="space-y-4">
                      {actionDocuments.map((document) => {
                        const status = getDocumentStatus(document);
                        const restoring =
                          statusActionId === `${document.id}:restore`;

                        return (
                          <article
                            key={document.id}
                            className="rounded-[20px] border border-slate-200 bg-white p-5"
                          >
                            <button
                              type="button"
                              onClick={() => void handleOpenDocument(document)}
                              className="flex w-full items-start gap-4 text-left"
                            >
                              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
                                <FileText size={22} />
                              </div>

                              <div className="min-w-0 flex-1">
                                <h3 className="truncate font-semibold text-slate-900">
                                  {formatDocumentName(document)}
                                </h3>
                                <p className="mt-1 text-sm text-slate-500">
                                  {formatDocumentType(document)}
                                </p>
                                <span
                                  className={`mt-3 inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${statusClass(status)}`}
                                >
                                  {statusLabel(status)}
                                </span>
                              </div>
                            </button>

                            {isAdmin && (
                              <div className="mt-4 flex justify-end border-t border-slate-100 pt-4">
                                <button
                                  type="button"
                                  disabled={restoring}
                                  onClick={() =>
                                    void handleStatusAction(
                                      document,
                                      "restore",
                                    )
                                  }
                                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-[#00366c] transition hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-60"
                                >
                                  {restoring
                                    ? "Restoring..."
                                    : "Restore to Pending"}
                                </button>
                              </div>
                            )}
                          </article>
                        );
                      })}
                    </div>
                  </div>
                )}
              </section>

              <aside className="space-y-5">
                <section className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="font-bold text-slate-900">
                        Shared Media
                      </h2>
                      <p className="mt-1 text-xs text-slate-500">
                        Media attached to this workspace.
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        handleUnsupportedAction(
                          "A shared-media gallery API is not available in the backend routes.",
                        )
                      }
                      className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                      aria-label="Open shared media"
                    >
                      <FolderOpen size={18} />
                    </button>
                  </div>

                  <div className="mt-5 space-y-3">
                    {[1, 2, 3].map((item) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() =>
                          handleUnsupportedAction(
                            "Shared media is not connected to a backend API yet.",
                          )
                        }
                        className="flex w-full items-center gap-3 rounded-xl border border-slate-100 p-3 text-left transition hover:bg-slate-50"
                      >
                        <div className="h-12 w-12 rounded-lg bg-slate-100" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-slate-700">
                            Shared media {item}
                          </p>
                          <p className="mt-1 text-xs text-slate-400">
                            Preview unavailable
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowUpload(true)}
                    className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 px-4 py-3 text-sm font-semibold text-[#00366c] transition hover:bg-blue-50"
                  >
                    <Upload size={16} />
                    Add Media
                  </button>
                </section>

                <section className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#00366c]">
                      <FolderOpen size={19} />
                    </div>

                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        Vault Storage
                      </p>
                      <p className="text-xs text-slate-500">
                        {storageCount} document
                        {storageCount === 1 ? "" : "s"} stored
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 h-2 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full w-1/3 rounded-full bg-[#00366c]" />
                  </div>

                  <p className="mt-2 text-xs text-slate-400">
                    Document vault activity
                  </p>
                </section>
              </aside>
            </div>
          )}

          <section className="mt-8 rounded-[20px] bg-[#00366c] p-6 text-white shadow-sm">
            <div className="flex flex-col items-start justify-between gap-5 md:flex-row md:items-center">
              <div>
                <h2 className="text-lg font-bold">Need another document?</h2>
                <p className="mt-1 max-w-xl text-sm leading-6 text-blue-100">
                  Document request functionality is not currently exposed by
                  the confirmed backend API.
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  handleUnsupportedAction(
                    "Document requests are not connected to a backend API yet.",
                  )
                }
                className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-[#00366c] transition hover:bg-blue-50"
              >
                Request Document
                <ChevronRight size={17} />
              </button>
            </div>
          </section>
        </main>
      </div>

      {selectedDocument && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-[24px] bg-white shadow-2xl">
            <div className="sticky top-0 flex items-center justify-between border-b border-slate-100 bg-white px-5 py-4">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#00366c]">
                  <FileText size={19} />
                </div>

                <div className="min-w-0">
                  <h2 className="truncate font-bold text-slate-900">
                    {formatDocumentName(selectedDocument)}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {formatDocumentType(selectedDocument)}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setSelectedDocument(null);
                  setVerification(undefined);
                }}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                aria-label="Close document details"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-5 p-5">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-xs text-slate-400">Document ID</p>
                  <p className="mt-1 break-all text-sm font-medium text-slate-700">
                    {selectedDocument.id}
                  </p>
                </div>

                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-xs text-slate-400">Property</p>
                  <p className="mt-1 text-sm font-medium text-slate-700">
                    {selectedDocument.property?.property_title ??
                      selectedDocument.property_id ??
                      "Not specified"}
                  </p>
                </div>

                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-xs text-slate-400">Created</p>
                  <p className="mt-1 text-sm font-medium text-slate-700">
                    {formatDate(selectedDocument.created_at)}
                  </p>
                </div>

                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-xs text-slate-400">Status</p>
                  <span
                    className={`mt-1 inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${statusClass(getDocumentStatus(selectedDocument))}`}
                  >
                    {statusLabel(getDocumentStatus(selectedDocument))}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void handleDownload(selectedDocument)}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#00366c] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0b4d91]"
                >
                  <Download size={17} />
                  Open Document
                </button>

                <button
                  type="button"
                  onClick={() => void handleShare(selectedDocument)}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Share2 size={17} />
                  Share Link
                </button>

                {getVerificationToken(selectedDocument) && (
                  <button
                    type="button"
                    onClick={() =>
                      void handlePublicVerification(selectedDocument)
                    }
                    className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-700 hover:bg-emerald-100"
                  >
                    <ShieldCheck size={17} />
                    Verify QR
                  </button>
                )}
              </div>

              {isAdmin && (
                <div className="rounded-xl border border-slate-200 p-4">
                  <h3 className="font-semibold text-slate-900">
                    Admin document actions
                  </h3>
                  <p className="mt-1 text-sm text-slate-500">
                    These actions change the document verification status.
                  </p>

                  <div className="mt-4 flex flex-wrap gap-2">
                    {getDocumentStatus(selectedDocument) === "pending" && (
                      <>
                        <button
                          type="button"
                          disabled={
                            verifyingId === selectedDocument.id ||
                            statusActionId?.startsWith(
                              `${selectedDocument.id}:`,
                            ) === true
                          }
                          onClick={() => void handleVerify(selectedDocument)}
                          className="rounded-lg bg-[#00366c] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0b4d91] disabled:opacity-50"
                        >
                          {verifyingId === selectedDocument.id
                            ? "Verifying..."
                            : "Verify Document"}
                        </button>

                        <button
                          type="button"
                          disabled={statusActionId !== null}
                          onClick={() =>
                            void handleStatusAction(
                              selectedDocument,
                              "reject",
                            )
                          }
                          className="rounded-lg border border-red-200 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                        >
                          Reject
                        </button>
                      </>
                    )}

                    {getDocumentStatus(selectedDocument) === "verified" && (
                      <button
                        type="button"
                        disabled={statusActionId !== null}
                        onClick={() =>
                          void handleStatusAction(selectedDocument, "revoke")
                        }
                        className="rounded-lg border border-red-200 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                      >
                        Revoke Verification
                      </button>
                    )}

                    {["rejected", "revoked"].includes(
                      getDocumentStatus(selectedDocument),
                    ) && (
                      <button
                        type="button"
                        disabled={statusActionId !== null}
                        onClick={() =>
                          void handleStatusAction(selectedDocument, "restore")
                        }
                        className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-[#00366c] hover:bg-blue-50 disabled:opacity-50"
                      >
                        Restore to Pending
                      </button>
                    )}
                  </div>
                </div>
              )}

              {verification && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 size={19} className="text-emerald-600" />
                    <p className="font-semibold text-emerald-800">
                      {verification.verified
                        ? "Document verified"
                        : "Document not verified"}
                    </p>
                  </div>

                  {verification.message && (
                    <p className="mt-2 text-sm text-emerald-800">
                      {verification.message}
                    </p>
                  )}

                  <div className="mt-3 space-y-1 text-sm text-emerald-800">
                    <p>
                      Admin verified:{" "}
                      {verification.is_admin_verified ? "Yes" : "No"}
                    </p>

                    <p>
                      Status:{" "}
                      {verification.status
                        ? statusLabel(verification.status.toLowerCase())
                        : "Unavailable"}
                    </p>

                    {verification.owner_name && (
                      <p>Owner: {verification.owner_name}</p>
                    )}

                    {verification.owner && (
                      <p>
                        Owner:{" "}
                        {[
                          verification.owner.first_name,
                          verification.owner.last_name,
                        ]
                          .filter(Boolean)
                          .join(" ") || "Unavailable"}
                      </p>
                    )}

                    {verification.property?.property_title && (
                      <p>
                        Property: {verification.property.property_title}
                      </p>
                    )}

                    {verification.uploaded_at && (
                      <p>
                        Uploaded: {formatDate(verification.uploaded_at)}
                      </p>
                    )}

                    {verification.verified_at && (
                      <p>
                        Verified: {formatDate(verification.verified_at)}
                      </p>
                    )}

                    {verification.status_changed_at && (
                      <p>
                        Status changed:{" "}
                        {formatDate(verification.status_changed_at)}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {showUpload && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-[24px] bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <h2 className="font-bold text-slate-900">Upload Document</h2>
                <p className="mt-1 text-xs text-slate-500">
                  Upload the file first, then save it to the document vault.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowUpload(false)}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                aria-label="Close upload dialog"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-4 p-5">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  File
                </label>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  onChange={(event) =>
                    setUploadFile(event.target.files?.[0] ?? null)
                  }
                  className="block w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-2 file:font-medium file:text-[#00366c]"
                />

                <p className="mt-1 text-xs text-slate-400">
                  PDF, JPEG, PNG, or WebP files, maximum 25 MB.
                </p>
              </div>

              <div>
                <label
                  htmlFor="upload-property-id"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  Property ID
                  <span className="ml-1 font-normal text-slate-400">
                    (Optional)
                  </span>
                </label>

                <input
                  id="upload-property-id"
                  value={uploadPropertyId}
                  onChange={(event) =>
                    setUploadPropertyId(event.target.value)
                  }
                  placeholder="Enter property UUID"
                  autoComplete="off"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none transition focus:border-[#00366c] focus:ring-2 focus:ring-blue-100"
                />

                <p className="mt-1 text-xs text-slate-400">
                  If provided, this must be a valid property UUID.
                </p>
              </div>

              <div>
                <label
                  htmlFor="upload-document-name"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  Document Name
                </label>

                <input
                  id="upload-document-name"
                  value={uploadDocumentName}
                  onChange={(event) =>
                    setUploadDocumentName(event.target.value)
                  }
                  placeholder="e.g. Land Title Document"
                  required
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none transition focus:border-[#00366c] focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label
                  htmlFor="upload-document-type"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  Document Type
                </label>

                <select
                  id="upload-document-type"
                  value={uploadDocumentType}
                  onChange={(event) =>
                    setUploadDocumentType(
                      event.target.value as DocumentType | "",
                    )
                  }
                  required
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-[#00366c] focus:ring-2 focus:ring-blue-100"
                >
                  <option value="">Select document type</option>
                  {DOCUMENT_TYPES.map((documentType) => (
                    <option key={documentType} value={documentType}>
                      {formatOptionLabel(documentType)}
                    </option>
                  ))}
                </select>

                <p className="mt-1 text-xs text-slate-400">
                  Choose a document type accepted by the backend.
                </p>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowUpload(false)}
                  disabled={uploading}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={() => void handleUpload()}
                  disabled={uploading}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#00366c] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0b4d91] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <Upload size={17} />
                  {uploading ? "Uploading..." : "Upload"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {feedback && (
        <div className="fixed bottom-5 left-1/2 z-[60] flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 items-center gap-3 rounded-xl bg-slate-900 px-4 py-3 text-sm font-medium text-white shadow-xl">
          <CheckCircle2 size={18} className="shrink-0" />
          <span className="flex-1">{feedback}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="rounded-md p-1 text-slate-300 hover:bg-white/10 hover:text-white"
            aria-label="Close notification"
          >
            <X size={16} />
          </button>
        </div>
      )}
    </div>
  );
};

export default SharedDocuments;
