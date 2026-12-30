import type { Lighting } from "../types";

export const lightingData: Lighting[] = [
  {
    id: 1,
    icon: "lightbulb",
    title: "Living Room",
    status: "80% Intensity",
    active: true,
  },
  {
    id: 2,
    icon: "bed",
    title: "Bedroom",
    status: "Off",
    active: false,
  },
  {
    id: 3,
    icon: "deck",
    title: "Backyard",
    status: "100% Intensity",
    active: true,
  },
  {
    id: 4,
    icon: "celebration",
    title: "Party Scene",
    status: "Presets Applied",
    active: true,
    scene: true,
  },
];
