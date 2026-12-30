import {
  CheckCircle2,
  LoaderCircle,
  Rocket,
} from "lucide-react";

interface PublishActionCardProps {
  publishing: boolean;
  onPublish: () => void;
  onSaveDraft: () => void;
}

export default function PublishActionCard({
  publishing,
  onPublish,
  onSaveDraft,
}: PublishActionCardProps) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_10px_20px_rgba(11,77,145,0.05)]">
      <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
        <div className="flex items-center justify-between">
          <span className="text-sm text-slate-500">Listing Fee</span>
          <strong className="text-sm text-[#00366c]">₦25,000</strong>
        </div>

        <div className="mt-2 flex items-center justify-between">
          <span className="text-sm text-slate-500">Verification Fee</span>
          <strong className="text-sm text-[#00366c]">Included</strong>
        </div>
      </div>

      <button
        type="button"
        disabled={publishing}
        onClick={onPublish}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#795900] px-5 py-4 font-bold text-white transition hover:bg-[#624900] disabled:cursor-not-allowed disabled:opacity-70"
      >
        {publishing ? (
          <>
            <LoaderCircle size={20} className="animate-spin" />
            Processing...
          </>
        ) : (
          <>
            <Rocket size={20} />
            Publish Listing
          </>
        )}
      </button>

      <button
        type="button"
        disabled={publishing}
        onClick={onSaveDraft}
        className="mt-3 w-full rounded-xl border-2 border-[#00366c] px-5 py-3.5 font-bold text-[#00366c] transition hover:bg-[#00366c]/5 disabled:opacity-50"
      >
        Save as Draft
      </button>

      <div className="mt-4 flex items-start gap-2 text-center text-xs leading-5 text-slate-500">
        <CheckCircle2 size={14} className="mt-0.5 shrink-0" />
        <span>
          By clicking Publish, you agree to Heritage's Terms of Service and
          Listing Policies.
        </span>
      </div>
    </section>
  );
}
