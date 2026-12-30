import { useRef } from "react";
import type { PropertyInformationForm } from "../types";

interface MediaReviewStepProps {
  form: PropertyInformationForm;
  onImagesChange: (files: File[]) => void;
}

export default function MediaReviewStep({
  form,
  onImagesChange,
}: MediaReviewStepProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFiles = (files: FileList | null) => {
    if (!files) return;

    onImagesChange(Array.from(files));
  };

  return (
    <div className="space-y-6">
      <div
        role="button"
        tabIndex={0}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            inputRef.current?.click();
          }
        }}
        className="cursor-pointer rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-8 text-center transition hover:bg-slate-100 md:p-12"
      >
        <span className="material-symbols-outlined mb-3 text-[48px] text-primary transition-transform group-hover:scale-110">
          add_a_photo
        </span>

        <h2 className="text-xl font-semibold text-slate-900">
          Upload Property Images
        </h2>

        <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
          Drag and drop your high-resolution photos here.
          We recommend at least 5 photos showing all main areas.
        </p>

        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            inputRef.current?.click();
          }}
          className="mt-6 rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-white transition hover:opacity-90"
        >
          Select Files
        </button>

        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(event) => handleFiles(event.target.files)}
        />
      </div>

      {form.images.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-sm font-semibold text-slate-900">
            {form.images.length} image
            {form.images.length === 1 ? "" : "s"} selected
          </p>

          <div className="mt-3 space-y-2">
            {form.images.map((image) => (
              <div
                key={`${image.name}-${image.size}`}
                className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2"
              >
                <span className="truncate text-sm text-slate-700">
                  {image.name}
                </span>

                <span className="shrink-0 text-xs text-slate-500">
                  {(image.size / 1024 / 1024).toFixed(1)} MB
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex items-start gap-3 rounded-xl border border-primary/20 bg-primary/5 p-4">
        <span className="material-symbols-outlined shrink-0 text-primary">
          info
        </span>

        <p className="text-sm leading-6 text-slate-600">
          By listing your property, you agree to our{" "}
          <button
            type="button"
            className="font-bold text-primary underline"
          >
            Seller Terms & Conditions
          </button>{" "}
          and represent that you have legal authority to sell this asset.
        </p>
      </div>
    </div>
  );
}
