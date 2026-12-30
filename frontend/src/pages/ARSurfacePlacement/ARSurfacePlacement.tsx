import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Camera,
  Check,
  CircleHelp,
  Info,
  Maximize2,
  RotateCw,
  ScanLine,
  X,
} from "lucide-react";
import api from "../../services/api";

interface Property {
  id: string;
  property_title?: string;
  property_type?: string;
  property_category?: string;
  price?: string;
  currency?: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  bedrooms?: number;
  bathrooms?: number;
  parking_spaces?: number;
  property_description?: string;
  interior_features?: string[];
  images?: unknown[];
  amenities?: unknown[];
  reviews?: unknown[];
  avg_rating?: number;
  view_count?: number;
  status?: string;
  availability_status?: string;
  is_verified?: boolean;
  user?: unknown;
  created_at?: string;
}

interface PropertyResponse {
  success?: boolean;
  data?: Property;
}

type ScanState = "scanning" | "ready" | "placed";

interface LocationState {
  propertyId?: string;
}

export default function ARSurfacePlacement() {
  const navigate = useNavigate();
  const location = useLocation();
  const { id } = useParams<{ id: string }>();

  const state = location.state as LocationState | null;
  const propertyId = id || state?.propertyId || "";

  const [property, setProperty] = useState<Property | null>(null);
  const [scanState, setScanState] = useState<ScanState>("scanning");
  const [scanProgress, setScanProgress] = useState(0);
  const [rotation, setRotation] = useState(0);
  const [showHelp, setShowHelp] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [isLoadingProperty, setIsLoadingProperty] = useState(Boolean(propertyId));
  const [propertyError, setPropertyError] = useState("");

  const fetchProperty = useCallback(async () => {
    if (!propertyId) {
      setIsLoadingProperty(false);
      return;
    }

    try {
      setIsLoadingProperty(true);
      setPropertyError("");

      const response = await api<PropertyResponse>(
        `/property/${encodeURIComponent(propertyId)}`,
      );

      setProperty(response?.data ?? null);
    } catch (error) {
      console.error("Failed to fetch AR property:", error);
      setPropertyError(
        error instanceof Error
          ? error.message
          : "Unable to load property details.",
      );
    } finally {
      setIsLoadingProperty(false);
    }
  }, [propertyId]);

  useEffect(() => {
    void fetchProperty();
  }, [fetchProperty]);

  useEffect(() => {
    if (scanState !== "scanning") {
      return;
    }

    const interval = window.setInterval(() => {
      setScanProgress((current) => {
        if (current >= 100) {
          window.clearInterval(interval);
          setScanState("ready");
          return 100;
        }

        return Math.min(current + 1, 100);
      });
    }, 180);

    return () => window.clearInterval(interval);
  }, [scanState]);

  const handlePlace = () => {
    setScanState("placed");
  };

  const handleRescan = () => {
    setScanProgress(0);
    setScanState("scanning");
  };

  const handleRotate = () => {
    setRotation((current) => (current + 45) % 360);
  };

  if (!!propertyId) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#07111f] px-5 py-12 text-white">
        <section className="w-full max-w-lg rounded-3xl border border-white/10 bg-white/[0.04] p-8 text-center shadow-2xl sm:p-10">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-[#ffc641]/30 bg-[#ffc641]/10">
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              className="h-8 w-8 text-[#ffc641]"
            >
              <path d="M3 10.5 12 3l9 7.5" />
              <path d="M5.5 9v11h13V9" />
              <path d="M9 20v-6h6v6" />
            </svg>
          </div>

          <p className="mt-6 text-xs font-semibold uppercase tracking-[0.2em] text-[#ffc641]">
            DomyHeritage
          </p>

          <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
            Explore Properties
          </h1>

          <p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-white/65">
            Choose a property before placing it in your space with augmented reality.
          </p>

          <button
            type="button"
            onClick={() => navigate("/explore-properties")}
            className="mt-7 inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-[#D4A017] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#b98b12] focus:outline-none focus:ring-2 focus:ring-[#ffc641] focus:ring-offset-2 focus:ring-offset-[#07111f] sm:w-auto"
          >
            Explore Properties
          </button>
        </section>
      </main>
    );
  }

  const propertyTitle = property?.property_title || "The Belgravia Suite";
  const propertyType = property?.property_type || "Luxury Suite";
  const propertyStatus =
    property?.availability_status || property?.status || "Available";

  return (
    <div className="relative min-h-screen overflow-hidden bg-black font-['Inter'] text-white">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,#334155_0%,#111827_45%,#020617_100%)]" />

      <div className="absolute inset-0 opacity-30">
        <div className="absolute left-[8%] top-[18%] h-48 w-48 rounded-full bg-white/10 blur-3xl" />
        <div className="absolute right-[12%] top-[30%] h-64 w-64 rounded-full bg-blue-400/10 blur-3xl" />
        <div className="absolute bottom-[15%] left-[35%] h-72 w-72 rounded-full bg-amber-300/10 blur-3xl" />
      </div>

      <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.025)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.025)_1px,transparent_1px)] bg-[size:40px_40px]" />

      <header className="absolute left-0 right-0 top-0 z-30 flex items-center justify-between px-4 py-4 sm:px-6">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="flex h-11 w-11 items-center justify-center rounded-full bg-black/40 backdrop-blur-md transition hover:bg-black/60"
          aria-label="Go back"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>

        <div className="rounded-full bg-black/40 px-4 py-2 text-sm font-medium backdrop-blur-md">
          AR Surface Placement
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowHelp(true)}
            className="flex h-11 w-11 items-center justify-center rounded-full bg-black/40 backdrop-blur-md transition hover:bg-black/60"
            aria-label="Help"
          >
            <CircleHelp className="h-5 w-5" />
          </button>

          <Link
            to="/dashboard"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-black/40 backdrop-blur-md transition hover:bg-black/60"
            aria-label="Close AR"
          >
            <X className="h-5 w-5" />
          </Link>
        </div>
      </header>

      <main className="relative flex min-h-screen items-center justify-center px-4 py-24">
        <div className="relative h-[52vh] w-[86vw] max-w-5xl sm:h-[58vh]">
          <div className="absolute inset-x-[12%] bottom-[12%] h-20 rounded-[50%] border border-cyan-300/30 bg-cyan-300/10 blur-sm" />

          <div
            className="absolute left-1/2 top-1/2 h-56 w-80 -translate-x-1/2 -translate-y-1/2 rounded-[28px] border border-white/20 bg-white/[0.06] shadow-[0_30px_100px_rgba(0,0,0,0.4)] backdrop-blur-[2px] transition-transform duration-500 sm:h-72 sm:w-[30rem]"
            style={{
              transform: `translate(-50%, -50%) rotateY(${rotation}deg)`,
            }}
          >
            <div className="absolute inset-4 rounded-[22px] border border-white/10 bg-gradient-to-br from-white/10 via-transparent to-black/20" />

            <div className="absolute left-8 top-8 h-20 w-28 rounded-lg border border-white/15 bg-white/5" />
            <div className="absolute right-8 top-8 h-20 w-28 rounded-lg border border-white/15 bg-white/5" />

            <div className="absolute bottom-8 left-1/2 h-24 w-20 -translate-x-1/2 rounded-t-full border border-white/15 bg-white/5" />

            <div className="absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center">
              <div className="h-20 w-20 rounded-full border border-cyan-300/30 bg-cyan-300/10 shadow-[0_0_60px_rgba(103,232,249,0.2)]" />
              <div className="absolute h-3 w-3 rounded-full bg-cyan-200 shadow-[0_0_20px_rgba(103,232,249,0.8)]" />
            </div>
          </div>

          <div className="absolute left-1/2 top-1/2 h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full border border-cyan-300/20" />
          <div className="absolute left-1/2 top-1/2 h-56 w-56 -translate-x-1/2 -translate-y-1/2 rounded-full border border-cyan-300/10" />

          <div className="absolute left-1/2 top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-cyan-300 shadow-[0_0_30px_rgba(103,232,249,1)]" />
        </div>
      </main>

      <div className="absolute right-4 top-1/2 z-30 flex -translate-y-1/2 flex-col gap-3 sm:right-6">
        <button
          type="button"
          onClick={handleRotate}
          className="flex h-12 w-12 items-center justify-center rounded-full bg-black/45 backdrop-blur-md transition hover:bg-black/65"
          aria-label="Rotate property"
        >
          <RotateCw className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={() => setShowDetails(true)}
          className="flex h-12 w-12 items-center justify-center rounded-full bg-black/45 backdrop-blur-md transition hover:bg-black/65"
          aria-label="Property details"
        >
          <Info className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={handleRescan}
          className="flex h-12 w-12 items-center justify-center rounded-full bg-black/45 backdrop-blur-md transition hover:bg-black/65"
          aria-label="Rescan surface"
        >
          <ScanLine className="h-5 w-5" />
        </button>
      </div>

      <div className="absolute bottom-0 left-0 right-0 z-30 px-4 pb-5 sm:px-6 sm:pb-6">
        <div className="mx-auto max-w-xl">
          <div className="mb-4 rounded-2xl bg-black/45 p-4 backdrop-blur-md">
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="flex items-center gap-2 font-medium">
                <Camera className="h-4 w-4" />
                {scanState === "scanning"
                  ? "Scanning surface..."
                  : scanState === "ready"
                    ? "Surface ready"
                    : "Property placed"}
              </span>

              <span>
                {scanState === "scanning" ? `${scanProgress}%` : "100%"}
              </span>
            </div>

            <div className="h-1.5 overflow-hidden rounded-full bg-white/15">
              <div
                className="h-full rounded-full bg-cyan-300 transition-all duration-200"
                style={{
                  width: `${scanState === "scanning" ? scanProgress : 100}%`,
                }}
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleRescan}
              className="flex h-12 items-center gap-2 rounded-full bg-black/45 px-5 text-sm font-semibold backdrop-blur-md transition hover:bg-black/65"
            >
              <ScanLine className="h-4 w-4" />
              Rescan
            </button>

            <button
              type="button"
              onClick={handlePlace}
              disabled={scanState === "scanning"}
              className="flex h-14 flex-1 items-center justify-center gap-2 rounded-full bg-white px-6 text-sm font-bold text-slate-900 shadow-xl transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {scanState === "placed" ? (
                <>
                  <Check className="h-5 w-5" />
                  Placed
                </>
              ) : (
                <>
                  <Maximize2 className="h-5 w-5" />
                  Place Property
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setShowDetails(true)}
              className="flex h-12 items-center gap-2 rounded-full bg-black/45 px-5 text-sm font-semibold backdrop-blur-md transition hover:bg-black/65"
            >
              <Info className="h-4 w-4" />
              Details
            </button>
          </div>

          <button
            type="button"
            onClick={() => navigate("/properties")}
            className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-full border border-white/25 bg-black/45 px-5 py-3 text-sm font-semibold text-white backdrop-blur-md transition hover:bg-black/65"
          >
            {scanState === "placed"
              ? "Finish & View Properties"
              : "Skip AR & View Properties"}
            <ArrowLeft className="h-4 w-4 rotate-180" />
          </button>

          <div className="mt-4 flex items-center justify-center gap-2 text-xs text-white/65">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            Camera active
            <span className="mx-1">•</span>
            Motion tracking enabled
          </div>
        </div>
      </div>

      {showDetails && (
        <div className="absolute inset-0 z-50 flex items-end bg-black/60 p-4 backdrop-blur-sm sm:items-center sm:justify-center">
          <div className="w-full max-w-lg rounded-[24px] bg-white p-6 text-slate-900 shadow-2xl">
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <p className="mb-1 text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
                  Property Details
                </p>
                <h2 className="text-2xl font-bold">
                  {isLoadingProperty ? "Loading property..." : propertyTitle}
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setShowDetails(false)}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 transition hover:bg-slate-200"
                aria-label="Close property details"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {propertyError ? (
              <div className="rounded-2xl bg-red-50 p-4 text-sm text-red-700">
                {propertyError}
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-2xl bg-slate-50 p-4">
                    <p className="text-xs text-slate-500">Type</p>
                    <p className="mt-1 font-semibold">{propertyType}</p>
                  </div>

                  <div className="rounded-2xl bg-slate-50 p-4">
                    <p className="text-xs text-slate-500">Status</p>
                    <p className="mt-1 font-semibold">{propertyStatus}</p>
                  </div>

                  <div className="rounded-2xl bg-slate-50 p-4">
                    <p className="text-xs text-slate-500">Bedrooms</p>
                    <p className="mt-1 font-semibold">
                      {property?.bedrooms ?? "—"}
                    </p>
                  </div>

                  <div className="rounded-2xl bg-slate-50 p-4">
                    <p className="text-xs text-slate-500">Bathrooms</p>
                    <p className="mt-1 font-semibold">
                      {property?.bathrooms ?? "—"}
                    </p>
                  </div>
                </div>

                {(property?.city ||
                  property?.state ||
                  property?.country) && (
                  <div className="mt-3 rounded-2xl bg-slate-50 p-4">
                    <p className="text-xs text-slate-500">Location</p>
                    <p className="mt-1 font-semibold">
                      {[
                        property.city,
                        property.state,
                        property.country,
                      ]
                        .filter(Boolean)
                        .join(", ")}
                    </p>
                  </div>
                )}

                <p className="mt-5 text-sm leading-6 text-slate-600">
                  {property?.property_description ||
                    "Explore this property in augmented reality and place the virtual model on a detected surface."}
                </p>

                <div className="mt-5 flex items-center justify-between rounded-2xl bg-slate-900 px-4 py-3 text-white">
                  <span className="text-sm font-medium">
                    1:1 AR Surface Placement
                  </span>

                  <span className="flex items-center gap-2 text-xs text-emerald-300">
                    <span className="h-2 w-2 rounded-full bg-emerald-400" />
                    {property?.is_verified ? "Verified" : "Ready"}
                  </span>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {showHelp && (
        <div className="absolute inset-0 z-50 flex items-end bg-black/60 p-4 backdrop-blur-sm sm:items-center sm:justify-center">
          <div className="w-full max-w-md rounded-[24px] bg-white p-6 text-slate-900 shadow-2xl">
            <div className="mb-5 flex items-start justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
                  AR Help
                </p>
                <h2 className="mt-1 text-2xl font-bold">
                  Place the property
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setShowHelp(false)}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100"
                aria-label="Close help"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4 text-sm leading-6 text-slate-600">
              <p>
                Slowly move your camera across the floor or another flat
                surface until the scan is complete.
              </p>
              <p>
                When the surface is ready, tap <strong>Place Property</strong>{" "}
                to position the virtual property.
              </p>
              <p>
                Use the rotate control to adjust the model and Rescan if the
                detected surface needs to be recalculated.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowHelp(false)}
              className="mt-6 w-full rounded-full bg-slate-900 px-5 py-3 text-sm font-semibold text-white"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
