export type ProjectStatus = "Finishing" | "Structure" | "Handover";

export interface DeveloperProject {
  id: string;
  name: string;
  image: string;
  stage: ProjectStatus;
  progress: number;
  milestones: {
    label: string;
    status: "complete" | "active" | "pending";
    detail?: string;
  }[];
}

export const developerProjects: DeveloperProject[] = [
  {
    id: "heritage-square",
    name: "Heritage Square",
    image:
      "https://images.unsplash.com/photo-1541888946425-d81bb19240f5?auto=format&fit=crop&w=1200&q=85",
    stage: "Finishing",
    progress: 85,
    milestones: [
      { label: "Structure", status: "complete" },
      { label: "MEP Works", status: "complete" },
      {
        label: "Finishing",
        status: "active",
        detail: "In Progress",
      },
    ],
  },
  {
    id: "royal-estates-ii",
    name: "Royal Estates II",
    image:
      "https://images.unsplash.com/photo-1503387762-592deb58ef4e?auto=format&fit=crop&w=1200&q=85",
    stage: "Structure",
    progress: 42,
    milestones: [
      { label: "Foundation", status: "complete" },
      {
        label: "Structure",
        status: "active",
        detail: "Active Floor 12",
      },
      { label: "MEP Works", status: "pending", detail: "Pending" },
    ],
  },
  {
    id: "azure-bay-villas",
    name: "Azure Bay Villas",
    image:
      "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=85",
    stage: "Handover",
    progress: 98,
    milestones: [
      { label: "Snagging List", status: "complete" },
      { label: "Landscaping", status: "complete" },
      {
        label: "Final Handover",
        status: "active",
        detail: "Certifying",
      },
    ],
  },
];
