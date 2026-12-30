import React from "react";
import { legalDocuments } from "../data/legal";
import LegalDocumentCard from "./LegalDocumentCard";

interface LegalVerificationProps {
  onAuditRequest?: () => void;
}

const LegalVerification: React.FC<LegalVerificationProps> = ({
  onAuditRequest,
}) => {
  return (
    <section className="rounded-[20px] border border-[#c2c6d2] bg-white p-6 shadow-sm">
      <div className="mb-6 flex items-center gap-3">
        <div className="rounded-xl bg-[#dde2f3] p-3">
          <span className="material-symbols-outlined text-[#303643]">
            gavel
          </span>
        </div>

        <h2 className="text-base font-bold text-[#00366c]">
          Legal Verification
        </h2>
      </div>

      <div className="space-y-4">
        {legalDocuments.map((document) => (
          <LegalDocumentCard
            key={document.title}
            document={document}
          />
        ))}

        <button
          type="button"
          onClick={onAuditRequest}
          className="w-full rounded-xl border border-[#00366c] py-3 text-sm font-semibold text-[#00366c] transition hover:bg-[#d5e3ff]"
        >
          Request Audit Report
        </button>
      </div>
    </section>
  );
};

export default LegalVerification;
