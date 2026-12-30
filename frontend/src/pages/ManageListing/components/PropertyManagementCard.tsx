import {
  Eye,
  FileEdit,
  MessageSquare,
  Trash2,
  BedDouble,
  Bath,
  MapPin,
  Star,
  BarChart3,
} from "lucide-react";

import type { ManagedProperty } from "../types";
import PropertyStatusBadge from "./PropertyStatusBadge";

interface PropertyManagementCardProps {
  property: ManagedProperty;
  approved?: boolean;
  deleting?: boolean;
  onView: (property: ManagedProperty) => void;
  onEdit: (property: ManagedProperty) => void;
  onDelete: (property: ManagedProperty) => void;
  onMessageAdmin: (property: ManagedProperty) => void;
  onAnalytics: (property: ManagedProperty) => void;
}

function formatPrice(
  price: string | number,
  currency: string,
): string {
  const numericPrice =
    typeof price === "number" ? price : Number(price);

  if (!Number.isFinite(numericPrice)) {
    return `${currency || ""} ${price}`;
  }

  try {
    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency: currency || "NGN",
      maximumFractionDigits: 0,
    }).format(numericPrice);
  } catch {
    return `${currency || "NGN"} ${numericPrice.toLocaleString()}`;
  }
}

export default function PropertyManagementCard({
  property,
  approved = false,
  deleting = false,
  onView,
  onEdit,
  onDelete,
  onMessageAdmin,
  onAnalytics,
}: PropertyManagementCardProps) {
  const primaryImage =
    property.images?.find((image) => image.is_primary)?.image_url ||
    property.images?.[0]?.image_url;

  return (
    <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="grid md:grid-cols-[280px_1fr]">
        <div className="relative min-h-[220px] bg-slate-100">
          {primaryImage ? (
            <img
              src={primaryImage}
              alt={property.property_title}
              className="h-full min-h-[220px] w-full object-cover"
            />
          ) : (
            <div className="flex h-full min-h-[220px] items-center justify-center text-sm text-slate-400">
              No property image
            </div>
          )}

          {approved && (
            <div className="absolute left-4 top-4 rounded-full bg-white/95 px-3 py-1 text-xs font-semibold text-emerald-700 shadow">
              Approved Listing
            </div>
          )}
        </div>

        <div className="flex min-w-0 flex-col p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <h3 className="truncate text-lg font-bold text-slate-900">
                {property.property_title || "Untitled Property"}
              </h3>

              <div className="mt-2 flex items-center gap-1 text-sm text-slate-500">
                <MapPin size={16} />
                <span className="truncate">
                  {[property.address, property.city, property.state]
                    .filter(Boolean)
                    .join(", ")}
                </span>
              </div>
            </div>

            <PropertyStatusBadge
              status={property.status}
              availability={property.availability_status}
              verified={property.is_verified}
            />
          </div>

          <div className="mt-4 text-xl font-bold text-slate-900">
            {formatPrice(property.price, property.currency)}
          </div>

          <div className="mt-4 flex flex-wrap gap-4 text-sm text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <BedDouble size={17} />
              {property.bedrooms ?? 0} Beds
            </span>

            <span className="inline-flex items-center gap-1.5">
              <Bath size={17} />
              {property.bathrooms ?? 0} Baths
            </span>

            <span className="inline-flex items-center gap-1.5">
              <Eye size={17} />
              {property.view_count ?? 0} Views
            </span>

            <span className="inline-flex items-center gap-1.5">
              <Star size={17} />
              {property.avg_rating ?? 0}
            </span>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-5">
            <button
              type="button"
              onClick={() => onView(property)}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <Eye size={16} />
              View
            </button>

            <button
              type="button"
              onClick={() => onEdit(property)}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <FileEdit size={16} />
              Edit
            </button>

            <button
              type="button"
              onClick={() => onAnalytics(property)}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <BarChart3 size={16} />
              Analytics
            </button>

            <button
              type="button"
              onClick={() => onMessageAdmin(property)}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <MessageSquare size={16} />
              Admin
            </button>

            <button
              type="button"
              onClick={() => onDelete(property)}
              disabled={deleting}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Trash2 size={16} />
              {deleting ? "Deleting..." : "Delete"}
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
