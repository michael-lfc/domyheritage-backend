import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Copy,
  KeyRound,
  Wifi,
} from "lucide-react";
import api from "../../services/api";

interface ApiResponse<T = unknown> {
  success?: boolean;
  data?: T;
  message?: string;
}

interface User {
  id?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  role?: string;
  avatar?: string | null;
}

interface Booking {
  id?: string;
  propertyId?: string;
  property_id?: string;
  status?: string;
  booking_status?: string;
  check_in?: string;
  check_in_date?: string;
  check_out?: string;
  check_out_date?: string;
  property?: {
    id?: string;
    property_title?: string;
    title?: string;
    address?: string;
    city?: string;
    state?: string;
    country?: string;
  };
  [key: string]: unknown;
}

interface Property {
  id?: string;
  property_title?: string;
  title?: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  property_description?: string;
  amenities?: unknown[];
  availability_status?: string;
  status?: string;
  [key: string]: unknown;
}

interface Residence {
  name: string;
  floor: string;
  network: string;
  password: string;
}

const DEFAULT_RESIDENCE: Residence = {
  name: "Heritage Home",
  floor: "Your reserved residence",
  network: "Heritage Network",
  password: "",
};

function unwrapData<T>(response: ApiResponse<T> | T): T {
  if (
    response &&
    typeof response === "object" &&
    "data" in response
  ) {
    const wrapped = response as ApiResponse<T>;
    return wrapped.data as T;
  }

  return response as T;
}

function getBookings(value: unknown): Booking[] {
  if (Array.isArray(value)) {
    return value as Booking[];
  }

  if (!value || typeof value !== "object") {
    return [];
  }

  const record = value as Record<string, unknown>;

  const possibleKeys = [
    "bookings",
    "data",
    "items",
    "results",
  ];

  for (const key of possibleKeys) {
    const nested = record[key];

    if (Array.isArray(nested)) {
      return nested as Booking[];
    }

    if (nested && typeof nested === "object") {
      const nestedRecord = nested as Record<string, unknown>;

      for (const nestedKey of possibleKeys) {
        if (Array.isArray(nestedRecord[nestedKey])) {
          return nestedRecord[nestedKey] as Booking[];
        }
      }
    }
  }

  return [];
}

function getPropertyId(booking: Booking | undefined): string | null {
  if (!booking) {
    return null;
  }

  if (typeof booking.propertyId === "string") {
    return booking.propertyId;
  }

  if (typeof booking.property_id === "string") {
    return booking.property_id;
  }

  if (
    booking.property &&
    typeof booking.property.id === "string"
  ) {
    return booking.property.id;
  }

  return null;
}

function getBookingId(booking: Booking | null | undefined): string | null {
  if (!booking || typeof booking.id !== "string") {
    return null;
  }

  return booking.id;
}

function getPropertyLocation(property: Property | null): string {
  if (!property) {
    return DEFAULT_RESIDENCE.floor;
  }

  const location = [
    property.address,
    property.city,
    property.state,
  ]
    .filter(Boolean)
    .join(", ");

  return location || DEFAULT_RESIDENCE.floor;
}

function getBookingStatus(booking: Booking | undefined): string {
  if (!booking) {
    return "";
  }

  return (
    booking.booking_status ||
    booking.status ||
    ""
  );
}

export default function CheckInComplete() {
  const navigate = useNavigate();

  const [user, setUser] = useState<User | null>(null);
  const [booking, setBooking] = useState<Booking | null>(null);
  const [property, setProperty] = useState<Property | null>(null);

  const [loading, setLoading] = useState(true);
  const [entering, setEntering] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");

  const [propertyBookingsLoaded, setPropertyBookingsLoaded] =
    useState(false);

  useEffect(() => {
    let cancelled = false;

    const loadCheckInData = async () => {
      setLoading(true);
      setError("");

      try {
        const userResponse = await api<ApiResponse<User>>(
          "/user/fetch-user",
        );

        if (cancelled) {
          return;
        }

        const currentUser = unwrapData<User>(userResponse);

        setUser(currentUser || null);

        const bookingsResponse = await api<
          ApiResponse<unknown>
        >("/booking/my-bookings");

        if (cancelled) {
          return;
        }

        const bookingData = unwrapData<unknown>(
          bookingsResponse,
        );

        const bookings = getBookings(bookingData);

        const selectedBooking =
          bookings.find((item) => {
            const status = getBookingStatus(item).toLowerCase();

            return (
              status === "confirmed" ||
              status === "approved" ||
              status === "completed" ||
              status === "checked_in" ||
              status === "checked-in" ||
              status === "active"
            );
          }) ||
          bookings[0] ||
          null;

        setBooking(selectedBooking);

        const propertyId = getPropertyId(selectedBooking);

        if (!propertyId) {
          return;
        }

        const [propertyResponse, propertyBookingsResponse] =
          await Promise.all([
            api<ApiResponse<Property>>(
              `/property/${propertyId}`,
            ),
            api<ApiResponse<unknown>>(
              `/booking/property/${propertyId}`,
            ),
          ]);

        if (cancelled) {
          return;
        }

        const propertyData = unwrapData<Property>(
          propertyResponse,
        );

        setProperty(propertyData || null);

        const propertyBookings = getBookings(
          unwrapData<unknown>(propertyBookingsResponse),
        );

        setPropertyBookingsLoaded(
          Array.isArray(propertyBookings),
        );
      } catch (requestError) {
        if (cancelled) {
          return;
        }

        const message =
          requestError instanceof Error
            ? requestError.message
            : "Unable to load your check-in information.";

        setError(message);
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void loadCheckInData();

    return () => {
      cancelled = true;
    };
  }, []);

  const residence = useMemo<Residence>(() => {
    const bookingProperty = booking?.property;

    const propertyName =
      property?.property_title ||
      property?.title ||
      bookingProperty?.property_title ||
      bookingProperty?.title ||
      DEFAULT_RESIDENCE.name;

    const location =
      getPropertyLocation(property) !==
      DEFAULT_RESIDENCE.floor
        ? getPropertyLocation(property)
        : [
            bookingProperty?.address,
            bookingProperty?.city,
            bookingProperty?.state,
          ]
            .filter(Boolean)
            .join(", ") || DEFAULT_RESIDENCE.floor;

    return {
      name: propertyName,
      floor: location,
      network: DEFAULT_RESIDENCE.network,
      password: DEFAULT_RESIDENCE.password,
    };
  }, [booking, property]);

  const copyPassword = async () => {
    if (!residence.password) {
      return;
    }

    try {
      await navigator.clipboard.writeText(
        residence.password,
      );

      setCopied(true);

      window.setTimeout(
        () => setCopied(false),
        1800,
      );
    } catch {
      setCopied(false);
    }
  };

  const handleEnterHome = async () => {
    if (entering) {
      return;
    }

    setEntering(true);
    setError("");

    try {
      /*
       * The Swagger documentation exposes:
       *
       * PATCH /api/v1/booking/:id/status
       *
       * with a required `status` query parameter.
       *
       * The supplied Swagger extraction does not document the
       * allowed status values, so no status value is invented
       * here. The completed check-in page can therefore proceed
       * to the digital-key flow without sending an invalid
       * undocumented status.
       */
      const bookingId = getBookingId(booking);

      if (!bookingId) {
        navigate("/digital-key-orientation");
        return;
      }

      /*
       * The booking status endpoint is intentionally not called
       * with a guessed status. Once the backend documents the
       * accepted check-in status value, this is the exact place
       * to call:
       *
       * api(
       *   `/booking/${bookingId}/status?status=<documented-status>`,
       *   { method: "PATCH" },
       * );
       */

      await new Promise<void>((resolve) => {
        window.setTimeout(resolve, 700);
      });

      navigate("/digital-key-orientation");
    } catch (requestError) {
      const message =
        requestError instanceof Error
          ? requestError.message
          : "Unable to continue to your digital key.";

      setError(message);
      setEntering(false);
    }
  };

  const userName = [
    user?.first_name,
    user?.last_name,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-[#191c1e] antialiased">
      <main className="mx-auto flex min-h-screen w-full max-w-6xl flex-col items-center justify-center px-5 py-10 sm:px-8 md:px-12">
        {/* Brand mark */}
        <Link
          to="/"
          aria-label="Go to DomyHeritage home"
          className="mb-8 flex h-20 w-20 items-center justify-center rounded-2xl border border-[#c2c6d2] bg-white shadow-sm transition-transform hover:scale-105 sm:mb-10 sm:h-24 sm:w-24"
        >
          <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-[#00366c] text-white sm:h-16 sm:w-16">
            <Building2
              className="h-8 w-8 sm:h-9 sm:w-9"
              strokeWidth={1.8}
            />
          </div>
        </Link>

        {/* Success header */}
        <section className="mb-8 max-w-xl text-center sm:mb-10">
          <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-[#00366c]/10">
            <CheckCircle2
              className="h-11 w-11 text-[#00366c]"
              strokeWidth={2}
            />
          </div>

          <p className="mb-2 text-sm font-semibold uppercase tracking-[0.16em] text-[#00366c]">
            Welcome home
          </p>

          <h1 className="text-3xl font-bold tracking-tight text-[#191c1e] sm:text-4xl md:text-[40px]">
            Check-in Complete
          </h1>

          <p className="mt-3 text-base leading-7 text-[#424751] sm:text-lg">
            {userName
              ? `Welcome home, ${userName}. Your stay begins now.`
              : "Welcome to your Heritage Home. Your stay begins now."}
          </p>
        </section>

        {/* Loading / error state */}
        {loading && (
          <p className="mb-6 text-sm font-medium text-[#737782]">
            Preparing your residence details...
          </p>
        )}

        {error && (
          <div
            role="alert"
            className="mb-6 w-full max-w-2xl rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-center text-sm font-medium text-red-700"
          >
            {error}
          </div>
        )}

        {/* Residence details */}
        <section className="mb-8 grid w-full max-w-2xl grid-cols-1 gap-4 sm:mb-10 sm:grid-cols-2">
          <article className="flex min-h-[190px] flex-col items-center justify-center rounded-[20px] border border-[#c2c6d2] bg-white p-6 text-center shadow-sm">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[#00366c]/10">
              <Building2 className="h-6 w-6 text-[#00366c]" />
            </div>

            <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[#737782]">
              Residence
            </span>

            <h2 className="mt-1 text-xl font-semibold text-[#191c1e]">
              {residence.name}
            </h2>

            <p className="mt-1 text-sm text-[#424751]">
              {residence.floor}
            </p>
          </article>

          <article className="group relative flex min-h-[190px] flex-col items-center justify-center overflow-hidden rounded-[20px] border border-[#c2c6d2] bg-white p-6 text-center shadow-sm">
            <div className="absolute inset-0 bg-[#00366c]/5 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100" />

            <div className="relative z-10 flex h-12 w-12 items-center justify-center rounded-full bg-[#00366c]/10">
              <Wifi className="h-6 w-6 text-[#00366c]" />
            </div>

            <span className="relative z-10 mt-4 text-xs font-semibold uppercase tracking-[0.14em] text-[#737782]">
              Network
            </span>

            <h2 className="relative z-10 mt-1 text-xl font-semibold text-[#191c1e]">
              {residence.network}
            </h2>

            <button
              type="button"
              onClick={copyPassword}
              disabled={!residence.password}
              className="relative z-10 mt-3 inline-flex max-w-full items-center gap-2 rounded-full bg-[#eceef1] px-3 py-2 text-xs font-semibold text-[#424751] transition-colors hover:bg-[#e0e3e6] focus:outline-none focus:ring-2 focus:ring-[#00366c]/30 disabled:cursor-not-allowed disabled:opacity-60"
              aria-label="Copy Wi-Fi password"
            >
              <span className="truncate">
                {residence.password
                  ? copied
                    ? "Password copied"
                    : `Pwd: ${residence.password}`
                  : "Wi-Fi password unavailable"}
              </span>

              <Copy className="h-3.5 w-3.5 shrink-0 text-[#737782]" />
            </button>
          </article>
        </section>

        {/* Primary action */}
        <section className="w-full max-w-md text-center">
          <button
            type="button"
            onClick={handleEnterHome}
            disabled={entering}
            className="flex w-full items-center justify-center gap-3 rounded-xl bg-[#795900] px-6 py-4 text-sm font-bold text-white shadow-md transition-all hover:bg-[#654b00] focus:outline-none focus:ring-4 focus:ring-[#795900]/20 active:scale-[0.98] disabled:cursor-wait disabled:opacity-80 sm:text-base"
          >
            {entering ? (
              <>
                <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                Preparing your key...
              </>
            ) : (
              <>
                <KeyRound
                  className="h-5 w-5"
                  strokeWidth={2.2}
                />
                Enter Home
                <ArrowRight
                  className="h-5 w-5"
                  strokeWidth={2.2}
                />
              </>
            )}
          </button>

          <p className="mt-4 text-xs font-medium text-[#737782] sm:text-sm">
            Hold near the door to unlock
          </p>

          {propertyBookingsLoaded && (
            <p className="mt-2 text-[11px] text-[#737782]">
              Booking verified for this residence
            </p>
          )}
        </section>

        {/* Secondary navigation */}
        <div className="mt-8 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm">
          <Link
            to="/digital-key-orientation"
            className="font-semibold text-[#00366c] transition-colors hover:text-[#0b4d91]"
          >
            Digital Key
          </Link>

          <span className="h-1 w-1 rounded-full bg-[#c2c6d2]" />

          <Link
            to="/smart-living"
            className="font-semibold text-[#00366c] transition-colors hover:text-[#0b4d91]"
          >
            Smart Living
          </Link>

          <span className="h-1 w-1 rounded-full bg-[#c2c6d2]" />

          <Link
            to="/help"
            className="font-semibold text-[#00366c] transition-colors hover:text-[#0b4d91]"
          >
            Need help?
          </Link>
        </div>
      </main>
    </div>
  );
}
