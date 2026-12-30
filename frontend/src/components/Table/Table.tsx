import {
  cellStyles,
  headCellStyles,
  headStyles,
  rowStyles,
  tableStyles,
} from "./Table.styles";

import type {
  TableCellProps,
  TableHeadCellProps,
  TableProps,
  TableRowProps,
  TableSectionProps,
} from "./Table.types";

function Table({
  striped,
  hoverable,
  bordered,
  responsive = true,
  className = "",
  children,
  ...props
}: TableProps) {
  return (
    <div className={responsive ? "overflow-x-auto" : ""}>
      <table
        className={`
          ${tableStyles}
          ${bordered ? "border" : ""}
          ${className}
        `}
        {...props}
      >
        {children}
      </table>
    </div>
  );
}

function Head({
  className = "",
  ...props
}: TableSectionProps) {
  return (
    <thead
      className={`${headStyles} ${className}`}
      {...props}
    />
  );
}

function Body(props: TableSectionProps) {
  return <tbody {...props} />;
}

function Row({
  className = "",
  ...props
}: TableRowProps) {
  return (
    <tr
      className={`
        ${rowStyles}
        ${className}
      `}
      {...props}
    />
  );
}

function HeadCell({
  className = "",
  ...props
}: TableHeadCellProps) {
  return (
    <th
      className={`
        ${headCellStyles}
        ${className}
      `}
      {...props}
    />
  );
}

function Cell({
  className = "",
  ...props
}: TableCellProps) {
  return (
    <td
      className={`
        ${cellStyles}
        ${className}
      `}
      {...props}
    />
  );
}

Table.Head = Head;
Table.Body = Body;
Table.Row = Row;
Table.HeadCell = HeadCell;
Table.Cell = Cell;

export default Table;
