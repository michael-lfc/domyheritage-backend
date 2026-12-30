import type { WorkOrder } from "../types";

export const workOrders: WorkOrder[] = [
  {
    id: "WO-8821",
    title: "Central HVAC Unit 4",
    description:
      "Abnormal vibration reported in primary compressor bearing.",
    vendor: "Apex Climate Solutions",
    priority: "Urgent",
    status: "Technician En Route",
    image:
      "https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=800&q=80",
    icon: "engineering",
  },
  {
    id: "WO-8819",
    title: "Elevator A - North Wing",
    description:
      "Bi-annual safety certification and cable lubrication.",
    vendor: "Vertical Systems Inc.",
    priority: "Scheduled",
    status: "Scheduled",
    schedule: "Oct 15",
    image:
      "https://images.unsplash.com/photo-1541888946425-d81bb19240f5?auto=format&fit=crop&w=800&q=80",
    icon: "verified",
  },
  {
    id: "WO-8815",
    title: "Fire Panel - Level 3",
    description:
      "Battery backup replacement for emergency alert system.",
    vendor: "Awaiting Vendor Assignment",
    priority: "Routine",
    status: "Pending Assignment",
    image:
      "https://images.unsplash.com/photo-1558008258-3256797b43f3?auto=format&fit=crop&w=800&q=80",
    icon: "person_search",
  },
  {
    id: "WO-8802",
    title: "Emergency Generator",
    description:
      "Monthly load test and fuel level verification.",
    vendor: "PowerGuard Services",
    priority: "Scheduled",
    status: "Scheduled",
    schedule: "Oct 18",
    image:
      "https://images.unsplash.com/photo-1473341304170-971dccb5ac1e?auto=format&fit=crop&w=800&q=80",
    icon: "build",
  },
];
