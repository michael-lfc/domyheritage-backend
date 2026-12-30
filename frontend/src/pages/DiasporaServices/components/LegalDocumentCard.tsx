import React from "react";
import type { LegalDocument } from "../types";

interface LegalDocumentCardProps {
  document: LegalDocument;
}

const LegalDocumentCard: React.FC<LegalDocumentCardProps> = ({
  document,
}) => {
  const verified = document.status === "Verified";

  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-[#c2c6d2] bg-[#f7f9fc] p-4">
      <div className="flex min-w-0 items-center gap-3">
        <span
          className={`material-symbols-outlined ${
            verified ? "text-green-600" : "text-[#795900]"
          }`}
        >
          {document.icon}
        </span>

        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-[#191c1e]">
            {document.title}
          </p>
          <p className="mt-1 text-[10px] text-[#424751]">
            {document.reference}
          </p>
        </div>
      </div>

      <span
        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
          verified
            ? "bg-green-100 text-green-800"
            : "bg-[#ffdfa0] text-[#715300]"
        }`}
      >
        {document.status}
      </span>
    </div>
  );
};

export default LegalDocumentCard;
