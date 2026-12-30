import { useRef, useState } from "react";
import VerificationOptionCard from "./VerificationOptionCard";

interface DocumentUploadCardProps {
  onFileChange?: (file: File | null) => void;
}

export default function DocumentUploadCard({
  onFileChange,
}: DocumentUploadCardProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");

  const handleFileChange = (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const selectedFile = event.target.files?.[0] ?? null;

    setError("");

    if (!selectedFile) {
      setFile(null);
      onFileChange?.(null);
      return;
    }

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "application/pdf",
    ];

    if (!allowedTypes.includes(selectedFile.type)) {
      setError(
        "Please select a JPG, PNG, WEBP, or PDF document.",
      );

      event.target.value = "";
      setFile(null);
      onFileChange?.(null);
      return;
    }

    if (selectedFile.size > 5 * 1024 * 1024) {
      setError("The document must not exceed 5MB.");

      event.target.value = "";
      setFile(null);
      onFileChange?.(null);
      return;
    }

    setFile(selectedFile);
    onFileChange?.(selectedFile);
  };

  return (
    <VerificationOptionCard
      icon="badge"
      title="Identity Document"
      description="Passport, National ID, or Driver's License."
      badgeIcon="star"
      actionLabel={file ? "Document selected" : "Required document"}
      selected={Boolean(file)}
      action={
        <>
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,application/pdf"
            className="hidden"
            onChange={handleFileChange}
          />

          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#00366c] px-4 py-3 text-sm font-semibold text-[#00366c] transition hover:bg-[#d5e3ff] active:scale-[0.98]"
          >
            <span className="material-symbols-outlined text-[20px]">
              upload_file
            </span>

            {file ? "Change Document" : "Upload Document"}
          </button>

          {file && (
            <div className="mt-3 flex items-center gap-2 rounded-lg bg-[#f2f4f7] px-3 py-2">
              <span
                className="material-symbols-outlined text-[18px] text-[#00366c]"
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                check_circle
              </span>

              <span className="min-w-0 truncate text-xs font-medium text-[#424751]">
                {file.name}
              </span>
            </div>
          )}

          {error && (
            <p className="mt-3 text-xs leading-5 text-[#ba1a1a]">
              {error}
            </p>
          )}
        </>
      }
    />
  );
}
