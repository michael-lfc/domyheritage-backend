import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Focus,
  Layers,
  Loader2,
  MapPin,
  Maximize2,
  Minimize2,
  Microscope,
  RotateCcw,
  Sparkles,
  Box,
} from "lucide-react";

import {
  fetchPropertyDetails,
  type PropertyApiData,
} from "../../services/propertyDetailsApi";

interface Material {
  name: string;
  subtitle: string;
  origin: string;
  durability: string;
  composition: string;
  description: string;
  color: string;
  secondaryColor: string;
}

const MATERIALS: Material[] = [
  {
    name: "Italian Carrara",
    subtitle: "Classic white marble",
    origin: "Carrara, Italy",
    durability: "High",
    composition: "Calcium carbonate",
    description:
      "A refined natural marble known for its soft white background and subtle grey veining.",
    color: "#e8e6df",
    secondaryColor: "#a7a49d",
  },
  {
    name: "Pietra Grey",
    subtitle: "Contemporary grey stone",
    origin: "Spain",
    durability: "Very high",
    composition: "Limestone",
    description:
      "A sophisticated grey natural stone with a restrained appearance suited to contemporary spaces.",
    color: "#696a6b",
    secondaryColor: "#b8b9b6",
  },
  {
    name: "Nero Marquina",
    subtitle: "Dramatic black marble",
    origin: "Basque Country, Spain",
    durability: "High",
    composition: "Calcite",
    description:
      "A striking black marble characterized by distinctive white veining and a dramatic finish.",
    color: "#202326",
    secondaryColor: "#d9d9d4",
  },
];

function getPropertyImage(property: PropertyApiData | null): string | undefined {
  if (!property || !Array.isArray(property.images)) return undefined;

  const primaryImage = property.images.find(
    (image) => image.is_primary && (image.image_url || image.url || image.src),
  );

  const image = primaryImage || property.images.find(
    (item) => item.image_url || item.url || item.src,
  );

  return image?.image_url || image?.url || image?.src;
}

export default function ARDetailDeepDive() {
  const navigate = useNavigate();
  const location = useLocation();

  const propertyId = useMemo(() => {
    const params = new URLSearchParams(location.search);

    return (
      params.get("propertyId") ||
      params.get("id") ||
      (location.state as { propertyId?: string } | null)?.propertyId ||
      ""
    ).trim();
  }, [location.search, location.state]);

  const [property, setProperty] = useState<PropertyApiData | null>(null);
  const [selectedMaterial, setSelectedMaterial] = useState(0);
  const [showTechnicalNotes, setShowTechnicalNotes] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [fullscreen, setFullscreen] = useState(false);

  const material = MATERIALS[selectedMaterial];

  const loadProperty = useCallback(async () => {
    if (!propertyId) {
      setProperty(null);
      setError("A property ID is required to open the AR material preview.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const response = await fetchPropertyDetails(propertyId);
      setProperty(response.data);
    } catch (requestError) {
      setProperty(null);
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to load this property's details. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }, [propertyId]);

  useEffect(() => {
    void loadProperty();
  }, [loadProperty]);

  useEffect(() => {
    const updateFullscreenState = () => {
      setFullscreen(Boolean(document.fullscreenElement));
    };

    document.addEventListener("fullscreenchange", updateFullscreenState);

    return () => {
      document.removeEventListener("fullscreenchange", updateFullscreenState);
    };
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      setError("Fullscreen mode is unavailable in this browser.");
    }
  };

  const propertyImage = getPropertyImage(property);

  const displayLocation = [
    property?.address,
    property?.city,
    property?.state,
    property?.country,
  ]
    .filter((part): part is string => Boolean(part?.trim()))
    .join(", ");

  const backgroundImage = propertyImage
    ? `linear-gradient(180deg, rgba(3,12,24,.25), rgba(3,12,24,.94)), url("${propertyImage}")`
    : `radial-gradient(ellipse at 50% 30%, ${material.color}55, transparent 48%), linear-gradient(145deg, #132338, #07111f 70%)`;

  return (
    <main className="min-h-screen bg-[#07111f] text-white">
      <div
        className="relative min-h-screen overflow-hidden bg-cover bg-center transition-[background-image] duration-300"
        style={{ backgroundImage }}
      >
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/20 via-transparent to-black/70" />

        <header className="relative z-10 flex items-center justify-between gap-3 p-4 sm:p-6">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="inline-flex h-11 items-center gap-2 rounded-full border border-white/20 bg-black/40 px-4 text-sm font-semibold backdrop-blur-md transition hover:bg-white/10"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back</span>
          </button>

          <div className="rounded-full border border-white/15 bg-black/40 px-4 py-2 text-xs font-bold tracking-[0.16em] backdrop-blur-md">
            DOMYHERITAGE
          </div>

          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/20 bg-black/40 backdrop-blur-md transition hover:bg-white/10"
            aria-label={fullscreen ? "Exit fullscreen" : "Enter fullscreen"}
            title={fullscreen ? "Exit fullscreen" : "Enter fullscreen"}
          >
            {fullscreen ? (
              <Minimize2 className="h-5 w-5" />
            ) : (
              <Maximize2 className="h-5 w-5" />
            )}
          </button>
        </header>

        <div className="relative z-10 mx-auto flex min-h-[calc(100vh-76px)] w-full max-w-7xl flex-col px-4 pb-8 sm:px-6 lg:px-8">
          <section className="flex flex-1 flex-col items-center justify-center py-8 text-center">
            <div
              className="relative flex h-52 w-52 items-center justify-center rounded-full border border-white/20 sm:h-64 sm:w-64"
              style={{
                boxShadow: `0 0 90px ${material.color}22`,
              }}
            >
              <div className="absolute inset-5 rounded-full border border-white/10" />
              <div className="absolute inset-10 rounded-full border border-white/10" />

              <div
                className="flex h-24 w-24 items-center justify-center rounded-full border border-white/30 shadow-2xl sm:h-32 sm:w-32"
                style={{
                  background: `linear-gradient(135deg, ${material.color}, ${material.secondaryColor})`,
                }}
              >
                <Focus className="h-12 w-12 text-[#07111f] sm:h-14 sm:w-14" />
              </div>

              <span className="absolute -bottom-3 rounded-full border border-white/15 bg-black/70 px-4 py-2 text-xs font-semibold text-white/80 backdrop-blur-md">
                Material preview
              </span>
            </div>

            <p className="mt-7 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#ffc641]">
              <Sparkles className="h-4 w-4" />
              Property material deep dive
            </p>

            <h1 className="mt-3 max-w-3xl text-3xl font-bold tracking-tight sm:text-5xl">
              Explore every detail.
            </h1>

            <p className="mt-3 max-w-xl text-sm leading-6 text-white/65 sm:text-base">
              Explore property details and compare material finishes in an
              interactive preview.
            </p>
          </section>

          <div className="mx-auto w-full max-w-5xl space-y-4">
            {loading && (
              <div
                role="status"
                className="flex items-center gap-3 rounded-2xl border border-white/10 bg-black/50 p-5 text-sm text-white/80 backdrop-blur-xl"
              >
                <Loader2 className="h-5 w-5 animate-spin text-[#ffc641]" />
                Loading property details...
              </div>
            )}

            {!loading && error && (
              <section
                role="alert"
                className="rounded-2xl border border-red-300/20 bg-red-950/70 p-5 backdrop-blur-xl"
              >
                <p className="font-semibold text-red-100">
                  Unable to open the material preview
                </p>
                <p className="mt-2 break-words text-sm leading-6 text-red-100/75">
                  {error}
                </p>

                <div className="mt-4 flex flex-wrap gap-3">
                  {propertyId && (
                    <button
                      type="button"
                      onClick={() => void loadProperty()}
                      className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-[#07111f] hover:bg-white/90"
                    >
                      <RotateCcw className="h-4 w-4" />
                      Try again
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => navigate(-1)}
                    className="rounded-xl border border-white/20 px-4 py-2.5 text-sm font-semibold hover:bg-white/10"
                  >
                    Go back
                  </button>
                </div>
              </section>
            )}

            {!loading && property && (
              <>
                <section className="rounded-[24px] border border-white/10 bg-black/65 p-5 shadow-2xl backdrop-blur-xl sm:p-7">
                  <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="mb-3 flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ffc641]/15 px-3 py-1.5 text-xs font-semibold text-[#ffc641]">
                          <Sparkles className="h-3.5 w-3.5" />
                          Material explorer
                        </span>

                        {property.is_verified && (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/15 px-3 py-1.5 text-xs font-semibold text-emerald-200">
                            <Check className="h-3.5 w-3.5" />
                            Verified property
                          </span>
                        )}
                      </div>

                      <h2 className="break-words text-2xl font-bold sm:text-3xl">
                        {property.property_title}
                      </h2>

                      {displayLocation && (
                        <p className="mt-3 flex items-start gap-2 text-sm leading-6 text-white/65">
                          <MapPin className="mt-1 h-4 w-4 shrink-0 text-[#ffc641]" />
                          {displayLocation}
                        </p>
                      )}

                      {property.property_type && (
                        <p className="mt-2 text-sm text-white/55">
                          Property type: {property.property_type}
                        </p>
                      )}

                      <div className="mt-6 border-t border-white/10 pt-5">
                        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-white/45">
                          Selected material
                        </p>

                        <h3 className="mt-2 text-xl font-bold text-[#ffc641]">
                          {material.name}
                        </h3>

                        <p className="mt-1 text-sm text-white/60">
                          {material.subtitle}
                        </p>

                        <p className="mt-4 max-w-3xl text-sm leading-7 text-white/75">
                          {material.description}
                        </p>

                        <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3">
                          <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                            <p className="text-xs text-white/45">Origin</p>
                            <p className="mt-1 text-sm font-semibold">
                              {material.origin}
                            </p>
                          </div>

                          <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                            <p className="text-xs text-white/45">Durability</p>
                            <p className="mt-1 text-sm font-semibold">
                              {material.durability}
                            </p>
                          </div>

                          <div className="col-span-2 rounded-xl border border-white/10 bg-white/5 p-3 sm:col-span-1">
                            <p className="text-xs text-white/45">Composition</p>
                            <p className="mt-1 text-sm font-semibold">
                              {material.composition}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowTechnicalNotes((value) => !value)}
                      aria-expanded={showTechnicalNotes}
                      className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-sm font-semibold transition hover:bg-white/10"
                    >
                      <Microscope className="h-4 w-4 text-[#ffc641]" />
                      {showTechnicalNotes ? "Hide technical notes" : "Technical notes"}
                    </button>
                  </div>

                  {showTechnicalNotes && (
                    <div className="mt-5 rounded-2xl border border-white/10 bg-white/5 p-4">
                      <h4 className="font-semibold">Material specifications</h4>

                      <dl className="mt-4 grid gap-4 sm:grid-cols-2">
                        <div>
                          <dt className="text-xs text-white/45">Material</dt>
                          <dd className="mt-1 text-sm">{material.name}</dd>
                        </div>
                        <div>
                          <dt className="text-xs text-white/45">Origin</dt>
                          <dd className="mt-1 text-sm">{material.origin}</dd>
                        </div>
                        <div>
                          <dt className="text-xs text-white/45">Durability</dt>
                          <dd className="mt-1 text-sm">{material.durability}</dd>
                        </div>
                        <div>
                          <dt className="text-xs text-white/45">Composition</dt>
                          <dd className="mt-1 text-sm">{material.composition}</dd>
                        </div>
                      </dl>

                      <p className="mt-4 text-xs leading-5 text-white/45">
                        Material specifications are illustrative reference
                        information and have not been independently verified
                        for this property.
                      </p>
                    </div>
                  )}
                </section>

                <section className="rounded-[22px] border border-white/10 bg-black/60 p-4 backdrop-blur-xl sm:p-5">
                  <div className="mb-4 flex items-center justify-between gap-3">
                    <div>
                      <h3 className="flex items-center gap-2 font-bold">
                        <Layers className="h-5 w-5 text-[#ffc641]" />
                        Explore material finishes
                      </h3>
                      <p className="mt-1 text-xs leading-5 text-white/55">
                        Select a finish to update the preview and specifications.
                      </p>
                    </div>
                    <Box className="h-5 w-5 shrink-0 text-white/45" />
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    {MATERIALS.map((item, index) => {
                      const selected = selectedMaterial === index;

                      return (
                        <button
                          key={item.name}
                          type="button"
                          onClick={() => setSelectedMaterial(index)}
                          aria-pressed={selected}
                          className={`overflow-hidden rounded-2xl border text-left transition ${
                            selected
                              ? "border-[#ffc641] ring-2 ring-[#ffc641]/25"
                              : "border-white/10 hover:border-white/35"
                          }`}
                        >
                          <div
                            className="relative h-24 sm:h-28"
                            style={{
                              background: `linear-gradient(135deg, ${item.color}, ${item.secondaryColor})`,
                            }}
                          >
                            <div className="absolute inset-0 opacity-40">
                              <div className="absolute left-[20%] top-0 h-full w-px rotate-[25deg] bg-white/70" />
                              <div className="absolute left-[60%] top-0 h-full w-px -rotate-[35deg] bg-black/30" />
                              <div className="absolute left-0 top-[55%] h-px w-full rotate-[-8deg] bg-white/50" />
                            </div>

                            {selected && (
                              <span className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-[#ffc641] text-[#07111f]">
                                <Check className="h-4 w-4" />
                              </span>
                            )}
                          </div>

                          <div className="bg-black/50 p-3">
                            <p className="truncate text-sm font-semibold">
                              {item.name}
                            </p>
                            <p className="mt-1 truncate text-xs text-white/50">
                              {item.subtitle}
                            </p>
                            <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#ffc641]">
                              {selected ? "Selected" : "Preview finish"}
                              {!selected && <ArrowRight className="h-3 w-3" />}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>

                <div className="flex flex-wrap items-center justify-between gap-3 pb-3">
                  <span className="text-xs text-white/45">
                    {property.view_count !== undefined
                      ? `${property.view_count} property views`
                      : "Property material preview"}
                  </span>

                  <button
                    type="button"
                    onClick={() => navigate(-1)}
                    className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-3 text-sm font-semibold text-[#07111f] transition hover:bg-white/90"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Back to property
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
