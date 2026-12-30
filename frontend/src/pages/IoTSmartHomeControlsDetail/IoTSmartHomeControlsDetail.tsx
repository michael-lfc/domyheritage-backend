import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  AirVent,
  ArrowLeft,
  Bell,
  Bolt,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CloudSun,
  Droplets,
  Fan,
  Gauge,
  Home,
  KeyRound,
  Lightbulb,
  Lock,
  Maximize2,
  Menu,
  Mic,
  Minus,
  MoreVertical,
  Plus,
  ShieldCheck,
  Sun,
  Thermometer,
  TrendingDown,
  Unlock,
  UserRound,
  Waves,
  Wind,
  Zap,
} from "lucide-react";

type Scene = "Relax" | "Secure" | "Bright";
type ClimateMode = "cool" | "heat" | "fan";

const scenes: Array<{
  name: Scene;
  icon: typeof Sun;
  description: string;
}> = [
  {
    name: "Relax",
    icon: Sun,
    description: "Soft lighting and comfortable climate",
  },
  {
    name: "Secure",
    icon: ShieldCheck,
    description: "Security-focused home mode",
  },
  {
    name: "Bright",
    icon: Lightbulb,
    description: "Maximum lighting for activity",
  },
];

const sensors = [
  {
    label: "Humidity",
    value: "42%",
    status: "Normal",
    icon: Droplets,
  },
  {
    label: "Air Quality",
    value: "Excellent",
    status: "Healthy",
    icon: Wind,
  },
  {
    label: "Energy Today",
    value: "12.4 kWh",
    status: "8% lower",
    icon: Zap,
  },
  {
    label: "Water Flow",
    value: "Normal",
    status: "No leaks",
    icon: Waves,
  },
];

const climateModes: Array<{
  id: ClimateMode;
  label: string;
  icon: typeof AirVent;
}> = [
  {
    id: "cool",
    label: "Cool",
    icon: AirVent,
  },
  {
    id: "heat",
    label: "Heat",
    icon: Thermometer,
  },
  {
    id: "fan",
    label: "Fan",
    icon: Fan,
  },
];

export default function IoTSmartHomeControlsDetail() {
  const [temperature, setTemperature] = useState(22);
  const [climateMode, setClimateMode] =
    useState<ClimateMode>("heat");
  const [selectedScene, setSelectedScene] =
    useState<Scene>("Secure");
  const [brightness, setBrightness] = useState(75);
  const [entryLocked, setEntryLocked] = useState(true);
  const [garageLocked, setGarageLocked] = useState(true);
  const [showMenu, setShowMenu] = useState(false);
  const [showEnergyReport, setShowEnergyReport] =
    useState(false);
  const [showCamera, setShowCamera] = useState(false);
  const [showAssistant, setShowAssistant] =
    useState(false);
  const [showMobileMenu, setShowMobileMenu] =
    useState(false);

  const adjustTemperature = (amount: number) => {
    setTemperature((current) =>
      Math.min(30, Math.max(16, current + amount)),
    );
  };

  const handleSceneChange = (scene: Scene) => {
    setSelectedScene(scene);

    if (scene === "Relax") {
      setBrightness(45);
      setClimateMode("cool");
      setTemperature(22);
    }

    if (scene === "Secure") {
      setBrightness(75);
      setClimateMode("heat");
      setTemperature(22);
      setEntryLocked(true);
      setGarageLocked(true);
    }

    if (scene === "Bright") {
      setBrightness(100);
      setClimateMode("fan");
      setTemperature(21);
    }
  };

  const toggleEntryLock = () => {
    setEntryLocked((current) => !current);
  };

  const toggleGarageLock = () => {
    setGarageLocked((current) => !current);
  };

  const emergencyUnlock = () => {
    setEntryLocked(false);
    setGarageLocked(false);
  };

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-slate-900">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() =>
                setShowMobileMenu((current) => !current)
              }
              className="rounded-xl p-2 text-slate-600 hover:bg-slate-100 md:hidden"
              aria-label="Open menu"
            >
              <Menu size={21} />
            </button>

            <Link
              to="/dashboard"
              className="flex items-center gap-2 font-bold text-[#00366c]"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#00366c] text-white">
                <Home size={19} />
              </div>
              <span className="hidden sm:block">
                DomyHeritage
              </span>
            </Link>
          </div>

          <div className="hidden items-center gap-2 text-sm text-slate-500 sm:flex">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            Home Online
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              className="relative rounded-xl p-2.5 text-slate-600 hover:bg-slate-100"
              aria-label="Notifications"
            >
              <Bell size={20} />
              <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-red-500" />
            </button>

            <Link
              to="/profile"
              className="hidden rounded-xl p-2 text-slate-600 hover:bg-slate-100 sm:block"
              aria-label="Profile"
            >
              <UserRound size={20} />
            </Link>
          </div>
        </div>

        {showMobileMenu && (
          <div className="border-t border-slate-100 bg-white px-4 py-3 md:hidden">
            <div className="flex flex-col gap-1">
              <Link
                to="/dashboard"
                onClick={() => setShowMobileMenu(false)}
                className="rounded-xl px-4 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Dashboard
              </Link>
              <Link
                to="/smart-living"
                onClick={() => setShowMobileMenu(false)}
                className="rounded-xl px-4 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Smart Living
              </Link>
              <Link
                to="/profile"
                onClick={() => setShowMobileMenu(false)}
                className="rounded-xl px-4 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Profile
              </Link>
            </div>
          </div>
        )}
      </header>

      <main className="mx-auto max-w-[1280px] px-4 pb-28 pt-6 sm:px-6 lg:pb-10">
        {/* Breadcrumb */}
        <div className="mb-6 flex items-center gap-2 text-sm text-slate-500">
          <Link
            to="/dashboard"
            className="hover:text-[#00366c]"
          >
            Dashboard
          </Link>
          <ChevronRight size={15} />
          <Link
            to="/smart-living"
            className="hover:text-[#00366c]"
          >
            Smart Living
          </Link>
          <ChevronRight size={15} />
          <span className="text-slate-800">
            Smart Home Controls
          </span>
        </div>

        {/* Page heading */}
        <section className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <Link
              to="/smart-living"
              className="mb-3 inline-flex items-center gap-2 text-sm font-medium text-[#00366c] hover:underline"
            >
              <ArrowLeft size={16} />
              Back to Smart Living
            </Link>

            <h1 className="text-2xl font-bold tracking-tight text-[#00366c] sm:text-3xl">
              Smart Home Controls
            </h1>

            <p className="mt-1 text-sm text-slate-500">
              Manage your connected home from one place.
            </p>
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={() =>
                setShowMenu((current) => !current)
              }
              className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
            >
              <Home size={17} />
              Estate Residence 402
              <ChevronDown size={16} />
            </button>

            {showMenu && (
              <div className="absolute right-0 top-full z-30 mt-2 w-56 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl">
                <button
                  type="button"
                  onClick={() => setShowMenu(false)}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-slate-700 hover:bg-slate-50"
                >
                  <MoreVertical size={17} />
                  Device settings
                </button>
                <button
                  type="button"
                  onClick={() => setShowMenu(false)}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-slate-700 hover:bg-slate-50"
                >
                  <UserRound size={17} />
                  Manage household
                </button>
              </div>
            )}
          </div>
        </section>

        {/* Hero */}
        <section className="mb-6 overflow-hidden rounded-[20px] border border-slate-200 bg-white shadow-sm">
          <div className="grid lg:grid-cols-[1.4fr_0.6fr]">
            <div className="relative overflow-hidden bg-[#00366c] p-6 text-white sm:p-8">
              <div className="absolute -right-16 -top-20 h-64 w-64 rounded-full bg-white/10 blur-3xl" />
              <div className="absolute -bottom-24 left-20 h-56 w-56 rounded-full bg-blue-300/10 blur-3xl" />

              <div className="relative">
                <div className="mb-5 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm text-blue-100">
                      Estate Residence 402
                    </p>
                    <h2 className="mt-1 text-xl font-bold">
                      Your home at a glance
                    </h2>
                  </div>

                  <span className="inline-flex items-center gap-2 rounded-full bg-emerald-400/15 px-3 py-1.5 text-xs font-semibold text-emerald-100">
                    <span className="h-2 w-2 rounded-full bg-emerald-400" />
                    Security Active
                  </span>
                </div>

                <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <div className="flex items-center gap-3">
                      <CloudSun size={38} />
                      <span className="text-6xl font-light tracking-tight">
                        {temperature}°
                      </span>
                    </div>
                    <p className="mt-2 text-sm text-blue-100">
                      Comfortable indoor climate
                    </p>
                  </div>

                  <div className="text-left sm:text-right">
                    <p className="text-sm text-blue-100">
                      Updated 2 mins ago
                    </p>
                    <p className="mt-1 text-sm font-semibold">
                      18 devices connected
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setShowEnergyReport(true)
                  }
                  className="mt-7 inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-[#00366c] hover:bg-blue-50"
                >
                  <Activity size={17} />
                  View Energy Report
                </button>
              </div>
            </div>

            <div className="flex flex-col justify-center p-6 sm:p-8">
              <div className="mb-5 flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-[#00366c]">
                  <Gauge size={21} />
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    Home efficiency
                  </p>
                  <p className="text-xs text-slate-500">
                    Current performance
                  </p>
                </div>
              </div>

              <div className="mb-4 flex items-end justify-between">
                <span className="text-4xl font-bold text-[#00366c]">
                  92%
                </span>
                <span className="inline-flex items-center gap-1 text-sm font-semibold text-emerald-600">
                  <TrendingDown size={15} />
                  8%
                </span>
              </div>

              <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-[#00366c]"
                  style={{ width: "92%" }}
                />
              </div>

              <p className="mt-3 text-xs text-slate-500">
                Your home is operating efficiently today.
              </p>
            </div>
          </div>
        </section>

        {/* Climate */}
        <section className="mb-6 rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h2 className="font-bold text-slate-900">
                Climate control
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Adjust your indoor temperature and climate mode.
              </p>
            </div>
            <Thermometer
              className="text-[#00366c]"
              size={23}
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
            <div className="rounded-2xl bg-slate-50 p-5">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-slate-600">
                  Target temperature
                </span>
                <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-500 shadow-sm">
                  16–30°C
                </span>
              </div>

              <div className="mt-7 flex items-center justify-center gap-7">
                <button
                  type="button"
                  onClick={() =>
                    adjustTemperature(-1)
                  }
                  className="flex h-11 w-11 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-sm hover:bg-slate-100"
                  aria-label="Decrease temperature"
                >
                  <Minus size={19} />
                </button>

                <div className="text-center">
                  <span className="text-5xl font-bold text-[#00366c]">
                    {temperature}°
                  </span>
                  <p className="mt-1 text-xs text-slate-500">
                    Celsius
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    adjustTemperature(1)
                  }
                  className="flex h-11 w-11 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-sm hover:bg-slate-100"
                  aria-label="Increase temperature"
                >
                  <Plus size={19} />
                </button>
              </div>
            </div>

            <div>
              <p className="mb-3 text-sm font-semibold text-slate-800">
                Climate mode
              </p>

              <div className="grid grid-cols-3 gap-3">
                {climateModes.map((mode) => {
                  const Icon = mode.icon;
                  const active =
                    climateMode === mode.id;

                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() =>
                        setClimateMode(mode.id)
                      }
                      className={`rounded-2xl border p-4 text-left transition ${
                        active
                          ? "border-[#00366c] bg-blue-50 text-[#00366c]"
                          : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      <Icon size={21} />
                      <p className="mt-3 text-sm font-semibold">
                        {mode.label}
                      </p>
                      <p className="mt-1 text-xs opacity-70">
                        {active ? "Active" : "Select"}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Lighting */}
        <section className="mb-6 rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-bold text-slate-900">
                Lighting & scenes
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Choose a scene or control overall brightness.
              </p>
            </div>

            <div className="flex items-center gap-2 text-sm text-slate-500">
              <Lightbulb size={17} />
              7/9 rooms active
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="grid gap-3 sm:grid-cols-3">
              {scenes.map((scene) => {
                const Icon = scene.icon;
                const active =
                  selectedScene === scene.name;

                return (
                  <button
                    key={scene.name}
                    type="button"
                    onClick={() =>
                      handleSceneChange(scene.name)
                    }
                    className={`rounded-2xl border p-4 text-left transition ${
                      active
                        ? "border-[#00366c] bg-blue-50"
                        : "border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    <div
                      className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                        active
                          ? "bg-[#00366c] text-white"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      <Icon size={19} />
                    </div>

                    <p className="mt-3 text-sm font-bold text-slate-900">
                      {scene.name}
                    </p>
                    <p className="mt-1 text-xs leading-5 text-slate-500">
                      {scene.description}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="rounded-2xl bg-slate-50 p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    Brightness
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    All connected lights
                  </p>
                </div>

                <span className="text-lg font-bold text-[#00366c]">
                  {brightness}%
                </span>
              </div>

              <input
                type="range"
                min="0"
                max="100"
                value={brightness}
                onChange={(event) =>
                  setBrightness(
                    Number(event.target.value),
                  )
                }
                className="mt-7 w-full accent-[#00366c]"
              />

              <div className="mt-2 flex justify-between text-xs text-slate-400">
                <span>Off</span>
                <span>50%</span>
                <span>100%</span>
              </div>

              <div className="mt-6 flex items-center justify-between border-t border-slate-200 pt-4">
                <span className="text-sm text-slate-500">
                  Power draw
                </span>
                <span className="text-sm font-bold text-slate-800">
                  186 W
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Security */}
        <section className="mb-6 rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-6">
            <h2 className="font-bold text-slate-900">
              Home security
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Monitor and control the security zones in your home.
            </p>
          </div>

          <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
            <div className="relative min-h-[260px] overflow-hidden rounded-2xl bg-slate-900">
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="absolute h-56 w-56 rounded-full border border-white/10" />
                <div className="absolute h-40 w-40 rounded-full border border-white/10" />
                <Camera
                  size={45}
                  className="text-white/50"
                />
              </div>

              <div className="absolute left-4 top-4 flex items-center gap-2 rounded-full bg-black/40 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur">
                <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
                Live camera
              </div>

              <button
                type="button"
                onClick={() => setShowCamera(true)}
                className="absolute right-4 top-4 rounded-xl bg-black/40 p-2 text-white backdrop-blur hover:bg-black/60"
                aria-label="Open camera"
              >
                <Maximize2 size={17} />
              </button>

              <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between">
                <div>
                  <p className="text-sm font-semibold text-white">
                    Main entrance
                  </p>
                  <p className="mt-1 text-xs text-white/60">
                    Camera online
                  </p>
                </div>

                <span className="rounded-lg bg-emerald-500/20 px-2 py-1 text-xs font-semibold text-emerald-300">
                  Secure
                </span>
              </div>
            </div>

            <div className="space-y-3">
              <div className="rounded-2xl border border-slate-200 p-4">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#00366c]">
                      {entryLocked ? (
                        <Lock size={19} />
                      ) : (
                        <Unlock size={19} />
                      )}
                    </div>

                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        Entry door
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        {entryLocked
                          ? "Locked"
                          : "Unlocked"}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={toggleEntryLock}
                    className={`relative h-7 w-12 rounded-full transition ${
                      entryLocked
                        ? "bg-[#00366c]"
                        : "bg-slate-300"
                    }`}
                    aria-label="Toggle entry door"
                  >
                    <span
                      className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition ${
                        entryLocked
                          ? "left-6"
                          : "left-1"
                      }`}
                    />
                  </button>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 p-4">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#00366c]">
                      {garageLocked ? (
                        <Lock size={19} />
                      ) : (
                        <Unlock size={19} />
                      )}
                    </div>

                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        Garage
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        {garageLocked
                          ? "Locked"
                          : "Unlocked"}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={toggleGarageLock}
                    className={`relative h-7 w-12 rounded-full transition ${
                      garageLocked
                        ? "bg-[#00366c]"
                        : "bg-slate-300"
                    }`}
                    aria-label="Toggle garage lock"
                  >
                    <span
                      className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition ${
                        garageLocked
                          ? "left-6"
                          : "left-1"
                      }`}
                    />
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={emergencyUnlock}
                className="flex w-full items-center justify-center gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-bold text-red-600 hover:bg-red-100"
              >
                <Unlock size={17} />
                Emergency Unlock
              </button>
            </div>
          </div>
        </section>

        {/* Sensors */}
        <section className="mb-6 rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="font-bold text-slate-900">
                Home sensors
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Current readings from your connected sensors.
              </p>
            </div>

            <button
              type="button"
              className="text-sm font-semibold text-[#00366c] hover:underline"
            >
              View all
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {sensors.map((sensor) => {
              const Icon = sensor.icon;

              return (
                <div
                  key={sensor.label}
                  className="rounded-2xl bg-slate-50 p-4"
                >
                  <div className="flex items-center justify-between">
                    <Icon
                      size={19}
                      className="text-[#00366c]"
                    />
                    <CheckCircle2
                      size={16}
                      className="text-emerald-500"
                    />
                  </div>

                  <p className="mt-4 text-xs font-medium text-slate-500">
                    {sensor.label}
                  </p>

                  <p className="mt-1 text-lg font-bold text-slate-900">
                    {sensor.value}
                  </p>

                  <p className="mt-1 text-xs text-emerald-600">
                    {sensor.status}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Secondary status */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#00366c]">
                <Bolt size={19} />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  Current load
                </p>
                <p className="text-xs text-slate-500">
                  Connected devices
                </p>
              </div>
            </div>

            <p className="mt-5 text-2xl font-bold text-[#00366c]">
              1.84 kW
            </p>

            <p className="mt-1 text-xs text-slate-500">
              Daily estimate: 12.4 kWh
            </p>
          </div>

          <div className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <ShieldCheck size={19} />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  Security status
                </p>
                <p className="text-xs text-slate-500">
                  All zones monitored
                </p>
              </div>
            </div>

            <p className="mt-5 text-2xl font-bold text-emerald-600">
              Optimal
            </p>

            <p className="mt-1 text-xs text-slate-500">
              All zones are secure.
            </p>
          </div>

          <div className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                <Activity size={19} />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  Connected devices
                </p>
                <p className="text-xs text-slate-500">
                  Active smart-home devices
                </p>
              </div>
            </div>

            <p className="mt-5 text-2xl font-bold text-slate-900">
              18
            </p>

            <p className="mt-1 text-xs text-slate-500">
              18 online · 0 offline
            </p>
          </div>
        </section>
      </main>

      {/* Mobile navigation */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 bg-white/95 px-2 py-2 backdrop-blur lg:hidden">
        <div className="mx-auto grid max-w-lg grid-cols-5">
          <Link
            to="/dashboard"
            className="flex flex-col items-center gap-1 rounded-xl px-2 py-2 text-[11px] font-medium text-slate-500"
          >
            <Home size={18} />
            Home
          </Link>

          <Link
            to="/explore-properties"
            className="flex flex-col items-center gap-1 rounded-xl px-2 py-2 text-[11px] font-medium text-slate-500"
          >
            <ChevronRight size={18} />
            Explore
          </Link>

          <Link
            to="/investment"
            className="flex flex-col items-center gap-1 rounded-xl px-2 py-2 text-[11px] font-medium text-slate-500"
          >
            <Bolt size={18} />
            Invest
          </Link>

          <Link
            to="/wallet"
            className="flex flex-col items-center gap-1 rounded-xl px-2 py-2 text-[11px] font-medium text-slate-500"
          >
            <KeyRound size={18} />
            Wallet
          </Link>

          <Link
            to="/profile"
            className="flex flex-col items-center gap-1 rounded-xl px-2 py-2 text-[11px] font-medium text-slate-500"
          >
            <UserRound size={18} />
            Profile
          </Link>
        </div>
      </nav>

      {/* Floating assistant */}
      <button
        type="button"
        onClick={() =>
          setShowAssistant((current) => !current)
        }
        className="fixed bottom-20 right-5 z-30 flex h-12 w-12 items-center justify-center rounded-full bg-[#00366c] text-white shadow-lg hover:bg-[#0b4d91] lg:bottom-6"
        aria-label="Smart home assistant"
      >
        <Mic size={20} />
      </button>

      {showAssistant && (
        <div className="fixed bottom-36 right-5 z-30 w-[calc(100vw-40px)] max-w-xs rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl lg:bottom-20">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#00366c]">
              <Mic size={17} />
            </div>

            <div>
              <p className="text-sm font-bold text-slate-900">
                Smart Home Assistant
              </p>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                Voice control is available locally on this page.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Energy report */}
      {showEnergyReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-lg rounded-[20px] bg-white p-5 shadow-2xl sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-[#00366c]">
                  Energy Report
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Today&apos;s home energy overview.
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  setShowEnergyReport(false)
                }
                className="rounded-xl p-2 text-slate-500 hover:bg-slate-100"
                aria-label="Close energy report"
              >
                ×
              </button>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-slate-50 p-4">
                <p className="text-xs text-slate-500">
                  Energy today
                </p>
                <p className="mt-2 text-xl font-bold text-[#00366c]">
                  12.4 kWh
                </p>
              </div>

              <div className="rounded-2xl bg-slate-50 p-4">
                <p className="text-xs text-slate-500">
                  Current load
                </p>
                <p className="mt-2 text-xl font-bold text-[#00366c]">
                  1.84 kW
                </p>
              </div>
            </div>

            <div className="mt-5 rounded-2xl border border-slate-200 p-5">
              <div className="mb-5 flex items-center justify-between">
                <span className="text-sm font-semibold text-slate-800">
                  Daily usage
                </span>
                <span className="text-xs font-semibold text-emerald-600">
                  8% lower
                </span>
              </div>

              <div className="flex h-36 items-end gap-2">
                {[42, 58, 48, 72, 64, 51, 67, 54, 76, 61, 69, 57].map(
                  (height, index) => (
                    <div
                      key={index}
                      className="flex flex-1 items-end"
                    >
                      <div
                        className="w-full rounded-t-md bg-[#00366c]/80"
                        style={{
                          height: `${height}%`,
                        }}
                      />
                    </div>
                  ),
                )}
              </div>

              <div className="mt-3 flex justify-between text-[10px] text-slate-400">
                <span>6 AM</span>
                <span>12 PM</span>
                <span>6 PM</span>
                <span>Now</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                setShowEnergyReport(false)
              }
              className="mt-5 w-full rounded-xl bg-[#00366c] px-4 py-3 text-sm font-semibold text-white hover:bg-[#0b4d91]"
            >
              Done
            </button>
          </div>
        </div>
      )}

      {/* Camera */}
      {showCamera && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4">
          <div className="w-full max-w-4xl overflow-hidden rounded-[20px] bg-slate-900 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
              <div>
                <p className="font-semibold text-white">
                  Main Entrance Camera
                </p>
                <p className="mt-1 text-xs text-white/50">
                  Live local preview
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowCamera(false)}
                className="rounded-xl px-3 py-2 text-sm text-white/70 hover:bg-white/10 hover:text-white"
              >
                Close
              </button>
            </div>

            <div className="flex min-h-[360px] items-center justify-center">
              <Camera
                size={70}
                className="text-white/30"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
