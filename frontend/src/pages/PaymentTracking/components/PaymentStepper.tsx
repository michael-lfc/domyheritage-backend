type Props = {
  transactionStatus?: string;
  escrowStatus?: string;
};

type Step = {
  title: string;
  description: string;
  icon: string;
  status: "completed" | "active" | "pending";
};

export default function PaymentStepper({
  transactionStatus = "",
  escrowStatus = "",
}: Props) {
  const transaction = transactionStatus.toLowerCase();
  const escrow = escrowStatus.toLowerCase();

  const released = ["released"].includes(escrow);
  const disputed = ["disputed"].includes(escrow);
  const held = ["held", "in_escrow"].includes(escrow);
  const releasing = ["releasing"].includes(escrow);
  const refunded = ["refunded", "refunding"].includes(escrow);

  const steps: Step[] = [
    {
      title: "Buyer Pays",
      description:
        transaction === "pending"
          ? "Pending"
          : "Confirmed",
      icon: transaction === "pending" ? "schedule" : "check",
      status: transaction === "pending" ? "active" : "completed",
    },
    {
      title: "Funds Held",
      description: refunded
        ? "Refunded"
        : disputed
        ? "Disputed"
        : held || releasing
        ? "In Progress"
        : released
        ? "Completed"
        : "Pending",
      icon: refunded
        ? "currency_exchange"
        : disputed
        ? "gavel"
        : "account_balance",
      status:
        held || releasing || disputed
          ? "active"
          : released || refunded
          ? "completed"
          : "pending",
    },
    {
      title: "Inspection Approval",
      description: released ? "Completed" : "Required",
      icon: released ? "check" : "search",
      status: released ? "completed" : "active",
    },
    {
      title: "Seller Confirmation",
      description: released ? "Confirmed" : "Pending",
      icon: released ? "check" : "history_edu",
      status: released ? "completed" : "pending",
    },
    {
      title: "Release",
      description: released
        ? "Completed"
        : releasing
        ? "Processing"
        : refunded
        ? "Refunded"
        : "Final Stage",
      icon: refunded ? "currency_exchange" : "payments",
      status: released
        ? "completed"
        : releasing
        ? "active"
        : "pending",
    },
  ];

  return (
    <div className="relative mb-8 grid grid-cols-1 gap-6 md:grid-cols-5 md:gap-4">
      <div className="absolute left-0 right-0 top-6 hidden h-0.5 bg-slate-200 md:block" />

      {steps.map((step) => (
        <div
          key={step.title}
          className="relative z-10 flex items-center gap-4 md:flex-col md:gap-3 md:text-center"
        >
          <div
            className={[
              "flex h-12 w-12 shrink-0 items-center justify-center rounded-full transition-all",
              step.status === "completed"
                ? "bg-blue-100 text-[#00366c]"
                : "",
              step.status === "active"
                ? "bg-[#0b4d91] text-white shadow-[0_0_0_4px_#d5e3ff]"
                : "",
              step.status === "pending"
                ? "bg-slate-200 text-slate-500"
                : "",
            ].join(" ")}
          >
            <span
              className="material-symbols-outlined"
              style={
                step.status === "active"
                  ? { fontVariationSettings: "'FILL' 1" }
                  : undefined
              }
            >
              {step.icon}
            </span>
          </div>

          <div>
            <p
              className={[
                "text-sm font-semibold",
                step.status === "pending"
                  ? "text-slate-500"
                  : "text-[#00366c]",
              ].join(" ")}
            >
              {step.title}
            </p>

            <p
              className={[
                "mt-0.5 text-xs",
                step.status === "active"
                  ? "font-bold text-[#00366c]"
                  : "text-slate-500",
              ].join(" ")}
            >
              {step.description}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}
