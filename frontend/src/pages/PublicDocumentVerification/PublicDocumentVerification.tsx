import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { AlertCircle, ArrowLeft, CheckCircle2, ShieldCheck } from "lucide-react";
import { api } from "../../services/api";

type VerificationData = {
  verified?: boolean;
  is_admin_verified?: boolean;
  status?: string;
  message?: string;
  document_name?: string;
  document_type?: string;
  owner_name?: string;
  uploaded_at?: string;
  verified_at?: string;
  property?: { property_title?: string } | string;
  owner?: { first_name?: string; last_name?: string };
};

type VerificationResponse = VerificationData & {
  data?: VerificationData;
};

export default function PublicDocumentVerification() {
  const { token } = useParams<{ token: string }>();
  const [data, setData] = useState<VerificationData | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function verify() {
      if (!token || token.length !== 64) {
        setError("The verification token is missing or invalid.");
        setLoading(false);
        return;
      }
      try {
        const result = await api<VerificationResponse>(
          `/document-vault/verify/${encodeURIComponent(token)}`,
        );
        if (active) setData(result?.data ?? result);
      } catch (cause) {
        if (active) {
          setError(cause instanceof Error ? cause.message : "Unable to verify this document.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void verify();
    return () => { active = false; };
  }, [token]);

  const verified = data?.verified === true || data?.is_admin_verified === true;
  const owner = data?.owner_name ||
    [data?.owner?.first_name, data?.owner?.last_name].filter(Boolean).join(" ") ||
    "Not provided";
  const property = typeof data?.property === "string"
    ? data.property
    : data?.property?.property_title || "Not provided";

  const date = (value?: string) => {
    if (!value) return "Not available";
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? "Not available" : parsed.toLocaleString("en-NG");
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f7f9fc] px-4 py-10 text-slate-900">
      <section className="w-full max-w-2xl rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10">
        <Link to="/" className="mb-8 inline-flex items-center gap-2 text-sm font-medium text-[#00366c]">
          <ArrowLeft size={16} /> Back to home
        </Link>
        <div className="mb-5 flex size-14 items-center justify-center rounded-2xl bg-blue-50 text-[#00366c]">
          <ShieldCheck size={30} />
        </div>
        <h1 className="text-2xl font-bold sm:text-3xl">Public Document Verification</h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          Check a document's verification status. Private document files are not displayed here.
        </p>

        {loading ? (
          <p className="mt-8 rounded-xl border border-slate-200 p-5 text-sm">Verifying document…</p>
        ) : error ? (
          <div className="mt-8 flex gap-3 rounded-xl border border-red-200 bg-red-50 p-5 text-red-800">
            <AlertCircle size={20} className="shrink-0" />
            <p className="text-sm leading-6">{error}</p>
          </div>
        ) : data ? (
          <>
            <div className={`mt-8 flex gap-3 rounded-xl border p-5 ${
              verified ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-amber-200 bg-amber-50 text-amber-900"
            }`}>
              <CheckCircle2 size={21} className="shrink-0" />
              <div>
                <p className="font-semibold">{verified ? "Document verified" : "Document not verified"}</p>
                <p className="mt-1 text-sm">{data.message || data.status || "Verification result received."}</p>
              </div>
            </div>
            <dl className="mt-6 divide-y divide-slate-100 rounded-xl border border-slate-200 px-5">
              {([
                ["Document name", data.document_name || "Not provided"],
                ["Document type", data.document_type || "Not provided"],
                ["Owner", owner],
                ["Property", property],
                ["Uploaded", date(data.uploaded_at)],
                ["Verified at", date(data.verified_at)],
                ["Status", data.status || (verified ? "verified" : "pending")],
              ] as const).map(([label, value]) => (
                <div key={label} className="grid gap-1 py-4 sm:grid-cols-2">
                  <dt className="text-sm text-slate-500">{label}</dt>
                  <dd className="break-words text-sm font-medium">{value}</dd>
                </div>
              ))}
            </dl>
          </>
        ) : (
          <p className="mt-8 rounded-xl border border-slate-200 p-5 text-sm">No verification details were returned.</p>
        )}
      </section>
    </main>
  );
}
