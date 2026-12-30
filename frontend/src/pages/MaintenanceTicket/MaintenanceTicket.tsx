import { useEffect, useRef, useState } from "react";
import type { FormEvent, ChangeEvent } from "react";
import {
  ArrowBack,
  AttachFile,
  Build,
  Call,
  CheckCircle,
  MoreVert,
  Send,
  Star,
  StarHalf,
} from "@mui/icons-material";
import { useNavigate, useParams } from "react-router-dom";
import api from "../../services/api";

type SupportTicket = {
  id: string;
  email: string;
  issue_title: string;
  issue_description: string;
  user_id: string;
  status: string;
  created_at: string;
  updated_at: string;
};

type SupportResponse = {
  data: SupportTicket[];
  meta?: {
    total: number;
    page: number;
    limit: number;
    total_pages: number;
  };
};

type Message = {
  id: number;
  text: string;
  time: string;
  outgoing: boolean;
};

const technician = {
  name: "Marcus Sterling",
  role: "Senior HVAC Specialist",
  rating: "4.8",
  reviews: 142,
};

const initialMessages: Message[] = [
  {
    id: 1,
    text: "Hi Marcus, will you need access to the utility closet in the hallway or just the main HVAC unit?",
    time: "09:20 AM",
    outgoing: true,
  },
  {
    id: 2,
    text: "Just the main unit in the laundry area. I'll bring the new filters with me. See you then!",
    time: "09:45 AM",
    outgoing: false,
  },
];

function formatDate(dateString?: string) {
  if (!dateString) return "—";

  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

function formatTime(dateString?: string) {
  if (!dateString) return "—";

  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("en-US", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function getStatusLabel(status?: string) {
  if (!status) return "Open";

  return status
    .replace(/_/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function getStatusClasses(status?: string) {
  switch (status?.toLowerCase()) {
    case "resolved":
      return "bg-[#d7f5df] text-[#176b35]";

    case "closed":
      return "bg-[#e6e8eb] text-[#424751]";

    case "in_progress":
    case "in progress":
      return "bg-[#d5e3ff] text-[#00366c]";

    case "open":
    default:
      return "bg-[#ffc641] text-[#715300]";
  }
}

export default function MaintenanceTicket() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();

  const [ticket, setTicket] = useState<SupportTicket | null>(null);
  const [messages, setMessages] = useState<Message[]>(initialMessages);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let mounted = true;

    const fetchTicket = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await api<SupportResponse>(
          "/support/my-support",
        );

        if (!mounted) return;

        const tickets = Array.isArray(response?.data)
          ? response.data
          : [];

        /*
         * The API only exposes GET /support/my-support for the
         * logged-in user's tickets. There is no ticket-detail
         * endpoint, so we find the requested ticket from that list.
         */
        const selectedTicket = id
          ? tickets.find((item) => item.id === id)
          : tickets[0];

        if (!selectedTicket) {
          setTicket(null);
          setError("Maintenance ticket could not be found.");
          return;
        }

        setTicket(selectedTicket);
      } catch (requestError) {
        if (!mounted) return;

        const message =
          requestError instanceof Error
            ? requestError.message
            : "Unable to load your maintenance ticket.";

        setError(message);
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    fetchTicket();

    return () => {
      mounted = false;
    };
  }, [id]);

  const handleSendMessage = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const trimmedMessage = message.trim();

    if (!trimmedMessage) return;

    /*
     * No messaging endpoint was provided by the backend.
     * Keep the existing UI behavior locally rather than
     * making an unsupported/fake API request.
     */
    setMessages((current) => [
      ...current,
      {
        id: Date.now(),
        text: trimmedMessage,
        time: new Intl.DateTimeFormat("en-US", {
          hour: "2-digit",
          minute: "2-digit",
        }).format(new Date()),
        outgoing: true,
      },
    ]);

    setMessage("");
  };

  const handleAttachClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = async (
    event: ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];

    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      setError("File must not exceed 5MB.");
      event.target.value = "";
      return;
    }

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "application/pdf",
    ];

    if (!allowedTypes.includes(file.type)) {
      setError("Only images and PDF files are supported.");
      event.target.value = "";
      return;
    }

    try {
      setUploading(true);
      setError("");

      const formData = new FormData();
      formData.append("file", file);

      /*
       * Backend provides POST /upload for Cloudinary uploads.
       * There is currently no support-ticket endpoint that accepts
       * the returned upload URL, so the upload is performed only
       * when the user explicitly selects a file.
       */
      await api("/upload", {
        method: "POST",
        body: formData,
      });

      setError("");
    } catch (requestError) {
      const message =
        requestError instanceof Error
          ? requestError.message
          : "Unable to upload attachment.";

      setError(message);
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  };

  const status = ticket?.status?.toLowerCase() || "open";
  const statusLabel = getStatusLabel(ticket?.status);

  const createdTime = ticket?.created_at
    ? formatTime(ticket.created_at)
    : "—";

  const updatedTime = ticket?.updated_at
    ? formatTime(ticket.updated_at)
    : "—";

  return (
    <main className="min-h-screen bg-[#f7f9fc] pb-[154px] text-[#191c1e]">
      {/* Standalone page header */}
      <header className="sticky top-0 z-50 flex h-16 items-center justify-between border-b border-[#c2c6d2] bg-[#f7f9fc]/90 px-5 backdrop-blur-xl">
        <div className="flex items-center gap-3">
          <button
            type="button"
            aria-label="Go back"
            onClick={() => navigate(-1)}
            className="rounded-full p-2 text-[#00366c] transition hover:bg-[#e6e8eb] active:scale-95"
          >
            <ArrowBack />
          </button>

          <h1 className="text-xl font-bold text-[#00366c]">
            Ticket Detail
          </h1>
        </div>

        <button
          type="button"
          aria-label="More options"
          className="rounded-full p-2 text-[#424751] transition hover:bg-[#e6e8eb] active:scale-95"
        >
          <MoreVert />
        </button>
      </header>

      <div className="mx-auto w-full max-w-2xl px-5 py-5 md:py-8">
        {loading ? (
          <div className="rounded-xl border border-[#c2c6d2] bg-white p-6 text-center shadow-sm">
            <p className="text-sm font-semibold text-[#00366c]">
              Loading maintenance ticket...
            </p>
          </div>
        ) : error && !ticket ? (
          <div className="rounded-xl border border-[#c2c6d2] bg-white p-6 text-center shadow-sm">
            <p className="text-sm font-semibold text-red-600">
              {error}
            </p>

            <button
              type="button"
              onClick={() => navigate(-1)}
              className="mt-4 rounded-lg bg-[#00366c] px-4 py-2 text-sm font-semibold text-white"
            >
              Go Back
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Ticket header */}
            <section className="rounded-xl border border-[#c2c6d2] bg-white p-4 shadow-sm md:p-5">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <span
                    className={`mb-2 inline-flex rounded-full px-2 py-1 text-[10px] font-bold uppercase tracking-wider ${getStatusClasses(
                      ticket?.status,
                    )}`}
                  >
                    {statusLabel}
                  </span>

                  <h2 className="text-xl font-bold leading-tight text-[#00366c] md:text-2xl">
                    {ticket?.issue_title || "Maintenance Request"}
                  </h2>

                  <p className="mt-1 text-xs text-[#424751]">
                    Ticket #{ticket?.id || "—"}
                  </p>
                </div>

                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#eceef1]">
                  <Build className="text-[#00366c]" />
                </div>
              </div>

              <div className="mt-4 border-t border-[#c2c6d2] pt-4">
                <p className="text-[10px] font-bold uppercase text-[#424751]">
                  Issue Description
                </p>

                <p className="mt-1 text-sm leading-6 text-[#424751]">
                  {ticket?.issue_description || "No description provided."}
                </p>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-4 border-t border-[#c2c6d2] pt-4">
                <div>
                  <p className="text-[10px] font-bold uppercase text-[#424751]">
                    Created
                  </p>

                  <p className="mt-1 text-sm font-semibold">
                    {ticket?.created_at
                      ? formatDate(ticket.created_at)
                      : "—"}
                  </p>

                  <p className="mt-0.5 text-[10px] text-[#737782]">
                    {createdTime}
                  </p>
                </div>

                <div>
                  <p className="text-[10px] font-bold uppercase text-[#424751]">
                    Last Updated
                  </p>

                  <p className="mt-1 text-sm font-semibold">
                    {ticket?.updated_at
                      ? formatDate(ticket.updated_at)
                      : "—"}
                  </p>

                  <p className="mt-0.5 text-[10px] text-[#737782]">
                    {updatedTime}
                  </p>
                </div>
              </div>
            </section>

            {/* Technician */}
            <section className="rounded-xl border border-[#c2c6d2] bg-white p-4 md:p-5">
              <p className="mb-4 text-[10px] font-bold uppercase text-[#424751]">
                Assigned Professional
              </p>

              <div className="flex items-center gap-4">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border-2 border-[#d5e3ff] bg-[#d5e3ff] text-xl font-bold text-[#00366c]">
                  MS
                </div>

                <div className="min-w-0 flex-1">
                  <h3 className="text-base font-bold text-[#00366c]">
                    {technician.name}
                  </h3>

                  <p className="text-xs text-[#424751]">
                    {technician.role}
                  </p>

                  <div className="mt-1 flex items-center gap-0.5 text-[#795900]">
                    <Star sx={{ fontSize: 16 }} />
                    <Star sx={{ fontSize: 16 }} />
                    <Star sx={{ fontSize: 16 }} />
                    <Star sx={{ fontSize: 16 }} />
                    <StarHalf sx={{ fontSize: 16 }} />

                    <span className="ml-1 text-xs font-bold text-[#424751]">
                      {technician.rating} ({technician.reviews} reviews)
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  aria-label="Call technician"
                  onClick={() => {
                    window.location.href = "tel:+10000000000";
                  }}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#d5e3ff] text-[#00366c] transition hover:bg-[#a7c8ff] active:scale-90"
                >
                  <Call sx={{ fontSize: 20 }} />
                </button>
              </div>
            </section>

            {/* Timeline */}
            <section>
              <h3 className="mb-4 ml-1 text-[10px] font-bold uppercase tracking-wide text-[#424751]">
                Request Timeline
              </h3>

              <div className="relative space-y-7 pl-8 before:absolute before:bottom-2 before:left-[15px] before:top-2 before:w-0.5 before:bg-[#c2c6d2] before:content-['']">
                <TimelineItem
                  active={
                    status === "open" ||
                    status === "in_progress" ||
                    status === "in progress" ||
                    status === "resolved" ||
                    status === "closed"
                  }
                  title={`Ticket ${statusLabel}`}
                  description={
                    ticket?.issue_description ||
                    "Your maintenance request has been received."
                  }
                  time={
                    ticket?.updated_at
                      ? formatDate(ticket.updated_at)
                      : "—"
                  }
                />

                <TimelineItem
                  active={
                    status === "in_progress" ||
                    status === "in progress" ||
                    status === "resolved" ||
                    status === "closed"
                  }
                  title="Request In Progress"
                  description="Your request is being handled by the support team."
                  time={ticket?.updated_at ? formatDate(ticket.updated_at) : "—"}
                />

                <TimelineItem
                  active={
                    status === "resolved" || status === "closed"
                  }
                  title="Ticket Created"
                  description={
                    ticket?.issue_description ||
                    "Initial maintenance request."
                  }
                  time={
                    ticket?.created_at
                      ? formatDate(ticket.created_at)
                      : "—"
                  }
                />
              </div>
            </section>

            {/* Messages */}
            <section>
              <h3 className="mb-4 ml-1 text-[10px] font-bold uppercase tracking-wide text-[#424751]">
                Messages
              </h3>

              <div className="mb-3 rounded-lg bg-[#fff8df] px-3 py-2 text-[11px] leading-5 text-[#715300]">
                Messaging is currently displayed locally because the
                backend API does not yet provide a support-ticket
                messaging endpoint.
              </div>

              <div className="space-y-4">
                {messages.map((item) => (
                  <div
                    key={item.id}
                    className={`flex ${
                      item.outgoing
                        ? "justify-end"
                        : "items-end gap-2"
                    }`}
                  >
                    {!item.outgoing && (
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#d5e3ff] text-[10px] font-bold text-[#00366c]">
                        MS
                      </div>
                    )}

                    <div
                      className={`max-w-[82%] p-4 text-sm leading-6 shadow-sm ${
                        item.outgoing
                          ? "rounded-2xl rounded-tr-none bg-[#0b4d91] text-white"
                          : "rounded-2xl rounded-tl-none bg-[#e6e8eb] text-[#191c1e]"
                      }`}
                    >
                      <p>{item.text}</p>

                      <p
                        className={`mt-1 text-right text-[10px] ${
                          item.outgoing
                            ? "text-white/70"
                            : "text-[#424751]"
                        }`}
                      >
                        {item.time}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Upload error/status */}
            {error && ticket && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-600">
                {error}
              </div>
            )}

            {uploading && (
              <div className="rounded-lg border border-[#c2c6d2] bg-white px-4 py-3 text-xs font-semibold text-[#00366c]">
                Uploading attachment...
              </div>
            )}

            {/* Status reassurance */}
            <div className="flex items-center gap-3 rounded-xl border border-[#c2c6d2] bg-white p-4">
              <CheckCircle className="text-[#00366c]" />

              <div>
                <p className="text-sm font-semibold text-[#00366c]">
                  {status === "resolved" || status === "closed"
                    ? "Your maintenance request has been completed"
                    : "Your maintenance request is being handled"}
                </p>

                <p className="mt-0.5 text-xs text-[#424751]">
                  You&apos;ll receive an update when the support team
                  updates your ticket.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Fixed message composer + mobile navigation */}
      <div className="fixed bottom-0 left-0 z-[60] w-full">
        <form
          onSubmit={handleSendMessage}
          className="flex items-center gap-3 border-t border-[#c2c6d2] bg-[#f7f9fc]/95 px-5 py-2.5 backdrop-blur-xl"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,application/pdf"
            onChange={handleFileChange}
            className="hidden"
          />

          <button
            type="button"
            aria-label="Attach file"
            onClick={handleAttachClick}
            disabled={uploading || loading || !ticket}
            className="text-[#424751] transition active:scale-90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <AttachFile />
          </button>

          <div className="relative flex-1">
            <input
              type="text"
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              placeholder="Send a message..."
              disabled={loading || !ticket}
              className="w-full rounded-full border-0 bg-[#eceef1] px-4 py-2.5 text-sm text-[#191c1e] outline-none ring-0 placeholder:text-[#737782] focus:ring-2 focus:ring-[#00366c] disabled:cursor-not-allowed disabled:opacity-60"
            />
          </div>

          <button
            type="submit"
            aria-label="Send message"
            disabled={!message.trim() || loading || !ticket}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#00366c] text-white shadow-md transition hover:bg-[#0b4d91] active:scale-90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Send sx={{ fontSize: 19 }} />
          </button>
        </form>

        <nav className="flex items-center justify-around border-t border-[#c2c6d2] bg-[#f7f9fc] px-1 pb-2 pt-1">
          <MobileNavItem
            label="Home"
            icon="home"
            onClick={() => navigate("/dashboard")}
          />

          <MobileNavItem
            label="Rent"
            icon="account_balance_wallet"
            onClick={() => navigate("/rent-payment")}
          />

          <MobileNavItem
            label="Profile"
            icon="person"
            onClick={() => navigate("/profile")}
          />
        </nav>
      </div>
    </main>
  );
}

function TimelineItem({
  title,
  description,
  time,
  active = false,
}: {
  title: string;
  description: string;
  time: string;
  active?: boolean;
}) {
  return (
    <div className="relative">
      <div className="absolute -left-8 flex w-8 justify-center">
        <div
          className={`z-10 h-4 w-4 rounded-full ring-4 ring-[#f7f9fc] ${
            active ? "bg-[#00366c]" : "bg-[#737782]"
          }`}
        />
      </div>

      <div>
        <p className="text-sm font-semibold text-[#191c1e]">
          {title}
        </p>

        <p className="mt-0.5 text-xs leading-5 text-[#424751]">
          {description}
        </p>

        <p className="mt-1 text-[10px] text-[#737782]">
          {time}
        </p>
      </div>
    </div>
  );
}

function MobileNavItem({
  label,
  icon,
  onClick,
}: {
  label: string;
  icon: "home" | "account_balance_wallet" | "person";
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-w-[90px] flex-col items-center justify-center rounded-xl px-3 py-1.5 text-[#424751] transition hover:bg-[#e6e8eb] active:scale-95"
    >
      <span className="material-symbols-outlined text-[22px]">
        {icon}
      </span>

      <span className="mt-0.5 text-[11px] font-semibold">
        {label}
      </span>
    </button>
  );
}
