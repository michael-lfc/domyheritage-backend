import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  CircleHelp,
  Clock3,
  FileText,
  Headphones,
  LifeBuoy,
  MessageCircle,
  RefreshCw,
  Search,
  Send,
  Ticket,
  X,
} from "lucide-react";
import api from "../../services/api";

type TicketStatus =
  | "open"
  | "pending"
  | "resolved"
  | "closed"
  | string;

interface SupportTicket {
  id: string;
  email: string;
  issue_title: string;
  issue_description: string;
  user_id: string;
  status: TicketStatus;
  created_at: string;
  updated_at: string;
}

interface SupportTicketsMeta {
  total: number;
  page: number;
  limit: number;
  total_pages: number;
}

interface SupportTicketsResponse {
  data: SupportTicket[];
  meta: SupportTicketsMeta;
}

interface CreateTicketResponse {
  message: string;
  ticket: SupportTicket;
}

interface FAQ {
  question: string;
  answer: string;
}

interface HelpCategory {
  title: string;
  description: string;
  icon: typeof BookOpen;
}

const faqs: FAQ[] = [
  {
    question: "How do I search for a property?",
    answer:
      "Use the Explore or Property Search section to browse available properties. You can refine your results using filters such as property type, location, and other available criteria.",
  },
  {
    question: "How do I make a payment?",
    answer:
      "Open the relevant property or transaction flow and follow the payment instructions provided. Your payment activity can be reviewed from your transaction and payment sections.",
  },
  {
    question: "How can I track my investment?",
    answer:
      "Open your Investment or Investor Portfolio section to view your investment information, portfolio activity, and available investment details.",
  },
  {
    question: "How do I update my profile?",
    answer:
      "Open your Profile section and update the information available to you. Make sure your details are accurate before saving your changes.",
  },
  {
    question: "What should I do if I have a payment problem?",
    answer:
      "First check your transaction history and payment status. If the issue remains unresolved, create a support ticket below with a clear description of the problem.",
  },
  {
    question: "How do I contact support?",
    answer:
      "You can create a support ticket directly from this page. Include a clear title and description so the support team can understand and investigate the issue.",
  },
];

const categories: HelpCategory[] = [
  {
    title: "Getting Started",
    description: "Learn the basics of using DomyHeritage.",
    icon: BookOpen,
  },
  {
    title: "Property",
    description: "Property search, listings, and related questions.",
    icon: FileText,
  },
  {
    title: "Payments",
    description: "Payment, transaction, and wallet assistance.",
    icon: CircleHelp,
  },
  {
    title: "Investments",
    description: "Investment and portfolio-related assistance.",
    icon: LifeBuoy,
  },
];

const getStoredEmail = (): string => {
  const possibleKeys = [
    "user",
    "user_data",
    "userData",
    "current_user",
    "profile",
  ];

  for (const key of possibleKeys) {
    try {
      const raw = localStorage.getItem(key);

      if (!raw) {
        continue;
      }

      const parsed = JSON.parse(raw) as Record<string, unknown>;

      const email =
        typeof parsed.email === "string"
          ? parsed.email
          : typeof parsed.user === "object" &&
              parsed.user !== null &&
              typeof (parsed.user as Record<string, unknown>).email ===
                "string"
            ? ((parsed.user as Record<string, unknown>).email as string)
            : "";

      if (email) {
        return email;
      }
    } catch {
      // Ignore malformed localStorage values.
    }
  }

  return (
    localStorage.getItem("email") ||
    localStorage.getItem("user_email") ||
    ""
  );
};

const formatDate = (value: string): string => {
  if (!value) {
    return "—";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("en-NG", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
};

const getStatusClasses = (status: TicketStatus): string => {
  switch (status.toLowerCase()) {
    case "resolved":
      return "border-green-200 bg-green-50 text-green-700";

    case "closed":
      return "border-gray-200 bg-gray-50 text-gray-700";

    case "pending":
      return "border-amber-200 bg-amber-50 text-amber-700";

    default:
      return "border-blue-200 bg-blue-50 text-blue-700";
  }
};

export default function Help() {
  const [tickets, setTickets] = useState<SupportTicket[]>([]);

  const [ticketMeta, setTicketMeta] =
    useState<SupportTicketsMeta>({
      total: 0,
      page: 1,
      limit: 10,
      total_pages: 1,
    });

  const [ticketPage, setTicketPage] = useState(1);
  const [ticketSearch, setTicketSearch] = useState("");
  const [appliedTicketSearch, setAppliedTicketSearch] =
    useState("");

  const [loadingTickets, setLoadingTickets] = useState(true);
  const [refreshingTickets, setRefreshingTickets] =
    useState(false);
  const [ticketError, setTicketError] = useState("");

  const [faqSearch, setFaqSearch] = useState("");
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  const [showTicketForm, setShowTicketForm] = useState(false);
  const [ticketEmail, setTicketEmail] = useState("");
  const [issueTitle, setIssueTitle] = useState("");
  const [issueDescription, setIssueDescription] = useState("");
  const [creatingTicket, setCreatingTicket] = useState(false);

  const [createTicketError, setCreateTicketError] = useState("");
  const [createTicketSuccess, setCreateTicketSuccess] =
    useState("");

  const [searchSubmitted, setSearchSubmitted] = useState(false);

  const loadTickets = useCallback(
    async (page = ticketPage, refresh = false) => {
      try {
        if (refresh) {
          setRefreshingTickets(true);
        } else {
          setLoadingTickets(true);
        }

        setTicketError("");

        const params = new URLSearchParams({
          page: String(page),
          limit: "10",
          order: "desc",
        });

        if (appliedTicketSearch.trim()) {
          params.set("search", appliedTicketSearch.trim());
        }

        const response =
          await api<SupportTicketsResponse>(
            `/support/my-support?${params.toString()}`,
          );

        setTickets(
          Array.isArray(response?.data) ? response.data : [],
        );

        if (response?.meta) {
          setTicketMeta({
            total: Number(response.meta.total) || 0,
            page: Number(response.meta.page) || page,
            limit: Number(response.meta.limit) || 10,
            total_pages: Math.max(
              Number(response.meta.total_pages) || 1,
              1,
            ),
          });
        } else {
          setTicketMeta((previous) => ({
            ...previous,
            page,
          }));
        }
      } catch (error) {
        console.error(
          "Failed to load support tickets:",
          error,
        );

        setTickets([]);

        setTicketError(
          error instanceof Error
            ? error.message
            : "Unable to load your support tickets.",
        );
      } finally {
        setLoadingTickets(false);
        setRefreshingTickets(false);
      }
    },
    [appliedTicketSearch, ticketPage],
  );

  useEffect(() => {
    void loadTickets(ticketPage);
  }, [loadTickets, ticketPage]);

  useEffect(() => {
    const email = getStoredEmail();

    if (email) {
      setTicketEmail(email);
    }
  }, []);

  const filteredFaqs = useMemo(() => {
    const query = faqSearch.trim().toLowerCase();

    if (!query) {
      return faqs;
    }

    return faqs.filter(
      (faq) =>
        faq.question.toLowerCase().includes(query) ||
        faq.answer.toLowerCase().includes(query),
    );
  }, [faqSearch]);

  const openCreateTicket = () => {
    setCreateTicketError("");
    setCreateTicketSuccess("");

    if (!ticketEmail) {
      const storedEmail = getStoredEmail();

      if (storedEmail) {
        setTicketEmail(storedEmail);
      }
    }

    setShowTicketForm(true);
  };

  const closeCreateTicket = () => {
    if (creatingTicket) {
      return;
    }

    setShowTicketForm(false);
    setCreateTicketError("");
    setCreateTicketSuccess("");
  };

  const handleCreateTicket = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();

    const email = ticketEmail.trim();
    const title = issueTitle.trim();
    const description = issueDescription.trim();

    if (!email) {
      setCreateTicketError(
        "Please enter your email address.",
      );
      return;
    }

    if (!title) {
      setCreateTicketError("Please enter an issue title.");
      return;
    }

    if (!description) {
      setCreateTicketError("Please describe the issue.");
      return;
    }

    try {
      setCreatingTicket(true);
      setCreateTicketError("");
      setCreateTicketSuccess("");

      const response =
        await api<CreateTicketResponse>(
          "/support/new-ticket",
          {
            method: "POST",
            body: JSON.stringify({
              email,
              issue_title: title,
              issue_description: description,
            }),
          },
        );

      setCreateTicketSuccess(
        response?.message ||
          "Support ticket created successfully.",
      );

      setIssueTitle("");
      setIssueDescription("");
      setTicketPage(1);
      setAppliedTicketSearch("");
      setTicketSearch("");

      await loadTickets(1, true);
    } catch (error) {
      console.error(
        "Failed to create support ticket:",
        error,
      );

      setCreateTicketError(
        error instanceof Error
          ? error.message
          : "Unable to create your support ticket.",
      );
    } finally {
      setCreatingTicket(false);
    }
  };

  const handleTicketSearch = (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();

    setTicketPage(1);
    setAppliedTicketSearch(ticketSearch.trim());
  };

  const clearTicketSearch = () => {
    setTicketSearch("");
    setAppliedTicketSearch("");
    setTicketPage(1);
  };

  const handleFaqSearch = (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();

    const query = faqSearch.trim();

    if (!query) {
      setSearchSubmitted(false);
      setOpenFaq(null);
      return;
    }

    setSearchSubmitted(true);

    const firstMatch = faqs.find(
      (faq) =>
        faq.question
          .toLowerCase()
          .includes(query.toLowerCase()) ||
        faq.answer
          .toLowerCase()
          .includes(query.toLowerCase()),
    );

    if (firstMatch) {
      setOpenFaq(faqs.indexOf(firstMatch));
    } else {
      setOpenFaq(null);
    }
  };

  const clearFaqSearch = () => {
    setFaqSearch("");
    setSearchSubmitted(false);
    setOpenFaq(null);
  };

  const totalPages = Math.max(
    ticketMeta.total_pages || 1,
    1,
  );

  const canGoPrevious = ticketPage > 1;
  const canGoNext = ticketPage < totalPages;

  return (
    <div className="min-h-screen bg-[#f7f9fc]">
      <div className="mx-auto w-full max-w-[1280px] px-4 pb-12 pt-6 sm:px-6 lg:px-8">
        {/* Hero */}
        <section className="mb-8 overflow-hidden rounded-[20px] bg-[#00366c]">
          <div className="relative px-6 py-10 sm:px-10 lg:px-12">
            <div className="absolute -right-20 -top-20 h-56 w-56 rounded-full bg-white/5" />
            <div className="absolute -bottom-24 right-20 h-64 w-64 rounded-full bg-white/5" />

            <div className="relative max-w-3xl">
              <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-2 text-sm font-medium text-white">
                <Headphones className="h-4 w-4" />
                Help & Support
              </div>

              <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
                How can we help?
              </h1>

              <p className="mt-3 max-w-2xl text-sm leading-6 text-blue-100 sm:text-base">
                Find answers to common questions or contact
                our support team when you need additional
                assistance.
              </p>

              <form
                onSubmit={handleFaqSearch}
                className="mt-7 flex max-w-2xl flex-col gap-3 sm:flex-row"
              >
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />

                  <input
                    type="text"
                    value={faqSearch}
                    onChange={(event) => {
                      setFaqSearch(event.target.value);
                      setSearchSubmitted(false);
                    }}
                    placeholder="Search for answers..."
                    className="h-12 w-full rounded-xl border border-white/10 bg-white px-12 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:ring-2 focus:ring-[#ffc641]"
                  />

                  {faqSearch && (
                    <button
                      type="button"
                      onClick={clearFaqSearch}
                      className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-gray-400 transition hover:bg-gray-100 hover:text-gray-700"
                      aria-label="Clear FAQ search"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>

                <button
                  type="submit"
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-[#ffc641] px-6 text-sm font-semibold text-[#00366c] transition hover:bg-[#ffd66d]"
                >
                  <Search className="h-4 w-4" />
                  Search
                </button>
              </form>
            </div>
          </div>
        </section>

        {/* FAQ Search Result */}
        {searchSubmitted && (
          <div className="mb-6 flex items-center justify-between rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-sm text-[#00366c]">
            <span>
              Showing results for{" "}
              <strong>
                &quot;{faqSearch.trim()}&quot;
              </strong>
            </span>

            <button
              type="button"
              onClick={clearFaqSearch}
              className="font-semibold hover:underline"
            >
              Clear
            </button>
          </div>
        )}

        {/* Help Categories */}
        <section className="mb-10">
          <div className="mb-5">
            <h2 className="text-xl font-bold text-[#00366c]">
              Browse help topics
            </h2>

            <p className="mt-1 text-sm text-gray-500">
              Find guidance for the most common areas of
              DomyHeritage.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {categories.map((category) => {
              const Icon = category.icon;

              return (
                <div
                  key={category.title}
                  className="rounded-[20px] border border-gray-100 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                >
                  <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-[#00366c]">
                    <Icon className="h-5 w-5" />
                  </div>

                  <h3 className="font-semibold text-gray-900">
                    {category.title}
                  </h3>

                  <p className="mt-2 text-sm leading-5 text-gray-500">
                    {category.description}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* FAQs */}
        <section className="mb-10">
          <div className="mb-5">
            <h2 className="text-xl font-bold text-[#00366c]">
              Frequently asked questions
            </h2>

            <p className="mt-1 text-sm text-gray-500">
              Quick answers to common questions.
            </p>
          </div>

          {filteredFaqs.length > 0 ? (
            <div className="overflow-hidden rounded-[20px] border border-gray-100 bg-white shadow-sm">
              {filteredFaqs.map((faq) => {
                const originalIndex = faqs.indexOf(faq);
                const isOpen =
                  openFaq === originalIndex;

                return (
                  <div
                    key={faq.question}
                    className="border-b border-gray-100 last:border-b-0"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setOpenFaq(
                          isOpen ? null : originalIndex,
                        )
                      }
                      className="flex w-full items-center justify-between gap-4 px-5 py-5 text-left transition hover:bg-gray-50 sm:px-6"
                    >
                      <span className="font-semibold text-gray-900">
                        {faq.question}
                      </span>

                      <ChevronDown
                        className={`h-5 w-5 shrink-0 text-[#00366c] transition-transform ${
                          isOpen ? "rotate-180" : ""
                        }`}
                      />
                    </button>

                    {isOpen && (
                      <div className="px-5 pb-5 text-sm leading-6 text-gray-600 sm:px-6">
                        {faq.answer}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="rounded-[20px] border border-gray-100 bg-white px-6 py-10 text-center shadow-sm">
              <CircleHelp className="mx-auto h-10 w-10 text-gray-300" />

              <h3 className="mt-4 font-semibold text-gray-900">
                No matching questions
              </h3>

              <p className="mt-2 text-sm text-gray-500">
                Try another search term or create a support
                ticket.
              </p>

              <button
                type="button"
                onClick={openCreateTicket}
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#00366c] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#0b4d91]"
              >
                Contact support
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </section>

        {/* Support Tickets */}
        <section className="mb-10 rounded-[20px] border border-gray-100 bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-[#00366c]">
                <Ticket className="h-5 w-5" />
              </div>

              <div>
                <h2 className="text-xl font-bold text-[#00366c]">
                  My support tickets
                </h2>

                <p className="mt-1 text-sm text-gray-500">
                  Track your submitted support requests.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={openCreateTicket}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00366c] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#0b4d91]"
            >
              <MessageCircle className="h-4 w-4" />
              Create ticket
            </button>
          </div>

          <form
            onSubmit={handleTicketSearch}
            className="mb-5 flex flex-col gap-3 sm:flex-row"
          >
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />

              <input
                type="text"
                value={ticketSearch}
                onChange={(event) =>
                  setTicketSearch(event.target.value)
                }
                placeholder="Search your tickets..."
                className="h-11 w-full rounded-xl border border-gray-200 bg-white pl-12 pr-4 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-[#00366c] focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <button
              type="submit"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-5 text-sm font-semibold text-[#00366c] transition hover:bg-gray-50"
            >
              <Search className="h-4 w-4" />
              Search
            </button>

            {appliedTicketSearch && (
              <button
                type="button"
                onClick={clearTicketSearch}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-gray-200 px-5 text-sm font-semibold text-gray-600 transition hover:bg-gray-50"
              >
                <X className="h-4 w-4" />
                Clear
              </button>
            )}
          </form>

          {ticketError && (
            <div className="mb-5 flex items-start gap-3 rounded-xl border border-red-100 bg-red-50 p-4 text-sm text-red-700">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />

              <div className="flex-1">
                <p className="font-semibold">
                  Unable to load tickets
                </p>

                <p className="mt-1">{ticketError}</p>
              </div>

              <button
                type="button"
                onClick={() =>
                  void loadTickets(ticketPage, true)
                }
                className="shrink-0 font-semibold hover:underline"
              >
                Retry
              </button>
            </div>
          )}

          {loadingTickets ? (
            <div className="space-y-3">
              {[1, 2, 3].map((item) => (
                <div
                  key={item}
                  className="animate-pulse rounded-xl border border-gray-100 p-5"
                >
                  <div className="h-4 w-1/3 rounded bg-gray-200" />
                  <div className="mt-3 h-3 w-2/3 rounded bg-gray-100" />
                  <div className="mt-3 h-3 w-1/2 rounded bg-gray-100" />
                </div>
              ))}
            </div>
          ) : tickets.length > 0 ? (
            <div className="space-y-3">
              {tickets.map((ticket) => (
                <div
                  key={ticket.id}
                  className="rounded-xl border border-gray-100 p-5 transition hover:border-blue-100 hover:shadow-sm"
                >
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-semibold text-gray-900">
                          {ticket.issue_title}
                        </h3>

                        <span
                          className={`rounded-full border px-2.5 py-1 text-xs font-semibold capitalize ${getStatusClasses(
                            ticket.status,
                          )}`}
                        >
                          {ticket.status}
                        </span>
                      </div>

                      <p className="mt-2 text-sm leading-6 text-gray-600">
                        {ticket.issue_description}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-2 text-xs text-gray-400">
                      <Clock3 className="h-4 w-4" />
                      {formatDate(ticket.created_at)}
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-gray-100 pt-4 text-xs text-gray-500">
                    <span>
                      Ticket ID:{" "}
                      <strong className="font-medium text-gray-700">
                        {ticket.id}
                      </strong>
                    </span>

                    <span>
                      Updated:{" "}
                      <strong className="font-medium text-gray-700">
                        {formatDate(ticket.updated_at)}
                      </strong>
                    </span>
                  </div>
                </div>
              ))}

              <div className="flex flex-col gap-4 border-t border-gray-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="text-sm text-gray-500">
                  Showing page{" "}
                  <strong className="text-gray-700">
                    {ticketPage}
                  </strong>{" "}
                  of{" "}
                  <strong className="text-gray-700">
                    {totalPages}
                  </strong>
                  {ticketMeta.total > 0 && (
                    <>
                      {" "}
                      · {ticketMeta.total} total ticket
                      {ticketMeta.total === 1 ? "" : "s"}
                    </>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={
                      !canGoPrevious || refreshingTickets
                    }
                    onClick={() =>
                      setTicketPage((previous) =>
                        Math.max(previous - 1, 1),
                      )
                    }
                    className="rounded-xl border border-gray-200 px-4 py-2 text-sm font-semibold text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Previous
                  </button>

                  <button
                    type="button"
                    disabled={
                      !canGoNext || refreshingTickets
                    }
                    onClick={() =>
                      setTicketPage((previous) =>
                        Math.min(
                          previous + 1,
                          totalPages,
                        ),
                      )
                    }
                    className="rounded-xl border border-gray-200 px-4 py-2 text-sm font-semibold text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Next
                  </button>

                  <button
                    type="button"
                    disabled={refreshingTickets}
                    onClick={() =>
                      void loadTickets(ticketPage, true)
                    }
                    className="inline-flex items-center gap-2 rounded-xl border border-gray-200 px-4 py-2 text-sm font-semibold text-[#00366c] transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`h-4 w-4 ${
                        refreshingTickets
                          ? "animate-spin"
                          : ""
                      }`}
                    />
                    Refresh
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-gray-200 px-6 py-10 text-center">
              <Ticket className="mx-auto h-10 w-10 text-gray-300" />

              <h3 className="mt-4 font-semibold text-gray-900">
                {appliedTicketSearch
                  ? "No matching support tickets"
                  : "You have no support tickets yet"}
              </h3>

              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-gray-500">
                {appliedTicketSearch
                  ? "Try a different search term or clear the search to see all your tickets."
                  : "Create a support ticket and our team will review your request."}
              </p>

              <div className="mt-5 flex flex-wrap justify-center gap-3">
                {appliedTicketSearch && (
                  <button
                    type="button"
                    onClick={clearTicketSearch}
                    className="rounded-xl border border-gray-200 px-5 py-3 text-sm font-semibold text-gray-700 transition hover:bg-gray-50"
                  >
                    Clear search
                  </button>
                )}

                <button
                  type="button"
                  onClick={openCreateTicket}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#00366c] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#0b4d91]"
                >
                  Create ticket
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Bottom Actions */}
        <section className="grid gap-5 lg:grid-cols-3">
          <div className="rounded-[20px] border border-gray-100 bg-white p-6 shadow-sm">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-[#00366c]">
              <MessageCircle className="h-5 w-5" />
            </div>

            <h3 className="mt-4 font-bold text-gray-900">
              Need more help?
            </h3>

            <p className="mt-2 text-sm leading-6 text-gray-500">
              Send us a support request and provide as much
              detail as possible.
            </p>

            <button
              type="button"
              onClick={openCreateTicket}
              className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-[#00366c] hover:underline"
            >
              Contact support
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <div className="rounded-[20px] border border-gray-100 bg-white p-6 shadow-sm">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-[#00366c]">
              <FileText className="h-5 w-5" />
            </div>

            <h3 className="mt-4 font-bold text-gray-900">
              Explore properties
            </h3>

            <p className="mt-2 text-sm leading-6 text-gray-500">
              Browse available properties and find
              opportunities that match your needs.
            </p>

            <Link
              to="/property-search-filters"
              className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-[#00366c] hover:underline"
            >
              Explore properties
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="rounded-[20px] border border-gray-100 bg-white p-6 shadow-sm">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-[#00366c]">
              <CheckCircle2 className="h-5 w-5" />
            </div>

            <h3 className="mt-4 font-bold text-gray-900">
              Getting started
            </h3>

            <p className="mt-2 text-sm leading-6 text-gray-500">
              Review the available sections of DomyHeritage
              to get familiar with the platform.
            </p>

            <Link
              to="/"
              className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-[#00366c] hover:underline"
            >
              Back to home
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </section>
      </div>

      {/* Create Ticket Modal */}
      {showTicketForm && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-6"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeCreateTicket();
            }
          }}
        >
          <div className="max-h-[92vh] w-full overflow-y-auto rounded-t-[24px] bg-white shadow-2xl sm:max-w-2xl sm:rounded-[24px]">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-gray-100 bg-white px-5 py-4 sm:px-6">
              <div>
                <h2 className="text-xl font-bold text-[#00366c]">
                  Create support ticket
                </h2>

                <p className="mt-1 text-sm text-gray-500">
                  Tell us what you need help with.
                </p>
              </div>

              <button
                type="button"
                onClick={closeCreateTicket}
                disabled={creatingTicket}
                className="rounded-xl p-2 text-gray-400 transition hover:bg-gray-100 hover:text-gray-700 disabled:opacity-50"
                aria-label="Close support ticket form"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={handleCreateTicket}
              className="space-y-5 p-5 sm:p-6"
            >
              {createTicketError && (
                <div className="flex items-start gap-3 rounded-xl border border-red-100 bg-red-50 p-4 text-sm text-red-700">
                  <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
                  <span>{createTicketError}</span>
                </div>
              )}

              {createTicketSuccess && (
                <div className="flex items-start gap-3 rounded-xl border border-green-100 bg-green-50 p-4 text-sm text-green-700">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
                  <span>{createTicketSuccess}</span>
                </div>
              )}

              <div>
                <label
                  htmlFor="support-email"
                  className="mb-2 block text-sm font-semibold text-gray-800"
                >
                  Email address
                </label>

                <input
                  id="support-email"
                  type="email"
                  value={ticketEmail}
                  onChange={(event) =>
                    setTicketEmail(event.target.value)
                  }
                  placeholder="you@example.com"
                  autoComplete="email"
                  className="h-12 w-full rounded-xl border border-gray-200 px-4 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-[#00366c] focus:ring-2 focus:ring-blue-100"
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="support-issue-title"
                  className="mb-2 block text-sm font-semibold text-gray-800"
                >
                  Issue title
                </label>

                <input
                  id="support-issue-title"
                  type="text"
                  value={issueTitle}
                  onChange={(event) =>
                    setIssueTitle(event.target.value)
                  }
                  placeholder="e.g. Payment not reflecting"
                  className="h-12 w-full rounded-xl border border-gray-200 px-4 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-[#00366c] focus:ring-2 focus:ring-blue-100"
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="support-issue-description"
                  className="mb-2 block text-sm font-semibold text-gray-800"
                >
                  Describe your issue
                </label>

                <textarea
                  id="support-issue-description"
                  value={issueDescription}
                  onChange={(event) =>
                    setIssueDescription(event.target.value)
                  }
                  placeholder="Explain what happened and include any useful details."
                  rows={6}
                  className="w-full resize-none rounded-xl border border-gray-200 px-4 py-3 text-sm leading-6 text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-[#00366c] focus:ring-2 focus:ring-blue-100"
                  required
                />
              </div>

              <div className="flex flex-col-reverse gap-3 border-t border-gray-100 pt-5 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={closeCreateTicket}
                  disabled={creatingTicket}
                  className="rounded-xl border border-gray-200 px-5 py-3 text-sm font-semibold text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={creatingTicket}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00366c] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#0b4d91] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {creatingTicket ? (
                    <>
                      <RefreshCw className="h-4 w-4 animate-spin" />
                      Creating...
                    </>
                  ) : (
                    <>
                      <Send className="h-4 w-4" />
                      Submit ticket
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
