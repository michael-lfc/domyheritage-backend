import { useState } from "react";
import { ArrowLeft, ArrowRight, Check, Upload } from "lucide-react";

import ListingProgress from "./components/ListingProgress";
import PropertyEssentialsStep from "./components/PropertyEssentialsStep";
import LocationDetailsStep from "./components/LocationDetailsStep";
import MediaReviewStep from "./components/MediaReviewStep";

import type { PropertyInformationForm } from "./types";
import { api } from "../../services/api";

const TOTAL_STEPS = 3;

const STEP_TITLES = [
  "Property Essentials",
  "Location & Details",
  "Media & Review",
];

const INITIAL_FORM: PropertyInformationForm = {
  title: "",
  category: "residential",
  price: "",
  address: "",
  description: "",
  images: [],
};

interface UploadResponse {
  success?: boolean;
  data?: unknown;
  message?: string;
}

interface PropertyResponse {
  success?: boolean;
  data?: {
    success?: boolean;
    data?: {
      message?: string;
      property?: {
        id?: string;
        property_title?: string;
        status?: string;
      };
    };
  };
  message?: string;
}

function extractUploadedUrls(response: UploadResponse): string[] {
  const urls: string[] = [];

  const collect = (value: unknown): void => {
    if (typeof value === "string") {
      if (
        value.startsWith("http://") ||
        value.startsWith("https://")
      ) {
        urls.push(value);
      }
      return;
    }

    if (Array.isArray(value)) {
      value.forEach(collect);
      return;
    }

    if (value && typeof value === "object") {
      const object = value as Record<string, unknown>;

      [
        "secure_url",
        "url",
        "image_url",
        "file_url",
        "path",
      ].forEach((key) => {
        if (typeof object[key] === "string") {
          collect(object[key]);
        }
      });

      Object.values(object).forEach((nestedValue) => {
        if (
          typeof nestedValue === "object" &&
          nestedValue !== null
        ) {
          collect(nestedValue);
        }
      });
    }
  };

  collect(response.data);

  return [...new Set(urls)];
}

export default function PropertyInformation() {
  const [currentStep, setCurrentStep] = useState(1);
  const [form, setForm] =
    useState<PropertyInformationForm>(INITIAL_FORM);

  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const updateField = (
    field: keyof PropertyInformationForm,
    value: string,
  ) => {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));

    setError("");
  };

  const updateImages = (images: File[]) => {
    setForm((previous) => ({
      ...previous,
      images,
    }));

    setError("");
  };

  const validateCurrentStep = () => {
    if (currentStep === 1) {
      if (!form.title.trim()) {
        setError("Please enter a property title.");
        return false;
      }

      if (!form.price.trim()) {
        setError("Please enter the property price.");
        return false;
      }
    }

    if (currentStep === 2) {
      if (!form.address.trim()) {
        setError("Please enter the property address.");
        return false;
      }

      if (form.description.trim().length < 20) {
        setError(
          "Property description must be at least 20 characters.",
        );
        return false;
      }
    }

    if (currentStep === 3) {
      if (!form.images.length) {
        setError("Please upload at least one property image.");
        return false;
      }
    }

    setError("");
    return true;
  };

  const handleNext = () => {
    if (!validateCurrentStep()) {
      return;
    }

    if (currentStep < TOTAL_STEPS) {
      setCurrentStep((step) => step + 1);
    }
  };

  const handleBack = () => {
    setError("");

    if (currentStep > 1) {
      setCurrentStep((step) => step - 1);
    }
  };

  const uploadImages = async (): Promise<string[]> => {
    if (!form.images.length) {
      return [];
    }

    const formData = new FormData();

    form.images.forEach((file) => {
      formData.append("files", file);
    });

    const response = await api<UploadResponse>(
      "/upload/bulk",
      {
        method: "POST",
        body: formData,
      },
    );

    return extractUploadedUrls(response);
  };

  const createProperty = async (imageUrls: string[]) => {
    const numericPrice = Number(
      form.price.replace(/[^0-9.]/g, ""),
    );

    const payload = {
      property_title: form.title.trim(),

      /*
       * The current page's category is used as the property type.
       * The API's property_category is the listing purpose.
       * Until the UI exposes buy/rent/sell separately, use "buy".
       */
      property_type: form.category,

      property_category: "buy",

      price: Number.isFinite(numericPrice)
        ? numericPrice
        : 0,

      currency: "NGN",

      address: form.address.trim(),

      /*
       * The current UI only collects an address, so these remain
       * empty until city/state/country fields are added to the UI.
       */
      city: "",
      state: "",
      country: "Nigeria",

      property_description: form.description.trim(),

      images: imageUrls,
    };

    return api<PropertyResponse>(
      "/property",
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
    );
  };

  const handleSubmit = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();

    if (!validateCurrentStep() || submitting) {
      return;
    }

    setSubmitting(true);
    setError("");

    try {
      /*
       * 1. Upload property images to Cloudinary.
       */
      const imageUrls = await uploadImages();

      if (form.images.length && !imageUrls.length) {
        throw new Error(
          "The images could not be uploaded. Please try again.",
        );
      }

      /*
       * 2. Create the property using the uploaded image URLs.
       */
      const result = await createProperty(imageUrls);

      const success =
        result?.success === true ||
        result?.data?.success === true;

      if (!success) {
        throw new Error(
          result?.data?.data?.message ||
            result?.message ||
            "Property submission failed.",
        );
      }

      /*
       * 3. Show the existing success UI.
       */
      setSubmitted(true);
    } catch (submissionError) {
      console.error(
        "Property submission failed:",
        submissionError,
      );

      setError(
        submissionError instanceof Error
          ? submissionError.message
          : "Unable to submit property. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <main className="min-h-[calc(100vh-80px)] bg-[#f7f9fc] px-5 py-10 md:px-8 lg:px-12">
        <div className="mx-auto flex min-h-[70vh] max-w-[800px] items-center justify-center">
          <section className="w-full rounded-[20px] border border-slate-200 bg-white p-8 text-center shadow-[0_10px_20px_rgba(11,77,145,0.05)] md:p-12">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
              <Check className="h-8 w-8 text-primary" />
            </div>

            <h1 className="mt-6 text-2xl font-bold text-slate-900 md:text-3xl">
              Property submitted successfully
            </h1>

            <p className="mx-auto mt-3 max-w-lg text-sm leading-6 text-slate-500 md:text-base">
              Your property listing has been submitted for review.
              Our verification team will review the information before
              it becomes available to buyers.
            </p>
          </section>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-[calc(100vh-80px)] bg-[#f7f9fc] px-5 py-8 pb-10 md:px-8 md:py-12 lg:px-12">
      <div className="mx-auto w-full max-w-[800px]">
        <ListingProgress
          currentStep={currentStep}
          totalSteps={TOTAL_STEPS}
          title={STEP_TITLES[currentStep - 1]}
        />

        <form
          onSubmit={handleSubmit}
          className="rounded-[20px] border border-slate-200 bg-white p-6 shadow-[0_10px_20px_rgba(11,77,145,0.05)] md:p-10"
        >
          <div className="min-h-[300px]">
            {currentStep === 1 && (
              <PropertyEssentialsStep
                form={form}
                onChange={updateField}
              />
            )}

            {currentStep === 2 && (
              <LocationDetailsStep
                form={form}
                onChange={updateField}
              />
            )}

            {currentStep === 3 && (
              <MediaReviewStep
                form={form}
                onImagesChange={updateImages}
              />
            )}
          </div>

          {error && (
            <div
              role="alert"
              className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600"
            >
              {error}
            </div>
          )}

          <div className="mt-8 flex items-center justify-between gap-4 border-t border-slate-200 pt-6">
            <button
              type="button"
              onClick={handleBack}
              disabled={currentStep === 1 || submitting}
              className={`flex items-center gap-2 rounded-xl border border-primary px-5 py-3 text-sm font-semibold text-primary transition ${
                currentStep === 1
                  ? "pointer-events-none invisible"
                  : "hover:bg-primary/5"
              }`}
            >
              <ArrowLeft className="h-4 w-4" />
              Back
            </button>

            {currentStep < TOTAL_STEPS ? (
              <button
                type="button"
                onClick={handleNext}
                disabled={submitting}
                className="flex items-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-white shadow-md transition hover:opacity-90 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
              >
                Continue
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={submitting}
                className="flex items-center gap-2 rounded-xl bg-secondary-container px-6 py-3 text-sm font-semibold text-[#5c4300] shadow-md transition hover:opacity-90 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting
                  ? "Submitting..."
                  : "List Property"}

                <Upload className="h-4 w-4" />
              </button>
            )}
          </div>
        </form>
      </div>
    </main>
  );
}
