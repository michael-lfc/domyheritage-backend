import { useEffect, useMemo, useState } from "react";
import { Add, Addchart, Close, Menu, NotificationsNone } from "@mui/icons-material";
import { useNavigate } from "react-router-dom";
import DeveloperMobileBottomNav from "./components/DeveloperMobileBottomNav";
import { api } from "../../services/api";

interface DeveloperConstruction {
  status?: string;
  progress?: number;
}

interface DeveloperPropertyImage {
  id?: string;
  image_url?: string;
  url?: string;
  is_primary?: boolean;
}

interface DeveloperProperty {
  id: string;
  property_title?: string;
  status?: string;
  city?: string;
  state?: string;
  is_fractional?: boolean;
  construction?: DeveloperConstruction;
  images?: DeveloperPropertyImage[];
}

interface DeveloperSummary {
  total_properties: number;
  active_constructions: number;
  completed_constructions: number;
  total_investors: number;
}

interface DeveloperDashboardData {
  role: string;
  summary: DeveloperSummary;
  recent_properties: DeveloperProperty[];
}

interface DeveloperDashboardResponse {
  success: boolean;
  data: DeveloperDashboardData;
}

interface UserProfile {
  first_name?: string;
  last_name?: string;
  avatar?: string | null;
  email?: string;
}

interface UserProfileResponse {
  success: boolean;
  data: UserProfile;
}

interface NotificationItem {
  id: string;
  title?: string;
  message?: string;
  type?: string;
  is_read?: boolean;
  created_at?: string;
}

interface NotificationResponse {
  success: boolean;
  data:
    | NotificationItem
    | NotificationItem[]
    | {
        data?: NotificationItem | NotificationItem[];
      };
}

interface ProjectForm {
  projectName: string;
  developmentType: string;
}

const DeveloperDashboard = () => {
  const navigate = useNavigate();

  const [dashboard, setDashboard] =
    useState<DeveloperDashboardData | null>(null);
  const [profile, setProfile] =
    useState<UserProfile | null>(null);
  const [notifications, setNotifications] =
    useState<NotificationItem[]>([]);

  const [loading, setLoading] = useState(true);
  const [permissionError, setPermissionError] = useState(false);

  const [menuOpen, setMenuOpen] = useState(false);
  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [selectedProject, setSelectedProject] =
    useState<DeveloperProperty | null>(null);

  const [projectForm, setProjectForm] = useState<ProjectForm>({
    projectName: "",
    developmentType: "residential",
  });

  useEffect(() => {
    let mounted = true;

    const loadDashboard = async () => {
      setLoading(true);
      setPermissionError(false);

      const [dashboardResult, profileResult, notificationResult] =
        await Promise.allSettled([
          api<DeveloperDashboardResponse>("/dashboard/developer"),
          api<UserProfileResponse>("/user/fetch-user"),
          api<NotificationResponse>("/user/my-notifications"),
        ]);

      if (!mounted) return;

      if (dashboardResult.status === "fulfilled") {
        setDashboard(dashboardResult.value.data);
      } else {
        const error = dashboardResult.reason as Error & {
          status?: number;
        };

        if (error?.status === 401) {
          navigate("/login", { replace: true });
          return;
        }

        if (error?.status === 403) {
          setPermissionError(true);
        } else {
          console.error(
            "Failed to load developer dashboard:",
            dashboardResult.reason,
          );
        }
      }

      if (profileResult.status === "fulfilled") {
        setProfile(profileResult.value.data);
      } else {
        const error = profileResult.reason as Error & {
          status?: number;
        };

        if (error?.status === 401) {
          navigate("/login", { replace: true });
          return;
        }

        console.error(
          "Failed to load developer profile:",
          profileResult.reason,
        );
      }

      if (notificationResult.status === "fulfilled") {
        const response = notificationResult.value;

        let notificationData:
          | NotificationItem
          | NotificationItem[]
          | undefined;

        if (
          response.data &&
          typeof response.data === "object" &&
          !Array.isArray(response.data) &&
          "data" in response.data
        ) {
          notificationData = response.data.data;
        } else {
          notificationData = response.data as
            | NotificationItem
            | NotificationItem[];
        }

        if (Array.isArray(notificationData)) {
          setNotifications(notificationData);
        } else if (notificationData) {
          setNotifications([notificationData]);
        } else {
          setNotifications([]);
        }
      } else {
        const error = notificationResult.reason as Error & {
          status?: number;
        };

        if (error?.status === 401) {
          navigate("/login", { replace: true });
          return;
        }

        console.error(
          "Failed to load notifications:",
          notificationResult.reason,
        );
      }

      setLoading(false);
    };

    void loadDashboard();

    return () => {
      mounted = false;
    };
  }, [navigate]);

  const summary = dashboard?.summary;

  const recentProperties = dashboard?.recent_properties ?? [];

  const unreadNotifications = useMemo(
    () =>
      notifications.filter(
        (notification) => notification.is_read !== true,
      ).length,
    [notifications],
  );

  const fullName = useMemo(() => {
    const name = [profile?.first_name, profile?.last_name]
      .filter(Boolean)
      .join(" ");

    return name || "Developer";
  }, [profile]);

  const initials = useMemo(() => {
    const first = profile?.first_name?.charAt(0) ?? "";
    const last = profile?.last_name?.charAt(0) ?? "";

    return `${first}${last}`.toUpperCase() || "D";
  }, [profile]);

  const handleCreateProject = () => {
    setProjectModalOpen(true);
    setSelectedProject(null);
  };

  const handleCloseProjectModal = () => {
    setProjectModalOpen(false);
    setProjectForm({
      projectName: "",
      developmentType: "residential",
    });
  };

  const handleOpenProject = (project: DeveloperProperty) => {
    setSelectedProject(project);
  };

  const handleCloseSelectedProject = () => {
    setSelectedProject(null);
  };

  const handleMenuNavigation = (path: string) => {
    setMenuOpen(false);
    navigate(path);
  };

  const getPropertyImage = (property: DeveloperProperty) => {
    const primaryImage = property.images?.find(
      (image) => image.is_primary,
    );

    return (
      primaryImage?.image_url ||
      primaryImage?.url ||
      property.images?.[0]?.image_url ||
      property.images?.[0]?.url ||
      ""
    );
  };

  const formatStatus = (status?: string) => {
    if (!status) return "Not specified";

    return status
      .replace(/_/g, " ")
      .replace(/\b\w/g, (character) => character.toUpperCase());
  };

  const formatLocation = (property: DeveloperProperty) => {
    return [property.city, property.state]
      .filter(Boolean)
      .join(", ");
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f7f9fc] text-[#00366c]">
        <div className="flex min-h-screen items-center justify-center">
          <p className="text-sm font-semibold">Preparing for DomyHeritage</p>
        </div>
      </div>
    );
  }

  if (permissionError) {
    return (
      <div className="min-h-screen bg-[#f7f9fc] text-[#00366c]">
        <div className="flex min-h-screen items-center justify-center px-6">
          <div className="w-full max-w-md rounded-[20px] bg-white p-8 text-center shadow-sm">
            <h1 className="text-xl font-bold">Developer access required</h1>
            <p className="mt-3 text-sm leading-6 text-slate-500">
              Your account does not have permission to access the developer
              dashboard.
            </p>

            <button
              type="button"
              onClick={() => navigate("/dashboard")}
              className="mt-6 rounded-xl bg-[#00366c] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#0b4d91]"
            >
              Go to dashboard
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-slate-900">
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Open menu"
              onClick={() => setMenuOpen((value) => !value)}
              className="flex h-10 w-10 items-center justify-center rounded-xl text-[#00366c] hover:bg-slate-100 lg:hidden"
            >
              <Menu fontSize="small" />
            </button>

            <button
              type="button"
              onClick={() => navigate("/dashboard")}
              className="text-lg font-extrabold tracking-tight text-[#00366c]"
            >
              DomyHeritage
            </button>
          </div>

          <nav className="hidden items-center gap-2 lg:flex">
            <button
              type="button"
              onClick={() => navigate("/developer-dashboard")}
              className="rounded-xl px-4 py-2 text-sm font-semibold text-[#00366c] hover:bg-slate-100"
            >
              Portfolios
            </button>

            <button
              type="button"
              onClick={() => navigate("/property-search-filters")}
              className="rounded-xl px-4 py-2 text-sm font-semibold text-[#00366c] hover:bg-slate-100"
            >
              Insights
            </button>

            <button
              type="button"
              onClick={() => navigate("/transaction-history")}
              className="rounded-xl px-4 py-2 text-sm font-semibold text-[#00366c] hover:bg-slate-100"
            >
              Reports
            </button>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Notifications"
              onClick={() => navigate("/notifications")}
              className="relative flex h-10 w-10 items-center justify-center rounded-xl text-[#00366c] hover:bg-slate-100"
            >
              <NotificationsNone />

              {unreadNotifications > 0 && (
                <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#D4A017] px-1 text-[9px] font-bold text-white">
                  {unreadNotifications > 99
                    ? "99+"
                    : unreadNotifications}
                </span>
              )}
            </button>

            <button
              type="button"
              aria-label="Profile"
              onClick={() => navigate("/profile")}
              className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-[#00366c] text-xs font-bold text-white"
            >
              {profile?.avatar ? (
                <img
                  src={profile.avatar}
                  alt={fullName}
                  className="h-full w-full object-cover"
                />
              ) : (
                initials
              )}
            </button>
          </div>
        </div>

        {menuOpen && (
          <div className="border-t border-slate-200 bg-white lg:hidden">
            <div className="mx-auto max-w-[1280px] space-y-1 px-4 py-3">
              <button
                type="button"
                onClick={() => handleMenuNavigation("/dashboard")}
                className="block w-full rounded-xl px-4 py-3 text-left text-sm font-semibold text-slate-700 hover:bg-slate-100"
              >
                Home
              </button>

              <button
                type="button"
                onClick={() =>
                  handleMenuNavigation("/property-search-filters")
                }
                className="block w-full rounded-xl px-4 py-3 text-left text-sm font-semibold text-slate-700 hover:bg-slate-100"
              >
                Explore
              </button>

              <button
                type="button"
                onClick={() =>
                  handleMenuNavigation("/developer-dashboard")
                }
                className="block w-full rounded-xl px-4 py-3 text-left text-sm font-semibold text-slate-700 hover:bg-slate-100"
              >
                Manage
              </button>

              <button
                type="button"
                onClick={() => handleMenuNavigation("/wallet")}
                className="block w-full rounded-xl px-4 py-3 text-left text-sm font-semibold text-slate-700 hover:bg-slate-100"
              >
                Wallet
              </button>

              <button
                type="button"
                onClick={() => handleMenuNavigation("/profile")}
                className="block w-full rounded-xl px-4 py-3 text-left text-sm font-semibold text-slate-700 hover:bg-slate-100"
              >
                Profile
              </button>
            </div>
          </div>
        )}
      </header>

      <main className="mx-auto max-w-[1280px] px-4 pb-28 pt-8 sm:px-6 lg:px-8 lg:pb-10">
        <section className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-[#D4A017]">
              Developer workspace
            </p>

            <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-[#00366c] sm:text-3xl">
              Welcome back, {profile?.first_name || "Developer"}
            </h1>

            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
              Manage your property developments, construction progress and
              investment activity from one place.
            </p>
          </div>

          <button
            type="button"
            onClick={handleCreateProject}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00366c] px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#0b4d91]"
          >
            <Add fontSize="small" />
            New Project
          </button>
        </section>

        <section className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-[20px] bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-slate-500">
              Total Properties
            </p>
            <p className="mt-3 text-3xl font-extrabold text-[#00366c]">
              {summary?.total_properties ?? 0}
            </p>
          </div>

          <div className="rounded-[20px] bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-slate-500">
              Active Constructions
            </p>
            <p className="mt-3 text-3xl font-extrabold text-[#00366c]">
              {summary?.active_constructions ?? 0}
            </p>
          </div>

          <div className="rounded-[20px] bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-slate-500">
              Completed Constructions
            </p>
            <p className="mt-3 text-3xl font-extrabold text-[#00366c]">
              {summary?.completed_constructions ?? 0}
            </p>
          </div>

          <div className="rounded-[20px] bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-slate-500">
              Total Investors
            </p>
            <p className="mt-3 text-3xl font-extrabold text-[#00366c]">
              {summary?.total_investors ?? 0}
            </p>
          </div>
        </section>

        <section className="mt-8 rounded-[20px] bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-extrabold text-[#00366c]">
                Recent Projects
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Your most recent property developments.
              </p>
            </div>

            <button
              type="button"
              onClick={() => navigate("/developer-dashboard")}
              className="hidden rounded-xl px-3 py-2 text-sm font-bold text-[#00366c] hover:bg-slate-100 sm:block"
            >
              View all
            </button>
          </div>

          {recentProperties.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-dashed border-slate-200 px-6 py-12 text-center">
              <Addchart className="mx-auto text-slate-300" />

              <p className="mt-3 text-sm font-semibold text-slate-600">
                No projects found
              </p>

              <p className="mt-1 text-xs text-slate-400">
                Your recent property developments will appear here.
              </p>
            </div>
          ) : (
            <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {recentProperties.map((property) => {
                const image = getPropertyImage(property);
                const progress = property.construction?.progress ?? 0;

                return (
                  <button
                    type="button"
                    key={property.id}
                    onClick={() => handleOpenProject(property)}
                    className="overflow-hidden rounded-2xl border border-slate-100 bg-white text-left transition hover:-translate-y-0.5 hover:shadow-md"
                  >
                    <div className="relative h-44 bg-slate-100">
                      {image ? (
                        <img
                          src={image}
                          alt={property.property_title || "Property"}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-sm font-semibold text-slate-400">
                          No image available
                        </div>
                      )}

                      <span className="absolute left-3 top-3 rounded-full bg-white/95 px-3 py-1 text-xs font-bold text-[#00366c]">
                        {formatStatus(property.status)}
                      </span>
                    </div>

                    <div className="p-5">
                      <h3 className="line-clamp-1 text-base font-extrabold text-[#00366c]">
                        {property.property_title || "Untitled Project"}
                      </h3>

                      <p className="mt-1 text-sm text-slate-500">
                        {formatLocation(property) || "Location unavailable"}
                      </p>

                      <div className="mt-5">
                        <div className="flex items-center justify-between text-xs font-semibold">
                          <span className="text-slate-500">
                            Construction progress
                          </span>
                          <span className="text-[#00366c]">
                            {progress}%
                          </span>
                        </div>

                        <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-[#D4A017]"
                            style={{
                              width: `${Math.min(
                                Math.max(progress, 0),
                                100,
                              )}%`,
                            }}
                          />
                        </div>
                      </div>

                      <div className="mt-4 flex items-center justify-between text-xs">
                        <span className="text-slate-500">
                          Construction
                        </span>

                        <span className="font-bold text-[#00366c]">
                          {formatStatus(
                            property.construction?.status,
                          )}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <section className="mt-8 rounded-[20px] bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-extrabold text-[#00366c]">
                Notifications
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                Stay updated with your latest account activity.
              </p>
            </div>

            <button
              type="button"
              onClick={() => navigate("/notifications")}
              className="rounded-xl px-3 py-2 text-sm font-bold text-[#00366c] hover:bg-slate-100"
            >
              View all
            </button>
          </div>

          <div className="mt-5">
            {notifications.length === 0 ? (
              <div className="rounded-2xl bg-slate-50 px-5 py-8 text-center">
                <NotificationsNone className="text-slate-300" />

                <p className="mt-2 text-sm font-semibold text-slate-500">
                  No notifications
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {notifications.slice(0, 3).map((notification) => (
                  <button
                    type="button"
                    key={notification.id}
                    onClick={() => navigate("/notifications")}
                    className="flex w-full items-start gap-3 rounded-2xl bg-slate-50 p-4 text-left transition hover:bg-slate-100"
                  >
                    <div
                      className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${
                        notification.is_read
                          ? "bg-slate-300"
                          : "bg-[#D4A017]"
                      }`}
                    />

                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#00366c]">
                        {notification.title || "Notification"}
                      </p>

                      <p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-500">
                        {notification.message || "You have a new notification."}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>
      </main>

      <button
        type="button"
        aria-label="Create new project"
        onClick={handleCreateProject}
        className="fixed bottom-24 right-5 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-[#00366c] text-white shadow-lg sm:hidden"
      >
        <Add />
      </button>

      <div className="sm:hidden">
        <DeveloperMobileBottomNav />
      </div>

      {projectModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 px-4">
          <div className="w-full max-w-lg rounded-[20px] bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-extrabold text-[#00366c]">
                  New Project
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  Prepare the project details for your new development.
                </p>
              </div>

              <button
                type="button"
                aria-label="Close"
                onClick={handleCloseProjectModal}
                className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
              >
                <Close fontSize="small" />
              </button>
            </div>

            <div className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="project-name"
                  className="mb-2 block text-sm font-bold text-slate-700"
                >
                  Project name
                </label>

                <input
                  id="project-name"
                  value={projectForm.projectName}
                  onChange={(event) =>
                    setProjectForm((current) => ({
                      ...current,
                      projectName: event.target.value,
                    }))
                  }
                  placeholder="Enter project name"
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-[#00366c]"
                />
              </div>

              <div>
                <label
                  htmlFor="development-type"
                  className="mb-2 block text-sm font-bold text-slate-700"
                >
                  Development type
                </label>

                <select
                  id="development-type"
                  value={projectForm.developmentType}
                  onChange={(event) =>
                    setProjectForm((current) => ({
                      ...current,
                      developmentType: event.target.value,
                    }))
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-[#00366c]"
                >
                  <option value="residential">Residential</option>
                  <option value="commercial">Commercial</option>
                  <option value="mixed-use">Mixed Use</option>
                </select>
              </div>
            </div>

            <div className="mt-6 rounded-xl bg-amber-50 p-4 text-xs leading-5 text-amber-700">
              Project creation is not submitted yet because the available
              backend API contract does not contain a dedicated developer
              project-creation endpoint.
            </div>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={handleCloseProjectModal}
                className="rounded-xl border border-slate-200 px-4 py-3 text-sm font-bold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleCloseProjectModal}
                className="rounded-xl bg-[#00366c] px-4 py-3 text-sm font-bold text-white hover:bg-[#0b4d91]"
              >
                Continue
              </button>
            </div>
          </div>
        </div>
      )}

      {selectedProject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 px-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-[20px] bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 p-5">
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-[#D4A017]">
                  Project details
                </p>

                <h2 className="mt-1 text-xl font-extrabold text-[#00366c]">
                  {selectedProject.property_title ||
                    "Untitled Project"}
                </h2>
              </div>

              <button
                type="button"
                aria-label="Close project details"
                onClick={handleCloseSelectedProject}
                className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
              >
                <Close fontSize="small" />
              </button>
            </div>

            <div className="p-5">
              {getPropertyImage(selectedProject) && (
                <img
                  src={getPropertyImage(selectedProject)}
                  alt={
                    selectedProject.property_title ||
                    "Property"
                  }
                  className="h-56 w-full rounded-2xl object-cover"
                />
              )}

              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <div className="rounded-2xl bg-slate-50 p-4">
                  <p className="text-xs font-semibold text-slate-500">
                    Status
                  </p>
                  <p className="mt-1 text-sm font-bold text-[#00366c]">
                    {formatStatus(selectedProject.status)}
                  </p>
                </div>

                <div className="rounded-2xl bg-slate-50 p-4">
                  <p className="text-xs font-semibold text-slate-500">
                    Location
                  </p>
                  <p className="mt-1 text-sm font-bold text-[#00366c]">
                    {formatLocation(selectedProject) ||
                      "Not specified"}
                  </p>
                </div>

                <div className="rounded-2xl bg-slate-50 p-4">
                  <p className="text-xs font-semibold text-slate-500">
                    Construction status
                  </p>
                  <p className="mt-1 text-sm font-bold text-[#00366c]">
                    {formatStatus(
                      selectedProject.construction?.status,
                    )}
                  </p>
                </div>

                <div className="rounded-2xl bg-slate-50 p-4">
                  <p className="text-xs font-semibold text-slate-500">
                    Construction progress
                  </p>
                  <p className="mt-1 text-sm font-bold text-[#00366c]">
                    {selectedProject.construction?.progress ?? 0}%
                  </p>
                </div>
              </div>

              <div className="mt-4 rounded-2xl bg-slate-50 p-4">
                <p className="text-xs font-semibold text-slate-500">
                  Property type
                </p>

                <p className="mt-1 text-sm font-bold text-[#00366c]">
                  {selectedProject.is_fractional
                    ? "Fractional property"
                    : "Standard property"}
                </p>
              </div>

              <button
                type="button"
                onClick={handleCloseSelectedProject}
                className="mt-6 w-full rounded-xl bg-[#00366c] px-4 py-3 text-sm font-bold text-white hover:bg-[#0b4d91]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DeveloperDashboard;
