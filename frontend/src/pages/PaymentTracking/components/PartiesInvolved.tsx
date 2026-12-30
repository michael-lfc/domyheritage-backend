type Person = {
  first_name?: string;
  last_name?: string;
  email?: string;
};

type Transaction = {
  user?: Person;
};

type Props = {
  transaction: Transaction;
  user?: Person | null;
};

function getInitials(person?: Person) {
  if (!person) {
    return "?";
  }

  return `${person.first_name?.[0] || ""}${person.last_name?.[0] || ""}`
    .toUpperCase()
    .slice(0, 2);
}

function getName(person?: Person) {
  if (!person) {
    return "Unknown";
  }

  const name = `${person.first_name || ""} ${person.last_name || ""}`.trim();

  return name || person.email || "Unknown";
}

export default function PartiesInvolved({
  transaction,
  user,
}: Props) {
  const buyer = user || transaction.user;

  return (
    <section className="rounded-[20px] border border-slate-200 bg-white p-5">
      <h2 className="mb-5 text-xs font-bold uppercase tracking-wider text-[#00366c]">
        Parties Involved
      </h2>

      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-100 text-sm font-bold text-[#00366c]">
            {getInitials(buyer)}
          </div>

          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-[#00366c]">
              {getName(buyer)}
            </p>

            <p className="text-xs text-slate-500">
              Buyer
              {buyer?.email ? ` • ${buyer.email}` : ""}
            </p>
          </div>

          <span
            className="material-symbols-outlined text-[#00366c]"
            style={{ fontVariationSettings: "'FILL' 1" }}
          >
            verified
          </span>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#ffdf9f] text-sm font-bold text-[#795900]">
            ?
          </div>

          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-[#00366c]">
              Seller
            </p>

            <p className="text-xs text-slate-500">
              Seller information not included in transaction response
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
