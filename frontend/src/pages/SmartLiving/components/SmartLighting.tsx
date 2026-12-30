import {
  Lightbulb,
  Bed,
  Trees,
  PartyPopper,
} from "lucide-react";

import Card from "../../../components/Card/Card";
import Heading from "../../../components/Heading";
import Text from "../../../components/Text";
import Icon from "../../../components/Icon";

export default function SmartLighting() {
  const lights = [
    {
      id: 1,
      icon: Lightbulb,
      title: "Living Room",
      status: "80% Intensity",
      active: true,
    },
    {
      id: 2,
      icon: Bed,
      title: "Bedroom",
      status: "Off",
      active: false,
    },
    {
      id: 3,
      icon: Trees,
      title: "Backyard",
      status: "100% Intensity",
      active: true,
    },
    {
      id: 4,
      icon: PartyPopper,
      title: "Party Scene",
      status: "Presets Applied",
      scene: true,
    },
  ];

  return (
    <Card className="rounded-[20px] border border-outline-variant bg-surface-container-lowest p-6 shadow-sm">
      <Heading className="mb-6 text-2xl font-bold text-primary">
        Smart Lighting
      </Heading>

      <div className="grid grid-cols-2 gap-4">
        {lights.map((light) => (
          <button
            key={light.id}
            type="button"
            className={`group rounded-xl p-4 text-left transition-all duration-200 ${
              light.scene
                ? "bg-primary text-white shadow-lg"
                : "bg-surface-container hover:bg-primary-container"
            }`}
          >
            <div className="mb-4 flex items-center justify-between">
              <Icon
                icon={light.icon}
                color={light.scene ? "white" : "primary"}
                className="h-6 w-6"
              />

              {!light.scene && (
                <div
                  className={`relative h-5 w-10 rounded-full ${
                    light.active
                      ? "bg-primary"
                      : "bg-outline-variant"
                  }`}
                >
                  <span
                    className={`absolute top-1 h-3 w-3 rounded-full bg-white transition-all ${
                      light.active ? "right-1" : "left-1"
                    }`}
                  />
                </div>
              )}
            </div>

            <Heading
              className={`text-base font-semibold ${
                light.scene
                  ? "text-white"
                  : "text-on-surface group-hover:text-white"
              }`}
            >
              {light.title}
            </Heading>

            <Text
              className={`mt-1 text-sm ${
                light.scene
                  ? "text-white/70"
                  : "text-on-surface-variant group-hover:text-white/70"
              }`}
            >
              {light.status}
            </Text>
          </button>
        ))}
      </div>
    </Card>
  );
}
