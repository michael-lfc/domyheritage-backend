export type AssetType = "image" | "video" | "3d";

export interface MediaAsset {
  id: string;
  name: string;
  type: AssetType;
  url?: string;
  duration?: string;
  isHero?: boolean;
  file?: File;
}

export type DocumentStatus = "pending" | "uploaded";

export interface OwnershipDocument {
  id: string;
  title: string;
  description: string;
  acceptedFormats: string;
  icon: string;
  status: DocumentStatus;
  fileName?: string;
  fileSize?: string;
  file?: File;
}

export interface UploadProgress {
  media: number;
  documents: number;
}
