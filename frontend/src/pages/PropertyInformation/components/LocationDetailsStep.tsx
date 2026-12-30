import type { PropertyInformationForm } from "../types";

interface LocationDetailsStepProps {
  form: PropertyInformationForm;
  onChange: (
    field: keyof PropertyInformationForm,
    value: string
  ) => void;
}

export default function LocationDetailsStep({
  form,
  onChange,
}: LocationDetailsStepProps) {
  const descriptionLength = form.description.length;

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <label
          htmlFor="property-address"
          className="text-sm font-semibold text-slate-900"
        >
          Property Address
        </label>

        <div className="relative">
          <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-primary">
            location_on
          </span>

          <input
            id="property-address"
            type="text"
            value={form.address}
            onChange={(event) =>
              onChange("address", event.target.value)
            }
            placeholder="Enter the full street address"
            className="h-14 w-full rounded-xl border border-transparent bg-slate-100 pl-12 pr-4 text-base text-slate-900 outline-none transition focus:border-primary focus:bg-white focus:ring-1 focus:ring-primary"
          />
        </div>
      </div>

      <div className="space-y-2">
        <label
          htmlFor="property-description"
          className="text-sm font-semibold text-slate-900"
        >
          Detailed Description
        </label>

        <textarea
          id="property-description"
          value={form.description}
          onChange={(event) =>
            onChange("description", event.target.value)
          }
          maxLength={2000}
          rows={7}
          placeholder="Describe the key features, amenities, and surroundings..."
          className="w-full resize-none rounded-xl border border-transparent bg-slate-100 p-4 text-base text-slate-900 outline-none transition focus:border-primary focus:bg-white focus:ring-1 focus:ring-primary"
        />

        <div className="flex justify-between gap-4">
          <p className="text-xs text-slate-500">
            Minimum 100 characters recommended.
          </p>

          <span className="shrink-0 text-xs text-slate-500">
            {descriptionLength} / 2000
          </span>
        </div>
      </div>
    </div>
  );
}
