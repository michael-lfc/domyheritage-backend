import type { ChangeEvent } from "react";

type VerificationDocument = {
  id: string;
  document_type?: string;
  status?: string;
  document_url?: string;
  qr_code?: string;
  created_at?: string;
};

type VerificationInsightProps = {
  uploading: boolean;
  submittingDocument: boolean;
  uploadUrl: string;
  documents: VerificationDocument[];
  onUpload: (event: ChangeEvent<HTMLInputElement>) => void;
  onSubmitDocument: () => void;
  onOpenDocument: (documentId: string) => void;
  onVerifyDocument: (qrCode: string) => void;
};

function formatDocumentType(value?: string) {
  if (!value) {
    return "Verification Document";
  }

  return value
    .replace(/[_-]/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function formatStatus(value?: string) {
  if (!value) {
    return "Pending";
  }

  return value
    .replace(/[_-]/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

export default function VerificationInsight({
  uploading,
  submittingDocument,
  uploadUrl,
  documents,
  onUpload,
  onSubmitDocument,
  onOpenDocument,
  onVerifyDocument,
}: VerificationInsightProps) {
  return (
    <>
      <section className="relative mb-6 overflow-hidden rounded-[20px] bg-[#474d5b] p-5 text-white shadow-lg sm:p-6">
        <div className="relative z-10 max-w-2xl">
          <div className="mb-2 flex items-center gap-2">
            <span className="material-symbols-outlined text-[#ffc641]">
              auto_awesome
            </span>

            <span className="text-[12px] font-semibold uppercase tracking-wide text-[#dde2f3]">
              AI Verification Insight
            </span>
          </div>

          <h4 className="mb-2 text-[24px] font-semibold leading-8">
            Boost Your Rating
          </h4>

          <p className="mb-5 text-[14px] leading-6 text-white/90">
            Upload a high-resolution verification document to give the
            verification workflow more information for review.
          </p>

          <div className="flex flex-wrap gap-3">
            <label
              className={[
                "flex cursor-pointer items-center gap-2 rounded-xl bg-[#795900] px-5 py-3 text-[14px] font-semibold text-white transition-transform hover:scale-[1.02] active:scale-95",
                uploading ? "pointer-events-none opacity-60" : "",
              ].join(" ")}
            >
              <span className="material-symbols-outlined text-[20px]">
                add_a_photo
              </span>

              {uploading ? "Uploading..." : "Upload Document"}

              <input
                type="file"
                accept="image/*,.pdf"
                className="hidden"
                onChange={onUpload}
                disabled={uploading}
              />
            </label>

            {uploadUrl && (
              <button
                type="button"
                onClick={onSubmitDocument}
                disabled={submittingDocument}
                className="flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-5 py-3 text-[14px] font-semibold text-white transition hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <span className="material-symbols-outlined text-[20px]">
                  verified
                </span>

                {submittingDocument
                  ? "Submitting..."
                  : "Submit for Verification"}
              </button>
            )}
          </div>

          <p className="mt-3 text-[11px] text-white/70">
            Supported images and PDF files. Maximum upload size: 5 MB.
          </p>
        </div>

        <div className="absolute -bottom-10 -right-10 h-40 w-40 rounded-full bg-white/10 blur-3xl" />
      </section>

      <section className="rounded-[20px] border border-[#c2c6d2] bg-white p-5 shadow-sm sm:p-6">
        <div className="mb-5 flex items-center justify-between gap-4">
          <div>
            <h4 className="text-[18px] font-semibold text-[#00366c]">
              Verification Documents
            </h4>

            <p className="mt-1 text-[13px] leading-5 text-[#424751]">
              Documents associated with this property.
            </p>
          </div>

          <span className="rounded-full bg-[#00366c]/10 px-3 py-1 text-[12px] font-semibold text-[#00366c]">
            {documents.length}
          </span>
        </div>

        {documents.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#c2c6d2] bg-[#f7f9fc] p-5 text-center">
            <span className="material-symbols-outlined text-[28px] text-[#00366c]">
              description
            </span>

            <p className="mt-2 text-[14px] font-medium text-[#424751]">
              No property verification documents found.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {documents.map((document) => (
              <div
                key={document.id}
                className="flex flex-col gap-3 rounded-xl border border-[#c2c6d2] p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="truncate text-[14px] font-semibold text-[#191c1e]">
                    {formatDocumentType(document.document_type)}
                  </p>

                  <p className="mt-1 text-[12px] text-[#424751]">
                    Status: {formatStatus(document.status)}
                  </p>
                </div>

                <div className="flex shrink-0 flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenDocument(document.id)}
                    className="rounded-lg border border-[#00366c] px-3 py-2 text-[12px] font-semibold text-[#00366c] transition hover:bg-[#00366c]/5"
                  >
                    View
                  </button>

                  {document.qr_code && (
                    <button
                      type="button"
                      onClick={() =>
                        onVerifyDocument(document.qr_code || "")
                      }
                      className="rounded-lg bg-[#00366c] px-3 py-2 text-[12px] font-semibold text-white transition hover:bg-[#0b4d91]"
                    >
                      Verify QR
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
