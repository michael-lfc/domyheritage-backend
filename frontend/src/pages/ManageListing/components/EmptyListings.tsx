import { Building2 } from "lucide-react";
import { useNavigate } from "react-router-dom";

interface EmptyListingsProps {
  title: string;
  description: string;
}

export default function EmptyListings({
  title,
  description,
}: EmptyListingsProps) {
  const navigate = useNavigate();

  return (
    <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-slate-100">
        <Building2 className="text-slate-500" size={26} />
      </div>

      <h3 className="mt-4 text-lg font-semibold text-slate-900">
        {title}
      </h3>

      <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">
        {description}
      </p>

      <button
        type="button"
        onClick={() => navigate("/property-details")}
        className="mt-5 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
      >
        Add Property
      </button>
    </div>
  );
}
