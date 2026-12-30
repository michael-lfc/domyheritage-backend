import type { PropertyInformationForm } from "../types";

interface PropertyEssentialsStepProps {
  form: PropertyInformationForm;
  onChange: (
    field: keyof PropertyInformationForm,
    value: string
  ) => void;
}

export default function PropertyEssentialsStep({
  form,
  onChange,
}: PropertyEssentialsStepProps) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="space-y-2 md:col-span-2">
          <label
            htmlFor="property-title"
            className="flex items-center gap-1 text-sm font-semibold text-slate-900"
          >
            Property Title
            <span className="text-red-600">*</span>
          </label>

          <input
            id="property-title"
            type="text"
            value={form.title}
            onChange={(event) =>
              onChange("title", event.target.value)
            }
            placeholder="e.g. Luxury Penthouse with Atlantic View"
            className="h-14 w-full rounded-xl border border-transparent bg-slate-100 px-4 text-base text-slate-900 outline-none transition focus:border-primary focus:bg-white focus:ring-1 focus:ring-primary"
            required
          />

          <p className="text-xs text-slate-500">
            Use a descriptive title to attract more buyers.
          </p>
        </div>

        <div className="space-y-2">
          <label
            htmlFor="property-category"
            className="text-sm font-semibold text-slate-900"
          >
            Category
          </label>

          <select
            id="property-category"
            value={form.category}
            onChange={(event) =>
              onChange(
                "category",
                event.target.value as PropertyInformationForm["category"]
              )
            }
            className="h-14 w-full appearance-none rounded-xl border border-transparent bg-slate-100 px-4 text-base text-slate-900 outline-none transition focus:border-primary focus:bg-white focus:ring-1 focus:ring-primary"
          >
            <option value="residential">Residential</option>
            <option value="commercial">Commercial</option>
            <option value="land">Land / Plot</option>
          </select>
        </div>

        <div className="space-y-2">
          <label
            htmlFor="property-price"
            className="text-sm font-semibold text-slate-900"
          >
            Price / Rate
          </label>

          <div className="relative">
            <input
              id="property-price"
              type="number"
              min="0"
              value={form.price}
              onChange={(event) =>
                onChange("price", event.target.value)
              }
              placeholder="0.00"
              className="h-14 w-full rounded-xl border border-transparent bg-slate-100 px-4 pr-16 text-base text-slate-900 outline-none transition focus:border-primary focus:bg-white focus:ring-1 focus:ring-primary"
            />

            <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-500">
              USD
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
