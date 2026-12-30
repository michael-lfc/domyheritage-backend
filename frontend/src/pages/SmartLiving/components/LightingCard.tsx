import type { LucideIcon } from "lucide-react";
import Card from "../../../components/Card/Card";
import Heading from "../../../components/Heading";
import Text from "../../../components/Text";
import Icon from "../../../components/Icon";

interface LightingCardProps {
  icon: LucideIcon;
  title: string;
  status: string;
  active?: boolean;
  scene?: boolean;
}

export default function LightingCard({
  icon,
  title,
  status,
  active = false,
  scene = false,
}: LightingCardProps) {
  return (
    <Card
      className={`group cursor-pointer rounded-xl p-4 transition-all duration-200 ${
        scene
          ? "bg-primary text-white shadow-lg"
          : "bg-surface-container hover:bg-primary-container"
      }`}
    >
      <div className="mb-4 flex items-center justify-between">
        <Icon
          icon={icon}
          color={scene ? "white" : "primary"}
          className="h-6 w-6"
        />

        {!scene && (
          <div
            className={`relative h-5 w-10 rounded-full transition-colors ${
              active ? "bg-primary" : "bg-outline-variant"
            }`}
          >
            <span
              className={`absolute top-1 h-3 w-3 rounded-full bg-white transition-all ${
                active ? "right-1" : "left-1"
              }`}
            />
          </div>
        )}
      </div>

      <Heading
        className={`text-base font-semibold ${
          scene
            ? "text-white"
            : "text-on-surface group-hover:text-white"
        }`}
      >
        {title}
      </Heading>

      <Text
        className={`mt-1 text-sm ${
          scene
            ? "text-white/70"
            : "text-on-surface-variant group-hover:text-white/70"
        }`}
      >
        {status}
      </Text>
    </Card>
  );
}
