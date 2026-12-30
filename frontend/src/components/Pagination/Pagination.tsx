import Button from "../Button";
import Flex from "../Flex";

import type { PaginationProps } from "./Pagination.types";

export default function Pagination({
  currentPage,
  totalPages,
  onPageChange,
  className = "",
  ...props
}: PaginationProps) {
  const pages = Array.from(
    { length: totalPages },
    (_, index) => index + 1
  );

  return (
    <nav
      className={className}
      aria-label="Pagination"
      {...props}
    >
      <Flex
        align="center"
        gap="2"
      >
        <Button
          variant="secondary"
          disabled={currentPage === 1}
          onClick={() =>
            onPageChange?.(currentPage - 1)
          }
        >
          Previous
        </Button>

        {pages.map((page) => (
          <Button
            key={page}
            variant={
              page === currentPage
                ? "primary"
                : "secondary"
            }
            onClick={() =>
              onPageChange?.(page)
            }
          >
            {page}
          </Button>
        ))}

        <Button
          variant="secondary"
          disabled={currentPage === totalPages}
          onClick={() =>
            onPageChange?.(currentPage + 1)
          }
        >
          Next
        </Button>
      </Flex>
    </nav>
  );
}
