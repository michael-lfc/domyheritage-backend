import { CheckCircle2 } from "lucide-react";

interface PaymentMethodCardProps {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  status: string;
}

export default function PaymentMethodCard({
  icon,
  title,
  subtitle,
  status,
}: PaymentMethodCardProps) {
  return (
    <div className="flex items-center justify-between rounded-xl border border-outline-variant/30 bg-surface-container-low p-4 transition-all duration-300 hover:border-primary/30 hover:shadow-md">

      <div className="flex items-center gap-4">

        <div className="flex h-12 w-12 items-center justify-center rounded-lg border border-outline-variant bg-white shadow-sm">
          {icon}
        </div>

        <div>
          <h4 className="font-semibold text-primary">
            {title}
          </h4>

          <p className="mt-1 text-sm text-on-surface-variant">
            {subtitle}
          </p>
        </div>

      </div>

      <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-3 py-1 text-xs font-bold uppercase text-green-700">

        <CheckCircle2 size={14} />

        {status}

      </span>

    </div>
  );
}
