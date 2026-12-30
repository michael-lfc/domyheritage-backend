import {
  useEffect,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  FileText,
  ImagePlus,
  Loader2,
  Upload,
  X,
} from "lucide-react";
import { api } from "../../services/api";
import type {
  ListingCategory,
  PropertyPayload,
} from "../../types/property";

type FileInput = {
  file: File;
  preview?: string;
};

type ApiRecord = Record<string, unknown>;

type UploadResponse = {
  success?: boolean;
  message?: string;
  data?: unknown;
  urls?: unknown;
  files?: unknown;
  images?: unknown;
  url?: string;
  secure_url?: string;
  image_url?: string;
  file_url?: string;
};

type PropertyResponse = {
  id?: string;
  property_id?: string;
  success?: boolean;
  data?: unknown;
  property?: unknown;
};

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const MAX_IMAGES = 5;

const listingTypeMap: Record<string, ListingCategory> = {
  Lease: "lease",
  Rent: "rent",
  Buy: "buy",
  lease: "lease",
  rent: "rent",
  buy: "buy",
  Sell: "buy",
  sell: "buy",
};

const isRecord = (value: unknown): value is ApiRecord =>
  typeof value === "object" && value !== null;

const getUploadedUrls = (response: unknown): string[] => {
  const urls: string[] = [];
  const visited = new WeakSet<object>();

  const addUrl = (value: unknown) => {
    if (typeof value !== "string") return;

    const url = value.trim();

    if (/^https?:\/\/\S+$/i.test(url) && !urls.includes(url)) {
      urls.push(url);
    }
  };

  const visit = (value: unknown): void => {
    if (!value || typeof value !== "object") return;

    if (visited.has(value)) return;
    visited.add(value);

    if (Array.isArray(value)) {
      value.forEach(visit);
      return;
    }

    const record = value as ApiRecord;

    for (const key of [
      "secure_url",
      "secureUrl",
      "url",
      "image_url",
      "imageUrl",
      "file_url",
      "fileUrl",
      "document_url",
      "documentUrl",
    ]) {
      addUrl(record[key]);
    }

    for (const key of [
      "data",
      "files",
      "urls",
      "images",
      "results",
      "uploadedFiles",
      "uploaded_files",
      "result",
    ]) {
      visit(record[key]);
    }
  };

  visit(response);
  return urls;
};

const getCreatedPropertyId = (
  response: unknown,
): string | undefined => {
  const visited = new WeakSet<object>();

  const findId = (value: unknown): string | undefined => {
    if (!value || typeof value !== "object") return undefined;
    if (visited.has(value)) return undefined;
    visited.add(value);

    if (Array.isArray(value)) {
      for (const item of value) {
        const id = findId(item);
        if (id) return id;
      }
      return undefined;
    }

    const record = value as ApiRecord;

    for (const key of ["id", "property_id", "propertyId"]) {
      const candidate = record[key];

      if (
        (typeof candidate === "string" ||
          typeof candidate === "number") &&
        String(candidate).trim()
      ) {
        return String(candidate).trim();
      }
    }

    for (const key of ["data", "property", "result"]) {
      const id = findId(record[key]);
      if (id) return id;
    }

    return undefined;
  };

  return findId(response);
};

const getErrorMessage = (
  error: unknown,
  fallback: string,
): string => {
  if (error instanceof Error && error.message) return error.message;

  if (isRecord(error) && typeof error.message === "string") {
    return error.message;
  }

  return fallback;
};

export default function CreateProperty() {
  const location = useLocation();
  const navigate = useNavigate();

  const queryParams = new URLSearchParams(location.search);
  const categoryFromQuery = queryParams.get("category");
  const categoryFromSession = sessionStorage.getItem(
    "property_listing_category",
  );
  const listingType = queryParams.get("type") || "Buy";
  const selectedListingCategory =
    listingTypeMap[categoryFromQuery || ""] ||
    listingTypeMap[categoryFromSession || ""] ||
    listingTypeMap[listingType] ||
    "buy";

  const [formData, setFormData] = useState({
    property_title: "",
    property_type: "",
    property_category: selectedListingCategory,
    price: "",
    currency: "NGN",
    price_usd: "",
    price_includes_tax: false,
    address: "",
    city: "",
    state: "",
    country: "Nigeria",
    land_size: "",
    bedrooms: "",
    bathrooms: "",
    parking_spaces: "",
    property_condition: "",
    property_description: "",
    agency_fee: "",
    seller_type: "",
    seller_full_name: "",
    seller_phone_number: "",
    seller_email: "",
    inspection_approval: false,
  });

  const [images, setImages] = useState<FileInput[]>([]);
  const [documents, setDocuments] = useState<FileInput[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    return () => {
      images.forEach(({ preview }) => {
        if (preview) URL.revokeObjectURL(preview);
      });
    };
  }, [images]);

  const handleInputChange = (
    field: keyof typeof formData,
    value: string | boolean,
  ) => {
    setFormData((current) => ({
      ...current,
      [field]: value,
    }));
  };

  const handleImagesChange = (
    event: ChangeEvent<HTMLInputElement>,
  ) => {
    const selectedFiles = Array.from(event.target.files ?? []);
    event.target.value = "";

    if (!selectedFiles.length) return;

    const validFiles: File[] = [];
    const rejected: string[] = [];

    for (const file of selectedFiles) {
      if (!file.type.startsWith("image/")) {
        rejected.push(`${file.name}: not an image`);
      } else if (file.size > MAX_FILE_SIZE) {
        rejected.push(`${file.name}: exceeds 5 MB`);
      } else {
        validFiles.push(file);
      }
    }

    setImages((current) => {
      const remaining = Math.max(0, MAX_IMAGES - current.length);
      const accepted = validFiles.slice(0, remaining);
      const overflow = validFiles.length > accepted.length;

      const added = accepted.map((file) => ({
        file,
        preview: URL.createObjectURL(file),
      }));

      const messages = [
        ...rejected,
        ...(overflow
          ? [`You can upload a maximum of ${MAX_IMAGES} images.`]
          : []),
      ];

      setError(messages.join(". "));
      return [...current, ...added];
    });
  };

  const handleDocumentsChange = (
    event: ChangeEvent<HTMLInputElement>,
  ) => {
    const selectedFiles = Array.from(event.target.files ?? []);
    event.target.value = "";

    if (!selectedFiles.length) return;

    const validFiles: File[] = [];
    const rejected: string[] = [];

    for (const file of selectedFiles) {
      const validType =
        file.type === "application/pdf" ||
        file.type.startsWith("image/");

      if (!validType) {
        rejected.push(`${file.name}: unsupported document type`);
      } else if (file.size > MAX_FILE_SIZE) {
        rejected.push(`${file.name}: exceeds 5 MB`);
      } else {
        validFiles.push(file);
      }
    }

    setDocuments((current) => [
      ...current,
      ...validFiles.map((file) => ({ file })),
    ]);

    setError(rejected.join(". "));
  };

  const removeImage = (index: number) => {
    setImages((current) => {
      const selected = current[index];

      if (selected?.preview) {
        URL.revokeObjectURL(selected.preview);
      }

      return current.filter((_, fileIndex) => fileIndex !== index);
    });
  };

  const removeDocument = (index: number) => {
    setDocuments((current) =>
      current.filter((_, fileIndex) => fileIndex !== index),
    );
  };

  const uploadImages = async (): Promise<string[]> => {
    if (!images.length) return [];

    if (images.length > MAX_IMAGES) {
      throw new Error(
        `You can upload a maximum of ${MAX_IMAGES} property images.`,
      );
    }

    const body = new FormData();

    for (const { file } of images) {
      if (!file.type.startsWith("image/")) {
        throw new Error(`${file.name} is not a valid image.`);
      }

      if (file.size > MAX_FILE_SIZE) {
        throw new Error(`${file.name} exceeds the 5 MB limit.`);
      }

      body.append("files", file, file.name);
    }

    // Do not manually set Content-Type: the browser must add the
    // multipart boundary required by the backend.
    const response = await api<UploadResponse>("/upload/bulk", {
      method: "POST",
      body,
    });

    if (isRecord(response) && response.success === false) {
      throw new Error(
        typeof response.message === "string"
          ? response.message
          : "The image upload was rejected.",
      );
    }

    const imageUrls = getUploadedUrls(response);

    if (imageUrls.length !== images.length) {
      throw new Error(
        `The server returned ${imageUrls.length} usable image URL(s) ` +
          `for ${images.length} selected image(s). Property creation ` +
          "has been stopped to avoid saving a listing without its images. " +
          "Check the /upload/bulk response and its expected multipart field.",
      );
    }

    return imageUrls;
  };

  const uploadPropertyDocument = async (
    propertyId: string,
    file: File,
  ) => {
    const body = new FormData();
    body.append("file", file, file.name);

    const fileResponse = await api<UploadResponse>("/upload", {
      method: "POST",
      body,
    });

    if (isRecord(fileResponse) && fileResponse.success === false) {
      throw new Error(
        typeof fileResponse.message === "string"
          ? fileResponse.message
          : "The document file upload was rejected.",
      );
    }

    const [documentUrl] = getUploadedUrls(fileResponse);

    if (!documentUrl) {
      throw new Error(
        "The file upload returned no usable document URL.",
      );
    }

    const registrationResponse = await api<UploadResponse>(
      "/document-vault/upload",
      {
        method: "POST",
        body: JSON.stringify({
          property_id: propertyId,
          document_name: file.name,
          document_type: "title_deed",
          document_url: documentUrl,
        }),
      },
    );

    if (
      isRecord(registrationResponse) &&
      registrationResponse.success === false
    ) {
      throw new Error(
        typeof registrationResponse.message === "string"
          ? registrationResponse.message
          : "The document could not be registered.",
      );
    }
  };

  const handleSubmit = async (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!formData.property_title.trim()) {
      setError("Please enter a property title.");
      return;
    }

    if (
      !formData.price.trim() ||
      !Number.isFinite(Number(formData.price)) ||
      Number(formData.price) < 0
    ) {
      setError(formData.property_category === "rent" ? "Please enter a valid monthly rent." : "Please enter a valid property price.");
      return;
    }

    if (
      !formData.address.trim() ||
      !formData.city.trim() ||
      !formData.state.trim()
    ) {
      setError("Please complete the property location.");
      return;
    }

    if (!formData.seller_type) {
      setError("Please select a seller type.");
      return;
    }

    if (!formData.seller_full_name.trim()) {
      setError("Please enter the seller's full name.");
      return;
    }

    if (!formData.seller_phone_number.trim()) {
      setError("Please enter the seller's phone number.");
      return;
    }

    if (!formData.seller_email.trim()) {
      setError("Please enter the seller's email.");
      return;
    }

    if (!formData.inspection_approval) {
      setError(
        "Please confirm that inspection requirements are approved.",
      );
      return;
    }

    if (images.length > MAX_IMAGES) {
      setError(
        `You can upload a maximum of ${MAX_IMAGES} property images.`,
      );
      return;
    }

    if (
      [...images, ...documents].some(
        ({ file }) => file.size > MAX_FILE_SIZE,
      )
    ) {
      setError("Each uploaded file must be 5 MB or less.");
      return;
    }

    setIsSubmitting(true);

    try {
      // First upload images and obtain permanent server URLs.
      const imageUrls = await uploadImages();

      // Then persist the returned URLs with the property record.
      const payload: PropertyPayload = {
        property_title: formData.property_title.trim(),
        property_type: formData.property_type.trim(),
        property_category: formData.property_category,
        save_as_draft: true,
        price: Number(formData.price),
        currency: formData.currency.trim() || "NGN",
        price_usd: formData.price_usd
          ? Number(formData.price_usd)
          : undefined,
        price_includes_tax: formData.price_includes_tax,
        address: formData.address.trim(),
        city: formData.city.trim(),
        state: formData.state.trim(),
        country: formData.country.trim(),
        land_size: formData.land_size || undefined,
        bedrooms: formData.bedrooms
          ? Number(formData.bedrooms)
          : undefined,
        bathrooms: formData.bathrooms
          ? Number(formData.bathrooms)
          : undefined,
        parking_spaces: formData.parking_spaces
          ? Number(formData.parking_spaces)
          : undefined,
        property_condition: formData.property_condition.trim(),
        property_description: formData.property_description.trim(),
        agency_fee: formData.agency_fee
          ? Number(formData.agency_fee)
          : undefined,
        seller_type: formData.seller_type as "individual" | "agency",
        seller_full_name: formData.seller_full_name.trim(),
        seller_phone_number: formData.seller_phone_number.trim(),
        seller_email: formData.seller_email.trim(),
        inspection_approval: formData.inspection_approval,
        images: imageUrls,
      };

      const propertyResponse = await api<PropertyResponse>("/property", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      const propertyId = getCreatedPropertyId(propertyResponse);

      if (!propertyId) {
        throw new Error(
          "The property request returned no property ID. Check the creation " +
            "response before retrying to avoid creating a duplicate listing.",
        );
      }

      const documentErrors: string[] = [];

      for (const document of documents) {
        try {
          await uploadPropertyDocument(propertyId, document.file);
        } catch (documentError) {
          documentErrors.push(
            `${document.file.name}: ${getErrorMessage(
              documentError,
              "upload failed",
            )}`,
          );
        }
      }

      if (documentErrors.length) {
        setSuccess(
          `Draft property created with ${imageUrls.length} saved image(s).`,
        );
        setError(
          `Property ID: ${propertyId}. Document upload issues: ${documentErrors.join("; ")}. ` +
            "The property has been saved as a draft and has not been submitted.",
        );
        return;
      }

      const readiness = await api<{
        success?: boolean;
        data?: {
          completeness_percent?: number;
          can_submit?: boolean;
          missing_required?: string[];
          checklist?: unknown[];
        };
        message?: string;
      }>(`/property/${encodeURIComponent(propertyId)}/readiness`, {
        method: "GET",
      });

      if (!readiness.data || readiness.success === false) {
        setSuccess("Property saved successfully as a draft.");
        setError(
          `Property ID: ${propertyId}. Readiness could not be confirmed. ` +
            "Your draft has been saved and was not submitted.",
        );
        return;
      }

      if (!readiness.data.can_submit) {
        const missing = readiness.data.missing_required ?? [];

        setSuccess("Property saved successfully as a draft.");
        setError(
          `Property ID: ${propertyId}. Complete the required information before submitting.` +
            (missing.length ? ` Missing: ${missing.join(", ")}.` : "") +
            " Your draft has been saved.",
        );
        return;
      }

      await api(`/property/${encodeURIComponent(propertyId)}/submit`, {
        method: "POST",
      });

      setSuccess(
        imageUrls.length
          ? `Property created and submitted successfully with ${imageUrls.length} saved image(s).`
          : "Property created and submitted successfully.",
      );

      window.setTimeout(() => {
        navigate("/ar-surface-placement", {
          state: { propertyId },
        });
      }, 1000);
    } catch (submissionError) {
      setError(
        getErrorMessage(
          submissionError,
          "Unable to create the property. Please try again.",
        ),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const inputClass =
    "w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-[#00366c] focus:ring-2 focus:ring-[#00366c]/10";

  const labelClass = "mb-2 block text-sm font-medium text-gray-700";

  return (
    <div className="min-h-screen bg-[#f7f9fc]">
      <div className="mx-auto w-full max-w-[1280px] px-4 py-6 sm:px-6 lg:px-8">
        <div className="mb-6">
          <Link
            to="/select-listing-type"
            className="inline-flex items-center gap-2 text-sm font-medium text-[#00366c] transition hover:text-[#0b4d91]"
          >
            <ArrowLeft className="h-4 w-4" />
            Change listing type
          </Link>
        </div>

        <div className="rounded-[20px] bg-white p-5 shadow-sm sm:p-8">
          <div className="mb-8">
            <p className="mb-2 text-sm font-semibold uppercase tracking-wide text-[#D4A017]">
              {listingType}
            </p>
            <h1 className="text-2xl font-bold text-[#00366c] sm:text-3xl">
              Create Property Listing
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-gray-500">
              Add your property information, images, and supporting documents.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-6 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
            >
              <X className="mt-0.5 h-5 w-5 shrink-0" />
              <span className="break-words">{error}</span>
            </div>
          )}

          {success && (
            <div
              role="status"
              className="mb-6 flex items-start gap-3 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-700"
            >
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
              <span>{success}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-8">
            <section>
              <h2 className="mb-5 text-lg font-bold text-[#00366c]">
                Property Information
              </h2>

              <div className="mb-6 space-y-2">
                <label
                  htmlFor="property_category"
                  className={labelClass}
                >
                  Property Category <span className="text-red-500">*</span>
                </label>

                <select
                  id="property_category"
                  name="property_category"
                  required
                  value={formData.property_category}
                  onChange={(event) =>
                    handleInputChange(
                      "property_category",
                      event.target.value,
                    )
                  }
                  className={inputClass}
                >
                  <option value="buy">Buy</option>
                  <option value="lease">Lease</option>
                  <option value="rent">Rent</option>
                </select>

                <p className="text-xs text-gray-500">
                  Select whether this property is available for purchase or rent.
                </p>
              </div>

              <div className="grid gap-5 md:grid-cols-2">
                <div className="md:col-span-2">
                  <label className={labelClass}>Property title</label>
                  <input
                    required
                    value={formData.property_title}
                    onChange={(event) =>
                      handleInputChange("property_title", event.target.value)
                    }
                    placeholder="e.g. 4-Bedroom Semi-Detached Duplex"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass}>Property type</label>
                  <input
                    value={formData.property_type}
                    onChange={(event) =>
                      handleInputChange("property_type", event.target.value)
                    }
                    placeholder="e.g. Duplex"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass}>{formData.property_category === "rent" ? "Rent per month" : "Price"}</label>
                  <input
                    required
                    type="number"
                    min="0"
                    step="any"
                    value={formData.price}
                    onChange={(event) =>
                      handleInputChange("price", event.target.value)
                    }
                    placeholder={formData.property_category === "rent" ? "e.g. 250000" : "130000000"}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass}>Currency</label>
                  <input
                    value={formData.currency}
                    onChange={(event) =>
                      handleInputChange("currency", event.target.value)
                    }
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass}>Price in USD</label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={formData.price_usd}
                    onChange={(event) =>
                      handleInputChange("price_usd", event.target.value)
                    }
                    placeholder="Optional"
                    className={inputClass}
                  />
                </div>

                <div className="flex items-center">
                  <label className="flex cursor-pointer items-center gap-3 text-sm text-gray-700">
                    <input
                      type="checkbox"
                      checked={formData.price_includes_tax}
                      onChange={(event) =>
                        handleInputChange(
                          "price_includes_tax",
                          event.target.checked,
                        )
                      }
                      className="h-4 w-4 rounded border-gray-300 text-[#00366c] focus:ring-[#00366c]"
                    />
                    Price includes tax
                  </label>
                </div>
              </div>
            </section>

            <section>
              <h2 className="mb-5 text-lg font-bold text-[#00366c]">
                Location
              </h2>

              <div className="grid gap-5 md:grid-cols-2">
                <div className="md:col-span-2">
                  <label className={labelClass}>Address</label>
                  <input
                    required
                    value={formData.address}
                    onChange={(event) =>
                      handleInputChange("address", event.target.value)
                    }
                    placeholder="Property address"
                    className={inputClass}
                  />
                </div>

                {(
                  [
                    ["city", "City"],
                    ["state", "State"],
                    ["country", "Country"],
                    ["land_size", "Land size"],
                  ] as const
                ).map(([field, label]) => (
                  <div key={field}>
                    <label className={labelClass}>{label}</label>
                    <input
                      required={field !== "land_size"}
                      type={field === "land_size" ? "number" : "text"}
                      min={field === "land_size" ? "0" : undefined}
                      value={formData[field]}
                      onChange={(event) =>
                        handleInputChange(field, event.target.value)
                      }
                      placeholder={label}
                      className={inputClass}
                    />
                  </div>
                ))}
              </div>
            </section>

            <section>
              <h2 className="mb-5 text-lg font-bold text-[#00366c]">
                Property Details
              </h2>

              <div className="grid gap-5 sm:grid-cols-3">
                {(
                  [
                    ["bedrooms", "Bedrooms"],
                    ["bathrooms", "Bathrooms"],
                    ["parking_spaces", "Parking spaces"],
                  ] as const
                ).map(([field, label]) => (
                  <div key={field}>
                    <label className={labelClass}>{label}</label>
                    <input
                      type="number"
                      min="0"
                      value={formData[field]}
                      onChange={(event) =>
                        handleInputChange(field, event.target.value)
                      }
                      className={inputClass}
                    />
                  </div>
                ))}
              </div>

              <div className="mt-5 grid gap-5 md:grid-cols-2">
                <div>
                  <label className={labelClass}>Property condition</label>
                  <input
                    value={formData.property_condition}
                    onChange={(event) =>
                      handleInputChange(
                        "property_condition",
                        event.target.value,
                      )
                    }
                    placeholder="e.g. New, Good, Renovated"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass}>Agency fee</label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={formData.agency_fee}
                    onChange={(event) =>
                      handleInputChange("agency_fee", event.target.value)
                    }
                    placeholder="Optional"
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="mt-5">
                <label className={labelClass}>Property description</label>
                <textarea
                  rows={5}
                  value={formData.property_description}
                  onChange={(event) =>
                    handleInputChange(
                      "property_description",
                      event.target.value,
                    )
                  }
                  placeholder="Describe the property..."
                  className={`${inputClass} resize-y`}
                />
              </div>
            </section>

            <section>
              <h2 className="mb-5 text-lg font-bold text-[#00366c]">
                Seller Information
              </h2>

              <div className="grid gap-5 md:grid-cols-2">
                <div>
                  <label className={labelClass}>Seller type</label>
                  <select
                    required
                    value={formData.seller_type}
                    onChange={(event) =>
                      handleInputChange("seller_type", event.target.value)
                    }
                    className={inputClass}
                  >
                    <option value="">Select seller type</option>
                    <option value="individual">Individual</option>
                    <option value="agency">Agency</option>
                  </select>
                </div>

                <div>
                  <label className={labelClass}>Full name</label>
                  <input
                    required
                    value={formData.seller_full_name}
                    onChange={(event) =>
                      handleInputChange("seller_full_name", event.target.value)
                    }
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass}>Phone number</label>
                  <input
                    required
                    type="tel"
                    value={formData.seller_phone_number}
                    onChange={(event) =>
                      handleInputChange(
                        "seller_phone_number",
                        event.target.value,
                      )
                    }
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass}>Email</label>
                  <input
                    required
                    type="email"
                    value={formData.seller_email}
                    onChange={(event) =>
                      handleInputChange("seller_email", event.target.value)
                    }
                    className={inputClass}
                  />
                </div>
              </div>
            </section>

            <section>
              <h2 className="mb-2 text-lg font-bold text-[#00366c]">
                Property Images
              </h2>
              <p className="mb-5 text-sm text-gray-500">
                {images.length} of {MAX_IMAGES} images selected. Each image
                must be 5 MB or less.
              </p>

              <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-gray-200 bg-gray-50 px-6 py-10 text-center transition hover:border-[#00366c]/40 hover:bg-[#00366c]/5">
                <ImagePlus className="mb-3 h-8 w-8 text-[#00366c]" />
                <span className="text-sm font-semibold text-gray-700">
                  Upload property images
                </span>
                <span className="mt-1 text-xs text-gray-500">
                  Maximum 5 images, 5 MB each
                </span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  disabled={images.length >= MAX_IMAGES || isSubmitting}
                  className="hidden"
                  onChange={handleImagesChange}
                />
              </label>

              {images.length > 0 && (
                <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-5">
                  {images.map((image, index) => (
                    <div
                      key={`${image.file.name}-${image.file.lastModified}-${index}`}
                      className="group relative overflow-hidden rounded-xl border border-gray-200"
                    >
                      {image.preview && (
                        <img
                          src={image.preview}
                          alt={image.file.name}
                          className="h-28 w-full object-cover"
                        />
                      )}

                      <div className="truncate px-2 py-2 text-xs text-gray-600">
                        {image.file.name}
                      </div>

                      <button
                        type="button"
                        disabled={isSubmitting}
                        onClick={() => removeImage(index)}
                        className="absolute right-2 top-2 rounded-full bg-white p-1.5 text-gray-600 shadow transition hover:text-red-600 disabled:opacity-50"
                        aria-label={`Remove ${image.file.name}`}
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section>
              <h2 className="mb-5 text-lg font-bold text-[#00366c]">
                Property Documents
              </h2>

              <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-gray-200 bg-gray-50 px-6 py-10 text-center transition hover:border-[#00366c]/40 hover:bg-[#00366c]/5">
                <FileText className="mb-3 h-8 w-8 text-[#00366c]" />
                <span className="text-sm font-semibold text-gray-700">
                  Upload supporting documents
                </span>
                <span className="mt-1 text-xs text-gray-500">
                  PDF or image, maximum 5 MB each
                </span>
                <input
                  type="file"
                  accept="image/*,.pdf,application/pdf"
                  multiple
                  disabled={isSubmitting}
                  className="hidden"
                  onChange={handleDocumentsChange}
                />
              </label>

              {documents.length > 0 && (
                <div className="mt-5 space-y-3">
                  {documents.map((document, index) => (
                    <div
                      key={`${document.file.name}-${document.file.lastModified}-${index}`}
                      className="flex items-center justify-between rounded-xl border border-gray-200 bg-white p-4"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <FileText className="h-5 w-5 shrink-0 text-[#00366c]" />
                        <span className="truncate text-sm text-gray-700">
                          {document.file.name}
                        </span>
                      </div>
                      <button
                        type="button"
                        disabled={isSubmitting}
                        onClick={() => removeDocument(index)}
                        className="ml-3 rounded-lg p-2 text-gray-500 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                        aria-label={`Remove ${document.file.name}`}
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-2xl border border-gray-200 bg-gray-50 p-5">
              <label className="flex cursor-pointer items-start gap-3">
                <input
                  required
                  type="checkbox"
                  checked={formData.inspection_approval}
                  onChange={(event) =>
                    handleInputChange(
                      "inspection_approval",
                      event.target.checked,
                    )
                  }
                  className="mt-1 h-4 w-4 rounded border-gray-300 text-[#00366c] focus:ring-[#00366c]"
                />
                <span className="text-sm leading-6 text-gray-600">
                  I confirm that the property information provided is accurate
                  and that the property is available for the required
                  inspection process.
                </span>
              </label>
            </section>

            <div className="flex flex-col-reverse gap-3 border-t border-gray-100 pt-6 sm:flex-row sm:items-center sm:justify-end">
              <Link
                to="/select-listing-type"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-gray-200 px-6 py-3 text-sm font-semibold text-gray-700 transition hover:bg-gray-50"
              >
                Cancel
              </Link>

              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00366c] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#0b4d91] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Creating property...
                  </>
                ) : (
                  <>
                    <Upload className="h-4 w-4" />
                    Create property
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
