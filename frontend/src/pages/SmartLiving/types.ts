export interface UsageData {
  day: string;
  value: number;
}

export interface CameraFeed {
  id: number;
  title: string;
  image: string;
  location: string;
  live: boolean;
}

export interface DoorLock {
  id: number;
  name: string;
  status: "locked" | "unlocked";
  lastOpened: string;
}

export interface ClimateSettings {
  mode: "Auto" | "Manual";
  temperature: number;
  targetTemperature: number;
  fanSpeed: "Low" | "Medium" | "High";
}

export interface Lighting {
  id: number;
  icon: string;
  title: string;
  status: string;
  active: boolean;
  scene?: boolean;
}

export interface UsageCard {
  title: string;
  subtitle: string;
  icon: string;
  percentage: string;
  trend: "up" | "down";
  data: UsageData[];
}

export interface WelcomeData {
  title: string;
  subtitle: string;
}
