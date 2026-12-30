import { useState } from "react";
import { ChevronDown } from "lucide-react";

interface PropertyDescriptionProps {
  paragraphs: string[];
}

export default function PropertyDescription({
  paragraphs,
}: PropertyDescriptionProps) {
  const [expanded, setExpanded] = useState(false);

  return (
    <section>
      <h2 className="mb-4 text-2xl font-semibold text-[#00366c]">
        About this Property
      </h2>

      <div className="space-y-4 text-base leading-7 text-slate-600">
        <p>{paragraphs[0]}</p>

        {expanded && paragraphs.slice(1).map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
      </div>

      {paragraphs.length > 1 && (
        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-[#00366c]"
        >
          {expanded ? "Show less" : "Read more"}
          <ChevronDown
            size={16}
            className={`transition-transform ${
              expanded ? "rotate-180" : ""
            }`}
          />
        </button>
      )}
    </section>
  );
}
