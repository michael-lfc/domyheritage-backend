import type { MediaAsset, OwnershipDocument } from "../types";

export const initialMediaAssets: MediaAsset[] = [
  {
    id: "asset-1",
    name: "Property exterior",
    type: "image",
    url: "https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=900&q=80",
    isHero: true,
  },
  {
    id: "asset-2",
    name: "Modern kitchen",
    type: "image",
    url: "https://images.unsplash.com/photo-1600566753190-17f0baa2a6c3?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: "asset-3",
    name: "Property walkthrough",
    type: "video",
    duration: "0:45",
  },
  {
    id: "asset-4",
    name: "Virtual tour",
    type: "3d",
  },
];

export const initialOwnershipDocuments: OwnershipDocument[] = [
  {
    id: "title-deed",
    title: "Title Deed",
    description: "Certified copy of the property's title deed",
    acceptedFormats: "PDF, JPG or PNG up to 10MB",
    icon: "description",
    status: "pending",
  },
  {
    id: "owner-id",
    title: "ID Certificate of Owner",
    description: "Government-issued identification document",
    acceptedFormats: "PDF, JPG or PNG up to 10MB",
    icon: "badge",
    status: "pending",
  },
  {
    id: "tax-clearance",
    title: "Tax Clearance Certificate",
    description: "Valid property or owner tax clearance certificate",
    acceptedFormats: "PDF, JPG or PNG up to 10MB",
    icon: "workspace_premium",
    status: "pending",
  },
];
