export type WorkOrderPriority = "Urgent" | "Scheduled" | "Routine";
export type WorkOrderStatus =
  | "Technician En Route"
  | "Scheduled"
  | "Pending Assignment";

export interface WorkOrder {
  id: string;
  title: string;
  description: string;
  vendor: string;
  priority: WorkOrderPriority;
  status: WorkOrderStatus;
  schedule?: string;
  image: string;
  icon: string;
}
