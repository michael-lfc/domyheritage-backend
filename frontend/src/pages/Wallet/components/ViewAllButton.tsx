interface ViewAllButtonProps {
  onClick: () => void;
}

export default function ViewAllButton({
  onClick,
}: ViewAllButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="text-sm font-semibold text-[#00366c] transition hover:underline"
    >
      View All Transactions
    </button>
  );
}
