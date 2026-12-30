interface PropertyStatusBadgeProps {
  status?: string;
  availability?: string;
  verified?: boolean;
}

export default function PropertyStatusBadge({
  status,
  availability,
  verified,
}: PropertyStatusBadgeProps) {
  const normalizedStatus = String(status ?? "").toLowerCase();
  const normalizedAvailability = String(availability ?? "").toLowerCase();

  let label = status || availability || "Unknown";

  if (normalizedStatus === "approved") {
    label = "Approved";
  } else if (normalizedStatus === "pending") {
    label = "Pending";
  } else if (normalizedStatus === "rejected") {
    label = "Rejected";
  } else if (normalizedAvailability === "available") {
    label = "Available";
  } else if (normalizedAvailability === "unavailable") {
    label = "Unavailable";
  } else if (normalizedAvailability === "sold") {
    label = "Sold";
  } else if (normalizedAvailability === "rented") {
    label = "Rented";
  } else if (normalizedAvailability === "booked") {
    label = "Booked";
  }

  const isApproved =
    normalizedStatus === "approved" ||
    normalizedAvailability === "available";

  const isPending = normalizedStatus === "pending";

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span
        className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
          isApproved
            ? "bg-emerald-100 text-emerald-700"
            : isPending
              ? "bg-amber-100 text-amber-700"
              : "bg-slate-100 text-slate-700"
        }`}
      >
        {label}
      </span>

      {verified && (
        <span className="inline-flex rounded-full bg-blue-100 px-3 py-1 text-xs font-semibold text-blue-700">
          Verified
        </span>
      )}
    </div>
  );
}
