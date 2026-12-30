import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock3,
  ExternalLink,
  File,
  FileCheck2,
  FileImage,
  FileText,
  LoaderCircle,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { api } from "../../services/api";

type DocumentAttachmentProps = {
  title?: string;
  category?: string;
  allowUpload?: boolean;
  allowDelete?: boolean;
};

type VaultDocument = {
  id: string;
  document_name: string;
  document_type: string;
  status: string;
  property_id?: string | number | null;
  created_at?: string;
  updated_at?: string;
  original_name?: string;
  file_name?: string;
  mime_type?: string;
  file_size?: number;
  [key: string]: unknown;
};

const MAX_FILE_SIZE = 4 * 1024 * 1024;

const ACCEPTED_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
];

const ACCEPTED_EXTENSIONS = ".pdf,.jpg,.jpeg,.png,.webp";

const DOCUMENT_TYPES = [
  { value: "title_deed", label: "Title Deed" },
  { value: "survey_plan", label: "Survey Plan" },
  {
    value: "certificate_of_occupancy",
    label: "Certificate of Occupancy",
  },
  { value: "deed_of_assignment", label: "Deed of Assignment" },
  { value: "power_of_attorney", label: "Power of Attorney" },
  { value: "governors_consent", label: "Governor's Consent" },
  { value: "allocation_letter", label: "Allocation Letter" },
  { value: "registered_title", label: "Registered Title" },
  { value: "other", label: "Other" },
  { value: "proof_of_payment", label: "Proof of Payment" },
  { value: "proof_of_funds", label: "Proof of Funds" },
  {
    value: "identification_document",
    label: "Identification Document",
  },
  { value: "signed_agreement", label: "Signed Agreement" },
  { value: "application_document", label: "Application Document" },
  { value: "transaction_receipt", label: "Transaction Receipt" },
] as const;

function getToken(): string {
  return localStorage.getItem("access_token") ?? "";
}

function unwrapPayload(payload: unknown): unknown {
  let current = payload;

  for (let i = 0; i < 6; i += 1) {
    if (
      !current ||
      typeof current !== "object" ||
      Array.isArray(current)
    ) {
      break;
    }

    const record = current as Record<string, unknown>;

    if ("data" in record) current = record.data;
    else if ("documents" in record) current = record.documents;
    else if ("results" in record) current = record.results;
    else if ("items" in record) current = record.items;
    else break;
  }

  return current;
}

function stringValue(value: unknown): string | undefined {
  return typeof value === "string" && value.trim()
    ? value.trim()
    : undefined;
}

function extractDocuments(payload: unknown): VaultDocument[] {
  const unwrapped = unwrapPayload(payload);

  const values = Array.isArray(unwrapped)
    ? unwrapped
    : unwrapped &&
        typeof unwrapped === "object" &&
        Array.isArray(
          (unwrapped as Record<string, unknown>).documents,
        )
      ? (
          (unwrapped as Record<string, unknown>)
            .documents as unknown[]
        )
      : [];

  return values
    .filter(
      (item): item is Record<string, unknown> =>
        Boolean(item) &&
        typeof item === "object" &&
        !Array.isArray(item),
    )
    .map((item, index) => ({
      ...item,
      id: String(item.id ?? item.document_id ?? item._id ?? index),
      document_name: String(
        item.document_name ??
          item.name ??
          item.original_name ??
          item.file_name ??
          item.filename ??
          "Untitled document",
      ),
      document_type: String(
        item.document_type ??
          item.type ??
          item.category ??
          "other",
      ),
      status: String(item.status ?? "pending").toLowerCase(),
      property_id:
        typeof item.property_id === "string" ||
        typeof item.property_id === "number"
          ? item.property_id
          : null,
      created_at: stringValue(item.created_at),
      updated_at: stringValue(item.updated_at),
      original_name: stringValue(item.original_name),
      file_name: stringValue(item.file_name),
      mime_type: stringValue(item.mime_type),
      file_size:
        typeof item.file_size === "number"
          ? item.file_size
          : undefined,
    }));
}

function extractTemporaryDownloadUrl(
  payload: unknown,
): string | undefined {
  let current = payload;

  for (let i = 0; i < 6; i += 1) {
    if (
      !current ||
      typeof current !== "object" ||
      Array.isArray(current)
    ) {
      break;
    }

    const record = current as Record<string, unknown>;

    for (const candidate of [
      record.download_url,
      record.signed_url,
      record.secure_url,
      record.url,
    ]) {
      const value = stringValue(candidate);

      if (!value) continue;

      try {
        const parsed = new URL(value);

        if (
          parsed.protocol === "https:" ||
          parsed.protocol === "http:"
        ) {
          return parsed.href;
        }
      } catch {
        // Ignore malformed and relative URLs.
      }
    }

    if ("data" in record) current = record.data;
    else if ("result" in record) current = record.result;
    else break;
  }

  return undefined;
}

function formatDate(value?: string): string {
  if (!value) return "Date unavailable";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Date unavailable";
  }

  return new Intl.DateTimeFormat(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

function formatSize(size?: number): string {
  if (
    typeof size !== "number" ||
    !Number.isFinite(size) ||
    size < 0
  ) {
    return "";
  }

  if (size < 1024) return `${size} B`;

  if (size < 1024 * 1024) {
    return `${(size / 1024).toFixed(1)} KB`;
  }

  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

function statusClasses(status: string): string {
  switch (status.toLowerCase()) {
    case "verified":
      return "bg-emerald-50 text-emerald-700 ring-emerald-200";
    case "rejected":
      return "bg-red-50 text-red-700 ring-red-200";
    case "revoked":
      return "bg-slate-100 text-slate-700 ring-slate-200";
    default:
      return "bg-amber-50 text-amber-800 ring-amber-200";
  }
}

function StatusIcon({ status }: { status: string }) {
  switch (status.toLowerCase()) {
    case "verified":
      return <CheckCircle2 size={15} />;
    case "rejected":
    case "revoked":
      return <AlertCircle size={15} />;
    default:
      return <Clock3 size={15} />;
  }
}

function DocumentIcon({ document }: { document: VaultDocument }) {
  const type =
    `${document.mime_type ?? ""} ${document.document_name}`.toLowerCase();

  if (type.includes("image") || /\.(png|jpe?g|webp)$/i.test(type)) {
    return <FileImage size={22} />;
  }

  if (type.includes("pdf") || type.includes("document")) {
    return <FileText size={22} />;
  }

  return <File size={22} />;
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "Something went wrong. Please try again.";
}

export default function DocumentAttachment({
  title = "My documents",
  allowUpload = true,
  allowDelete = false,
}: DocumentAttachmentProps) {
  const [documents, setDocuments] = useState<VaultDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [openingDocumentId, setOpeningDocumentId] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [documentName, setDocumentName] = useState("");
  const [documentType, setDocumentType] = useState("");
  const [propertyId, setPropertyId] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [showUploadForm, setShowUploadForm] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadDocuments = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await api<unknown>(
        "/document-vault/my-documents",
      );

      setDocuments(extractDocuments(response));
    } catch (loadError) {
      setError(getErrorMessage(loadError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDocuments();
  }, [loadDocuments]);

  function resetUploadForm() {
    setSelectedFile(null);
    setDocumentName("");
    setDocumentType("");
    setPropertyId("");

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  function handleFileChange(file: File | null) {
    setError("");
    setSuccess("");

    if (!file) {
      setSelectedFile(null);
      return;
    }

    const extensionAllowed = /\.(pdf|jpe?g|png|webp)$/i.test(
      file.name,
    );

    const mimeAllowed =
      ACCEPTED_TYPES.includes(file.type) ||
      (file.type === "" && extensionAllowed);

    if (!mimeAllowed || !extensionAllowed) {
      setSelectedFile(null);
      setError("Choose a PDF, JPEG, PNG, or WebP file.");

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }

      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setSelectedFile(null);
      setError("The selected file exceeds the 4 MB limit.");

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }

      return;
    }

    setSelectedFile(file);
  }

  async function handleUpload(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!getToken()) {
      setError("Sign in before uploading documents.");
      return;
    }

    if (!selectedFile) {
      setError("Select a document to upload.");
      return;
    }

    if (!documentName.trim()) {
      setError("Enter a name for this document.");
      return;
    }

    if (
      !DOCUMENT_TYPES.some(
        (item) => item.value === documentType,
      )
    ) {
      setError("Select a valid document type.");
      return;
    }

    const formData = new FormData();

    formData.append("file", selectedFile);
    formData.append("document_name", documentName.trim());
    formData.append("document_type", documentType);

    if (propertyId.trim()) {
      formData.append("property_id", propertyId.trim());
    }

    setUploading(true);

    try {
      await api<unknown>(
        "/document-vault/upload-private",
        {
          method: "POST",
          body: formData,
        },
      );

      setSuccess(
        "Document uploaded successfully. It may remain pending until reviewed.",
      );

      resetUploadForm();
      setShowUploadForm(false);

      await loadDocuments();
    } catch (uploadError) {
      setError(getErrorMessage(uploadError));
    } finally {
      setUploading(false);
    }
  }

  async function handleOpenDocument(
    document: VaultDocument,
  ) {
    setError("");
    setSuccess("");

    if (!getToken()) {
      setError("Sign in before opening private documents.");
      return;
    }

    setOpeningDocumentId(document.id);

    try {
      const response = await api<unknown>(
        `/document-vault/${encodeURIComponent(document.id)}/download`,
      );

      const temporaryUrl =
        extractTemporaryDownloadUrl(response);

      if (!temporaryUrl) {
        throw new Error(
          "The server did not return a valid temporary download URL. Please try again.",
        );
      }

      window.open(
        temporaryUrl,
        "_blank",
        "noopener,noreferrer",
      );
    } catch (downloadError) {
      setError(getErrorMessage(downloadError));
    } finally {
      setOpeningDocumentId("");
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#00366c]">
            <FileCheck2 size={22} />
          </span>

          <div>
            <h3 className="font-bold text-[#00366c]">
              {title}
            </h3>

            <p className="text-sm text-slate-500">
              {loading
                ? "Loading your records..."
                : `${documents.length} ${
                    documents.length === 1
                      ? "document"
                      : "documents"
                  } in your vault`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void loadDocuments()}
            disabled={
              loading ||
              uploading ||
              Boolean(openingDocumentId)
            }
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw
              size={16}
              className={loading ? "animate-spin" : ""}
            />
            Refresh
          </button>

          {allowUpload && (
            <button
              type="button"
              onClick={() => {
                setError("");
                setSuccess("");
                setShowUploadForm((visible) => !visible);
              }}
              disabled={uploading}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00366c] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-blue-900 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {showUploadForm ? (
                <X size={17} />
              ) : (
                <Upload size={17} />
              )}
              {showUploadForm
                ? "Cancel upload"
                : "Upload document"}
            </button>
          )}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
        >
          <AlertCircle
            size={19}
            className="mt-0.5 shrink-0"
          />

          <div className="min-w-0 flex-1">{error}</div>

          <button
            type="button"
            aria-label="Dismiss error"
            onClick={() => setError("")}
            className="shrink-0 rounded-lg p-1 hover:bg-red-100"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {success && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800"
        >
          <CheckCircle2
            size={19}
            className="mt-0.5 shrink-0"
          />

          <div className="min-w-0 flex-1">{success}</div>

          <button
            type="button"
            aria-label="Dismiss success message"
            onClick={() => setSuccess("")}
            className="shrink-0 rounded-lg p-1 hover:bg-emerald-100"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {showUploadForm && allowUpload && (
        <form
          onSubmit={handleUpload}
          className="space-y-4 rounded-2xl border border-blue-100 bg-blue-50/40 p-4 sm:p-5"
        >
          <div>
            <h4 className="font-bold text-[#00366c]">
              Upload a private document
            </h4>

            <p className="mt-1 text-sm leading-6 text-slate-600">
              PDF, JPEG, PNG, and WebP files are supported.
              Maximum file size: 4 MB.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label
                htmlFor="vault-document-file"
                className="mb-1.5 block text-sm font-semibold text-slate-700"
              >
                Choose file{" "}
                <span className="text-red-600">*</span>
              </label>

              <input
                ref={fileInputRef}
                id="vault-document-file"
                type="file"
                accept={ACCEPTED_EXTENSIONS}
                required
                disabled={uploading}
                onChange={(event) =>
                  handleFileChange(
                    event.currentTarget.files?.[0] ?? null,
                  )
                }
                className="block w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm text-slate-700 file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-2 file:font-semibold file:text-[#00366c] hover:file:bg-blue-100"
              />

              {selectedFile && (
                <p className="mt-2 break-all text-xs text-slate-500">
                  {selectedFile.name} ·{" "}
                  {formatSize(selectedFile.size)}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="vault-document-name"
                className="mb-1.5 block text-sm font-semibold text-slate-700"
              >
                Document name{" "}
                <span className="text-red-600">*</span>
              </label>

              <input
                id="vault-document-name"
                value={documentName}
                onChange={(event) =>
                  setDocumentName(event.target.value)
                }
                required
                maxLength={150}
                disabled={uploading}
                placeholder="Enter your document title"
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:opacity-60"
              />
            </div>

            <div>
              <label
                htmlFor="vault-document-type"
                className="mb-1.5 block text-sm font-semibold text-slate-700"
              >
                Document type{" "}
                <span className="text-red-600">*</span>
              </label>

              <select
                id="vault-document-type"
                value={documentType}
                onChange={(event) =>
                  setDocumentType(event.target.value)
                }
                required
                disabled={uploading}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:opacity-60"
              >
                <option value="">
                  Select document type
                </option>

                {DOCUMENT_TYPES.map((item) => (
                  <option
                    key={item.value}
                    value={item.value}
                  >
                    {item.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="vault-property-id"
                className="mb-1.5 block text-sm font-semibold text-slate-700"
              >
                Property ID{" "}
                <span className="font-normal text-slate-400">
                  (optional)
                </span>
              </label>

              <input
                id="vault-property-id"
                value={propertyId}
                onChange={(event) =>
                  setPropertyId(event.target.value)
                }
                disabled={uploading}
                placeholder="Enter the related property ID, if applicable"
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:opacity-60"
              />
            </div>
          </div>

          <div className="flex flex-col-reverse gap-2 border-t border-blue-100 pt-4 sm:flex-row sm:justify-end">
            <button
              type="button"
              disabled={uploading}
              onClick={() => {
                resetUploadForm();
                setShowUploadForm(false);
                setError("");
              }}
              className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={uploading || !selectedFile}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00366c] px-5 py-3 text-sm font-bold text-white transition hover:bg-blue-900 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {uploading ? (
                <>
                  <LoaderCircle
                    size={17}
                    className="animate-spin"
                  />
                  Uploading...
                </>
              ) : (
                <>
                  <Upload size={17} />
                  Upload securely
                </>
              )}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="flex min-h-44 flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center">
          <LoaderCircle
            size={27}
            className="animate-spin text-[#00366c]"
          />

          <p className="text-sm text-slate-500">
            Loading your secure documents...
          </p>
        </div>
      ) : documents.length === 0 ? (
        <div className="flex min-h-52 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 px-5 py-9 text-center">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-white text-slate-400 shadow-sm">
            <FileCheck2 size={27} />
          </span>

          <h4 className="mt-4 font-bold text-slate-800">
            No documents yet
          </h4>

          <p className="mt-1 max-w-sm text-sm leading-6 text-slate-500">
            {error
              ? "Your documents could not be loaded. Resolve the error above and try refreshing."
              : "Your uploaded records will appear here, along with their verification status."}
          </p>

          {allowUpload && (
            <button
              type="button"
              onClick={() => {
                setError("");
                setShowUploadForm(true);
              }}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#00366c] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-blue-900"
            >
              <Upload size={16} />
              Add your first document
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {documents.map((document) => {
            const documentDate =
              stringValue(document.created_at) ??
              stringValue(document.updated_at);

            const status = document.status || "pending";
            const isOpening =
              openingDocumentId === document.id;

            return (
              <article
                key={document.id}
                className="flex min-w-0 flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-blue-200 sm:flex-row sm:items-center sm:p-5"
              >
                <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#00366c]">
                  <DocumentIcon document={document} />
                </span>

                <div className="min-w-0 flex-1">
                  <h4 className="break-words font-bold text-slate-800">
                    {document.document_name}
                  </h4>

                  <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                    <span className="capitalize">
                      {document.document_type.replace(/[_-]/g, " ")}
                    </span>

                    <span aria-hidden="true">·</span>

                    <span>{formatDate(documentDate)}</span>

                    {typeof document.file_size === "number" && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>
                          {formatSize(document.file_size)}
                        </span>
                      </>
                    )}

                    {document.property_id != null &&
                      String(document.property_id).length > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="break-all">
                            Property: {String(document.property_id)}
                          </span>
                        </>
                      )}
                  </div>

                  <div className="mt-3">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold capitalize ring-1 ring-inset ${statusClasses(status)}`}
                    >
                      <StatusIcon status={status} />
                      {status.replace(/[_-]/g, " ")}
                    </span>
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">
                  <button
                    type="button"
                    onClick={() =>
                      void handleOpenDocument(document)
                    }
                    disabled={
                      Boolean(openingDocumentId) || uploading
                    }
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold text-[#00366c] transition hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isOpening ? (
                      <LoaderCircle
                        size={16}
                        className="animate-spin"
                      />
                    ) : (
                      <ExternalLink size={16} />
                    )}

                    {isOpening ? "Opening..." : "Open"}
                  </button>

                  {allowDelete && (
                    <span
                      title="Deletion is unavailable in this component."
                      aria-label="Document deletion is not available"
                      className="inline-flex cursor-not-allowed items-center justify-center rounded-xl border border-slate-100 px-3 py-2.5 text-slate-300"
                    >
                      <Trash2 size={16} />
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <div className="flex items-start gap-2 rounded-xl bg-slate-50 p-3 text-xs leading-5 text-slate-500">
        <ShieldCheck
          size={16}
          className="mt-0.5 shrink-0 text-[#00366c]"
        />

        <p>
          Documents are loaded from your authenticated account.
          Only use a document as verified when its status is
          explicitly marked verified. Private files are opened
          through the authenticated download endpoint, which
          provides a temporary URL.
        </p>
      </div>
    </div>
  );
}
