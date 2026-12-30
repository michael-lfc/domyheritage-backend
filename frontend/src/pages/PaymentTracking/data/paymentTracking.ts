export type PaymentStep = {
  title: string;
  description: string;
  icon: string;
  status: "completed" | "active" | "pending";
};

export type ActivityItem = {
  title: string;
  description: string;
  timestamp: string;
  icon: string;
  tone: "primary" | "secondary";
};
