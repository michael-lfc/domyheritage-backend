import type { HTMLAttributes, TableHTMLAttributes } from "react";

export interface TableProps
  extends TableHTMLAttributes<HTMLTableElement> {
  striped?: boolean;

  hoverable?: boolean;

  bordered?: boolean;

  responsive?: boolean;
}

export interface TableSectionProps
  extends HTMLAttributes<
    HTMLTableSectionElement
  > {}

export interface TableRowProps
  extends HTMLAttributes<
    HTMLTableRowElement
  > {}

export interface TableCellProps
  extends HTMLAttributes<
    HTMLTableCellElement
  > {}

export interface TableHeadCellProps
  extends HTMLAttributes<
    HTMLTableCellElement
  > {}
