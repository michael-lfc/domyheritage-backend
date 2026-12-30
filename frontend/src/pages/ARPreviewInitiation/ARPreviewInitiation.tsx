import { useCallback, useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import api from "../../services/api";

const GOLD = "#D4A017";

interface Property {
  id: string;
  property_title?: string;
  is_verified?: boolean;
  status?: string;
  availability_status?: string;
}

interface PropertyResponse {
  success?: boolean;
  data?: Property;
}

interface NavigationState {
  propertyId?: string;
}

export default function ARPreviewInitiation() {
  const navigate = useNavigate();
  const location = useLocation();
  const { id } = useParams<{ id: string }>();

  const navigationState = location.state as NavigationState | null;
  const propertyId = id || navigationState?.propertyId || "";

  const [property, setProperty] = useState<Property | null>(null);
  const [isLaunching, setIsLaunching] = useState(false);
  const [isLoading, setIsLoading] = useState(Boolean(propertyId));
  const [loadError, setLoadError] = useState(false);

  const handleBack = useCallback(() => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate("/properties");
    }
  }, [navigate]);

  useEffect(() => {
    let cancelled = false;

    const loadProperty = async () => {
      if (!propertyId) {
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      setLoadError(false);

      try {
        const response = await api<PropertyResponse>(
          `/property/${encodeURIComponent(propertyId)}`,
        );

        if (cancelled) {
          return;
        }

        setProperty(response?.data ?? null);
      } catch (error) {
        console.error("Failed to load AR preview property:", error);

        if (!cancelled) {
          setLoadError(true);
          setProperty(null);
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    void loadProperty();

    return () => {
      cancelled = true;
    };
  }, [propertyId]);

  const handleLaunch = useCallback(() => {
    setIsLaunching(true);

    window.setTimeout(() => {
      navigate("/ar-surface-placement", {
        state: {
          propertyId: propertyId || undefined,
          property,
        },
      });
    }, 350);
  }, [navigate, propertyId, property]);

  const propertyTitle =
    property?.property_title || "The Belgravia Suite";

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
            Choose a property before starting your augmented reality preview.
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


  return (
    <main className="relative min-h-screen w-full overflow-hidden bg-slate-950 font-sans text-white">
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-cover bg-center"
        style={{
          backgroundImage:
            "linear-gradient(180deg, rgba(5,12,20,.72) 0%, rgba(12,21,31,.16) 42%, rgba(2,7,12,.88) 100%), radial-gradient(circle at 50% 45%, rgba(255,255,255,.18), transparent 32%), linear-gradient(135deg, #64748b 0%, #cbd5e1 35%, #94a3b8 62%, #334155 100%)",
        }}
      />

      <div
        aria-hidden="true"
        className="absolute inset-0 opacity-70"
      >
        <div className="absolute bottom-0 left-1/2 h-[48%] w-[125%] -translate-x-1/2 origin-bottom rotate-[1deg] bg-[linear-gradient(to_right,rgba(255,255,255,.14)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,.1)_1px,transparent_1px)] bg-[size:56px_56px] [transform:perspective(700px)_rotateX(58deg)]" />
        <div className="absolute left-[12%] top-[25%] h-[32%] w-[24%] border border-white/15 bg-white/5" />
        <div className="absolute right-[10%] top-[22%] h-[38%] w-[26%] border border-white/10 bg-white/5" />
        <div className="absolute bottom-[22%] left-[15%] h-1 w-[70%] bg-white/10 blur-sm" />
      </div>

      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_15%,rgba(0,0,0,.12)_48%,rgba(0,0,0,.5)_100%)]"
      />

      <header className="relative z-20 flex w-full items-center justify-between px-5 pt-5 sm:px-8 sm:pt-7 lg:px-12">
        <button
          type="button"
          onClick={handleBack}
          aria-label="Go back"
          className="flex h-12 w-12 items-center justify-center rounded-full border border-white/20 bg-black/25 text-white shadow-lg backdrop-blur-xl transition hover:bg-black/40 focus:outline-none focus:ring-2 focus:ring-white/60 active:scale-95"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="h-6 w-6"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M19 12H5" />
            <path d="m12 19-7-7 7-7" />
          </svg>
        </button>

        <div className="rounded-full border border-white/20 bg-black/25 px-4 py-2.5 shadow-lg backdrop-blur-xl">
          <span className="text-xs font-semibold tracking-wide text-white sm:text-sm">
            {isLoading ? "Loading Property..." : propertyTitle}
          </span>
        </div>
      </header>

      <section className="relative z-10 flex min-h-[calc(100vh-180px)] flex-1 items-center justify-center px-5 pb-36 pt-12 sm:px-8 sm:pb-40">
        <div className="flex w-full max-w-xl flex-col items-center text-center">
          <div className="relative mb-7 h-48 w-48 sm:h-56 sm:w-56">
            <div className="absolute inset-0 animate-[spin_4s_linear_infinite] rounded-full border-[3px] border-[#ffc641]/40">
              <span
                className="absolute -top-1 left-1/2 h-4 w-4 -translate-x-1/2 rounded-full shadow-[0_0_18px_rgba(255,198,65,.95)]"
                style={{ backgroundColor: "#ffc641" }}
              />
            </div>

            <div className="absolute inset-4 rounded-full border border-white/15" />

            <div className="absolute inset-8 rounded-2xl border-2 border-white/50">
              <span className="absolute left-0 top-0 h-5 w-5 border-l-2 border-t-2 border-white" />
              <span className="absolute right-0 top-0 h-5 w-5 border-r-2 border-t-2 border-white" />
              <span className="absolute bottom-0 left-0 h-5 w-5 border-b-2 border-l-2 border-white" />
              <span className="absolute bottom-0 right-0 h-5 w-5 border-b-2 border-r-2 border-white" />
            </div>

            <div className="absolute inset-0 flex items-center justify-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-black/20 backdrop-blur-sm">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className="h-10 w-10 text-white"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z" />
                  <path d="m4.5 7.5 7.5 4 7.5-4" />
                  <path d="M12 21v-9.5" />
                  <path d="m8.5 5 7.5 4.5" />
                </svg>
              </div>
            </div>
          </div>

          <div className="max-w-md">
            <h1 className="text-2xl font-bold tracking-tight text-white drop-shadow-md sm:text-3xl">
              AR Preview Ready
            </h1>

            <p className="mt-2 text-sm leading-6 text-white/80 sm:text-base">
              Find a flat surface and move your phone slowly to scan the room.
            </p>

            {loadError && (
              <p className="mt-3 text-xs text-white/65">
                Property details could not be loaded. You can still continue to AR.
              </p>
            )}
          </div>
        </div>
      </section>

      <div className="absolute inset-x-0 bottom-0 z-20 px-5 pb-6 sm:px-8 sm:pb-8 lg:pb-10">
        <div className="mx-auto flex w-full max-w-xl flex-col items-center gap-4">
          <div className="inline-flex items-center gap-2 rounded-full border border-blue-200/20 bg-[#00366c]/85 px-3.5 py-2 shadow-lg backdrop-blur-xl">
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="h-4 w-4 text-[#ffc641]"
              fill="currentColor"
            >
              <path d="M12 2 4.5 5v5.7c0 4.7 3.2 9 7.5 11.3 4.3-2.3 7.5-6.6 7.5-11.3V5L12 2Zm-1.1 13.3-3.2-3.2 1.4-1.4 1.8 1.8 4.2-4.2 1.4 1.4-5.6 5.6Z" />
            </svg>

            <span className="text-xs font-medium text-white sm:text-sm">
              1:1 Scale Verification
            </span>
          </div>

          <button
            type="button"
            onClick={handleLaunch}
            disabled={isLaunching}
            className="flex h-14 w-full items-center justify-center gap-2 rounded-xl px-6 text-sm font-semibold text-white shadow-[0_8px_30px_rgba(212,160,23,.32)] transition-all duration-200 hover:brightness-95 focus:outline-none focus:ring-2 focus:ring-white/70 focus:ring-offset-2 focus:ring-offset-transparent active:scale-[.98] disabled:cursor-wait disabled:opacity-80 sm:text-base"
            style={{ backgroundColor: GOLD }}
          >
            {isLaunching ? (
              <>
                <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/35 border-t-white" />
                Preparing AR...
              </>
            ) : (
              <>
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className="h-5 w-5"
                  fill="currentColor"
                >
                  <path d="M8 5.14v13.72a1 1 0 0 0 1.54.84l10.18-6.86a1 1 0 0 0 0-1.68L9.54 4.3A1 1 0 0 0 8 5.14Z" />
                </svg>
                Launch AR Experience
              </>
            )}
          </button>
        </div>
      </div>
    </main>
  );
}
