import { useRef, useState } from "react";
import {
  FileImage,
  UploadCloud,
  Box,
  FileVideo,
} from "lucide-react";

interface FileDropzoneProps {
  title: string;
  description: string;
  accept: string;
  multiple?: boolean;
  variant?: "media" | "3d";
  onFilesSelected: (files: File[]) => void;
}

export default function FileDropzone({
  title,
  description,
  accept,
  multiple = false,
  variant = "media",
  onFilesSelected,
}: FileDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const handleFiles = (fileList: FileList | null) => {
    if (!fileList?.length) return;

    onFilesSelected(Array.from(fileList));
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    handleFiles(event.dataTransfer.files);
  };

  const Icon = variant === "3d" ? Box : UploadCloud;

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => inputRef.current?.click()}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          inputRef.current?.click();
        }
      }}
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      className={[
        "relative flex min-h-[190px] cursor-pointer flex-col items-center justify-center",
        "rounded-xl border-2 border-dashed p-8 text-center transition-all",
        dragging
          ? "border-[#00366c] bg-[#00366c]/5"
          : "border-[#c2c6d2] bg-white hover:border-[#00366c] hover:bg-[#f0f4f8]",
      ].join(" ")}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        className="hidden"
        onChange={(event) => {
          handleFiles(event.target.files);

          if (inputRef.current) {
            inputRef.current.value = "";
          }
        }}
      />

      <div
        className={[
          "mb-4 flex h-14 w-14 items-center justify-center rounded-full",
          variant === "3d"
            ? "bg-[#795900]/10 text-[#795900]"
            : "bg-[#00366c]/10 text-[#00366c]",
        ].join(" ")}
      >
        <Icon size={28} />
      </div>

      <p className="font-semibold text-[#191c1e]">{title}</p>

      <p className="mt-1 text-sm text-[#737782]">{description}</p>

      <div className="mt-3 flex items-center gap-2 text-xs text-[#737782]">
        {variant === "media" ? (
          <>
            <FileImage size={14} />
            <FileVideo size={14} />
          </>
        ) : (
          <Box size={14} />
        )}
        <span>Click to browse or drag and drop</span>
      </div>
    </div>
  );
}
