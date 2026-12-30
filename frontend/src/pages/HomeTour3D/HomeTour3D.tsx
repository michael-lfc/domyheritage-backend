import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import {
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import api from "../../services/api";

type PropertyImage = {
  id?: string;
  image_url?: string;
  url?: string;
  src?: string;
  alt?: string;
  is_primary?: boolean;
};

type Property = {
  id: string;
  property_title?: string;
  property_type?: string;
  property_category?: string;
  price?: string | number;
  currency?: string;
  address?: string;
  city?: string;
  state?: string;
  bedrooms?: number;
  bathrooms?: number;
  is_verified?: boolean;
  availability_status?: string;
  view_count?: number;
  avg_rating?: number;
  images?: PropertyImage[];
  [key: string]: unknown;
};

type ApiResponse = {
  success?: boolean;
  data?: Property | { data?: Property | Property[] };
  message?: string;
};

type TourRouteState = {
  propertyId?: string;
  property?: Property;
  images?: Array<{ src?: string; alt?: string }>;
};

type ViewingResponse = {
  success?: boolean;
  message?: string;
  viewing?: ViewingRecord;
  data?: {
    message?: string;
    viewing?: ViewingRecord;
  };
};

type ViewingRecord = {
  id?: string;
  property_id?: string;
  scheduled_date?: string;
  status?: string;
  notes?: string;
  property?: {
    property_title?: string;
    address?: string;
    city?: string;
  };
};

type TourRoom = {
  id: string;
  name: string;
  image?: string;
  icon: string;
  description: string;
};

const FALLBACK_ROOMS: TourRoom[] = [
  {
    id: "living-area",
    name: "Living Area",
    icon: "living",
    description: "Spacious living area with panoramic views.",
  },
  {
    id: "master-suite",
    name: "Master Suite",
    icon: "bed",
    description: "Premium master suite with natural lighting.",
  },
  {
    id: "private-terrace",
    name: "Private Terrace",
    icon: "deck",
    description: "Private outdoor terrace with expansive views.",
  },
  {
    id: "gourmet-kitchen",
    name: "Gourmet Kitchen",
    icon: "kitchen",
    description: "Modern kitchen with premium appliances.",
  },
];

const FALLBACK_IMAGE =
  "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=2400&q=85";

async function fetchProperty(propertyId: string): Promise<Property> {
  const payload = await api<ApiResponse>(
    `/property/${encodeURIComponent(propertyId)}`,
    {
      method: "GET",
    },
  );

  if (payload?.success === false) {
    throw new Error(
      payload.message || "This property could not be loaded.",
    );
  }

  let property: unknown = payload?.data;

  while (
    property &&
    typeof property === "object" &&
    "data" in property
  ) {
    const nested = (property as { data?: unknown }).data;

    if (Array.isArray(nested)) {
      property = nested[0];
    } else {
      property = nested;
    }
  }

  if (
    !property ||
    typeof property !== "object" ||
    !("id" in property) ||
    typeof (property as { id?: unknown }).id !== "string"
  ) {
    throw new Error(
      "Property details were not returned correctly. Please try again.",
    );
  }

  return property as Property;
}

function formatPrice(property: Property) {
  if (property.price === undefined || property.price === null) {
    return "";
  }

  const amount = Number(property.price);

  if (!Number.isFinite(amount)) {
    return `${property.currency || ""} ${property.price}`;
  }

  try {
    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency: property.currency || "NGN",
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${property.currency || "NGN"} ${amount.toLocaleString()}`;
  }
}

function extractImages(property?: Property): string[] {
  if (!property?.images?.length) {
    return [];
  }

  return property.images
    .filter((image) => {
      const imageUrl = image.image_url || image.url || image.src;

      return typeof imageUrl === "string" && Boolean(imageUrl.trim());
    })
    .sort(
      (a, b) =>
        Number(Boolean(b.is_primary)) - Number(Boolean(a.is_primary)),
    )
    .map((image) => image.image_url || image.url || image.src || "");
}

function buildRooms(property?: Property): TourRoom[] {
  const images = extractImages(property);

  return FALLBACK_ROOMS.map((room, index) => ({
    ...room,
    image: images[index] || images[0] || FALLBACK_IMAGE,
  }));
}

function getLocalDateTimeParts(date = new Date()) {
  return {
    date: [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, "0"),
      String(date.getDate()).padStart(2, "0"),
    ].join("-"),
    time: [
      String(date.getHours()).padStart(2, "0"),
      String(date.getMinutes()).padStart(2, "0"),
    ].join(":"),
  };
}

function formatViewingDate(dateValue?: string) {
  if (!dateValue) {
    return "";
  }

  const date = new Date(dateValue);

  if (Number.isNaN(date.getTime())) {
    return dateValue;
  }

  return new Intl.DateTimeFormat("en-NG", {
    dateStyle: "full",
    timeStyle: "short",
  }).format(date);
}

function formatViewingStatus(status?: string) {
  if (!status) {
    return "Pending confirmation";
  }

  return status
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

const hotspots = [
  {
    id: "blinds",
    title: "Smart Blinds",
    description: "Automated climate-responsive shading system.",
    icon: "blinds",
    position: "top-[25%] left-[33%]",
  },
  {
    id: "sound",
    title: "Surround Sound",
    description: "Integrated high-fidelity acoustic setup.",
    icon: "speaker",
    position: "top-[50%] right-[25%]",
  },
  {
    id: "climate",
    title: "Climate Control",
    description: "Zone-based precision temperature management.",
    icon: "thermostat",
    position: "bottom-[33%] left-[50%]",
  },
];

export default function HomeTour3D() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const routeState = (location.state || null) as TourRouteState | null;

  const propertyId =
    searchParams.get("propertyId") ||
    searchParams.get("property_id") ||
    searchParams.get("id") ||
    routeState?.propertyId ||
    routeState?.property?.id ||
    "";

  const [property, setProperty] = useState<Property | null>(null);
  const [loading, setLoading] = useState(Boolean(propertyId));

  const [viewingOpen, setViewingOpen] = useState(false);
  const [viewingDate, setViewingDate] = useState("");
  const [viewingTime, setViewingTime] = useState("");
  const [viewingNotes, setViewingNotes] = useState("");
  const [viewingLoading, setViewingLoading] = useState(false);
  const [viewingMessage, setViewingMessage] = useState("");
  const [viewingError, setViewingError] = useState("");
  const [submittedViewing, setSubmittedViewing] =
    useState<ViewingRecord | null>(null);

  const [error, setError] = useState("");
  const [activeRoom, setActiveRoom] = useState("living-area");
  const [zoom, setZoom] = useState(1);
  const [activeHotspot, setActiveHotspot] = useState<string | null>(null);
  const [infoOpen, setInfoOpen] = useState(false);

  const today = getLocalDateTimeParts().date;

  const minimumTime = useMemo(() => {
    if (viewingDate !== today) {
      return "00:00";
    }

    return getLocalDateTimeParts().time;
  }, [today, viewingDate]);

  useEffect(() => {
    let cancelled = false;

    const suppliedProperty = routeState?.property;

    if (
      suppliedProperty &&
      (!propertyId || suppliedProperty.id === propertyId)
    ) {
      const suppliedImages = routeState?.images;

      setProperty({
        ...suppliedProperty,
        images: suppliedImages?.length
          ? suppliedImages.map((image, index) => ({
              src: image.src,
              image_url: image.src,
              alt:
                image.alt ||
                `${suppliedProperty.property_title || "Property"} image ${index + 1}`,
              is_primary: index === 0,
            }))
          : suppliedProperty.images,
      });

      setError("");
      setLoading(false);

      return () => {
        cancelled = true;
      };
    }

    if (!propertyId) {
      setProperty(null);
      setLoading(false);
      setError(
        "No property was selected. Return to the property page and open its tour.",
      );

      return () => {
        cancelled = true;
      };
    }

    async function load() {
      try {
        setLoading(true);
        setError("");

        const result = await fetchProperty(propertyId);

        if (!cancelled) {
          setProperty(result);
        }
      } catch (err) {
        if (!cancelled) {
          setProperty(null);
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load this property.",
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, [propertyId, routeState]);

  const rooms = useMemo(
    () => buildRooms(property || undefined),
    [property],
  );

  const selectedRoom =
    rooms.find((room) => room.id === activeRoom) || rooms[0];

  const title = property?.property_title || "Penthouse Orientation";

  const subtitle = [
    property?.city,
    property?.state,
    property?.bedrooms
      ? `${property.bedrooms} ${property.bedrooms === 1 ? "Bed" : "Beds"}`
      : "",
  ]
    .filter(Boolean)
    .join(" • ");

  const openViewingForm = () => {
    const current = getLocalDateTimeParts();

    setViewingDate(current.date);
    setViewingTime(current.time);
    setViewingNotes("");
    setViewingError("");
    setViewingMessage("");
    setSubmittedViewing(null);
    setViewingOpen(true);
  };

  const closeViewingForm = () => {
    if (viewingLoading) {
      return;
    }

    setViewingOpen(false);
  };

  const submitViewing = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!property?.id) {
      setViewingError(
        "Property details are unavailable. Reload the tour and try again.",
      );
      return;
    }

    if (!viewingDate || !viewingTime) {
      setViewingError("Select your preferred inspection date and time.");
      return;
    }

    const scheduledDate = new Date(`${viewingDate}T${viewingTime}:00`);

    if (Number.isNaN(scheduledDate.getTime())) {
      setViewingError("Enter a valid inspection date and time.");
      return;
    }

    if (scheduledDate.getTime() <= Date.now()) {
      setViewingError(
        "Choose a future date and time for your property inspection.",
      );
      return;
    }

    setViewingLoading(true);
    setViewingError("");
    setViewingMessage("");
    setSubmittedViewing(null);

    try {
      const response = await api<ViewingResponse>("/viewing/schedule", {
        method: "POST",
        body: JSON.stringify({
          property_id: property.id,
          scheduled_date: scheduledDate.toISOString(),
          notes: viewingNotes.trim() || undefined,
        }),
      });

      if (response?.success === false) {
        throw new Error(
          response.message ||
            "Your inspection request could not be submitted. Please try again.",
        );
      }

      const viewing = response?.data?.viewing || response?.viewing;

      if (!viewing?.id) {
        throw new Error(
          response?.data?.message ||
            response?.message ||
            "The server did not confirm receipt of your inspection request. Please check your scheduled viewings before trying again.",
        );
      }

      setSubmittedViewing(viewing);

      setViewingMessage(
        response?.data?.message ||
          response?.message ||
          "Your property inspection request has been submitted successfully.",
      );
    } catch (err) {
      setViewingError(
        err instanceof Error
          ? err.message
          : "Unable to schedule your inspection. Check your connection and try again.",
      );
    } finally {
      setViewingLoading(false);
    }
  };

  const resetZoom = () => setZoom(1);

  const zoomIn = () => {
    setZoom((value) =>
      Math.min(1.5, Number((value + 0.1).toFixed(2))),
    );
  };

  const zoomOut = () => {
    setZoom((value) =>
      Math.max(0.8, Number((value - 0.1).toFixed(2))),
    );
  };

  return (
    <div className="flex h-screen min-h-screen flex-col overflow-hidden bg-[#f7f9fc] text-[#191c1e]">
      <header className="fixed left-0 right-0 top-0 z-50 flex h-16 items-center justify-between border-b border-[#c2c6d2] bg-white px-5 md:px-12">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={() => navigate(-1)}
            aria-label="Go back"
            className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full text-[#00366c] transition hover:bg-[#f2f4f7] active:scale-95"
          >
            <span className="material-symbols-outlined">arrow_back</span>
          </button>

          <div className="min-w-0">
            <h1 className="truncate text-lg font-bold text-[#00366c] md:text-2xl">
              {title}
            </h1>

            {subtitle && (
              <p className="hidden truncate text-xs text-[#424751] md:block">
                {subtitle}
              </p>
            )}
          </div>
        </div>

        <div className="relative ml-auto flex items-center gap-2">
          <button
            type="button"
            onClick={openViewingForm}
            disabled={!property || loading || Boolean(error)}
            className="rounded-full bg-[#00366c] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#0b4d91] disabled:cursor-not-allowed disabled:opacity-50 sm:px-4 sm:text-sm"
          >
            Schedule a Visit
          </button>

          <button
            type="button"
            onClick={() => setInfoOpen((value) => !value)}
            aria-label="Property information"
            aria-expanded={infoOpen}
            className="flex h-10 w-10 items-center justify-center rounded-full text-[#424751] transition hover:bg-[#f2f4f7] active:scale-95"
          >
            <span className="material-symbols-outlined">info</span>
          </button>

          {infoOpen && (
            <div className="absolute right-0 top-12 z-[60] w-[min(340px,calc(100vw-40px))] rounded-xl border border-[#c2c6d2] bg-white p-4 shadow-xl">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#424751]">
                Property information
              </p>

              <div className="mt-3 space-y-2 text-sm">
                {property?.address && (
                  <p>
                    <strong>Address:</strong> {property.address}
                  </p>
                )}

                {property?.city && (
                  <p>
                    <strong>City:</strong> {property.city}
                  </p>
                )}

                {property?.state && (
                  <p>
                    <strong>State:</strong> {property.state}
                  </p>
                )}

                {property?.property_type && (
                  <p>
                    <strong>Type:</strong> {property.property_type}
                  </p>
                )}

                {property?.bedrooms !== undefined && (
                  <p>
                    <strong>Bedrooms:</strong> {property.bedrooms}
                  </p>
                )}

                {property?.bathrooms !== undefined && (
                  <p>
                    <strong>Bathrooms:</strong> {property.bathrooms}
                  </p>
                )}

                {property?.price !== undefined && (
                  <p>
                    <strong>Price:</strong> {formatPrice(property)}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={openViewingForm}
                disabled={!property || loading || Boolean(error)}
                className="mt-4 w-full rounded-lg bg-[#00366c] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0b4d91] disabled:opacity-50"
              >
                Arrange a physical inspection
              </button>
            </div>
          )}
        </div>
      </header>

      <main className="flex h-screen flex-grow flex-col overflow-hidden pt-16">
        <section className="relative flex-grow overflow-hidden bg-[#eceef1]">
          {loading ? (
            <div className="absolute inset-0 flex items-center justify-center bg-[#f2f4f7]">
              <div className="text-center">
                <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-[#c2c6d2] border-t-[#00366c]" />

                <p className="mt-4 text-sm font-medium text-[#424751]">
                  Loading 3D home tour...
                </p>
              </div>
            </div>
          ) : error ? (
            <div className="absolute inset-0 flex items-center justify-center bg-[#f2f4f7] p-5">
              <div className="w-full max-w-md rounded-2xl border border-[#c2c6d2] bg-white p-6 text-center shadow-sm">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#ffdad6]">
                  <span className="material-symbols-outlined text-[#ba1a1a]">
                    error
                  </span>
                </div>

                <h2 className="mt-4 text-xl font-bold text-[#00366c]">
                  Tour unavailable
                </h2>

                <p className="mt-2 text-sm text-[#424751]">{error}</p>

                <button
                  type="button"
                  onClick={() => navigate(-1)}
                  className="mt-5 rounded-lg bg-[#00366c] px-5 py-2.5 font-semibold text-white transition hover:bg-[#0b4d91]"
                >
                  Return to property
                </button>
              </div>
            </div>
          ) : (
            <>
              <div
                className="absolute inset-0 bg-cover bg-center transition-transform duration-500 ease-out"
                style={{
                  backgroundImage: `url("${selectedRoom.image || FALLBACK_IMAGE}")`,
                  transform: `scale(${zoom})`,
                }}
                role="img"
                aria-label={`${selectedRoom.name} 3D home tour`}
              />

              <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/10 via-transparent to-black/20" />

              {hotspots.map((hotspot) => (
                <div
                  key={hotspot.id}
                  className={`absolute ${hotspot.position} z-20 flex flex-col items-center`}
                >
                  <button
                    type="button"
                    onClick={() =>
                      setActiveHotspot((current) =>
                        current === hotspot.id ? null : hotspot.id,
                      )
                    }
                    aria-label={hotspot.title}
                    aria-expanded={activeHotspot === hotspot.id}
                    className="flex h-9 w-9 items-center justify-center rounded-full bg-[#f6be39] text-[#261a00] shadow-lg transition-transform hover:scale-110"
                  >
                    <span
                      className="material-symbols-outlined"
                      style={{ fontSize: 19 }}
                    >
                      {hotspot.icon}
                    </span>
                  </button>

                  <div
                    className={`absolute top-11 w-52 rounded-xl border border-[#c2c6d2] bg-white p-4 shadow-xl transition-opacity ${
                      activeHotspot === hotspot.id
                        ? "pointer-events-auto opacity-100"
                        : "pointer-events-none opacity-0"
                    }`}
                  >
                    <h3 className="text-sm font-bold text-[#00366c]">
                      {hotspot.title}
                    </h3>

                    <p className="mt-1 text-xs leading-5 text-[#424751]">
                      {hotspot.description}
                    </p>
                  </div>
                </div>
              ))}

              <div className="absolute bottom-5 right-5 z-40 flex flex-col gap-2 md:right-12">
                <button
                  type="button"
                  onClick={zoomIn}
                  aria-label="Zoom in"
                  className="flex h-12 w-12 items-center justify-center rounded-full border border-[#c2c6d2] bg-white/90 text-[#00366c] shadow-sm backdrop-blur transition hover:bg-white"
                >
                  <span className="material-symbols-outlined">zoom_in</span>
                </button>

                <button
                  type="button"
                  onClick={zoomOut}
                  aria-label="Zoom out"
                  className="flex h-12 w-12 items-center justify-center rounded-full border border-[#c2c6d2] bg-white/90 text-[#00366c] shadow-sm backdrop-blur transition hover:bg-white"
                >
                  <span className="material-symbols-outlined">zoom_out</span>
                </button>

                <button
                  type="button"
                  onClick={resetZoom}
                  aria-label="Reset 360 view"
                  className="mt-1 flex h-12 w-12 items-center justify-center rounded-full border border-[#c2c6d2] bg-white/90 text-[#00366c] shadow-sm backdrop-blur transition hover:bg-white"
                >
                  <span className="material-symbols-outlined">360</span>
                </button>
              </div>

              {property && (
                <div className="absolute left-5 top-5 max-w-[calc(100%-90px)] rounded-xl border border-white/70 bg-white/90 px-4 py-3 shadow-sm backdrop-blur md:left-12">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#424751]">
                    {selectedRoom.name}
                  </p>

                  <div className="mt-1 flex items-center gap-3">
                    {property.avg_rating !== undefined && (
                      <span className="text-sm font-semibold text-[#00366c]">
                        ★ {property.avg_rating}
                      </span>
                    )}

                    {property.availability_status && (
                      <span className="text-xs text-[#424751]">
                        {property.availability_status}
                      </span>
                    )}
                  </div>

                  {property.address && (
                    <p className="mt-1 text-xs text-[#424751]">
                      {property.address}
                      {property.city ? `, ${property.city}` : ""}
                    </p>
                  )}
                </div>
              )}
            </>
          )}
        </section>

        <section className="z-50 h-48 flex-shrink-0 border-t border-[#c2c6d2] bg-white px-5 py-4 md:px-12">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="text-xl font-semibold text-[#00366c]">
              Explore Areas
            </h2>

            {property?.property_title && (
              <span className="hidden truncate text-xs text-[#424751] sm:block">
                {property.property_title}
              </span>
            )}
          </div>

          <div className="hide-scrollbar flex gap-4 overflow-x-auto pb-2">
            {rooms.map((room, index) => {
              const active = room.id === activeRoom;

              return (
                <button
                  key={room.id}
                  type="button"
                  onClick={() => {
                    setActiveRoom(room.id);
                    resetZoom();
                    setActiveHotspot(null);
                  }}
                  aria-pressed={active}
                  className={`relative h-24 w-64 flex-shrink-0 overflow-hidden rounded-xl text-left transition-all active:scale-[0.98] ${
                    active
                      ? "border-2 border-[#00366c]"
                      : "border border-[#c2c6d2] hover:border-[#00366c]"
                  }`}
                >
                  <img
                    src={room.image || FALLBACK_IMAGE}
                    alt={room.name}
                    className={`absolute inset-0 h-full w-full object-cover transition-transform duration-500 ${
                      active ? "scale-105" : "hover:scale-105"
                    }`}
                  />

                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent" />

                  <div className="absolute bottom-0 left-0 right-0 flex items-end justify-between p-3">
                    <div>
                      <span className="text-sm font-bold text-white">
                        {room.name}
                      </span>

                      <p className="mt-0.5 text-[10px] text-white/80">
                        {room.description}
                      </p>
                    </div>

                    {active && (
                      <div className="mb-1 h-2.5 w-2.5 flex-shrink-0 rounded-full bg-[#f6be39]" />
                    )}

                    {!property?.images?.[index] && (
                      <span className="absolute right-2 top-2 rounded bg-black/50 px-1.5 py-0.5 text-[9px] text-white">
                        Preview
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </main>

      {viewingOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-black/60 p-4"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeViewingForm();
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="tour-viewing-title"
            className="my-auto w-full max-w-lg rounded-2xl bg-white p-5 shadow-2xl sm:p-7"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#b18110]">
                  Property inspection
                </p>

                <h2
                  id="tour-viewing-title"
                  className="mt-1 text-xl font-bold text-[#00366c] sm:text-2xl"
                >
                  Schedule a Visit
                </h2>

                <p className="mt-1 text-sm text-slate-600">{title}</p>
              </div>

              <button
                type="button"
                onClick={closeViewingForm}
                disabled={viewingLoading}
                aria-label="Close inspection form"
                className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-100 disabled:opacity-50"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="mt-4 rounded-xl border border-blue-200 bg-blue-50 p-4">
              <div className="flex items-start gap-3">
                <span className="material-symbols-outlined text-[#00366c]">
                  location_on
                </span>

                <div>
                  <p className="text-sm font-semibold text-[#00366c]">
                    Arrange an in-person inspection
                  </p>

                  <p className="mt-1 text-xs leading-5 text-slate-600">
                    Choose when you would like to visit this property. If you
                    need to travel, allow enough time for your journey and
                    mention any arrival arrangements in your notes. Your
                    requested appointment may need confirmation.
                  </p>

                  {property?.address && (
                    <p className="mt-2 text-xs font-medium text-slate-700">
                      {property.address}
                      {property.city ? `, ${property.city}` : ""}
                      {property.state ? `, ${property.state}` : ""}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {viewingMessage && submittedViewing ? (
              <div
                className={`mt-5 rounded-xl border p-4 ${
                  submittedViewing.status?.toLowerCase() === "confirmed"
                    ? "border-emerald-200 bg-emerald-50"
                    : "border-amber-200 bg-amber-50"
                }`}
                role="status"
                aria-live="polite"
              >
                <div className="flex items-start gap-3">
                  <span className="material-symbols-outlined text-2xl text-[#00366c]">
                    {submittedViewing.status?.toLowerCase() === "confirmed"
                      ? "event_available"
                      : "event"}
                  </span>

                  <div className="min-w-0">
                    <p className="font-semibold text-[#00366c]">
                      {submittedViewing.status?.toLowerCase() === "confirmed"
                        ? "Inspection confirmed"
                        : "Inspection request submitted"}
                    </p>

                    <p className="mt-1 text-sm leading-6 text-slate-700">
                      {viewingMessage}
                    </p>

                    <div className="mt-3 space-y-2 text-sm text-slate-700">
                      <p>
                        <strong>Property:</strong> {title}
                      </p>

                      <p>
                        <strong>Requested date:</strong>{" "}
                        {formatViewingDate(submittedViewing.scheduled_date) ||
                          formatViewingDate(
                            new Date(
                              `${viewingDate}T${viewingTime}:00`,
                            ).toISOString(),
                          )}
                      </p>

                      <p>
                        <strong>Status:</strong>{" "}
                        {formatViewingStatus(submittedViewing.status)}
                      </p>

                      {submittedViewing.id && (
                        <p className="break-all text-xs text-slate-500">
                          Reference: {submittedViewing.id}
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setViewingOpen(false)}
                  className="mt-4 w-full rounded-lg bg-[#00366c] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0b4d91]"
                >
                  Close
                </button>
              </div>
            ) : (
              <form
                onSubmit={submitViewing}
                className="mt-5 space-y-4"
              >
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <label className="block text-sm font-medium text-slate-700">
                    Preferred date
                    <input
                      type="date"
                      required
                      min={today}
                      value={viewingDate}
                      onChange={(event) => setViewingDate(event.target.value)}
                      className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-slate-900 outline-none focus:border-[#00366c] focus:ring-2 focus:ring-[#00366c]/15"
                    />
                  </label>

                  <label className="block text-sm font-medium text-slate-700">
                    Preferred time
                    <input
                      type="time"
                      required
                      min={viewingDate === today ? minimumTime : undefined}
                      value={viewingTime}
                      onChange={(event) => setViewingTime(event.target.value)}
                      className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-slate-900 outline-none focus:border-[#00366c] focus:ring-2 focus:ring-[#00366c]/15"
                    />
                  </label>
                </div>

                <p className="text-xs leading-5 text-slate-500">
                  Your selected time is interpreted in your local time zone
                  and converted to ISO format before submission.
                </p>

                <label className="block text-sm font-medium text-slate-700">
                  Travel and arrival notes{" "}
                  <span className="font-normal text-slate-500">
                    (optional)
                  </span>
                  <textarea
                    rows={4}
                    maxLength={1000}
                    value={viewingNotes}
                    onChange={(event) => setViewingNotes(event.target.value)}
                    placeholder="For example: I will be travelling from another city. Please share directions or call before I arrive."
                    className="mt-1.5 block w-full resize-y rounded-lg border border-slate-300 px-3 py-2.5 text-slate-900 outline-none focus:border-[#00366c] focus:ring-2 focus:ring-[#00366c]/15"
                  />
                </label>

                {viewingError && (
                  <p
                    role="alert"
                    className="rounded-lg bg-red-50 p-3 text-sm text-red-700"
                  >
                    {viewingError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={viewingLoading || !property?.id}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#00366c] px-5 py-3 font-semibold text-white transition hover:bg-[#0b4d91] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {viewingLoading ? (
                    <>
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                      Submitting inspection request...
                    </>
                  ) : (
                    "Request Property Inspection"
                  )}
                </button>

                <p className="text-center text-xs leading-5 text-slate-500">
                  Submitting this form requests an inspection; it does not
                  reserve accommodation or guarantee an appointment until
                  confirmation is provided.
                </p>
              </form>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
