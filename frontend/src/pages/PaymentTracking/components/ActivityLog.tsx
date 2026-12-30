type Transaction = {
  reference: string;
  status: string;
  created_at: string;
  updated_at?: string;
};

type Escrow = {
  status: string;
  created_at: string;
  released_at?: string | null;
};

type Props = {
  transaction: Transaction;
  escrow: Escrow;
};

function formatDate(value?: string | null) {
  if (!value) {
    return "—";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return date.toLocaleString("en-NG", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export default function ActivityLog({
  transaction,
  escrow,
}: Props) {
  const items = [
    {
      title: "Transaction created",
      description: `Transaction ${transaction.reference} was created.`,
      timestamp: formatDate(transaction.created_at),
      icon: "receipt_long",
      tone: "secondary",
    },
    {
      title: "Escrow status",
      description: `Escrow is currently ${escrow.status.replace(
        /_/g,
        " "
      )}.`,
      timestamp: formatDate(escrow.created_at),
      icon: "account_balance",
      tone: "primary",
    },
    ...(transaction.updated_at &&
    transaction.updated_at !== transaction.created_at
      ? [
          {
            title: "Transaction updated",
            description:
              "The transaction information was updated by the backend.",
            timestamp: formatDate(transaction.updated_at),
            icon: "update",
            tone: "primary",
          },
        ]
      : []),
    ...(escrow.released_at
      ? [
          {
            title: "Escrow released",
            description:
              "Escrow funds were marked as released.",
            timestamp: formatDate(escrow.released_at),
            icon: "payments",
            tone: "secondary",
          },
        ]
      : []),
  ];

  return (
    <section className="rounded-[20px] border border-slate-200 bg-white p-5 sm:p-6">
      <h2 className="mb-5 text-xs font-bold uppercase tracking-[0.16em] text-[#00366c]">
        Activity Log
      </h2>

      <div className="space-y-4">
        {items.map((item, index) => (
          <div
            key={`${item.title}-${item.timestamp}`}
            className={[
              "flex items-start gap-4",
              index !== items.length - 1
                ? "border-b border-slate-200/70 pb-4"
                : "",
            ].join(" ")}
          >
            <div
              className={[
                "flex h-8 w-8 shrink-0 items-center justify-center rounded-full",
                item.tone === "secondary"
                  ? "bg-[#ffdf9f] text-[#715300]"
                  : "bg-[#0b4d91] text-white",
              ].join(" ")}
            >
              <span className="material-symbols-outlined text-[18px]">
                {item.icon}
              </span>
            </div>

            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-800">
                {item.title}
              </p>

              <p className="mt-0.5 text-sm leading-5 text-slate-500">
                {item.description}
              </p>

              <p className="mt-1 text-xs text-slate-400">
                {item.timestamp}
              </p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
