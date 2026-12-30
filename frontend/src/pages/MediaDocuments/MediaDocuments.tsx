import { useMemo, useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  FileCheck2,
  ImageIcon,
  Save,
  Upload,
  Video,
} from "lucide-react";
import { useNavigate } from "react-router-dom";

import FileDropzone from "./components/FileDropzone";
import AssetCard from "./components/AssetCard";
import OwnershipDocumentRow from "./components/OwnershipDocumentRow";
import UploadStatus from "./components/UploadStatus";
import MediaDocumentsMobileNav from "./components/MediaDocumentsMobileNav";

import {
  initialMediaAssets,
  initialOwnershipDocuments,
} from "./data/mediaDocuments";

import type {
  MediaAsset,
  OwnershipDocument,
} from "./types";

import { api } from "../../services/api";

/*
 * The supplied backend contract for /upload/bulk specifies
 * a maximum of 5MB per file.
 */
const MAX_UPLOAD_FILE_SIZE = 5 * 1024 * 1024;

interface UploadBulkResponse {
  success?: boolean;
  data?: {
    files?: Array<{
      url?: string;
      secure_url?: string;
      public_id?: string;
      original_filename?: string;
      resource_type?: string;
    }>;
    urls?: string[];
  };
  files?: Array<{
    url?: string;
    secure_url?: string;
    public_id?: string;
    original_filename?: string;
    resource_type?: string;
  }>;
  urls?: string[];
}

interface DocumentVaultResponse {
  success?: boolean;
  data?: {
    message?: string;
    document?: {
      id: string;
      user_id?: string;
      property_id: string;
      document_name: string;
      document_type: string;
      document_url: string;
      qr_code?: string;
      is_verified?: boolean;
      created_at?: string;
    };
  };
}

interface UploadedFile {
  url: string;
  name: string;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/*
 * The document-vault API requires property_id.
 *
 * The property creation step should persist the created property's
 * UUID as "property_id". These fallbacks also support the common
 * names used by the listing flow.
 */
function getPropertyId(): string {
  return (
    localStorage.getItem("property_id") ||
    localStorage.getItem("propertyId") ||
    localStorage.getItem("current_property_id") ||
    ""
  );
}

function extractUploadedFiles(
  response: UploadBulkResponse,
  selectedFiles: File[],
): UploadedFile[] {
  const responseFiles =
    response.data?.files ||
    response.files ||
    [];

  const responseUrls =
    response.data?.urls ||
    response.urls ||
    [];

  if (responseFiles.length > 0) {
    return responseFiles
      .map((item, index) => {
        const url = item.secure_url || item.url;

        if (!url) {
          return null;
        }

        return {
          url,
          name:
            item.original_filename ||
            selectedFiles[index]?.name ||
            `Uploaded file ${index + 1}`,
        };
      })
      .filter((item): item is UploadedFile => item !== null);
  }

  return responseUrls.map((url, index) => ({
    url,
    name: selectedFiles[index]?.name || `Uploaded file ${index + 1}`,
  }));
}

export default function MediaDocuments() {
  const navigate = useNavigate();

  const [assets, setAssets] = useState<MediaAsset[]>(
    initialMediaAssets,
  );

  const [documents, setDocuments] = useState<OwnershipDocument[]>(
    initialOwnershipDocuments,
  );

  const [message, setMessage] = useState("");
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [uploadingDocumentId, setUploadingDocumentId] =
    useState<string | null>(null);

  const uploadedDocuments = documents.filter(
    (document) => document.status === "uploaded",
  ).length;

  const completeness = useMemo(() => {
    const mediaScore = Math.min(50, assets.length * 12.5);

    const documentScore =
      documents.length > 0
        ? (uploadedDocuments / documents.length) * 50
        : 0;

    return Math.round(
      Math.min(100, mediaScore + documentScore),
    );
  }, [assets.length, uploadedDocuments, documents.length]);

  const showMessage = (text: string) => {
    setMessage(text);

    window.setTimeout(() => {
      setMessage("");
    }, 3000);
  };

  /*
   * Upload images through:
   * POST /api/v1/upload/bulk
   *
   * The backend contract supports image/PDF uploads up to 5MB.
   */
  const addMediaFiles = async (files: File[]) => {
    const validFiles = files.filter(
      (file) =>
        file.size <= MAX_UPLOAD_FILE_SIZE &&
        file.type.startsWith("image/"),
    );

    if (validFiles.length !== files.length) {
      showMessage(
        "Only image files up to 5MB each can be uploaded through this API.",
      );
    }

    if (validFiles.length === 0) {
      return;
    }

    setUploadingMedia(true);

    try {
      const formData = new FormData();

      validFiles.forEach((file) => {
        formData.append("files", file);
      });

      const response = await api<UploadBulkResponse>(
        "/upload/bulk",
        {
          method: "POST",
          body: formData,
        },
      );

      const uploadedFiles = extractUploadedFiles(
        response,
        validFiles,
      );

      if (uploadedFiles.length === 0) {
        throw new Error(
          "The upload succeeded but the server did not return uploaded file URLs.",
        );
      }

      const newAssets: MediaAsset[] = uploadedFiles.map(
        (uploadedFile, index) => ({
          id: `${Date.now()}-${index}`,
          name: uploadedFile.name,
          type: "image",
          url: uploadedFile.url,
        }),
      );

      setAssets((current) => [
        ...current,
        ...newAssets,
      ]);

      showMessage(
        `${uploadedFiles.length} media file${
          uploadedFiles.length === 1 ? "" : "s"
        } uploaded successfully.`,
      );
    } catch (error) {
      showMessage(
        error instanceof Error
          ? error.message
          : "Unable to upload media files.",
      );
    } finally {
      setUploadingMedia(false);
    }
  };

  /*
   * There is no supplied backend endpoint for 3D tours.
   *
   * Keep the UI callback but do not pretend that /upload/bulk
   * supports .obj/.glb/.gltf/.zip because the supplied contract
   * only documents image/PDF uploads.
   */
  const add3DTour = (_files: File[]) => {
    showMessage(
      "3D tour upload is not supported by the supplied API.",
    );
  };

  /*
   * There is no DELETE media endpoint in the supplied API.
   * Therefore this only removes the asset from the current
   * page state.
   */
  const deleteAsset = (id: string) => {
    setAssets((current) => {
      const asset = current.find(
        (item) => item.id === id,
      );

      if (asset?.url?.startsWith("blob:")) {
        URL.revokeObjectURL(asset.url);
      }

      return current.filter(
        (item) => item.id !== id,
      );
    });

    showMessage("Media removed from this draft.");
  };

  /*
   * Hero selection is currently frontend-only because none of
   * the supplied endpoints updates a property's hero image.
   */
  const setHero = (id: string) => {
    setAssets((current) =>
      current.map((asset) => ({
        ...asset,
        isHero: asset.id === id,
      })),
    );

    showMessage("Hero image selected.");
  };

  /*
   * Document flow:
   *
   * 1. POST /upload/bulk
   * 2. Take returned Cloudinary URL
   * 3. POST /document-vault/upload with property_id,
   *    document_name, document_type and document_url.
   */
  const uploadDocument = async (
    id: string,
    file: File,
  ) => {
    if (file.size > MAX_UPLOAD_FILE_SIZE) {
      showMessage(
        "Documents must be 5MB or smaller.",
      );
      return;
    }

    if (
      !file.type.startsWith("image/") &&
      file.type !== "application/pdf"
    ) {
      showMessage(
        "Only images and PDF documents are supported by the supplied upload API.",
      );
      return;
    }

    const propertyId = getPropertyId();

    if (!propertyId) {
      showMessage(
        "Property ID is missing. Create/save the property before uploading documents.",
      );
      return;
    }

    const documentDefinition = documents.find(
      (document) => document.id === id,
    );

    if (!documentDefinition) {
      showMessage("Document type could not be identified.");
      return;
    }

    setUploadingDocumentId(id);

    try {
      /*
       * Step 1: Upload the actual file to Cloudinary.
       */
      const formData = new FormData();
      formData.append("files", file);

      const uploadResponse =
        await api<UploadBulkResponse>(
          "/upload/bulk",
          {
            method: "POST",
            body: formData,
          },
        );

      const uploadedFiles = extractUploadedFiles(
        uploadResponse,
        [file],
      );

      const uploadedFile = uploadedFiles[0];

      if (!uploadedFile?.url) {
        throw new Error(
          "The file was uploaded but no document URL was returned.",
        );
      }

      /*
       * Step 2: Register the Cloudinary URL in the
       * document vault.
       */
      const vaultResponse =
        await api<DocumentVaultResponse>(
          "/document-vault/upload",
          {
            method: "POST",
            body: JSON.stringify({
              property_id: propertyId,
              document_name:
                documentDefinition.title ||
                file.name,
              document_type:
                documentDefinition.id === "title-deed"
                  ? "title_deed"
                  : documentDefinition.id === "owner-id"
                    ? "owner_id"
                    : documentDefinition.id === "tax-clearance"
                      ? "tax_clearance"
                      : "title_deed",
              document_url: uploadedFile.url,
            }),
          },
        );

      const savedDocument =
        vaultResponse.data?.document;

      setDocuments((current) =>
        current.map((document) =>
          document.id === id
            ? {
                ...document,
                status: "uploaded",
                fileName: file.name,
                fileSize: formatFileSize(file.size),
                file,
                ...(savedDocument
                  ? {
                      id: savedDocument.id,
                    }
                  : {}),
              }
            : document,
        ),
      );

      showMessage(
        "Document uploaded successfully and sent for verification.",
      );
    } catch (error) {
      showMessage(
        error instanceof Error
          ? error.message
          : "Unable to upload document.",
      );
    } finally {
      setUploadingDocumentId(null);
    }
  };

  /*
   * DELETE /api/v1/document-vault/:id
   *
   * Once a document has been registered in the vault,
   * its ID is the backend document UUID.
   */
  const deleteDocument = async (id: string) => {
    const document = documents.find(
      (item) => item.id === id,
    );

    if (!document) {
      return;
    }

    /*
     * A local/generated document ID is not necessarily a
     * backend UUID. Only call DELETE for a document that has
     * actually been created in the vault.
     */
    const hasServerDocument =
      document.status === "uploaded" &&
      Boolean(document.fileName);

    if (!hasServerDocument) {
      setDocuments((current) =>
        current.map((item) =>
          item.id === id
            ? {
                ...item,
                status: "pending",
                fileName: undefined,
                fileSize: undefined,
                file: undefined,
              }
            : item,
        ),
      );

      return;
    }

    try {
      await api(
        `/document-vault/${encodeURIComponent(id)}`,
        {
          method: "DELETE",
        },
      );

      setDocuments((current) =>
        current.map((item) =>
          item.id === id
            ? {
                ...item,
                status: "pending",
                fileName: undefined,
                fileSize: undefined,
                file: undefined,
              }
            : item,
        ),
      );

      showMessage("Document deleted successfully.");
    } catch (error) {
      showMessage(
        error instanceof Error
          ? error.message
          : "Unable to delete document.",
      );
    }
  };

  /*
   * Preview an uploaded document.
   *
   * For a document uploaded through the vault, the backend
   * returns document_url. The page can open that URL directly.
   *
   * For a file that has not yet reached the server, use the
   * local File object.
   */
  const previewDocument = async (
    document: OwnershipDocument,
  ) => {
    if (document.file) {
      const url = URL.createObjectURL(
        document.file,
      );

      window.open(
        url,
        "_blank",
        "noopener,noreferrer",
      );

      window.setTimeout(() => {
        URL.revokeObjectURL(url);
      }, 60000);

      return;
    }

    /*
     * GET /document-vault/:id
     *
     * This is useful when the document exists on the server
     * but its local File object is no longer available.
     */
    try {
      const response =
        await api<DocumentVaultResponse>(
          `/document-vault/${encodeURIComponent(
            document.id,
          )}`,
        );

      const documentUrl =
        response.data?.document?.document_url;

      if (!documentUrl) {
        showMessage(
          "The server did not return a document URL.",
        );
        return;
      }

      window.open(
        documentUrl,
        "_blank",
        "noopener,noreferrer",
      );
    } catch (error) {
      showMessage(
        error instanceof Error
          ? error.message
          : "Unable to load document.",
      );
    }
  };

  /*
   * Draft is still local because there is no supplied
   * backend draft endpoint.
   */
  const saveDraft = () => {
    const draft = {
      assets: assets.map(
        ({ file, ...asset }) => asset,
      ),
      documents: documents.map(
        ({ file, ...document }) => document,
      ),
      savedAt: new Date().toISOString(),
    };

    localStorage.setItem(
      "domyheritage-media-documents-draft",
      JSON.stringify(draft),
    );

    showMessage(
      "Media and document progress saved.",
    );
  };

  const handleContinue = () => {
    if (assets.length === 0) {
      showMessage(
        "Upload at least one property image.",
      );
      return;
    }

    navigate("/property-details");
  };

  return (
    <main className="min-h-screen bg-[#f7f9fc] pb-10 text-[#191c1e]">
      {message && (
        <div className="fixed right-4 top-20 z-[70] flex max-w-sm items-center gap-3 rounded-xl bg-[#00366c] px-4 py-3 text-sm font-medium text-white shadow-xl">
          <CheckCircle2 size={18} />
          {message}
        </div>
      )}

      <div className="mx-auto max-w-[1280px] px-5 py-8 md:px-12 md:py-10">
        <div className="mb-10 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-[#00366c] transition-opacity hover:opacity-70"
            >
              <ArrowLeft size={18} />
              Back
            </button>

            <div className="mb-2 text-sm font-semibold uppercase tracking-wider text-[#00366c]">
              Step 3 of 4
            </div>

            <h1 className="text-3xl font-bold tracking-tight text-[#00366c] md:text-4xl">
              Media &amp; Documents
            </h1>

            <p className="mt-2 max-w-2xl text-base leading-6 text-[#424751]">
              Showcase your property with
              high-quality visual assets and provide
              the documents required for verification.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={saveDraft}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#00366c] px-5 py-3 text-sm font-semibold text-[#00366c] transition-colors hover:bg-[#00366c]/5"
            >
              <Save size={17} />
              Save Draft
            </button>

            <button
              type="button"
              onClick={handleContinue}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00366c] px-5 py-3 text-sm font-semibold text-white shadow-md transition-all hover:bg-[#0b4d91] active:scale-[0.98]"
            >
              Continue
              <ArrowLeft
                size={17}
                className="rotate-180"
              />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-8">
            <section className="rounded-[20px] border border-[#c2c6d2] bg-white p-5 md:p-6">
              <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#00366c]/10 text-[#00366c]">
                    <ImageIcon size={20} />
                  </div>

                  <div>
                    <h2 className="text-xl font-semibold text-[#191c1e]">
                      Property Gallery
                    </h2>

                    <p className="text-sm text-[#737782]">
                      Add property images for the
                      listing.
                    </p>
                  </div>
                </div>

                <span className="text-xs font-medium text-[#737782]">
                  Max 5MB per file
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <FileDropzone
                  title={
                    uploadingMedia
                      ? "Uploading..."
                      : "Upload Photos"
                  }
                  description="JPG, PNG and WEBP — maximum 5MB per file"
                  accept="image/*"
                  multiple
                  onFilesSelected={addMediaFiles}
                />

                <FileDropzone
                  title="3D Virtual Tour"
                  description="Not supported by the supplied upload API"
                  accept=".obj,.glb,.gltf,.zip"
                  variant="3d"
                  onFilesSelected={add3DTour}
                />
              </div>

              <div className="mt-8">
                <div className="mb-4 flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-[#191c1e]">
                    Uploaded Assets ({assets.length})
                  </h3>

                  <span className="text-xs text-[#737782]">
                    Select one image as the hero
                  </span>
                </div>

                {assets.length > 0 ? (
                  <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                    {assets.map((asset) => (
                      <AssetCard
                        key={asset.id}
                        asset={asset}
                        onDelete={deleteAsset}
                        onSetHero={setHero}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-[#c2c6d2] bg-[#f7f9fc] px-6 py-10 text-center">
                    <ImageIcon
                      size={32}
                      className="mx-auto text-[#737782]"
                    />

                    <p className="mt-3 font-semibold text-[#424751]">
                      No media uploaded yet
                    </p>

                    <p className="mt-1 text-sm text-[#737782]">
                      Upload your first property image
                      above.
                    </p>
                  </div>
                )}
              </div>
            </section>

            <section className="rounded-[20px] border border-[#c2c6d2] bg-white p-5 md:p-6">
              <div className="mb-5 flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#00366c]/10 text-[#00366c]">
                  <FileCheck2 size={20} />
                </div>

                <div>
                  <h2 className="text-xl font-semibold text-[#191c1e]">
                    Ownership Documents
                  </h2>

                  <p className="text-sm text-[#737782]">
                    Provide the documents required for
                    property verification.
                  </p>
                </div>
              </div>

              <div className="mb-5 flex gap-3 rounded-xl border border-[#795900]/20 bg-[#ffc641]/10 p-4">
                <FileCheck2
                  size={19}
                  className="mt-0.5 shrink-0 text-[#795900]"
                />

                <p className="text-sm leading-5 text-[#5c4300]">
                  Documents are uploaded to Cloudinary
                  and registered in the document vault
                  for verification. Maximum file size is
                  5MB.
                </p>
              </div>

              <div className="space-y-3">
                {documents.map((document) => (
                  <OwnershipDocumentRow
                    key={document.id}
                    document={document}
                    onUpload={uploadDocument}
                    onDelete={deleteDocument}
                    onPreview={previewDocument}
                  />
                ))}
              </div>

              {uploadingDocumentId && (
                <div className="mt-4 rounded-xl bg-[#00366c]/5 px-4 py-3 text-sm font-medium text-[#00366c]">
                  Uploading document and sending it for
                  verification...
                </div>
              )}
            </section>

            <div className="flex flex-col gap-3 rounded-xl border border-[#c2c6d2] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <Video
                  size={20}
                  className="text-[#00366c]"
                />

                <p className="text-sm text-[#424751]">
                  You can add or update your media before
                  submitting the listing.
                </p>
              </div>

              <button
                type="button"
                onClick={saveDraft}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold text-[#00366c] hover:bg-[#f2f4f7]"
              >
                <Upload size={16} />
                Save progress
              </button>
            </div>
          </div>

          <div className="lg:col-span-4">
            <UploadStatus
              completeness={completeness}
              mediaCount={assets.length}
              documentCount={uploadedDocuments}
            />
          </div>
        </div>
      </div>

      <MediaDocumentsMobileNav />
    </main>
  );
}
