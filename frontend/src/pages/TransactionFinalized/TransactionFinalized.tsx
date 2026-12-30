import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../../services/api";

type MaterialIconProps = {
  name: string;
  className?: string;
  filled?: boolean;
};

function MaterialIcon({
  name,
  className = "",
  filled = false,
}: MaterialIconProps) {
  return (
    <span
      className={`material-symbols-outlined ${className}`}
      style={
        filled
          ? {
              fontVariationSettings:
                "'FILL' 1, 'wght' 500, 'GRAD' 0, 'opsz' 24",
            }
          : undefined
      }
      aria-hidden="true"
    >
      {name}
    </span>
  );
}

type TransactionProperty = {
  id?: string;
  property_title?: string;
  city?: string;
  state?: string;
  price?: string;
  images?: Array<{
    id?: string;
    url?: string;
    is_primary?: boolean;
  }>;
};

type TransactionEscrow = {
  id?: string;
  transaction_id?: string;
  status?: string;
  released_at?: string | null;
  created_at?: string;
};

type TransactionUser = {
  id?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
};

type Transaction = {
  id?: string;
  reference?: string;
  amount?: string;
  currency?: string;
  status?: string;
  type?: string;
  user_id?: string;
  property_id?: string;
  created_at?: string;
  updated_at?: string;
  property?: TransactionProperty;
  escrow?: TransactionEscrow;
  user?: TransactionUser;
};

type TransactionResponse = {
  id?: string;
  reference?: string;
  amount?: string;
  currency?: string;
  status?: string;
  type?: string;
  user_id?: string;
  property_id?: string;
  created_at?: string;
  updated_at?: string;
  property?: TransactionProperty;
  escrow?: TransactionEscrow;
  user?: TransactionUser;
};

type EscrowResponse = {
  success?: boolean;
  data?: {
    id?: string;
    transaction_id?: string;
    status?: string;
    released_at?: string | null;
    created_at?: string;
    transaction?: Transaction;
  };
};

type DocumentItem = {
  id?: string;
  user_id?: string;
  property_id?: string;
  document_name?: string;
  document_type?: string;
  document_url?: string;
  qr_code?: string;
  is_verified?: boolean;
  created_at?: string;
  property?: {
    id?: string;
    property_title?: string;
    city?: string;
    state?: string;
  };
};

type DocumentsResponse = {
  success?: boolean;
  data?: {
    data?: DocumentItem[];
    total?: number;
  };
};

type UserResponse = {
  success?: boolean;
  data?: {
    id?: string;
    first_name?: string;
    last_name?: string;
    email?: string;
    role?: string;
    status?: string;
    is_verified?: boolean;
    kyc_status?: string;
    avatar?: string | null;
    phone?: string;
    date_of_birth?: string;
    gender?: string;
    nationality?: string;
    state_of_origin?: string;
    address?: string;
    city?: string;
    state?: string;
    country?: string;
    bio?: string;
    agency_name?: string;
    agency_address?: string;
    years_experience?: number;
    license_number?: string;
    created_at?: string;
    updated_at?: string;
  };
};

type NotificationItem = {
  id?: string;
  title?: string;
  message?: string;
  type?: string;
  is_read?: boolean;
  created_at?: string;
  updated_at?: string;
};

function unwrapTransaction(response: TransactionResponse): Transaction {
  const possibleData = response as TransactionResponse & {
    success?: boolean;
    data?: TransactionResponse | { data?: TransactionResponse };
  };

  if (
    possibleData.data &&
    typeof possibleData.data === "object" &&
    "data" in possibleData.data &&
    possibleData.data.data
  ) {
    return possibleData.data.data;
  }

  if (
    possibleData.data &&
    typeof possibleData.data === "object" &&
    "id" in possibleData.data
  ) {
    return possibleData.data as Transaction;
  }

  return response;
}

function formatDate(value?: string) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function formatAmount(amount?: string, currency = "NGN") {
  if (!amount) return "—";

  const numericAmount = Number(amount);

  if (!Number.isFinite(numericAmount)) {
    return `${currency} ${amount}`;
  }

  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(numericAmount);
}

function humanize(value?: string) {
  if (!value) return "—";

  return value
    .replace(/_/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function getErrorMessage(error: unknown) {
  if (error instanceof Error) {
    return error.message;
  }

  return "Unable to load transaction information.";
}

export default function TransactionFinalized() {
  const { id } = useParams<{ id: string }>();

  const [menuOpen, setMenuOpen] = useState(false);
  const [receiptDownloaded, setReceiptDownloaded] = useState(false);
  const [transaction, setTransaction] = useState<Transaction | null>(null);
  const [escrow, setEscrow] = useState<TransactionEscrow | null>(null);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [user, setUser] = useState<UserResponse["data"] | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fontId = "domyheritage-material-symbols";

    if (!document.getElementById(fontId)) {
      const link = document.createElement("link");
      link.id = fontId;
      link.rel = "stylesheet";
      link.href =
        "https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:FILL,wght@0,500;1,500&display=swap";
      document.head.appendChild(link);
    }

    document.title = "Transaction Finalized - DomyHeritage";
  }, []);

  useEffect(() => {
    let cancelled = false;

    const loadPageData = async () => {
      if (!id) {
        setError("Transaction ID is missing.");
        setLoading(false);
        return;
      }

      setLoading(true);
      setError("");

      try {
        const [
          transactionResponse,
          escrowResponse,
          documentsResponse,
          userResponse,
          notificationsResponse,
        ] = await Promise.all([
          api<TransactionResponse>(`/transaction/${id}`),
          api<EscrowResponse>(`/escrow/${id}`),
          api<DocumentsResponse>("/document-vault/my-documents"),
          api<UserResponse>("/user/fetch-user"),
          api<NotificationItem[]>("/notification/my-notifications"),
        ]);

        if (cancelled) return;

        const loadedTransaction = unwrapTransaction(transactionResponse);

        setTransaction(loadedTransaction);

        setEscrow(
          escrowResponse?.data
            ? {
                id: escrowResponse.data.id,
                transaction_id: escrowResponse.data.transaction_id,
                status: escrowResponse.data.status,
                released_at: escrowResponse.data.released_at,
                created_at: escrowResponse.data.created_at,
              }
            : loadedTransaction.escrow ?? null,
        );

        setDocuments(documentsResponse?.data?.data ?? []);
        setUser(userResponse?.data ?? null);
        setNotifications(
          Array.isArray(notificationsResponse)
            ? notificationsResponse
            : [],
        );
      } catch (requestError) {
        if (cancelled) return;
        setError(getErrorMessage(requestError));
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void loadPageData();

    return () => {
      cancelled = true;
    };
  }, [id]);

  const handleDownloadReceipt = () => {
    const transactionId =
      transaction?.reference || transaction?.id || id || "unknown";

    const transactionStatus =
      transaction?.status || "finalized";

    const transactionDate = formatDate(
      transaction?.updated_at || transaction?.created_at,
    );

    const propertyTitle =
      transaction?.property?.property_title || "Property transaction";

    const vaultStatus =
      escrow?.status === "released"
        ? "Released"
        : escrow?.status
          ? `Escrow ${humanize(escrow.status)}`
          : "Secured & Encrypted";

    const receipt = [
      "DOMYHERITAGE",
      "Transaction Receipt",
      "",
      `Transaction Status: ${humanize(transactionStatus).toUpperCase()}`,
      `Transaction ID: ${transactionId}`,
      `Date & Time: ${transactionDate}`,
      `Amount: ${formatAmount(
        transaction?.amount,
        transaction?.currency || "NGN",
      )}`,
      `Property: ${propertyTitle}`,
      `Vault Status: ${vaultStatus}`,
      "",
      "Funds have been successfully disbursed and the Digital Title has been transferred to the vault.",
    ].join("\n");

    const blob = new Blob([receipt], {
      type: "text/plain;charset=utf-8",
    });

    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");

    anchor.href = url;
    anchor.download = `domyheritage-transaction-${transactionId}.txt`;

    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();

    URL.revokeObjectURL(url);

    setReceiptDownloaded(true);

    window.setTimeout(() => {
      setReceiptDownloaded(false);
    }, 2500);
  };

  const handleNotificationsClick = () => {
    setMenuOpen(false);
  };

  const transactionId =
    transaction?.reference || transaction?.id || id || "—";

  const transactionDate = formatDate(
    transaction?.updated_at || transaction?.created_at,
  );

  const propertyTitle =
    transaction?.property?.property_title ||
    "The Heights Executive Suite";

  const vaultStatus =
    escrow?.status === "released"
      ? "Secured & Released"
      : escrow?.status
        ? `Escrow ${humanize(escrow.status)}`
        : "Secured & Encrypted";

  const isFinalized =
    transaction?.status === "completed" ||
    transaction?.status === "finalized" ||
    transaction?.status === "successful" ||
    transaction?.status === "paid" ||
    transaction?.status === "released";

    const digitalTitleDocument =
      documents.find(
        (document) =>
          document.is_verified &&
          (document.document_type === "title_deed" ||
            document.document_name?.toLowerCase().includes("title")),
      ) || documents.find((document) => document.is_verified);

  const notificationCount = notifications.filter(
    (notification) => !notification.is_read,
  ).length;

  return (
    <div className="min-h-screen bg-[#f7f9fc] font-sans text-[#191c1e]">
      <header className="sticky top-0 z-50 flex h-16 w-full items-center justify-between border-b border-[#c2c6d2] bg-[#f7f9fc]/90 px-5 py-2 backdrop-blur-md sm:px-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            className="rounded-full p-2 text-[#00366c] transition hover:bg-[#e6e8eb] active:opacity-80"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
          >
            <MaterialIcon
              name={menuOpen ? "close" : "menu"}
              className="text-[24px]"
            />
          </button>

          <Link
            to="/dashboard"
            className="text-lg font-bold tracking-tight text-[#00366c] sm:text-xl"
          >
            DomyHeritage
          </Link>
        </div>

        <Link
          to="/notifications"
          onClick={handleNotificationsClick}
          className="relative rounded-full p-2 text-[#424751] transition hover:bg-[#e6e8eb] active:opacity-80"
          aria-label={
            notificationCount > 0
              ? `${notificationCount} unread notifications`
              : "Notifications"
          }
        >
          <MaterialIcon name="notifications" className="text-[23px]" />

          {notificationCount > 0 && (
            <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#d4a017] px-1 text-[9px] font-bold text-white">
              {notificationCount > 9 ? "9+" : notificationCount}
            </span>
          )}
        </Link>
      </header>

      {menuOpen && (
        <div className="fixed left-0 right-0 top-16 z-40 border-b border-[#c2c6d2] bg-white p-4 shadow-lg">
          <nav className="mx-auto flex max-w-xl flex-col gap-1">
            <Link
              to="/dashboard"
              onClick={() => setMenuOpen(false)}
              className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold text-[#424751] transition hover:bg-[#f2f4f7] hover:text-[#00366c]"
            >
              <MaterialIcon name="dashboard" className="text-[21px]" />
              Dashboard
            </Link>

            <Link
              to="/wallet"
              onClick={() => setMenuOpen(false)}
              className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold text-[#424751] transition hover:bg-[#f2f4f7] hover:text-[#00366c]"
            >
              <MaterialIcon
                name="account_balance_wallet"
                className="text-[21px]"
              />
              Wallet
            </Link>

            <Link
              to="/transactions"
              onClick={() => setMenuOpen(false)}
              className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold text-[#424751] transition hover:bg-[#f2f4f7] hover:text-[#00366c]"
            >
              <MaterialIcon name="receipt_long" className="text-[21px]" />
              Transactions
            </Link>

            <Link
              to="/notifications"
              onClick={() => setMenuOpen(false)}
              className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold text-[#424751] transition hover:bg-[#f2f4f7] hover:text-[#00366c]"
            >
              <MaterialIcon name="notifications" className="text-[21px]" />
              Notifications
              {notificationCount > 0 && (
                <span className="ml-auto rounded-full bg-[#d4a017] px-2 py-0.5 text-[10px] font-bold text-white">
                  {notificationCount > 9 ? "9+" : notificationCount}
                </span>
              )}
            </Link>

            <Link
              to="/profile"
              onClick={() => setMenuOpen(false)}
              className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold text-[#424751] transition hover:bg-[#f2f4f7] hover:text-[#00366c]"
            >
              <MaterialIcon name="person" className="text-[21px]" />
              Profile
            </Link>
          </nav>
        </div>
      )}

      <main className="relative flex min-h-[calc(100vh-4rem)] items-center justify-center overflow-hidden px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute left-[8%] top-[15%] h-48 w-48 rounded-full bg-[#d5e3ff]/35 blur-3xl" />
          <div className="absolute bottom-[8%] right-[10%] h-64 w-64 rounded-full bg-[#ffdfa0]/25 blur-3xl" />
        </div>

        <div className="relative z-10 w-full max-w-[540px]">
          <section className="success-glow flex w-full flex-col items-center rounded-[20px] border border-[#c2c6d2] bg-white p-6 text-center shadow-xl sm:p-8 md:p-10">
            {loading ? (
              <div className="flex min-h-[420px] w-full flex-col items-center justify-center">
                <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-[#00366c]/5">
                  <MaterialIcon
                    name="sync"
                    className="animate-spin text-[46px] text-[#00366c]"
                  />
                </div>

                <h1 className="text-2xl font-bold text-[#00366c]">
                  Loading Transaction
                </h1>

                <p className="mt-2 text-sm text-[#424751]">
                  Preparing your finalized transaction details.
                </p>
              </div>
            ) : error ? (
              <div className="flex min-h-[420px] w-full flex-col items-center justify-center">
                <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-red-50">
                  <MaterialIcon
                    name="error"
                    className="text-[50px] text-red-600"
                    filled
                  />
                </div>

                <h1 className="text-2xl font-bold text-[#00366c]">
                  Transaction Unavailable
                </h1>

                <p className="mt-2 max-w-md text-sm leading-6 text-[#424751]">
                  {error}
                </p>

                <div className="mt-7 flex w-full flex-col gap-3">
                  <button
                    type="button"
                    onClick={() => window.location.reload()}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#00366c] px-5 py-3.5 text-sm font-semibold text-white transition-all hover:opacity-90 active:scale-[0.98]"
                  >
                    <MaterialIcon name="refresh" className="text-[21px]" />
                    Try Again
                  </button>

                  <Link
                    to="/transactions"
                    className="flex w-full items-center justify-center gap-2 rounded-xl border-[1.5px] border-[#00366c] px-5 py-3.5 text-sm font-semibold text-[#00366c] transition-all hover:bg-[#00366c]/5 active:scale-[0.98]"
                  >
                    <MaterialIcon name="receipt_long" className="text-[21px]" />
                    View Transactions
                  </Link>
                </div>
              </div>
            ) : (
              <>
                <div className="relative mb-6 sm:mb-7">
                  <div className="flex h-20 w-20 items-center justify-center rounded-full bg-[#ffc641]/20 shadow-[0_0_50px_rgba(212,160,23,0.15)] sm:h-24 sm:w-24">
                    <MaterialIcon
                      name={isFinalized ? "check_circle" : "verified"}
                      className="text-[54px] leading-none text-[#d4a017] sm:text-[64px]"
                      filled
                    />
                  </div>
                </div>

                <div className="mb-7 space-y-2 sm:mb-8">
                  <h1 className="text-[28px] font-bold leading-9 tracking-tight text-[#00366c] sm:text-[32px] sm:leading-10">
                    Transaction Finalized
                  </h1>

                  <p className="px-1 text-sm leading-6 text-[#424751] sm:px-4 sm:text-base">
                    Funds have been successfully disbursed and the Digital
                    Title has been transferred to the vault.
                  </p>
                </div>

                <div className="mb-7 grid w-full grid-cols-1 gap-3 sm:mb-8 sm:grid-cols-2 sm:gap-4">
                  <div className="rounded-xl border border-[#c2c6d2] bg-[#f2f4f7] p-4 text-left">
                    <span className="mb-1 block text-[11px] font-medium leading-4 text-[#424751]">
                      Transaction ID
                    </span>

                    <span className="block break-all text-sm font-semibold leading-6 text-[#00366c] sm:text-base">
                      {transactionId}
                    </span>
                  </div>

                  <div className="rounded-xl border border-[#c2c6d2] bg-[#f2f4f7] p-4 text-left">
                    <span className="mb-1 block text-[11px] font-medium leading-4 text-[#424751]">
                      Date &amp; Time
                    </span>

                    <span className="block text-sm font-semibold leading-6 text-[#00366c] sm:text-base">
                      {transactionDate}
                    </span>
                  </div>

                  <div className="rounded-xl border border-[#c2c6d2] bg-[#f2f4f7] p-4 text-left">
                    <span className="mb-1 block text-[11px] font-medium leading-4 text-[#424751]">
                      Transaction Amount
                    </span>

                    <span className="block text-sm font-semibold leading-6 text-[#00366c] sm:text-base">
                      {formatAmount(
                        transaction?.amount,
                        transaction?.currency || "NGN",
                      )}
                    </span>
                  </div>

                  <div className="rounded-xl border border-[#c2c6d2] bg-[#f2f4f7] p-4 text-left">
                    <span className="mb-1 block text-[11px] font-medium leading-4 text-[#424751]">
                      Transaction Type
                    </span>

                    <span className="block text-sm font-semibold leading-6 text-[#00366c] sm:text-base">
                      {humanize(transaction?.type)}
                    </span>
                  </div>

                  <div className="col-span-1 flex items-center gap-3 rounded-xl border border-[#c2c6d2] bg-[#f2f4f7] p-4 text-left sm:col-span-2 sm:gap-4">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#00366c]/5 sm:h-12 sm:w-12">
                      <MaterialIcon
                        name="verified_user"
                        className="text-[23px] text-[#00366c] sm:text-[25px]"
                      />
                    </div>

                    <div className="min-w-0">
                      <span className="mb-1 block text-[11px] font-medium leading-4 text-[#424751]">
                        Vault Status
                      </span>

                      <span className="block text-sm font-semibold leading-6 text-[#00366c] sm:text-base">
                        {vaultStatus}
                      </span>
                    </div>

                    <MaterialIcon
                      name="lock"
                      className="ml-auto shrink-0 text-[20px] text-[#d4a017]"
                      filled
                    />
                  </div>
                </div>

                <div className="mb-7 w-full rounded-xl border border-[#c2c6d2] bg-[#f2f4f7] p-4 text-left">
                  <span className="mb-1 block text-[11px] font-medium leading-4 text-[#424751]">
                    Property
                  </span>

                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#00366c]/5">
                      <MaterialIcon
                        name="apartment"
                        className="text-[23px] text-[#00366c]"
                      />
                    </div>

                    <div className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-[#00366c] sm:text-base">
                        {propertyTitle}
                      </span>

                      <span className="mt-0.5 block text-xs text-[#424751]">
                        {transaction?.property?.city || "—"}
                        {transaction?.property?.state
                          ? `, ${transaction.property.state}`
                          : ""}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex w-full flex-col gap-3">
                  <Link
                    to={
                      digitalTitleDocument?.document_url ||
                      "/digital-wallet-assets"
                    }
                    target={
                      digitalTitleDocument?.document_url
                        ? "_blank"
                        : undefined
                    }
                    rel={
                      digitalTitleDocument?.document_url
                        ? "noreferrer"
                        : undefined
                    }
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#d4a017] px-5 py-3.5 text-sm font-semibold text-white shadow-md transition-all hover:opacity-90 active:scale-[0.98] sm:py-4"
                  >
                    <MaterialIcon name="visibility" className="text-[21px]" />
                    View Digital Title
                  </Link>

                  <button
                    type="button"
                    onClick={handleDownloadReceipt}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border-[1.5px] border-[#00366c] bg-transparent px-5 py-3.5 text-sm font-semibold text-[#00366c] transition-all hover:bg-[#00366c]/5 active:scale-[0.98] sm:py-4"
                  >
                    <MaterialIcon
                      name={receiptDownloaded ? "check" : "download"}
                      className="text-[21px]"
                      filled={receiptDownloaded}
                    />
                    {receiptDownloaded
                      ? "Receipt Downloaded"
                      : "Download Receipt"}
                  </button>
                </div>

                <Link
                  to="/dashboard"
                  className="mt-6 flex items-center gap-1 text-xs font-medium text-[#424751] transition-colors hover:text-[#00366c] sm:mt-7 sm:text-sm"
                >
                  Back to Dashboard
                  <MaterialIcon
                    name="arrow_forward"
                    className="text-[17px]"
                  />
                </Link>

                {user && (
                  <div className="mt-6 text-[10px] text-[#6b7078]">
                    {user.first_name} {user.last_name}
                  </div>
                )}
              </>
            )}
          </section>
        </div>

        <div className="absolute bottom-8 right-8 hidden h-48 w-72 rotate-3 overflow-hidden rounded-[20px] border border-white/70 bg-gradient-to-br from-[#00366c] via-[#0b4d91] to-[#303643] shadow-2xl transition-transform duration-500 hover:rotate-0 xl:block">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(255,255,255,0.18),transparent_30%),linear-gradient(135deg,transparent_35%,rgba(212,160,23,0.22)_100%)]" />

          <div className="absolute right-6 top-5 flex h-12 w-12 items-center justify-center rounded-xl border border-white/20 bg-white/10 backdrop-blur-sm">
            <MaterialIcon
              name="apartment"
              className="text-[27px] text-[#ffdfa0]"
            />
          </div>

          <div className="absolute bottom-4 left-4 z-10 text-left text-white">
            <p className="text-[11px] font-medium opacity-80">
              Portfolio Asset
            </p>

            <p className="mt-1 text-sm font-bold">
              {propertyTitle}
            </p>

            <div className="mt-2 flex items-center gap-1 text-[10px] text-[#ffdfa0]">
              <MaterialIcon name="verified" className="text-[14px]" filled />
              Digital Title Secured
            </div>
          </div>
        </div>
      </main>

      <style>{`
        @keyframes transaction-subtle-bounce {
          0%, 100% {
            transform: translateY(0);
          }
          50% {
            transform: translateY(-8px);
          }
        }

        .success-glow {
          box-shadow: 0 0 50px rgba(212, 160, 23, 0.15);
        }

        .success-glow > div:first-child {
          animation: transaction-subtle-bounce 3s ease-in-out infinite;
        }

        @media (prefers-reduced-motion: reduce) {
          .success-glow > div:first-child {
            animation: none;
          }
        }
      `}</style>
    </div>
  );
}
