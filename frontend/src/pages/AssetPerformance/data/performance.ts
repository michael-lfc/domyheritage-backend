export type PerformancePeriod = "6M" | "1Y";

export interface PerformancePoint {
  month: string;
  roi: number;
  appreciation: number;
  rentalIncome: number;
  assetValue: number;
}

export interface DividendPayment {
  id: string;
  title: string;
  date: string;
  method: string;
  amount: number;
  status: "Paid" | "Pending";
}

export interface ManagementUpdate {
  id: string;
  date: string;
  message: string;
  active?: boolean;
}

export const performanceData: Record<
  PerformancePeriod,
  PerformancePoint[]
> = {
  "6M": [
    {
      month: "Mar",
      roi: 10.8,
      appreciation: 5.4,
      rentalIncome: 4.1,
      assetValue: 226000,
    },
    {
      month: "Apr",
      roi: 12.1,
      appreciation: 6.8,
      rentalIncome: 4.4,
      assetValue: 230500,
    },
    {
      month: "May",
      roi: 13.6,
      appreciation: 8.1,
      rentalIncome: 4.7,
      assetValue: 234800,
    },
    {
      month: "Jun",
      roi: 15.2,
      appreciation: 9.6,
      rentalIncome: 5.0,
      assetValue: 238600,
    },
    {
      month: "Jul",
      roi: 16.9,
      appreciation: 11.2,
      rentalIncome: 5.4,
      assetValue: 242100,
    },
    {
      month: "Aug",
      roi: 18.2,
      appreciation: 12.4,
      rentalIncome: 5.8,
      assetValue: 245000,
    },
  ],

  "1Y": [
    {
      month: "Sep",
      roi: 5.8,
      appreciation: 1.2,
      rentalIncome: 3.2,
      assetValue: 208000,
    },
    {
      month: "Oct",
      roi: 6.9,
      appreciation: 2.0,
      rentalIncome: 3.4,
      assetValue: 211500,
    },
    {
      month: "Nov",
      roi: 8.1,
      appreciation: 2.9,
      rentalIncome: 3.7,
      assetValue: 214800,
    },
    {
      month: "Dec",
      roi: 9.2,
      appreciation: 3.8,
      rentalIncome: 3.9,
      assetValue: 218500,
    },
    {
      month: "Jan",
      roi: 10.1,
      appreciation: 4.6,
      rentalIncome: 4.0,
      assetValue: 221000,
    },
    {
      month: "Feb",
      roi: 10.5,
      appreciation: 5.0,
      rentalIncome: 4.1,
      assetValue: 223500,
    },
    {
      month: "Mar",
      roi: 10.8,
      appreciation: 5.4,
      rentalIncome: 4.1,
      assetValue: 226000,
    },
    {
      month: "Apr",
      roi: 12.1,
      appreciation: 6.8,
      rentalIncome: 4.4,
      assetValue: 230500,
    },
    {
      month: "May",
      roi: 13.6,
      appreciation: 8.1,
      rentalIncome: 4.7,
      assetValue: 234800,
    },
    {
      month: "Jun",
      roi: 15.2,
      appreciation: 9.6,
      rentalIncome: 5.0,
      assetValue: 238600,
    },
    {
      month: "Jul",
      roi: 16.9,
      appreciation: 11.2,
      rentalIncome: 5.4,
      assetValue: 242100,
    },
    {
      month: "Aug",
      roi: 18.2,
      appreciation: 12.4,
      rentalIncome: 5.8,
      assetValue: 245000,
    },
  ],
};

export const dividendPayments: DividendPayment[] = [
  {
    id: "div-001",
    title: "August 2023 Payment",
    date: "Aug 28, 2023",
    method: "Bank Transfer",
    amount: 1142.5,
    status: "Paid",
  },
  {
    id: "div-002",
    title: "July 2023 Payment",
    date: "Jul 28, 2023",
    method: "Bank Transfer",
    amount: 1142.5,
    status: "Paid",
  },
  {
    id: "div-003",
    title: "June 2023 Payment",
    date: "Jun 28, 2023",
    method: "Bank Transfer",
    amount: 1088.75,
    status: "Paid",
  },
  {
    id: "div-004",
    title: "May 2023 Payment",
    date: "May 29, 2023",
    method: "Bank Transfer",
    amount: 1088.75,
    status: "Paid",
  },
];

export const managementUpdates: ManagementUpdate[] = [
  {
    id: "update-001",
    date: "Oct 12, 2023",
    message:
      "Bi-annual HVAC system maintenance completed. No issues reported.",
    active: true,
  },
  {
    id: "update-002",
    date: "Sep 04, 2023",
    message:
      "Tenant renewed lease for another 12 months with 3% escalation.",
    active: false,
  },
];

export const assetPerformanceSummary = {
  assetValue: 245000,
  valueChange: 12.4,
  totalROI: 18.2,
  capitalAppreciation: 28400,
  rentalYield: 5.8,
};
