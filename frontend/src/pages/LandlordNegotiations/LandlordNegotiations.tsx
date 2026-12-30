import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../services/api";

interface Property {
  id?: string;
  property_id?: string;
  property_title?: string;
  title?: string;
  property_type?: string;
  property_category?: string;
  address?: string;
  city?: string;
  state?: string;
  price?: number | string;
  currency?: string;
}

interface Tenant {
  id?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
}

interface Offer {
  id: string;
  amount?: number;
  currency?: string;
  status?: string;
  message?: string;
}

interface Negotiation {
  id: string;
  property_id?: string;
  tenant_id?: string;
  landlord_id?: string;
  status?: string;
  currency?: string;
  agreed_amount?: number;
  created_at?: string;
  tenant?: Tenant;
  applicant?: Tenant;
  property?: Property;
  messages?: Array<{ id: string; body?: string; message?: string }>;
  offers?: Offer[];
}

function unwrap(value: unknown): unknown {
  let current = value;

  for (let index = 0; index < 5; index += 1) {
    if (
      current &&
      typeof current === "object" &&
      !Array.isArray(current) &&
      "data" in current
    ) {
      current = (current as { data?: unknown }).data;
    } else {
      break;
    }
  }

  return current;
}

function extractProperties(response: unknown): Property[] {
  const value = unwrap(response);

  if (Array.isArray(value)) return value as Property[];

  if (value && typeof value === "object") {
    const object = value as Record<string, unknown>;

    for (const key of ["properties", "items", "results", "data"]) {
      if (Array.isArray(object[key])) {
        return object[key] as Property[];
      }
    }
  }

  return [];
}

function extractNegotiations(response: unknown): Negotiation[] {
  const value = unwrap(response);

  if (Array.isArray(value)) return value as Negotiation[];

  if (value && typeof value === "object") {
    const object = value as Record<string, unknown>;

    for (const key of ["negotiations", "items", "results", "data"]) {
      if (Array.isArray(object[key])) {
        return object[key] as Negotiation[];
      }
    }

    if (object.negotiation && typeof object.negotiation === "object") {
      return [object.negotiation as Negotiation];
    }

    if (typeof object.id === "string") {
      return [{ ...object, id: object.id as string } as Negotiation];
    }
  }

  return [];
}

function getPropertyId(property: Property): string {
  return property.id || property.property_id || "";
}

function getPropertyName(property?: Property): string {
  return property?.property_title || property?.title || "Rental property";
}

function getTenantName(negotiation: Negotiation): string {
  const tenant = negotiation.tenant || negotiation.applicant;

  const name = [tenant?.first_name, tenant?.last_name]
    .filter(Boolean)
    .join(" ");

  return name || tenant?.email || negotiation.tenant_id || "Tenant";
}

function formatMoney(amount?: number, currency = "NGN"): string {
  if (amount == null || !Number.isFinite(Number(amount))) return "—";

  try {
    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(Number(amount));
  } catch {
    return `${currency} ${Number(amount).toLocaleString()}`;
  }
}

export default function LandlordNegotiations() {
  const navigate = useNavigate();

  const [properties, setProperties] = useState<Property[]>([]);
  const [negotiations, setNegotiations] = useState<Negotiation[]>([]);
  const [selectedPropertyId, setSelectedPropertyId] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [propertyErrors, setPropertyErrors] = useState<string[]>([]);

  const loadNegotiations = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);

    setError("");
    setPropertyErrors([]);

    try {
      const propertyResponse = await api<unknown>("/user/my-properties");

      const ownedProperties = extractProperties(propertyResponse).filter(
        (property) => {
          const category = String(property.property_category || "")
            .trim()
            .toLowerCase();

          return (
            Boolean(getPropertyId(property)) &&
            ["rent", "lease"].includes(category)
          );
        },
      );

      setProperties(ownedProperties);

      const results = await Promise.all(
        ownedProperties.map(async (property) => {
          const propertyId = getPropertyId(property);

          try {
            const response = await api<unknown>(
              `/booking/properties/${encodeURIComponent(propertyId)}/negotiations`,
            );

            return extractNegotiations(response).map((negotiation) => ({
              ...negotiation,
              property_id: negotiation.property_id || propertyId,
              property: negotiation.property || property,
            }));
          } catch (requestError) {
            const message =
              requestError instanceof Error
                ? requestError.message
                : "Unable to load negotiations.";

            setPropertyErrors((previous) => [
              ...previous,
              `${getPropertyName(property)}: ${message}`,
            ]);

            return [];
          }
        }),
      );

      const uniqueNegotiations = Array.from(
        new Map(
          results.flat().map((negotiation) => [
            negotiation.id,
            negotiation,
          ]),
        ).values(),
      );

      setNegotiations(uniqueNegotiations);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to load your properties and negotiation requests.",
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadNegotiations();

    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void loadNegotiations(true);
      }
    }, 30000);

    return () => window.clearInterval(interval);
  }, [loadNegotiations]);

  const visibleNegotiations = useMemo(() => {
    const query = search.trim().toLowerCase();

    return negotiations.filter((negotiation) => {
      if (
        selectedPropertyId &&
        negotiation.property_id !== selectedPropertyId
      ) {
        return false;
      }

      if (!query) return true;

      const searchable = [
        getTenantName(negotiation),
        negotiation.tenant_id,
        negotiation.id,
        negotiation.property_id,
        getPropertyName(negotiation.property),
        negotiation.property?.address,
        negotiation.property?.city,
        negotiation.property?.state,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return searchable.includes(query);
    });
  }, [negotiations, selectedPropertyId, search]);

  const openConversation = (negotiation: Negotiation) => {
    const propertyId =
      negotiation.property_id ||
      negotiation.property?.id ||
      negotiation.property?.property_id ||
      "";

    navigate(
      `/negotiation-details?propertyId=${encodeURIComponent(propertyId)}&negotiationId=${encodeURIComponent(negotiation.id)}`,
    );
  };

  const totalPendingOffers = negotiations.reduce(
    (total, negotiation) =>
      total +
      (negotiation.offers || []).filter(
        (offer) => offer.status === "pending",
      ).length,
    0,
  );

  return (
    <main className="min-h-screen bg-[#f7f9fc] px-4 py-8 text-slate-900 sm:px-6">
      <div className="mx-auto max-w-7xl">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#0b4d91]">
              Landlord workspace
            </p>
            <h1 className="mt-2 text-2xl font-bold text-[#00366c] sm:text-3xl">
              Negotiation Requests
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              Review tenant conversations and rental offers for your properties.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loadNegotiations(true)}
            disabled={refreshing}
            className="rounded-xl border border-[#00366c] px-4 py-2.5 text-sm font-semibold text-[#00366c] hover:bg-blue-50 disabled:opacity-50"
          >
            {refreshing ? "Refreshing..." : "Refresh"}
          </button>
        </div>

        <div className="mb-6 grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500">Rental properties</p>
            <p className="mt-2 text-3xl font-bold text-[#00366c]">
              {properties.length}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500">Negotiation requests</p>
            <p className="mt-2 text-3xl font-bold text-[#00366c]">
              {negotiations.length}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500">Pending offers</p>
            <p className="mt-2 text-3xl font-bold text-[#00366c]">
              {totalPendingOffers}
            </p>
          </div>
        </div>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="grid gap-3 md:grid-cols-[1fr_260px]">
            <label className="block">
              <span className="mb-2 block text-sm font-semibold text-slate-700">
                Search properties, tenants or negotiation IDs
              </span>
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search by property, tenant, address or ID..."
                className="w-full rounded-xl border border-slate-300 p-3 text-sm outline-none focus:border-[#00366c]"
              />
            </label>

            <label className="block">
              <span className="mb-2 block text-sm font-semibold text-slate-700">
                Filter by property
              </span>
              <select
                value={selectedPropertyId}
                onChange={(event) =>
                  setSelectedPropertyId(event.target.value)
                }
                className="w-full rounded-xl border border-slate-300 bg-white p-3 text-sm outline-none focus:border-[#00366c]"
              >
                <option value="">All my rental properties</option>
                {properties.map((property) => (
                  <option
                    key={getPropertyId(property)}
                    value={getPropertyId(property)}
                  >
                    {getPropertyName(property)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {error && (
            <div className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              {error}
            </div>
          )}

          {propertyErrors.length > 0 && (
            <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
              <p className="font-semibold">
                Some property negotiations could not be loaded.
              </p>
              {propertyErrors.map((item, index) => (
                <p key={`${index}-${item}`} className="mt-1">
                  {item}
                </p>
              ))}
            </div>
          )}

          {loading ? (
            <p className="py-12 text-center text-sm text-slate-500">
              Loading your negotiation requests...
            </p>
          ) : visibleNegotiations.length === 0 ? (
            <div className="py-12 text-center">
              <h2 className="font-bold text-[#00366c]">
                No negotiation requests found
              </h2>
              <p className="mt-2 text-sm text-slate-500">
                Negotiations opened by tenants for your rental properties will appear here.
              </p>
            </div>
          ) : (
            <div className="mt-6 space-y-4">
              {visibleNegotiations.map((negotiation) => {
                const pendingOffers = (negotiation.offers || []).filter(
                  (offer) => offer.status === "pending",
                );

                const latestOffer = pendingOffers[pendingOffers.length - 1];

                return (
                  <article
                    key={negotiation.id}
                    className="rounded-xl border border-slate-200 p-4 transition hover:border-[#0b4d91] sm:p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-xs font-bold uppercase tracking-wide text-[#0b4d91]">
                          {getPropertyName(negotiation.property)}
                        </p>

                        <h2 className="mt-2 text-lg font-bold text-[#00366c]">
                          {getTenantName(negotiation)}
                        </h2>

                        <p className="mt-1 break-all text-xs text-slate-500">
                          Negotiation ID: {negotiation.id}
                        </p>

                        <p className="mt-1 text-xs text-slate-500">
                          Property ID: {negotiation.property_id || "Not supplied"}
                        </p>

                        {negotiation.property?.address && (
                          <p className="mt-2 text-sm text-slate-500">
                            {[
                              negotiation.property.address,
                              negotiation.property.city,
                              negotiation.property.state,
                            ]
                              .filter(Boolean)
                              .join(", ")}
                          </p>
                        )}
                      </div>

                      <span className="rounded-full bg-blue-50 px-3 py-1.5 text-xs font-bold capitalize text-[#00366c]">
                        {(negotiation.status || "open").replace(/_/g, " ")}
                      </span>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-slate-100 pt-4">
                      <span className="text-sm text-slate-600">
                        {(negotiation.messages || []).length} messages
                      </span>

                      <span className="text-sm text-slate-600">
                        {pendingOffers.length} pending offers
                      </span>

                      {latestOffer && (
                        <span className="text-sm font-semibold text-amber-700">
                          Latest pending offer:{" "}
                          {formatMoney(
                            latestOffer.amount,
                            latestOffer.currency || negotiation.currency || "NGN",
                          )}
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={() => openConversation(negotiation)}
                        className="ml-auto rounded-xl bg-[#00366c] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#0b4d91]"
                      >
                        Open conversation
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
