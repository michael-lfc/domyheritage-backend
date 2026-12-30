import type { WalletTransaction } from "../types";
import TransactionCard from "./TransactionCard";
import type { TransactionFilter } from "./TransactionFilters";

interface TransactionListProps {
  transactions: WalletTransaction[];
  filter: TransactionFilter;
  onViewAll: () => void;
}

export default function TransactionList({
  transactions,
  filter,
  onViewAll,
}: TransactionListProps) {
  const filteredTransactions =
    filter === "all"
      ? transactions
      : transactions.filter(
          (transaction) =>
            (transaction.direction ?? transaction.type) === filter,
        );

  return (
    <div className="overflow-hidden rounded-[20px] border border-[#c2c6d2] bg-white">
      <div className="divide-y divide-[#c2c6d2]">
        {filteredTransactions.length > 0 ? (
          filteredTransactions.map((transaction) => (
            <TransactionCard
              key={transaction.id}
              transaction={transaction}
            />
          ))
        ) : (
          <div className="px-6 py-10 text-center">
            <span className="material-symbols-outlined text-3xl text-[#737782]">
              receipt_long
            </span>

            <p className="mt-2 text-sm font-semibold text-[#191c1e]">
              No transactions found
            </p>

            <p className="mt-1 text-xs text-[#424751]">
              There are no transactions for this filter.
            </p>
          </div>
        )}
      </div>

      <div className="border-t border-[#c2c6d2] bg-white p-4 text-center">
        <button
          type="button"
          onClick={onViewAll}
          className="text-sm font-semibold text-[#00366c] transition hover:underline"
        >
          View All Transactions
        </button>
      </div>
    </div>
  );
}
