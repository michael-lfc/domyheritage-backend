import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  Bell,
  Check,
  ChevronRight,
  Clock3,
  FileCheck2,
  FileText,
  HelpCircle,
  Loader2,
  LockKeyhole,
  ShieldCheck,
  Upload,
  Users,
} from "lucide-react";
import api from "../../services/api";

type ChecklistStatus =
  | "Completed"
  | "Action Required"
  | "Pending Review";

type ChecklistItem = {
  id: string;
  title: string;
  status: ChecklistStatus;
  meta: string;
};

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
};

type VerificationStatus = {
  kyc_status?: string;
  is_verified?: boolean;
  bvn_verified?: boolean;
  nin_verified?: boolean;
  documents?: Array<{
    id?: string;
    document_type?: string;
    status?: string;
    created_at?: string;
  }>;
};

type VaultDocument = {
  id?: string;
  user_id?: string;
  property_id?: string;
  document_name?: string;
  document_type?: string;
  document_url?: string;
  qr_code?: string;
  is_verified?: boolean;
  created_at?: string;
  property?: {
    id?: string;
    property_title?: string;
    city?: string;
    state?: string;
  };
};

type VaultDocumentsResponse = {
  success?: boolean;
  data?:
    | VaultDocument[]
    | {
        data?: VaultDocument[];
        total?: number;
      };
};

type Notification = {
  id: string;
  title?: string;
  message?: string;
  type?: string;
  is_read?: boolean;
  created_at?: string;
  updated_at?: string;
};

type SupportResponse = {
  message?: string;
  ticket?: {
    id?: string;
    status?: string;
  };
};

type ApiError = {
  message?: string;
  data?: {
    message?: string;
  };
};

const initialItems: ChecklistItem[] = [
  {
    id: "kyc",
    title: "Annual KYC/AML Verification",
    status: "Completed",
    meta: "Verified on Sep 12, 2026",
  },
  {
    id: "financial",
    title: "Q3 Financial Standing Report",
    status: "Action Required",
    meta: "Due Sep 30, 2026",
  },
  {
    id: "diaspora",
    title: "Diaspora Fund Allocation Proof",
    status: "Pending Review",
    meta: "Due in 14 days",
  },
];

const getErrorMessage = (error: unknown, fallback: string) => {
  const value = error as ApiError | undefined;

  return (
    value?.message ||
    value?.data?.message ||
    fallback
  );
};

const getStatusFromVerification = (
  verification: VerificationStatus | null,
): ChecklistStatus => {
  if (!verification) {
    return "Pending Review";
  }

  if (
    verification.is_verified ||
    verification.kyc_status === "verified"
  ) {
    return "Completed";
  }

  if (
    verification.kyc_status === "submitted" ||
    verification.kyc_status === "pending"
  ) {
    return "Pending Review";
  }

  return "Action Required";
};

const getStatusMeta = (
  status: ChecklistStatus,
) => {
  if (status === "Completed") {
    return "Verification completed";
  }

  if (status === "Pending Review") {
    return "Pending verification review";
  }

  return "Action required";
};

const formatDocumentType = (value?: string) => {
  if (!value) {
    return "Document";
  }

  return value
    .replace(/_/g, " ")
    .replace(/\b\w/g, (character) =>
      character.toUpperCase(),
    );
};

export default function MembershipObligationsCompliance() {
  const [items, setItems] =
    useState<ChecklistItem[]>(initialItems);

  const [user, setUser] =
    useState<UserProfile | null>(null);

  const [documents, setDocuments] =
    useState<VaultDocument[]>([]);

  const [notifications, setNotifications] =
    useState<Notification[]>([]);

  const [notice, setNotice] =
    useState<string>("");

  const [loading, setLoading] =
    useState(true);

  const [uploading, setUploading] =
    useState(false);

  const [supporting, setSupporting] =
    useState(false);

  const [showSupport, setShowSupport] =
    useState(false);

  const [supportTitle, setSupportTitle] =
    useState("");

  const [supportDescription, setSupportDescription] =
    useState("");

  const [selectedDocument, setSelectedDocument] =
    useState<File | null>(null);

  const [documentType, setDocumentType] =
    useState("title_deed");

  const [documentName, setDocumentName] =
    useState("Compliance Document");

  const fileInputRef =
    useRef<HTMLInputElement | null>(null);

  const completedCount = useMemo(
    () =>
      items.filter(
        (item) => item.status === "Completed",
      ).length,
    [items],
  );

  const compliance = useMemo(
    () =>
      Math.round(
        (completedCount / items.length) * 100,
      ),
    [completedCount, items.length],
  );

  const unreadNotifications = useMemo(
    () =>
      notifications.filter(
        (notification) => !notification.is_read,
      ).length,
    [notifications],
  );

  useEffect(() => {
    let mounted = true;

    const loadComplianceData = async () => {
      setLoading(true);

      const [
        userResult,
        verificationResult,
        documentsResult,
        notificationsResult,
      ] = await Promise.allSettled([
        api<UserProfile>("/user/fetch-user"),
        api<VerificationStatus>(
          "/verification/my-status",
        ),
        api<VaultDocumentsResponse>(
          "/document-vault/my-documents",
        ),
        api<Notification[]>(
          "/notification/my-notifications",
        ),
      ]);

      if (!mounted) {
        return;
      }

      if (userResult.status === "fulfilled") {
        setUser(userResult.value);
      }

      if (
        verificationResult.status ===
        "fulfilled"
      ) {
        setItems((current) =>
          current.map((item) => {
            if (item.id !== "kyc") {
              return item;
            }

            const status =
              getStatusFromVerification(
                verificationResult.value,
              );

            return {
              ...item,
              status,
              meta: getStatusMeta(status),
            };
          }),
        );
      }

      if (
        documentsResult.status === "fulfilled"
      ) {
        const response =
          documentsResult.value;

        const data = response.data;

        if (Array.isArray(data)) {
          setDocuments(data);
        } else {
          setDocuments(data?.data || []);
        }
      }

      if (
        notificationsResult.status ===
        "fulfilled"
      ) {
        setNotifications(
          notificationsResult.value || [],
        );
      }

      setLoading(false);
    };

    void loadComplianceData();

    return () => {
      mounted = false;
    };
  }, []);

  const toggleItem = (id: string) => {
    setItems((current) =>
      current.map((item) => {
        if (item.id !== id) {
          return item;
        }

        const nextStatus: ChecklistStatus =
          item.status === "Completed"
            ? "Pending Review"
            : "Completed";

        return {
          ...item,
          status: nextStatus,
          meta:
            nextStatus === "Completed"
              ? "Marked complete locally"
              : "Pending review",
        };
      }),
    );
  };

  const handleUploadClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file =
      event.target.files?.[0] || null;

    setSelectedDocument(file);

    if (file) {
      setDocumentName(
        file.name.replace(/\.[^/.]+$/, ""),
      );
      setNotice(
        `${file.name} selected. Enter a document URL to submit it.`,
      );
    }
  };

  const uploadDocument = async () => {
    if (!selectedDocument) {
      setNotice(
        "Select a document first.",
      );
      return;
    }

    const documentUrl = window.prompt(
      "Enter the uploaded document URL:",
      "",
    );

    if (!documentUrl?.trim()) {
      setNotice(
        "A document URL is required because the backend expects a document_url.",
      );
      return;
    }

    setUploading(true);
    setNotice("");

    try {
      const response =
        await api<{
          message?: string;
          document?: VaultDocument;
        }>("/verification/document", {
          method: "POST",
          body: JSON.stringify({
            document_type: documentType,
            document_url:
              documentUrl.trim(),
          }),
        });

      if (response.document) {
        setDocuments((current) => [
          response.document as VaultDocument,
          ...current,
        ]);
      }

      setNotice(
        response.message ||
          "Document uploaded successfully. Pending admin review.",
      );

      setSelectedDocument(null);

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }

      const latest =
        await api<VerificationStatus>(
          "/verification/my-status",
        );

      const status =
        getStatusFromVerification(latest);

      setItems((current) =>
        current.map((item) =>
          item.id === "kyc"
            ? {
                ...item,
                status,
                meta: getStatusMeta(status),
              }
            : item,
        ),
      );
    } catch (error) {
      setNotice(
        getErrorMessage(
          error,
          "Unable to upload the verification document.",
        ),
      );
    } finally {
      setUploading(false);
    }
  };

  const handleVaultUpload = async (
    propertyId: string,
  ) => {
    if (!selectedDocument) {
      setNotice(
        "Select a document first.",
      );
      return;
    }

    const documentUrl = window.prompt(
      "Enter the uploaded document URL:",
      "",
    );

    if (!documentUrl?.trim()) {
      setNotice(
        "A document URL is required because the backend expects a document_url.",
      );
      return;
    }

    setUploading(true);
    setNotice("");

    try {
      const response =
        await api<VaultDocumentsResponse>(
          "/document-vault/upload",
          {
            method: "POST",
            body: JSON.stringify({
              property_id: propertyId,
              document_name:
                documentName.trim() ||
                selectedDocument.name,
              document_type: documentType,
              document_url:
                documentUrl.trim(),
            }),
          },
        );

      const responseData =
        response.data;

      const uploadedDocument =
        !Array.isArray(responseData)
          ? responseData?.data?.[0]
          : undefined;

      if (uploadedDocument) {
        setDocuments((current) => [
          uploadedDocument,
          ...current,
        ]);
      }

      setNotice(
        "Document uploaded successfully. Pending admin verification.",
      );
    } catch (error) {
      setNotice(
        getErrorMessage(
          error,
          "Unable to upload the document to the vault.",
        ),
      );
    } finally {
      setUploading(false);
    }
  };

  const markNotificationRead = async (
    notificationId: string,
  ) => {
    try {
      await api(
        `/notification/${notificationId}/read`,
        {
          method: "PATCH",
        },
      );

      setNotifications((current) =>
        current.map((notification) =>
          notification.id ===
          notificationId
            ? {
                ...notification,
                is_read: true,
              }
            : notification,
        ),
      );
    } catch {
      setNotice(
        "Unable to mark the notification as read.",
      );
    }
  };

  const handleSigners = () => {
    setNotice(
      "Authorized signer management is not currently exposed by the backend API.",
    );
  };

  const handleGuidelines = () => {
    setNotice(
      "Reporting guidelines download is not currently exposed by the backend API.",
    );
  };

  const handleSupport = () => {
    setShowSupport(true);
    setNotice("");
  };

  const submitSupportTicket = async () => {
    if (!supportTitle.trim()) {
      setNotice(
        "Enter a support issue title.",
      );
      return;
    }

    if (!supportDescription.trim()) {
      setNotice(
        "Enter a description of the issue.",
      );
      return;
    }

    if (!user?.email) {
      setNotice(
        "Your account email could not be loaded.",
      );
      return;
    }

    setSupporting(true);
    setNotice("");

    try {
      const response =
        await api<SupportResponse>(
          "/support/new-ticket",
          {
            method: "POST",
            body: JSON.stringify({
              email: user.email,
              issue_title:
                supportTitle.trim(),
              issue_description:
                supportDescription.trim(),
            }),
          },
        );

      setNotice(
        response.message ||
          "Support ticket created successfully.",
      );

      setSupportTitle("");
      setSupportDescription("");
      setShowSupport(false);
    } catch (error) {
      setNotice(
        getErrorMessage(
          error,
          "Unable to create the support ticket.",
        ),
      );
    } finally {
      setSupporting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-slate-900">
      <div className="mx-auto w-full max-w-[1280px] px-4 py-6 sm:px-6 lg:px-8">
        <div className="mb-6 flex items-center justify-between">
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#00366c] transition hover:opacity-80"
          >
            <ArrowLeft size={18} />
            Back to Dashboard
          </Link>

          <button
            type="button"
            onClick={() => {
              const unread =
                notifications.find(
                  (notification) =>
                    !notification.is_read,
                );

              if (unread) {
                void markNotificationRead(
                  unread.id,
                );
              } else {
                setNotice(
                  notifications.length
                    ? "You have no unread notifications."
                    : "No notifications available.",
                );
              }
            }}
            className="relative flex h-11 w-11 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-sm transition hover:text-[#00366c]"
            aria-label="Notifications"
          >
            <Bell size={19} />

            {unreadNotifications > 0 && (
              <span className="absolute right-2 top-2 h-2.5 w-2.5 rounded-full bg-[#D4A017]" />
            )}
          </button>
        </div>

        {notice && (
          <div className="mb-6 rounded-2xl border border-[#d8e5f2] bg-white px-4 py-3 text-sm font-medium text-[#00366c] shadow-sm">
            {notice}
          </div>
        )}

        <section className="mb-8 overflow-hidden rounded-[20px] bg-[#00366c] px-6 py-7 text-white shadow-sm sm:px-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold">
                  Investment Grade
                </span>
                <span className="rounded-full bg-[#D4A017] px-3 py-1 text-xs font-bold text-[#00366c]">
                  Institutional &amp; Diaspora
                </span>
              </div>

              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Membership Obligations &amp; Compliance
              </h1>

              <p className="mt-2 max-w-2xl text-sm leading-6 text-blue-100 sm:text-base">
                Keep your membership, KYC, reporting,
                and investment compliance requirements
                up to date.
              </p>

              {user && (
                <p className="mt-3 text-sm text-blue-100">
                  {user.first_name}{" "}
                  {user.last_name}
                  {user.email
                    ? ` • ${user.email}`
                    : ""}
                </p>
              )}
            </div>

            <div className="min-w-[220px] rounded-2xl bg-white/10 p-4">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-sm text-blue-100">
                  Compliance
                </span>
                <span className="text-xl font-bold">
                  {loading ? "—" : `${compliance}%`}
                </span>
              </div>

              <div className="h-2 overflow-hidden rounded-full bg-white/15">
                <div
                  className="h-full rounded-full bg-[#D4A017] transition-all"
                  style={{
                    width: `${compliance}%`,
                  }}
                />
              </div>

              <p className="mt-2 text-xs text-blue-100">
                {completedCount} of{" "}
                {items.length} obligations
                completed
              </p>
            </div>
          </div>
        </section>

        <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
          <section className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <div className="mb-2 flex items-center gap-2 text-[#00366c]">
                  <ShieldCheck size={20} />
                  <span className="text-xs font-bold uppercase tracking-[0.14em]">
                    Compliance
                  </span>
                </div>

                <h2 className="text-xl font-bold text-slate-900">
                  Compliance Checklist
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  Monitor your current membership
                  obligations.
                </p>
              </div>

              {loading && (
                <Loader2
                  size={20}
                  className="animate-spin text-[#00366c]"
                />
              )}
            </div>

            <div className="space-y-3">
              {items.map((item) => {
                const completed =
                  item.status === "Completed";

                const pending =
                  item.status ===
                  "Pending Review";

                return (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-slate-200 p-4"
                  >
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex min-w-0 items-start gap-3">
                        <div
                          className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                            completed
                              ? "bg-emerald-50 text-emerald-600"
                              : pending
                                ? "bg-amber-50 text-amber-600"
                                : "bg-red-50 text-red-600"
                          }`}
                        >
                          {completed ? (
                            <Check size={19} />
                          ) : pending ? (
                            <Clock3 size={19} />
                          ) : (
                            <FileText size={19} />
                          )}
                        </div>

                        <div className="min-w-0">
                          <h3 className="font-semibold text-slate-900">
                            {item.title}
                          </h3>
                          <p className="mt-1 text-sm text-slate-500">
                            {item.meta}
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <span
                          className={`rounded-full px-3 py-1.5 text-xs font-bold ${
                            completed
                              ? "bg-emerald-50 text-emerald-700"
                              : pending
                                ? "bg-amber-50 text-amber-700"
                                : "bg-red-50 text-red-700"
                          }`}
                        >
                          {item.status}
                        </span>

                        {item.status ===
                          "Action Required" && (
                          <button
                            type="button"
                            onClick={
                              handleUploadClick
                            }
                            className="inline-flex items-center gap-2 rounded-xl bg-[#00366c] px-3 py-2 text-xs font-bold text-white transition hover:bg-[#0b4d91] disabled:opacity-50"
                            disabled={uploading}
                          >
                            {uploading ? (
                              <Loader2
                                size={14}
                                className="animate-spin"
                              />
                            ) : (
                              <Upload size={14} />
                            )}
                            Upload Document
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          toggleItem(item.id)
                        }
                        className="text-xs font-semibold text-[#00366c] hover:underline"
                      >
                        Toggle local status
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              accept=".pdf,.jpg,.jpeg,.png"
              onChange={handleFileChange}
            />

            {selectedDocument && (
              <div className="mt-5 rounded-2xl border border-[#d8e5f2] bg-[#f7f9fc] p-4">
                <div className="flex items-start gap-3">
                  <FileCheck2
                    size={20}
                    className="mt-0.5 shrink-0 text-[#00366c]"
                  />

                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-slate-900">
                      {selectedDocument.name}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Select the document type and
                      submit its hosted document URL.
                    </p>

                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      <label className="text-xs font-semibold text-slate-600">
                        Document type
                        <select
                          value={documentType}
                          onChange={(event) =>
                            setDocumentType(
                              event.target.value,
                            )
                          }
                          className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-[#00366c]"
                        >
                          <option value="title_deed">
                            Title Deed
                          </option>
                          <option value="identity_document">
                            Identity Document
                          </option>
                          <option value="proof_of_address">
                            Proof of Address
                          </option>
                          <option value="bank_statement">
                            Bank Statement
                          </option>
                          <option value="other">
                            Other
                          </option>
                        </select>
                      </label>

                      <label className="text-xs font-semibold text-slate-600">
                        Document name
                        <input
                          value={documentName}
                          onChange={(event) =>
                            setDocumentName(
                              event.target.value,
                            )
                          }
                          className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-[#00366c]"
                        />
                      </label>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={
                          uploadDocument
                        }
                        disabled={uploading}
                        className="inline-flex items-center gap-2 rounded-xl bg-[#00366c] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#0b4d91] disabled:opacity-50"
                      >
                        {uploading && (
                          <Loader2
                            size={14}
                            className="animate-spin"
                          />
                        )}
                        Submit KYC Document
                      </button>

                      {documents.some(
                        (document) =>
                          document.property_id,
                      ) && (
                        <button
                          type="button"
                          onClick={() => {
                            const document =
                              documents.find(
                                (entry) =>
                                  entry.property_id,
                              );

                            if (
                              document?.property_id
                            ) {
                              void handleVaultUpload(
                                document.property_id,
                              );
                            }
                          }}
                          disabled={uploading}
                          className="inline-flex items-center gap-2 rounded-xl border border-[#00366c] px-4 py-2.5 text-xs font-bold text-[#00366c] transition hover:bg-blue-50 disabled:opacity-50"
                        >
                          Upload to Document Vault
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </section>

          <div className="space-y-6">
            <section className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="mb-5 flex items-start gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#00366c]">
                  <LockKeyhole size={19} />
                </div>

                <div>
                  <h2 className="font-bold text-slate-900">
                    Multi-Sig Authorization Rules
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    3 of 5 Required
                  </p>
                </div>
              </div>

              <div className="rounded-2xl bg-[#f7f9fc] p-4">
                <div className="flex items-center gap-3">
                  <Users
                    size={18}
                    className="text-[#00366c]"
                  />
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      Authorized Signers
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Signer management requires a
                      dedicated backend endpoint.
                    </p>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={handleSigners}
                className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-bold text-[#00366c] transition hover:bg-slate-50"
              >
                Manage Authorized Signers
                <ChevronRight size={16} />
              </button>
            </section>

            <section className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="mb-5 flex items-start gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                  <FileText size={19} />
                </div>

                <div>
                  <h2 className="font-bold text-slate-900">
                    Reporting Cadence
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Institutional reporting schedule
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                {[
                  "Monthly Disclosures",
                  "Quarterly Audits",
                  "Annual General Report",
                ].map((label) => (
                  <div
                    key={label}
                    className="flex items-center justify-between rounded-xl border border-slate-100 px-4 py-3"
                  >
                    <span className="text-sm font-medium text-slate-700">
                      {label}
                    </span>
                    <ChevronRight
                      size={16}
                      className="text-slate-400"
                    />
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={handleGuidelines}
                className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#00366c] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#0b4d91]"
              >
                <FileText size={16} />
                Download Reporting Guidelines
              </button>
            </section>
          </div>
        </div>

        <section className="mt-6 grid gap-6 lg:grid-cols-2">
          <div className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#00366c]">
                <FileCheck2 size={19} />
              </div>

              <div className="min-w-0">
                <h2 className="font-bold text-slate-900">
                  Document Vault
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  {documents.length} document
                  {documents.length === 1
                    ? ""
                    : "s"} currently available.
                </p>
              </div>
            </div>

            {documents.length > 0 && (
              <div className="mt-5 space-y-2">
                {documents
                  .slice(0, 3)
                  .map((document) => (
                    <div
                      key={
                        document.id ||
                        document.document_url
                      }
                      className="flex items-center justify-between rounded-xl bg-[#f7f9fc] px-4 py-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {document.document_name ||
                            formatDocumentType(
                              document.document_type,
                            )}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          {formatDocumentType(
                            document.document_type,
                          )}
                        </p>
                      </div>

                      <span
                        className={`ml-3 shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                          document.is_verified
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-amber-50 text-amber-700"
                        }`}
                      >
                        {document.is_verified
                          ? "Verified"
                          : "Pending"}
                      </span>
                    </div>
                  ))}
              </div>
            )}
          </div>

          <div className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#00366c]">
                <HelpCircle size={19} />
              </div>

              <div>
                <h2 className="font-bold text-slate-900">
                  Compliance Support
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Need help with a compliance issue?
                  Contact the support team.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleSupport}
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#00366c] px-4 py-3 text-sm font-bold text-[#00366c] transition hover:bg-blue-50"
            >
              Contact Legal Team
              <ChevronRight size={16} />
            </button>
          </div>
        </section>

        {showSupport && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4">
            <div className="w-full max-w-lg rounded-[20px] bg-white p-6 shadow-2xl">
              <div className="mb-5">
                <h2 className="text-xl font-bold text-slate-900">
                  Compliance Support
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Create a support ticket for the
                  compliance team.
                </p>
              </div>

              <div className="space-y-4">
                <label className="block text-sm font-semibold text-slate-700">
                  Issue title
                  <input
                    value={supportTitle}
                    onChange={(event) =>
                      setSupportTitle(
                        event.target.value,
                      )
                    }
                    placeholder="Compliance issue"
                    className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none focus:border-[#00366c]"
                  />
                </label>

                <label className="block text-sm font-semibold text-slate-700">
                  Issue description
                  <textarea
                    value={supportDescription}
                    onChange={(event) =>
                      setSupportDescription(
                        event.target.value,
                      )
                    }
                    placeholder="Describe the issue..."
                    rows={5}
                    className="mt-1.5 w-full resize-none rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none focus:border-[#00366c]"
                  />
                </label>
              </div>

              <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() =>
                    setShowSupport(false)
                  }
                  className="rounded-xl border border-slate-200 px-4 py-3 text-sm font-bold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={
                    submitSupportTicket
                  }
                  disabled={supporting}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00366c] px-4 py-3 text-sm font-bold text-white hover:bg-[#0b4d91] disabled:opacity-50"
                >
                  {supporting && (
                    <Loader2
                      size={16}
                      className="animate-spin"
                    />
                  )}
                  Create Support Ticket
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
