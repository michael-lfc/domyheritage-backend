import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  CalendarCheck,
  CheckCircle2,
  Clock3,
  DoorOpen,
  HelpCircle,
  KeyRound,
  MapPin,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { api } from "../../services/api";

type ApiRecord = Record<string, any>;

interface Booking {
  id?: string;
  property_id?: string;
  propertyId?: string;
  property?: ApiRecord | null;
  check_in?: string;
  checkIn?: string;
  check_in_date?: string;
  checkInDate?: string;
  check_out?: string;
  checkOut?: string;
  check_out_date?: string;
  checkOutDate?: string;
  status?: string;
  [key: string]: any;
}

interface PropertyDetails {
  id?: string;
  property_title?: string;
  property_type?: string;
  property_category?: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  images?: any[];
  [key: string]: any;
}

interface UserProfile {
  first_name?: string;
  last_name?: string;
  avatar?: string | null;
  [key: string]: any;
}

interface VerificationStatus {
  kyc_status?: string;
  is_verified?: boolean;
  bvn_verified?: boolean;
  nin_verified?: boolean;
  [key: string]: any;
}

interface CheckInProperty {
  name: string;
  type: string;
  location: string;
  checkIn: string;
  checkOut: string;
  image: string;
}

const fallbackProperty: CheckInProperty = {
  name: "The Heritage Residence",
  type: "Premium serviced residence",
  location: "Victoria Island, Lagos, Nigeria",
  checkIn: "3:00 PM, Today",
  checkOut: "11:00 AM, Tomorrow",
  image:
    "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1600&q=85",
};

function unwrapData<T>(response: any): T {
  if (response?.data?.data !== undefined) {
    return response.data.data as T;
  }

  if (response?.data !== undefined) {
    return response.data as T;
  }

  return response as T;
}

function getFirstBooking(response: any): Booking | null {
  const data = unwrapData<any>(response);

  if (Array.isArray(data)) {
    return data[0] ?? null;
  }

  if (Array.isArray(data?.data)) {
    return data.data[0] ?? null;
  }

  if (Array.isArray(data?.bookings)) {
    return data.bookings[0] ?? null;
  }

  return data?.booking ?? null;
}

function getPropertyId(booking: Booking | null): string | null {
  if (!booking) {
    return null;
  }

  return (
    booking.property_id ||
    booking.propertyId ||
    booking.property?.id ||
    booking.property?.property_id ||
    null
  );
}

function getDateValue(
  booking: Booking | null,
  keys: string[],
): string | null {
  if (!booking) {
    return null;
  }

  for (const key of keys) {
    const value = booking[key];

    if (value) {
      return String(value);
    }
  }

  return null;
}

function formatDateTime(value: string | null, fallback: string): string {
  if (!value) {
    return fallback;
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleString("en-NG", {
    hour: "numeric",
    minute: "2-digit",
    month: "short",
    day: "numeric",
  });
}

function getPropertyImage(property: PropertyDetails | null): string {
  if (!property?.images || !Array.isArray(property.images)) {
    return fallbackProperty.image;
  }

  const firstImage = property.images[0];

  if (typeof firstImage === "string") {
    return firstImage;
  }

  if (firstImage && typeof firstImage === "object") {
    return (
      firstImage.url ||
      firstImage.image_url ||
      firstImage.image ||
      firstImage.src ||
      fallbackProperty.image
    );
  }

  return fallbackProperty.image;
}

export default function CheckInInitiation() {
  const navigate = useNavigate();

  const [started, setStarted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [booking, setBooking] = useState<Booking | null>(null);
  const [propertyDetails, setPropertyDetails] =
    useState<PropertyDetails | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [verification, setVerification] =
    useState<VerificationStatus | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;

    const loadCheckInData = async () => {
      setLoading(true);
      setError("");

      try {
        const [bookingsResponse, userResponse, verificationResponse] =
          await Promise.all([
            api("/booking/my-bookings"),
            api("/user/fetch-user"),
            api("/verification/my-status"),
          ]);

        if (!mounted) {
          return;
        }

        const currentBooking = getFirstBooking(bookingsResponse);
        const currentUser = unwrapData<UserProfile>(userResponse);
        const currentVerification =
          unwrapData<VerificationStatus>(verificationResponse);

        setBooking(currentBooking);
        setUser(currentUser);
        setVerification(currentVerification);

        const propertyId = getPropertyId(currentBooking);

        if (propertyId) {
          try {
            const propertyResponse = await api(
              `/property/${encodeURIComponent(propertyId)}`,
            );

            if (!mounted) {
              return;
            }

            setPropertyDetails(
              unwrapData<PropertyDetails>(propertyResponse),
            );
          } catch {
            if (mounted) {
              setPropertyDetails(null);
            }
          }
        }
      } catch (requestError: any) {
        if (!mounted) {
          return;
        }

        setError(
          requestError?.message ||
            "Unable to load your booking information. Please try again.",
        );
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    void loadCheckInData();

    return () => {
      mounted = false;
    };
  }, []);

  const property = useMemo<CheckInProperty>(() => {
    const addressParts = [
      propertyDetails?.address,
      propertyDetails?.city,
      propertyDetails?.state,
      propertyDetails?.country,
    ].filter(Boolean);

    const location =
      addressParts.length > 0
        ? addressParts.join(", ")
        : fallbackProperty.location;

    const checkIn = getDateValue(booking, [
      "check_in",
      "checkIn",
      "check_in_date",
      "checkInDate",
    ]);

    const checkOut = getDateValue(booking, [
      "check_out",
      "checkOut",
      "check_out_date",
      "checkOutDate",
    ]);

    return {
      name:
        propertyDetails?.property_title ||
        booking?.property?.property_title ||
        fallbackProperty.name,
      type:
        propertyDetails?.property_type ||
        booking?.property?.property_type ||
        fallbackProperty.type,
      location,
      checkIn: formatDateTime(checkIn, fallbackProperty.checkIn),
      checkOut: formatDateTime(checkOut, fallbackProperty.checkOut),
      image: getPropertyImage(propertyDetails),
    };
  }, [booking, propertyDetails]);

  const userInitials = useMemo(() => {
    const first = user?.first_name?.trim()?.[0] || "";
    const last = user?.last_name?.trim()?.[0] || "";

    return `${first}${last}`.toUpperCase() || "DP";
  }, [user]);

  const isVerified =
    verification?.is_verified === true ||
    String(verification?.kyc_status || "").toLowerCase() === "verified";

  const handleStartCheckIn = () => {
    setStarted(true);
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-24 text-slate-900">
      {/* Desktop header */}
      <header className="sticky top-0 z-50 hidden h-16 border-b border-slate-200 bg-white/95 px-6 shadow-sm backdrop-blur md:block lg:px-12">
        <div className="mx-auto flex h-full max-w-7xl items-center justify-between">
          <Link
            to="/"
            className="flex items-center gap-3 font-semibold text-[#00366c]"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#00366c] text-white">
              <KeyRound size={18} />
            </div>
            <span className="text-lg">DomyHeritage</span>
          </Link>

          <nav className="flex items-center gap-8 text-sm font-semibold">
            <Link
              to="/"
              className="text-slate-500 transition hover:text-[#00366c]"
            >
              Home
            </Link>

            <Link
              to="/book-stay"
              className="relative text-[#00366c]"
            >
              Bookings
              <span className="absolute -bottom-2 left-0 h-0.5 w-full rounded-full bg-[#00366c]" />
            </Link>

            <Link
              to="/smart-living"
              className="text-slate-500 transition hover:text-[#00366c]"
            >
              Keys
            </Link>

            <Link
              to="/help"
              className="text-slate-500 transition hover:text-[#00366c]"
            >
              Support
            </Link>
          </nav>

          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Help"
              onClick={() => navigate("/help")}
              className="rounded-full p-2 text-slate-500 transition hover:bg-slate-100 hover:text-[#00366c]"
            >
              <HelpCircle size={20} />
            </button>

            <div className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-[#0b4d91] text-xs font-bold text-white">
              {user?.avatar ? (
                <img
                  src={user.avatar}
                  alt="Profile"
                  className="h-full w-full object-cover"
                />
              ) : (
                userInitials
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Mobile header */}
      <header className="sticky top-0 z-50 flex h-16 items-center border-b border-slate-200 bg-white px-5 shadow-sm md:hidden">
        <Link
          to="/book-stay"
          aria-label="Back to bookings"
          className="mr-3 rounded-full p-2 text-slate-600 transition hover:bg-slate-100"
        >
          <ArrowLeft size={20} />
        </Link>

        <div className="flex items-center gap-2 font-semibold text-[#00366c]">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#00366c] text-white">
            <KeyRound size={16} />
          </div>
          <span>DomyHeritage</span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl px-5 py-8 sm:px-6 md:px-8 md:py-12 lg:px-12">
        <div className="mx-auto max-w-3xl">
          {/* Page heading */}
          <div className="mb-7 text-center md:text-left">
            <div className="mb-3 hidden items-center gap-2 text-sm font-medium text-slate-500 md:flex">
              <Link
                to="/book-stay"
                className="transition hover:text-[#00366c]"
              >
                Bookings
              </Link>
              <span>/</span>
              <span className="text-slate-700">Check-in</span>
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Ready for your stay?
            </h1>

            <p className="mt-2 text-sm leading-6 text-slate-500 sm:text-base">
              Complete your check-in to prepare for a smooth arrival and
              access your digital key.
            </p>
          </div>

          {/* Loading / API error */}
          {loading && (
            <div className="mb-6 rounded-xl border border-blue-100 bg-blue-50 p-4 text-center text-sm font-medium text-[#00366c]">
              Preparing your check-in details...
            </div>
          )}

          {error && (
            <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-center text-sm text-amber-800">
              {error}
            </div>
          )}

          {/* Main card */}
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            {/* Property image */}
            <div className="relative h-56 w-full sm:h-72 md:h-80">
              <img
                src={property.image}
                alt={`${property.name} interior`}
                className="h-full w-full object-cover"
              />

              <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/60 to-transparent" />

              <div className="absolute left-4 top-4 sm:left-5 sm:top-5">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/50 bg-white/90 px-3 py-1.5 text-xs font-semibold text-[#00366c] shadow-sm backdrop-blur">
                  <ShieldCheck size={15} />
                  Premium booking
                </span>
              </div>

              <div className="absolute bottom-4 left-4 text-white sm:bottom-5 sm:left-5">
                <p className="text-xs font-medium uppercase tracking-wider text-white/80">
                  Your stay
                </p>

                <p className="mt-1 text-lg font-bold sm:text-xl">
                  {property.name}
                </p>
              </div>
            </div>

            <div className="p-5 sm:p-7 md:p-9">
              {/* Property information */}
              <div className="border-b border-slate-200 pb-6">
                <h2 className="text-xl font-bold text-[#00366c] sm:text-2xl">
                  {property.name}
                </h2>

                <div className="mt-3 flex items-start gap-2 text-sm leading-6 text-slate-500">
                  <MapPin
                    size={19}
                    className="mt-0.5 shrink-0 text-[#00366c]"
                  />

                  <div>
                    <p>{property.location}</p>
                    <p className="text-xs text-slate-400">
                      {property.type}
                    </p>
                  </div>
                </div>
              </div>

              {/* Arrival details */}
              <div className="grid grid-cols-1 gap-4 py-6 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div className="flex items-center gap-4">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#00366c]/10 text-[#00366c]">
                      <CalendarCheck size={21} />
                    </div>

                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Check-in
                      </p>

                      <p className="mt-1 text-sm font-semibold text-slate-800">
                        {property.checkIn}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div className="flex items-center gap-4">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#00366c]/10 text-[#00366c]">
                      <Clock3 size={21} />
                    </div>

                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Check-out
                      </p>

                      <p className="mt-1 text-sm font-semibold text-slate-800">
                        {property.checkOut}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Preparation notice */}
              <div className="mb-6 rounded-xl border border-blue-100 bg-blue-50 p-4">
                <div className="flex items-start gap-3">
                  <UserCheck
                    size={20}
                    className="mt-0.5 shrink-0 text-[#00366c]"
                  />

                  <div>
                    <p className="text-sm font-semibold text-[#00366c]">
                      Have your ID ready
                    </p>

                    <p className="mt-1 text-xs leading-5 text-slate-600">
                      Check-in takes about 2 minutes. You will verify your
                      identity before your digital key is activated.
                    </p>

                    {verification && (
                      <p className="mt-2 text-xs font-medium text-[#00366c]">
                        Verification status:{" "}
                        {isVerified
                          ? "Verified"
                          : verification.kyc_status || "Pending"}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* CTA */}
              <button
                type="button"
                onClick={handleStartCheckIn}
                disabled={loading || !booking}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#00366c] px-5 py-4 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-[#0b4d91] hover:shadow-lg focus:outline-none focus:ring-4 focus:ring-[#00366c]/20 active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0 disabled:hover:shadow-sm"
              >
                {started ? (
                  <>
                    <CheckCircle2 size={20} />
                    Check-in started
                  </>
                ) : (
                  <>
                    <DoorOpen size={20} />
                    Start check-in
                  </>
                )}
              </button>

              {started && (
                <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-center">
                  <p className="text-sm font-semibold text-emerald-800">
                    You're ready to continue.
                  </p>

                  <p className="mt-1 text-xs text-emerald-700">
                    Identity verification will be the next step in your
                    check-in process.
                  </p>
                </div>
              )}

              <p className="mt-4 text-center text-xs leading-5 text-slate-400">
                Your identity information is handled securely and used only
                for the check-in process.
              </p>
            </div>
          </section>

          {/* Support */}
          <div className="mt-6 flex flex-col items-center justify-center gap-2 text-center text-xs text-slate-500 sm:flex-row">
            <span>Need help with your arrival?</span>

            <Link
              to="/help"
              className="font-semibold text-[#00366c] hover:underline"
            >
              Contact support
            </Link>
          </div>
        </div>
      </main>

      {/* Mobile bottom navigation */}
    </div>
  );
}
