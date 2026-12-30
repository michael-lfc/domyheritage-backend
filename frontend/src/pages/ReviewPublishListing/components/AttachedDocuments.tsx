import {
  Eye,
  FileText,
  Plus,
  ReceiptText,
} from "lucide-react";

const documents = [
  {
    name: "Certificate of Occupancy.pdf",
    size: "2.4 MB",
    date: "Uploaded May 12",
    icon: FileText,
  },
  {
    name: "Tax Clearance_2023.pdf",
    size: "1.1 MB",
    date: "Uploaded May 12",
    icon: ReceiptText,
  },
];

export default function AttachedDocuments() {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_10px_20px_rgba(11,77,145,0.05)]">
      <div className="mb-5 flex items-center justify-between gap-4">
        <h2 className="text-xl font-bold text-[#00366c]">
          Attached Documents
        </h2>

        <button
          type="button"
          className="flex items-center gap-1 text-sm font-semibold text-[#00366c] hover:underline"
        >
          <Plus size={16} />
          Add More
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {documents.map((document) => {
          const Icon = document.icon;

          return (
            <button
              key={document.name}
              type="button"
              className="group flex items-center rounded-xl border border-slate-200 bg-slate-50 p-4 text-left transition hover:border-[#00366c]"
            >
              <div className="mr-4 flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-[#0b4d91] text-white">
                <Icon size={22} />
              </div>

              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-slate-800">
                  {document.name}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {document.size} • {document.date}
                </p>
              </div>

              <Eye
                size={18}
                className="ml-3 shrink-0 text-slate-400 opacity-0 transition group-hover:opacity-100"
              />
            </button>
          );
        })}
      </div>
    </section>
  );
}
