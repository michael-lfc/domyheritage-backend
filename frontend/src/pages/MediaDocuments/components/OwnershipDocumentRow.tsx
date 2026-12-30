import {
  CheckCircle2,
  Eye,
  FileText,
  Trash2,
  Upload,
} from "lucide-react";
import type { OwnershipDocument } from "../types";

interface OwnershipDocumentRowProps {
  document: OwnershipDocument;
  onUpload: (id: string, file: File) => void;
  onDelete: (id: string) => void;
  onPreview: (document: OwnershipDocument) => void;
}

export default function OwnershipDocumentRow({
  document,
  onUpload,
  onDelete,
  onPreview,
}: OwnershipDocumentRowProps) {
  const uploaded = document.status === "uploaded";

  return (
    <div
      className={[
        "flex flex-col gap-4 rounded-xl border p-4 transition-colors sm:flex-row sm:items-center sm:justify-between",
        uploaded
          ? "border-[#00366c]/30 bg-[#00366c]/5"
          : "border-[#c2c6d2] bg-white hover:bg-[#f2f4f7]",
      ].join(" ")}
    >
      <div className="flex min-w-0 items-center gap-4">
        <div
          className={[
            "flex h-12 w-12 shrink-0 items-center justify-center rounded-lg",
            uploaded
              ? "bg-[#00366c] text-white"
              : "bg-[#00366c]/10 text-[#00366c]",
          ].join(" ")}
        >
          {uploaded ? (
            <CheckCircle2 size={22} />
          ) : (
            <FileText size={22} />
          )}
        </div>

        <div className="min-w-0">
          <h4 className="font-semibold text-[#191c1e]">
            {document.title}
          </h4>

          {uploaded ? (
            <p className="truncate text-sm text-[#00366c]">
              {document.fileName}
              {document.fileSize && ` • ${document.fileSize}`}
            </p>
          ) : (
            <>
              <p className="text-sm text-[#737782]">
                {document.description}
              </p>

              <p className="mt-1 text-xs text-[#737782]">
                {document.acceptedFormats}
              </p>
            </>
          )}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {uploaded ? (
          <>
            <button
              type="button"
              onClick={() => onPreview(document)}
              className="flex h-10 w-10 items-center justify-center rounded-full text-[#424751] transition-colors hover:bg-[#e6e8eb]"
              aria-label={`Preview ${document.title}`}
            >
              <Eye size={18} />
            </button>

            <button
              type="button"
              onClick={() => onDelete(document.id)}
              className="flex h-10 w-10 items-center justify-center rounded-full text-red-600 transition-colors hover:bg-red-50"
              aria-label={`Delete ${document.title}`}
            >
              <Trash2 size={18} />
            </button>
          </>
        ) : (
          <label className="flex cursor-pointer items-center gap-2 rounded-lg bg-[#eceef1] px-4 py-2.5 text-sm font-semibold text-[#00366c] transition-colors hover:bg-[#00366c] hover:text-white">
            <Upload size={16} />
            Upload

            <input
              type="file"
              accept=".pdf,.jpg,.jpeg,.png"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];

                if (file) {
                  onUpload(document.id, file);
                }

                event.target.value = "";
              }}
            />
          </label>
        )}
      </div>
    </div>
  );
}
