import {
  ImageIcon,
  Lightbulb,
  ShieldCheck,
} from "lucide-react";

interface UploadStatusProps {
  completeness: number;
  mediaCount: number;
  documentCount: number;
}

export default function UploadStatus({
  completeness,
  mediaCount,
  documentCount,
}: UploadStatusProps) {
  return (
    <aside className="rounded-[20px] bg-[#f2f4f7] p-6 lg:sticky lg:top-24">
      <div className="mb-6">
        <h3 className="text-xl font-semibold text-[#00366c]">
          Upload Status
        </h3>

        <p className="mt-1 text-sm text-[#737782]">
          Complete the required assets before continuing.
        </p>
      </div>

      <div className="mb-6">
        <div className="mb-2 flex items-center justify-between text-sm font-medium text-[#424751]">
          <span>Completeness</span>
          <span>{completeness}%</span>
        </div>

        <div className="h-2 overflow-hidden rounded-full bg-[#e0e3e6]">
          <div
            className="h-full rounded-full bg-[#00366c] transition-all"
            style={{ width: `${completeness}%` }}
          />
        </div>
      </div>

      <div className="space-y-4 border-t border-[#c2c6d2] pt-5">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 text-[#00366c]">
            <ShieldCheck size={19} />
          </div>

          <div>
            <p className="font-semibold text-[#191c1e]">
              Secure documents
            </p>
            <p className="mt-1 text-sm leading-5 text-[#737782]">
              Ownership documents are intended for secure verification by authorized parties.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3">
          <div className="mt-0.5 text-[#00366c]">
            <ImageIcon size={19} />
          </div>

          <div>
            <p className="font-semibold text-[#191c1e]">
              Image quality
            </p>
            <p className="mt-1 text-sm leading-5 text-[#737782]">
              Use clear, well-lit images. High-resolution photos produce the best listing experience.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3">
          <div className="mt-0.5 text-[#795900]">
            <Lightbulb size={19} />
          </div>

          <div>
            <p className="font-semibold text-[#191c1e]">
              Recommended
            </p>
            <p className="mt-1 text-sm leading-5 text-[#737782]">
              Add a strong hero image and a virtual tour when available.
            </p>
          </div>
        </div>
      </div>

      <div className="mt-6 rounded-xl border border-[#c2c6d2] bg-white p-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#737782]">
          Current uploads
        </p>

        <div className="mt-3 space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-[#737782]">Media assets</span>
            <span className="font-semibold text-[#191c1e]">
              {mediaCount}
            </span>
          </div>

          <div className="flex justify-between">
            <span className="text-[#737782]">Documents</span>
            <span className="font-semibold text-[#191c1e]">
              {documentCount}
            </span>
          </div>
        </div>
      </div>
    </aside>
  );
}
