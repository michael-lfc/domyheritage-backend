import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  AccountBalance,
  CalendarMonth,
  CheckCircle,
  CreditCard,
  History,
  InfoOutlined,
  Lock,
  Payments,
} from "@mui/icons-material";
import { api } from "../../services/api";

interface BookedDate {
  check_in: string;
  check_out: string;
}

interface AvailabilityData {
  property_id: string;
  price_per_night: string | number;
  booked_dates: BookedDate[];
}

interface AvailabilityResponse {
  success?: boolean;
  message?: string;
  data?: AvailabilityData;
}

interface BookingResponse {
  success?: boolean;
  message?: string;
  data?: {
    message?: string;
    booking?: {
      id?: string;
      status?: string;
    };
  };
}

interface PaymentInitializationResponse {
  message?: string;
  authorization_url?: string;
  access_code?: string;
  reference?: string;
}

interface PaymentVerificationResponse {
  message?: string;
  status?: string;
  reference?: string;
  amount?: string;
}

interface Transaction {
  id: string;
  reference: string;
  amount: string;
  currency: string;
  status: string;
  type: string;
  created_at: string;
  property?: {
    property_title?: string;
  };
}

interface TransactionHistoryResponse {
  data: Transaction[];
  meta?: {
    total: number;
    page: number;
    limit: number;
    total_pages: number;
  };
}

type PaymentMethod = "bank" | "card";

const formatCurrency = (
  amount: number | string,
  currency = "NGN",
) => {
  try {
    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
    }).format(Number(amount) || 0);
  } catch {
    return `${currency} ${(Number(amount) || 0).toLocaleString()}`;
  }
};

function localDateString(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function countNights(checkIn: string, checkOut: string): number {
  if (!checkIn || !checkOut) return 0;

  const start = new Date(`${checkIn}T00:00:00Z`).getTime();
  const end = new Date(`${checkOut}T00:00:00Z`).getTime();

  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
    return 0;
  }

  return Math.round((end - start) / 86_400_000);
}

function datesOverlap(
  checkIn: string,
  checkOut: string,
  booked: BookedDate,
): boolean {
  // Check-out is exclusive: a guest may check in on another
  // booking's check-out date.
  return checkIn < booked.check_out && checkOut > booked.check_in;
}

export default function RentPayment() {
  const location = useLocation();
  const navigate = useNavigate();

  const query = useMemo(
    () => new URLSearchParams(location.search),
    [location.search],
  );

  const routeState = location.state as {
    propertyId?: string;
    propertyTitle?: string;
    property?: {
      id?: string;
      property_title?: string;
    };
  } | null;

  const propertyId =
    query.get("property_id") ||
    query.get("propertyId") ||
    routeState?.propertyId ||
    routeState?.property?.id ||
    "";

  const propertyTitle =
    query.get("title") ||
    routeState?.propertyTitle ||
    routeState?.property?.property_title ||
    "Selected property";

  const [availability, setAvailability] =
    useState<AvailabilityData | null>(null);
  const [isLoadingAvailability, setIsLoadingAvailability] =
    useState(true);
  const [availabilityError, setAvailabilityError] = useState("");

  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [guests, setGuests] = useState("1");
  const [notes, setNotes] = useState("");

  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethod>("card");
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [isLoadingTransactions, setIsLoadingTransactions] =
    useState(true);

  const [isProcessing, setIsProcessing] = useState(false);
  const [isSuccessful, setIsSuccessful] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [paymentReference, setPaymentReference] = useState("");

  const currency = "NGN";
  const today = localDateString();
  const nights = countNights(checkIn, checkOut);
  const pricePerNight = Number(availability?.price_per_night || 0);
  const totalAmount = nights * pricePerNight;

  const bookedDates = availability?.booked_dates || [];

  const selectedDatesConflict =
    Boolean(checkIn && checkOut) &&
    bookedDates.some((booked) =>
      datesOverlap(checkIn, checkOut, booked),
    );

  const dateError = useMemo(() => {
    if (!checkIn || !checkOut) {
      return "Select your check-in and check-out dates.";
    }

    if (checkIn < today) {
      return "Check-in cannot be in the past.";
    }

    if (checkOut <= checkIn) {
      return "Check-out must be after check-in.";
    }

    if (selectedDatesConflict) {
      return "These dates overlap an existing booking. Choose another date range.";
    }

    if (nights < 1) {
      return "Select a valid stay duration.";
    }

    if (!Number.isFinite(pricePerNight) || pricePerNight <= 0) {
      return "A valid nightly rate is not available for this property.";
    }

    return "";
  }, [
    checkIn,
    checkOut,
    today,
    selectedDatesConflict,
    nights,
    pricePerNight,
  ]);

  /*
   * GET /booking/available-dates/:propertyId
   * The API supplies the nightly rate and existing booked date ranges.
   */
  useEffect(() => {
    let active = true;

    async function loadAvailability() {
      if (!propertyId) {
        setAvailabilityError(
          "Property ID is missing. Return to the property page and select Rent again.",
        );
        setIsLoadingAvailability(false);
        return;
      }

      setIsLoadingAvailability(true);
      setAvailabilityError("");

      try {
        const response = await api<AvailabilityResponse>(
          `/booking/available-dates/${encodeURIComponent(propertyId)}`,
        );

        if (!active) return;

        const data = response?.data;

        if (!data || !data.property_id) {
          throw new Error(
            response?.message ||
              "The booking availability response is incomplete.",
          );
        }

        if (data.property_id !== propertyId) {
          throw new Error(
            "The returned availability does not match the selected property.",
          );
        }

        const nightlyRate = Number(data.price_per_night);

        if (!Number.isFinite(nightlyRate) || nightlyRate <= 0) {
          throw new Error(
            "The property does not currently have a valid nightly rental rate.",
          );
        }

        setAvailability({
          ...data,
          booked_dates: Array.isArray(data.booked_dates)
            ? data.booked_dates
            : [],
        });
      } catch (error) {
        if (active) {
          setAvailability(null);
          setAvailabilityError(
            error instanceof Error
              ? error.message
              : "Unable to retrieve rental availability.",
          );
        }
      } finally {
        if (active) setIsLoadingAvailability(false);
      }
    }

    void loadAvailability();

    return () => {
      active = false;
    };
  }, [propertyId]);

  /*
   * GET /transaction/my-history
   */
  useEffect(() => {
    let active = true;

    async function loadTransactions() {
      try {
        const response = await api<TransactionHistoryResponse>(
          "/transaction/my-history?page=1&limit=10&order=desc",
        );

        if (active) {
          setTransactions(
            Array.isArray(response?.data) ? response.data : [],
          );
        }
      } catch (error) {
        console.error("Unable to load transaction history:", error);
      } finally {
        if (active) setIsLoadingTransactions(false);
      }
    }

    void loadTransactions();

    return () => {
      active = false;
    };
  }, []);

  /*
   * Verify Paystack's callback reference.
   */
  useEffect(() => {
    const reference =
      query.get("reference") || query.get("trxref");

    if (!reference) return;

    let active = true;

    async function verifyPayment() {
      setIsProcessing(true);
      const verifiedReference =
          typeof reference === "string" ? reference : "";

        if (!verifiedReference.trim()) {
          throw new Error("Payment reference is missing.");
        }

        setPaymentReference(verifiedReference);
      setErrorMessage("");

      try {
        const response = await api<PaymentVerificationResponse>(
          `/payment/verify/${encodeURIComponent(verifiedReference)}`,
        );

        if (!active) return;

        if (
          response.status === "in_escrow" ||
          response.status === "completed"
        ) {
          setIsSuccessful(true);
        } else {
          setErrorMessage(
            `Payment has not been confirmed as successful. Current status: ${response.status || "unknown"}.`,
          );
        }
      } catch (error) {
        if (active) {
          setErrorMessage(
            error instanceof Error
              ? error.message
              : "Unable to verify the payment.",
          );
        }
      } finally {
        if (active) setIsProcessing(false);
      }
    }

    void verifyPayment();

    return () => {
      active = false;
    };
  }, [query]);

  const handleSubmit = async (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();

    if (isProcessing || isSuccessful) return;

    setErrorMessage("");

    if (!propertyId) {
      setErrorMessage("Property ID is missing.");
      return;
    }

    if (isLoadingAvailability || !availability) {
      setErrorMessage(
        "Wait for the property's rental availability to load before continuing.",
      );
      return;
    }

    if (dateError) {
      setErrorMessage(dateError);
      return;
    }

    const guestCount = Number(guests);

    if (!Number.isInteger(guestCount) || guestCount < 1) {
      setErrorMessage("Enter a valid number of guests.");
      return;
    }

    if (paymentMethod !== "card" && paymentMethod !== "bank") {
      setErrorMessage("Select a supported payment method.");
      return;
    }

    setIsProcessing(true);

    try {
      /*
       * Recheck availability immediately before creating the booking.
       * This reduces the chance of using stale availability, but only
       * the backend can guarantee that dates are reserved atomically.
       */
      const latest = await api<AvailabilityResponse>(
        `/booking/available-dates/${encodeURIComponent(propertyId)}`,
      );

      const latestData = latest?.data;

      if (
        !latestData ||
        latestData.property_id !== propertyId ||
        !Number.isFinite(Number(latestData.price_per_night)) ||
        Number(latestData.price_per_night) <= 0
      ) {
        throw new Error(
          "Unable to confirm the latest rental availability and price.",
        );
      }

      const latestBookedDates = Array.isArray(latestData.booked_dates)
        ? latestData.booked_dates
        : [];

      if (
        latestBookedDates.some((booked) =>
          datesOverlap(checkIn, checkOut, booked),
        )
      ) {
        setAvailability({
          ...latestData,
          booked_dates: latestBookedDates,
        });

        throw new Error(
          "These dates are no longer available. Please choose another stay.",
        );
      }

      const currentNights = countNights(checkIn, checkOut);
      const currentNightlyRate = Number(latestData.price_per_night);
      const currentTotal = currentNights * currentNightlyRate;

      if (
        currentNights < 1 ||
        !Number.isFinite(currentTotal) ||
        currentTotal <= 0
      ) {
        throw new Error("The rental total could not be calculated.");
      }

      /*
       * POST /booking/create
       * Payload follows the existing HomeTour3D integration.
       */
      const bookingResponse = await api<BookingResponse>(
        "/booking/create",
        {
          method: "POST",
          body: JSON.stringify({
            property_id: propertyId,
            check_in: checkIn,
            check_out: checkOut,
            guests: guestCount,
            notes: notes.trim() || undefined,
          }),
        },
      );

      if (bookingResponse?.success === false) {
        throw new Error(
          bookingResponse.message || "The booking request was rejected.",
        );
      }

      /*
       * Initialize payment for rent, not property_purchase.
       * The server must validate/recalculate the charge independently.
       */
      const callback = new URL(
        "/rent-payment",
        window.location.origin,
      );

      callback.searchParams.set("property_id", propertyId);
      callback.searchParams.set("type", "rent");
      callback.searchParams.set("title", propertyTitle);
      callback.searchParams.set("check_in", checkIn);
      callback.searchParams.set("check_out", checkOut);
      callback.searchParams.set("guests", String(guestCount));

      const payment = await api<PaymentInitializationResponse>(
        "/payment/initialize-payment",
        {
          method: "POST",
          body: JSON.stringify({
            amount: currentTotal,
            type: "rent",
            property_id: propertyId,
            currency,
            callback_url: callback.toString(),
          }),
        },
      );

      if (!payment?.authorization_url) {
        throw new Error(
          payment?.message ||
            "The payment provider did not return a checkout URL.",
        );
      }

      if (payment.reference) {
        setPaymentReference(payment.reference);
      }

      window.location.href = payment.authorization_url;
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Unable to process the rental booking and payment.",
      );
      setIsProcessing(false);
    }
  };

  const paymentDisabled =
    isProcessing ||
    isSuccessful ||
    isLoadingAvailability ||
    !availability ||
    Boolean(dateError);

  return (
    <main className="min-h-screen bg-[#f7f9fc] text-[#191c1e]">
      <div className="mx-auto w-full max-w-[1280px] px-5 py-6 md:px-8 md:py-10 lg:px-12">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-8">
          <div className="space-y-6">
            <section>
              <button
                type="button"
                onClick={() => navigate(-1)}
                className="mb-4 text-sm font-semibold text-[#00366c] hover:underline"
              >
                ← Back to property
              </button>

              <h1 className="text-2xl font-bold text-[#00366c] md:text-[32px]">
                Rental Booking & Payment
              </h1>

              <p className="mt-2 text-sm leading-6 text-[#424751] md:text-base">
                Select your stay dates and confirm the rental amount
                before proceeding to secure payment.
              </p>
            </section>

            {errorMessage && (
              <section
                role="alert"
                className="rounded-xl border border-[#ba1a1a] bg-[#fff1f1] p-4 text-sm text-[#ba1a1a]"
              >
                {errorMessage}
              </section>
            )}

            {isSuccessful && (
              <section className="flex items-start gap-3 rounded-xl border border-green-300 bg-green-50 p-4 text-green-800">
                <CheckCircle />
                <div>
                  <p className="font-semibold">
                    Payment verified successfully.
                  </p>
                  {paymentReference && (
                    <p className="mt-1 text-xs">
                      Reference: {paymentReference}
                    </p>
                  )}
                  <p className="mt-2 text-sm">
                    Keep your payment reference for your records.
                  </p>
                </div>
              </section>
            )}

            <section className="rounded-[20px] border border-[#c2c6d2] bg-white p-5 shadow-sm md:p-6">
              <div className="mb-5">
                <span className="inline-flex rounded-full bg-[#ffc641] px-3 py-1 text-xs font-semibold text-[#715300]">
                  Rent
                </span>
                <h2 className="mt-3 text-xl font-semibold text-[#00366c] md:text-2xl">
                  {propertyTitle}
                </h2>
                <p className="mt-2 text-sm text-slate-500">
                  Property ID: {propertyId || "Not provided"}
                </p>
              </div>

              {isLoadingAvailability ? (
                <p className="text-sm text-slate-500">
                  Loading booking availability and nightly rate...
                </p>
              ) : availabilityError ? (
                <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                  {availabilityError}
                </div>
              ) : availability ? (
                <>
                  <div className="mb-5 rounded-xl bg-[#f7f9fc] p-4">
                    <p className="text-sm text-slate-600">
                      Nightly rental rate
                    </p>
                    <p className="mt-1 text-2xl font-bold text-[#00366c]">
                      {formatCurrency(pricePerNight, currency)}
                      <span className="ml-1 text-sm font-medium text-slate-500">
                        / night
                      </span>
                    </p>
                    <p className="mt-2 text-xs text-slate-500">
                      Rate retrieved from the booking availability API.
                    </p>
                  </div>

                  <form
                    onSubmit={handleSubmit}
                    className="space-y-5"
                  >
                    <div className="grid gap-4 sm:grid-cols-2">
                      <label className="block">
                        <span className="mb-2 block text-sm font-semibold text-[#00366c]">
                          <CalendarMonth
                            sx={{
                              fontSize: 18,
                              verticalAlign: "middle",
                              marginRight: "6px",
                            }}
                          />
                          Check-in
                        </span>
                        <input
                          type="date"
                          value={checkIn}
                          min={today}
                          onChange={(event) =>
                            setCheckIn(event.target.value)
                          }
                          required
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm outline-none focus:border-[#00366c] focus:ring-2 focus:ring-[#00366c]/10"
                        />
                      </label>

                      <label className="block">
                        <span className="mb-2 block text-sm font-semibold text-[#00366c]">
                          <CalendarMonth
                            sx={{
                              fontSize: 18,
                              verticalAlign: "middle",
                              marginRight: "6px",
                            }}
                          />
                          Check-out
                        </span>
                        <input
                          type="date"
                          value={checkOut}
                          min={checkIn || today}
                          onChange={(event) =>
                            setCheckOut(event.target.value)
                          }
                          required
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm outline-none focus:border-[#00366c] focus:ring-2 focus:ring-[#00366c]/10"
                        />
                      </label>
                    </div>

                    <label className="block">
                      <span className="mb-2 block text-sm font-semibold text-[#00366c]">
                        Number of guests
                      </span>
                      <input
                        type="number"
                        min="1"
                        max="100"
                        step="1"
                        value={guests}
                        onChange={(event) =>
                          setGuests(event.target.value)
                        }
                        required
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm outline-none focus:border-[#00366c] focus:ring-2 focus:ring-[#00366c]/10"
                      />
                    </label>

                    <label className="block">
                      <span className="mb-2 block text-sm font-semibold text-[#00366c]">
                        Booking notes (optional)
                      </span>
                      <textarea
                        value={notes}
                        onChange={(event) =>
                          setNotes(event.target.value)
                        }
                        rows={3}
                        maxLength={1000}
                        placeholder="Add any relevant information for your host."
                        className="w-full resize-y rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm outline-none focus:border-[#00366c] focus:ring-2 focus:ring-[#00366c]/10"
                      />
                    </label>

                    {dateError && (
                      <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
                        {dateError}
                      </p>
                    )}

                    {bookedDates.length > 0 && (
                      <div className="rounded-xl border border-slate-200 p-4">
                        <h3 className="text-sm font-semibold text-[#00366c]">
                          Existing booked dates
                        </h3>
                        <ul className="mt-2 space-y-2 text-sm text-slate-600">
                          {bookedDates.map((booked, index) => (
                            <li
                              key={`${booked.check_in}-${booked.check_out}-${index}`}
                            >
                              {booked.check_in} to {booked.check_out}
                            </li>
                          ))}
                        </ul>
                        <p className="mt-2 text-xs text-slate-500">
                          Check-out dates are treated as exclusive.
                          Availability is checked again before booking.
                        </p>
                      </div>
                    )}

                    <div className="border-t border-slate-200 pt-4">
                      <div className="flex items-center justify-between gap-4 text-sm">
                        <span className="text-slate-600">
                          Duration
                        </span>
                        <span className="font-semibold text-[#00366c]">
                          {nights} {nights === 1 ? "night" : "nights"}
                        </span>
                      </div>

                      <div className="mt-3 flex items-center justify-between gap-4 text-sm">
                        <span className="text-slate-600">
                          Nightly rate
                        </span>
                        <span className="font-semibold">
                          {formatCurrency(pricePerNight, currency)}
                        </span>
                      </div>

                      <div className="mt-4 flex items-center justify-between gap-4 border-t border-slate-200 pt-4">
                        <span className="font-semibold text-[#00366c]">
                          Total rental amount
                        </span>
                        <span className="text-xl font-bold text-[#00366c]">
                          {formatCurrency(totalAmount, currency)}
                        </span>
                      </div>
                    </div>

                    <div>
                      <h3 className="mb-3 text-sm font-semibold text-[#00366c]">
                        Payment method
                      </h3>

                      <div className="grid gap-3 sm:grid-cols-2">
                        <label
                          className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 ${
                            paymentMethod === "card"
                              ? "border-[#00366c] bg-blue-50"
                              : "border-slate-200 bg-white"
                          }`}
                        >
                          <input
                            type="radio"
                            name="rent-payment-method"
                            value="card"
                            checked={paymentMethod === "card"}
                            onChange={() => setPaymentMethod("card")}
                          />
                          <CreditCard className="text-[#00366c]" />
                          <span>
                            <span className="block text-sm font-semibold">
                              Card
                            </span>
                            <span className="block text-xs text-slate-500">
                              Pay securely through Paystack
                            </span>
                          </span>
                        </label>

                        <label
                          className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 ${
                            paymentMethod === "bank"
                              ? "border-[#00366c] bg-blue-50"
                              : "border-slate-200 bg-white"
                          }`}
                        >
                          <input
                            type="radio"
                            name="rent-payment-method"
                            value="bank"
                            checked={paymentMethod === "bank"}
                            onChange={() => setPaymentMethod("bank")}
                          />
                          <AccountBalance className="text-[#00366c]" />
                          <span>
                            <span className="block text-sm font-semibold">
                              Bank transfer
                            </span>
                            <span className="block text-xs text-slate-500">
                              Available payment options depend on Paystack
                            </span>
                          </span>
                        </label>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={paymentDisabled}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#00366c] px-4 py-4 text-sm font-semibold text-white shadow-lg transition hover:bg-[#0b4d91] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {isProcessing ? (
                        <>
                          <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                          Processing booking...
                        </>
                      ) : isSuccessful ? (
                        <>
                          <CheckCircle />
                          Payment verified
                        </>
                      ) : (
                        <>
                          <Payments />
                          Continue to payment
                        </>
                      )}
                    </button>

                    <p className="flex items-start justify-center gap-1 text-center text-xs leading-5 text-slate-500">
                      <Lock sx={{ fontSize: 15, marginTop: "2px" }} />
                      Your rental booking and payment will be processed
                      through the platform.
                    </p>
                  </form>
                </>
              ) : null}
            </section>

            <section className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-4">
              <InfoOutlined className="text-[#00366c]" />
              <p className="text-sm leading-6 text-slate-600">
                The rental amount is calculated from the booking API's
                nightly rate and your selected dates. It is not the
                property's full sale price.
              </p>
            </section>

            <section>
              <button
                type="button"
                className="inline-flex items-center gap-2 text-sm font-semibold text-[#00366c] hover:underline"
                onClick={() => navigate("/transactions")}
              >
                <History />
                View full payment history
              </button>

              {isLoadingTransactions ? (
                <p className="mt-3 text-xs text-slate-500">
                  Loading transaction history...
                </p>
              ) : transactions.length > 0 ? (
                <div className="mt-4 rounded-xl border border-slate-200 bg-white p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Recent transaction
                  </p>
                  <div className="mt-3 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#00366c]">
                        {transactions[0].property?.property_title ||
                          transactions[0].type}
                      </p>
                      <p className="mt-1 truncate text-xs text-slate-500">
                        {transactions[0].reference}
                      </p>
                    </div>
                    <span className="shrink-0 text-sm font-bold">
                      {formatCurrency(
                        transactions[0].amount,
                        transactions[0].currency,
                      )}
                    </span>
                  </div>
                </div>
              ) : (
                <p className="mt-3 text-xs text-slate-500">
                  No recent transactions found.
                </p>
              )}
            </section>
          </div>
        </div>
      </div>
    </main>
  );
}
