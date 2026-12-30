export type PropertyCategory =
  | "residential"
  | "commercial"
  | "land";

export interface PropertyInformationForm {
  title: string;
  category: PropertyCategory;
  price: string;
  address: string;
  description: string;
  images: File[];
}

export interface PropertyInformationStep {
  number: number;
  title: string;
}
