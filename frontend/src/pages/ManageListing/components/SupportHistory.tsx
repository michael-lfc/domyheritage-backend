import { useEffect, useState } from "react";
import { Clock3, MessageSquare } from "lucide-react";

import { fetchSupportTickets } from "../services/manageListingApi";
import type { SupportTicket } from "../types";

function formatDate(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleString("en-NG", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export default function SupportHistory() {
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const response = await fetchSupportTickets();

        if (active) {
          const ticketList: SupportTicket[] = Array.isArray(response?.data)
            ? response.data
            : [];

          setTickets(ticketList);
        }
      } catch {
        if (active) {
          setTickets([]);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    load();

    return () => {
      active = false;
    };
  }, []);

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100">
          <MessageSquare size={20} className="text-slate-700" />
        </div>

        <div>
          <h2 className="font-bold text-slate-900">
            Support History
          </h2>

          <p className="text-sm text-slate-500">
            Your previous messages to admin.
          </p>
        </div>
      </div>

      {loading ? (
        <div className="py-8 text-center text-sm text-slate-500">
          Loading support history...
        </div>
      ) : tickets.length === 0 ? (
        <div className="py-8 text-center text-sm text-slate-500">
          No support tickets found.
        </div>
      ) : (
        <div className="mt-5 space-y-3">
          {tickets.map((ticket) => (
            <div
              key={ticket.id}
              className="rounded-xl border border-slate-200 p-4"
            >
              <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <h3 className="font-semibold text-slate-900">
                    {ticket.issue_title}
                  </h3>

                  <p className="mt-1 whitespace-pre-line text-sm text-slate-600">
                    {ticket.issue_description}
                  </p>
                </div>

                <span className="w-fit rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold capitalize text-slate-700">
                  {ticket.status}
                </span>
              </div>

              <div className="mt-3 flex items-center gap-1.5 text-xs text-slate-500">
                <Clock3 size={14} />
                {formatDate(ticket.created_at)}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
