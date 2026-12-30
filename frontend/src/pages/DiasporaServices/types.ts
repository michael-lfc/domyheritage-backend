export interface LegalDocument {
  title: string;
  reference: string;
  status: "Verified" | "Pending";
  icon: string;
}

export interface Milestone {
  date: string;
  title: string;
  description: string;
  image: string;
}

export interface Project {
  name: string;
  location: string;
  image: string;
  photos: number;
  phase: string;
  progress: number;
  live?: boolean;
}
