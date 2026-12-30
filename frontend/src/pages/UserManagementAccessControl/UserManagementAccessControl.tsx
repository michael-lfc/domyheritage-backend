import MetricCard from "./components/MetricCard";
import PlanDetail from "./components/PlanDetail";
import StatusBadge from "./components/StatusBadge";
import {
  Bell,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Filter,
  HelpCircle,
  LayoutDashboard,
  Menu,
  MessageSquare,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Shield,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ChangeEvent,
} from "react";
import { Link } from "react-router-dom";
import api from "../../services/api";

type UserStatus = "active" | "suspended";
type UserStatusFilter = "all" | "active" | "pending" | "suspended";

type DirectoryUser = {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  role: string;
  status: string;
  is_verified: boolean;
  phone?: string | null;
  avatar?: string | null;
  created_at?: string;
};

type DirectoryResponse = {
  data?: DirectoryUser[];
  meta?: {
    total?: number;
    page?: number;
    limit?: number;
    total_pages?: number;
  };
};

type UserMetrics = {
  total_users?: number;
  total_agents?: number;
  active_users?: number;
  suspended_users?: number;
  verified_users?: number;
  new_users_this_month?: number;
};

type AdminUser = {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  status: string;
  created_at?: string;
};

type SubscriptionMetrics = {
  total: number;
  active: number;
  inactive: number;
};

type SubscriptionPlan = {
  id: string;
  name: string;
  description?: string | null;
  price: number;
  currency: string;
  duration: number | string;
  features: string[];
  properties_limit: number;
  listing_duration: number;
  media_uploads: number;
  inquiries: number;
  exposure: string | number;
  email_support: boolean;
  created_at?: string;
  updated_at?: string;
};

type PlanForm = {
  name: string;
  description: string;
  price: string;
  currency: string;
  duration: string;
  features: string;
  properties_limit: string;
  listing_duration: string;
  media_uploads: string;
  inquiries: string;
  exposure: string;
  email_support: boolean;
};

const EMPTY_PLAN_FORM: PlanForm = {
  name: "",
  description: "",
  price: "0",
  currency: "NGN",
  duration: "30 days",
  features: "",
  properties_limit: "1",
  listing_duration: "30",
  media_uploads: "5",
  inquiries: "10",
  exposure: "standard",
  email_support: false,
};

type Notification = {
  id: string;
  title: string;
  message: string;
  type?: string;
  is_read: boolean;
  created_at?: string;
  updated_at?: string;
};

type Profile = {
  id?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  role?: string;
  status?: string;
  is_verified?: boolean;
  avatar?: string | null;
};

type NegotiationParty = {
  id?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
};

type NegotiationProperty = {
  id?: string;
  property_title?: string;
  address?: string;
  city?: string;
  price?: number | string;
  currency?: string;
};

type NegotiationOffer = {
  id: string;
  user_id?: string;
  amount?: number | string;
  currency?: string;
  status?: string;
  message?: string | null;
  parent_offer_id?: string | null;
};

type NegotiationMessage = {
  id: string;
  sender_id?: string;
  body?: string;
  created_at?: string;
  sender?: NegotiationParty;
};

type Negotiation = {
  id: string;
  property_id?: string;
  tenant_id?: string;
  landlord_id?: string;
  status?: string;
  agreed_amount?: number | string | null;
  currency?: string;
  agreed_at?: string | null;
  updated_at?: string;
  created_at?: string;
  property?: NegotiationProperty;
  tenant?: NegotiationParty;
  landlord?: NegotiationParty;
  offers?: NegotiationOffer[];
  messages?: NegotiationMessage[];
  _count?: {
    messages?: number;
  };
};

const NAV_ITEMS = [
  { label: "Overview", path: "/admin", icon: LayoutDashboard },
  { label: "Users", path: "/admin/users", icon: Users },
  {
    label: "Verifications",
    path: "/admin/property-verification",
    icon: Shield,
  },
  {
    label: "Financials",
    path: "/admin/financial-oversight",
    icon: LayoutDashboard,
  },
  {
    label: "AI Governance",
    path: "/admin/ai-governance",
    icon: Shield,
  },
  {
    label: "Security",
    path: "/admin/security-logs",
    icon: Shield,
  },
  {
    label: "Negotiation Dispute Resolution",
    path: "/negotiation-dispute-resolution",
    icon: Shield,
  },
  { label: "Help", path: "/admin/help", icon: HelpCircle },
];

const formatNumber = (value?: number) =>
  new Intl.NumberFormat("en-US").format(value ?? 0);

const formatDate = (value?: string) => {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
};

const formatRole = (role?: string) => {
  if (!role) return "User";

  return role
    .replace(/[_-]/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
};

const getInitials = (user: {
  first_name?: string;
  last_name?: string;
}) => {
  const initials = `${user.first_name?.charAt(0) ?? ""}${
    user.last_name?.charAt(0) ?? ""
  }`.toUpperCase();

  return initials || "U";
};

const getFullName = (user: {
  first_name?: string;
  last_name?: string;
}) =>
  `${user.first_name ?? ""} ${user.last_name ?? ""}`.trim() ||
  "Unnamed User";

const getErrorMessage = (error: unknown, fallback: string) => {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return fallback;
};

const isRecord = (
  value: unknown,
): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const unwrapData = <T,>(response: unknown): T | undefined => {
  if (!isRecord(response)) return response as T | undefined;

  if ("data" in response && response.data !== undefined) {
    return response.data as T;
  }

  return response as T;
};

const unwrapApiPayload = (response: unknown): unknown => {
  let current = response;

  // Support common envelopes such as:
  // { success: true, data: { data: [...], meta: {...} } }
  // { data: { notifications: [...] } }
  for (let depth = 0; depth < 3 && isRecord(current); depth += 1) {
    if (!("data" in current) || current.data === undefined) break;
    current = current.data;
  }

  return current;
};

export default function UserManagementAccessControl() {
  const [users, setUsers] = useState<DirectoryUser[]>([]);
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [subscriptionMetrics, setSubscriptionMetrics] =
    useState<SubscriptionMetrics | null>(null);
  const [loadingSubscriptionMetrics, setLoadingSubscriptionMetrics] =
    useState(false);

  const [selectedUser, setSelectedUser] =
    useState<DirectoryUser | null>(null);

  const [metrics, setMetrics] = useState<UserMetrics>({});
  const [notifications, setNotifications] = useState<Notification[]>(
    [],
  );
  const [profile, setProfile] = useState<Profile | null>(null);

  const [page, setPage] = useState(1);
  const [limit] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [totalUsers, setTotalUsers] = useState(0);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<UserStatusFilter
  >("all");
  const [roleFilter, setRoleFilter] = useState("all");
  const [directoryType, setDirectoryType] = useState<
    "customers" | "admins" | "plans" | "negotiations"
  >("customers");

  const [negotiations, setNegotiations] = useState<Negotiation[]>([]);
  const [loadingNegotiations, setLoadingNegotiations] = useState(false);
  const [selectedNegotiationId, setSelectedNegotiationId] =
    useState<string | null>(null);
  const [negotiationDetail, setNegotiationDetail] =
    useState<Negotiation | null>(null);
  const [loadingNegotiationDetail, setLoadingNegotiationDetail] =
    useState(false);

  const [loadingPlans, setLoadingPlans] = useState(false);
  const [savingPlan, setSavingPlan] = useState(false);
  const [deletingPlanId, setDeletingPlanId] = useState<string | null>(null);
  const [showPlanForm, setShowPlanForm] = useState(false);
  const [editingPlan, setEditingPlan] = useState<SubscriptionPlan | null>(null);
  const [planForm, setPlanForm] = useState<PlanForm>({ ...EMPTY_PLAN_FORM });

  const [loadingUsers, setLoadingUsers] = useState(false);
  const [loadingAdmins, setLoadingAdmins] = useState(false);
  const [loadingMetrics, setLoadingMetrics] = useState(false);
  const [loadingNotifications, setLoadingNotifications] =
    useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [showAddUser, setShowAddUser] = useState(false);

  const [toast, setToast] = useState<{
    type: "success" | "error" | "info";
    message: string;
  } | null>(null);

  const showToast = useCallback(
    (
      message: string,
      type: "success" | "error" | "info" = "success",
    ) => {
      setToast({ message, type });
    },
    [],
  );

  useEffect(() => {
    if (!toast) return;

    const timer = window.setTimeout(() => {
      setToast(null);
    }, 3500);

    return () => window.clearTimeout(timer);
  }, [toast]);

  /**
   * API contract:
   * GET /api/v1/admin/fetch-customer?page=1&limit=10&order=desc
   *
   * Expected response:
   * {
   *   data: DirectoryUser[],
   *   meta: { total, page, limit, total_pages }
   * }
   */
  const fetchUsers = useCallback(async () => {
    setLoadingUsers(true);

    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
        order: "desc",
      });

      if (search.trim()) {
        params.set("search", search.trim());
      }

      const response: unknown = await api(
        `/admin/fetch-customer?${params.toString()}`,
      );

      // Extract customer records and pagination metadata separately.
      // Supports:
      // { success: true, data: { data: [...], meta: {...} } }
      // { data: { data: [...], meta: {...} } }
      // { data: [...] } and { users: [...] }
      let data: DirectoryUser[] = [];
      let meta: DirectoryResponse["meta"] | undefined;
      let current: unknown = response;

      for (let depth = 0; depth < 6; depth += 1) {
        if (Array.isArray(current)) {
          data = current as DirectoryUser[];
          break;
        }

        if (!isRecord(current)) {
          break;
        }

        if (isRecord(current.meta)) {
          const rawMeta = current.meta;

          meta = {
            total:
              typeof rawMeta.total === "number"
                ? rawMeta.total
                : meta?.total,
            page:
              typeof rawMeta.page === "number"
                ? rawMeta.page
                : meta?.page,
            limit:
              typeof rawMeta.limit === "number"
                ? rawMeta.limit
                : meta?.limit,
            total_pages:
              typeof rawMeta.total_pages === "number"
                ? rawMeta.total_pages
                : meta?.total_pages,
          };
        }

        if (Array.isArray(current.users)) {
          data = current.users as DirectoryUser[];
          break;
        }

        if (Array.isArray(current.data)) {
          data = current.data as DirectoryUser[];
          break;
        }

        if ("data" in current && current.data !== undefined) {
          current = current.data;
          continue;
        }

        break;
      }

      // Ignore malformed records rather than allowing them to break the table.
      data = data.filter(
        (user): user is DirectoryUser =>
          isRecord(user) &&
          typeof user.id === "string" &&
          typeof user.email === "string",
      );

      setUsers(data);
      setTotalUsers(meta?.total ?? data.length);
      setTotalPages(Math.max(meta?.total_pages ?? 1, 1));

      setSelectedUser((current) => {
        if (!current) return data[0] ?? null;

        return (
          data.find((user) => user.id === current.id) ??
          data[0] ??
          null
        );
      });
    } catch (error) {
      setUsers([]);
      setTotalUsers(0);
      setTotalPages(1);
      setSelectedUser(null);

      showToast(
        getErrorMessage(
          error,
          "Unable to load customers and agents.",
        ),
        "error",
      );
    } finally {
      setLoadingUsers(false);
    }
  }, [limit, page, search, showToast]);

  /**
   * API contract:
   * GET /api/v1/admin/user-metric
   */
  const fetchMetrics = useCallback(async () => {
    setLoadingMetrics(true);

    try {
      const response = await api("/admin/user-metric");
      const data = unwrapData<UserMetrics>(response);

      if (data) {
        setMetrics(data);
      } else {
        setMetrics({});
      }
    } catch (error) {
      showToast(
        getErrorMessage(error, "Unable to load user metrics."),
        "error",
      );
    } finally {
      setLoadingMetrics(false);
    }
  }, [showToast]);

  /**
   * API contract:
   * GET /api/v1/admin
   * Returns an array of administrator users.
   */
  const fetchAdmins = useCallback(async () => {
    setLoadingAdmins(true);

    try {
      const response = await api("/admin");

      let data: AdminUser[] = [];

      if (Array.isArray(response)) {
        data = response as AdminUser[];
      } else if (isRecord(response)) {
        if (Array.isArray(response.data)) {
          data = response.data as AdminUser[];
        } else if (Array.isArray(response.admins)) {
          data = response.admins as AdminUser[];
        }
      }

      setAdmins(data);
    } catch (error) {
      setAdmins([]);

      showToast(
        getErrorMessage(error, "Unable to load administrators."),
        "error",
      );
    } finally {
      setLoadingAdmins(false);
    }
  }, [showToast]);

  /**
   * Admin read-only negotiation conversation list.
   * GET /api/v1/booking/negotiations
   */
  const fetchNegotiations = useCallback(async () => {
    setLoadingNegotiations(true);

    try {
      const response: unknown = await api("/booking/negotiations");
      const payload = unwrapApiPayload(response);

      let records: unknown[] = [];
      let current: unknown = payload;

      for (let depth = 0; depth < 5; depth += 1) {
        if (Array.isArray(current)) {
          records = current;
          break;
        }

        if (!isRecord(current)) break;

        let found = false;

        for (const key of ["negotiations", "items", "results"]) {
          const candidate = current[key];

          if (Array.isArray(candidate)) {
            records = candidate;
            found = true;
            break;
          }
        }

        if (found) break;

        if (isRecord(current.data)) {
          current = current.data;
          continue;
        }

        break;
      }

      

      const validRecords = records.filter(
        (item): item is Negotiation =>
          isRecord(item) && typeof item.id === "string",
      );

      setNegotiations(validRecords);

      setSelectedNegotiationId((current) => {
        if (current && validRecords.some((item) => item.id === current)) {
          return current;
        }

        return validRecords[0]?.id ?? null;
      });
    } catch (error) {
      setNegotiations([]);
      setSelectedNegotiationId(null);

      showToast(
        getErrorMessage(error, "Unable to load negotiation conversations."),
        "error",
      );
    } finally {
      setLoadingNegotiations(false);
    }
  }, [showToast]);

  /**
   * Admin read-only negotiation detail.
   * GET /api/v1/booking/negotiations/{negotiationId}
   *
   * No participant mutation endpoints are used here.
   */
  const openNegotiation = async (negotiationId: string) => {
    setSelectedNegotiationId(negotiationId);
    setNegotiationDetail(null);
    setLoadingNegotiationDetail(true);

    try {
      const response: unknown = await api(
        `/booking/negotiations/${encodeURIComponent(negotiationId)}`,
      );

      let payload = unwrapApiPayload(response);

      if (isRecord(payload) && isRecord(payload.negotiation)) {
        payload = payload.negotiation;
      }

      if (!isRecord(payload) || typeof payload.id !== "string") {
        throw new Error("The negotiation detail response is invalid.");
      }

      setNegotiationDetail(payload as unknown as Negotiation);
    } catch (error) {
      setNegotiationDetail(null);

      showToast(
        getErrorMessage(error, "Unable to load this negotiation conversation."),
        "error",
      );
    } finally {
      setLoadingNegotiationDetail(false);
    }
  };


  /**
   * API contract:
   * GET /api/v1/plan
   * Returns subscription plans.
   */
  const fetchPlans = useCallback(async () => {
    setLoadingPlans(true);

    try {
      const response = await api("/plan");
      let data: SubscriptionPlan[] = [];

      if (Array.isArray(response)) {
        data = response as SubscriptionPlan[];
      } else if (isRecord(response)) {
        if (Array.isArray(response.data)) {
          data = response.data as SubscriptionPlan[];
        } else if (Array.isArray(response.plans)) {
          data = response.plans as SubscriptionPlan[];
        }
      }

      setPlans(data);
    } catch (error) {
      setPlans([]);
      showToast(
        getErrorMessage(error, "Unable to load subscription plans."),
        "error",
      );
    } finally {
      setLoadingPlans(false);
    }
  }, [showToast]);

  /**
   * API contract:
   * GET /api/v1/subscription/metrics
   * Admin-only subscription totals.
   */
  const fetchSubscriptionMetrics = useCallback(async () => {
    setLoadingSubscriptionMetrics(true);

    try {
      const response: unknown = await api("/subscription/metrics");
      let current: unknown = response;
      let metricsRecord: Record<string, unknown> | null = null;

      // Support direct responses and common API response envelopes.
      for (let depth = 0; depth < 6; depth += 1) {
        if (!isRecord(current)) break;

        if (
          current.total !== undefined &&
          current.active !== undefined &&
          current.inactive !== undefined
        ) {
          metricsRecord = current;
          break;
        }

        if (isRecord(current.data)) {
          current = current.data;
          continue;
        }

        if (isRecord(current.result)) {
          current = current.result;
          continue;
        }

        break;
      }

      if (!metricsRecord) {
        throw new Error("The subscription metrics response is invalid.");
      }

      const total = Number(metricsRecord.total);
      const active = Number(metricsRecord.active);
      const inactive = Number(metricsRecord.inactive);

      if (
        !Number.isFinite(total) ||
        !Number.isFinite(active) ||
        !Number.isFinite(inactive)
      ) {
        throw new Error("The subscription metrics contain invalid values.");
      }

      setSubscriptionMetrics({ total, active, inactive });
    } catch (error) {
      setSubscriptionMetrics(null);
      showToast(
        getErrorMessage(error, "Unable to load subscription metrics."),
        "error",
      );
    } finally {
      setLoadingSubscriptionMetrics(false);
    }
  }, [showToast]);

  const openCreatePlan = () => {
    setEditingPlan(null);
    setPlanForm({ ...EMPTY_PLAN_FORM });
    setShowPlanForm(true);
  };

  const openEditPlan = (plan: SubscriptionPlan) => {
    setEditingPlan(plan);
    setPlanForm({
      name: plan.name ?? "",
      description: plan.description ?? "",
      price: String(plan.price ?? 0),
      currency: plan.currency ?? "NGN",
      duration: String(plan.duration ?? "30 days"),
      features: Array.isArray(plan.features) ? plan.features.join("\n") : "",
      properties_limit: String(plan.properties_limit ?? 0),
      listing_duration: String(plan.listing_duration ?? 0),
      media_uploads: String(plan.media_uploads ?? 0),
      inquiries: String(plan.inquiries ?? 0),
      exposure: String(plan.exposure ?? "standard"),
      email_support: Boolean(plan.email_support),
    });
    setShowPlanForm(true);
  };

  const handlePlanFieldChange = (
    event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>,
  ) => {
    const { name, value, type } = event.target;
    const checked =
      event.target instanceof HTMLInputElement ? event.target.checked : false;

    setPlanForm((current) => ({
      ...current,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  /**
   * POST /api/v1/plan/new-plan
   * PATCH /api/v1/plan/{id}
   *
   * No subscription payment is performed here. This only manages plan
   * definitions through the documented plan-management endpoints.
   */
  const savePlan = async (event: import("react").FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (savingPlan) return;

    const price = Number(planForm.price);
    const duration = planForm.duration.trim();
    const propertiesLimit = Number(planForm.properties_limit);
    const listingDuration = Number(planForm.listing_duration);
    const mediaUploads = Number(planForm.media_uploads);
    const inquiries = Number(planForm.inquiries);

    const numericValues = [
      ["Price", price],
      ["Property limit", propertiesLimit],
      ["Listing duration", listingDuration],
      ["Media uploads", mediaUploads],
      ["Inquiries", inquiries],
    ] as const;

    for (const [label, value] of numericValues) {
      if (!Number.isFinite(value) || value < 0) {
        showToast(`${label} must be a valid non-negative number.`, "error");
        return;
      }
    }

    if (!duration) {
      showToast("Enter a plan duration, such as 30 days.", "error");
      return;
    }

    if (!planForm.name.trim()) {
      showToast("Enter a plan name.", "error");
      return;
    }

    if (!planForm.currency.trim()) {
      showToast("Enter a currency.", "error");
      return;
    }

    const payload = {
      name: planForm.name.trim(),
      description: planForm.description.trim(),
      price,
      currency: planForm.currency.trim().toUpperCase(),
      duration,
      features: planForm.features
        .split(/[\n,]/)
        .map((feature) => feature.trim())
        .filter(Boolean),
      properties_limit: propertiesLimit,
      listing_duration: listingDuration,
      media_uploads: mediaUploads,
      inquiries,
      exposure: planForm.exposure.trim(),
      email_support: planForm.email_support,
    };

    setSavingPlan(true);

    try {
      if (editingPlan) {
        await api(`/plan/${encodeURIComponent(editingPlan.id)}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
        showToast("Subscription plan updated successfully.");
      } else {
        await api("/plan/new-plan", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        showToast("Subscription plan created successfully.");
      }

      setShowPlanForm(false);
      setEditingPlan(null);
      setPlanForm({ ...EMPTY_PLAN_FORM });
      await fetchPlans();
    } catch (error) {
      showToast(
        getErrorMessage(
          error,
          editingPlan
            ? "Unable to update the subscription plan."
            : "Unable to create the subscription plan.",
        ),
        "error",
      );
    } finally {
      setSavingPlan(false);
    }
  };

  const deletePlan = async (plan: SubscriptionPlan) => {
    if (deletingPlanId) return;

    const confirmed = window.confirm(
      `Delete the "${plan.name}" subscription plan? This action cannot be undone.`,
    );

    if (!confirmed) return;

    setDeletingPlanId(plan.id);

    try {
      await api(`/plan/${encodeURIComponent(plan.id)}`, {
        method: "DELETE",
      });

      setPlans((current) => current.filter((item) => item.id !== plan.id));
      showToast("Subscription plan deleted successfully.");
    } catch (error) {
      showToast(
        getErrorMessage(error, "Unable to delete the subscription plan."),
        "error",
      );
    } finally {
      setDeletingPlanId(null);
    }
  };

  const fetchNotifications = useCallback(async () => {
    setLoadingNotifications(true);

    try {
      const response = await api(
        "/notification/my-notifications",
      );

      const payload = unwrapApiPayload(response);
      let data: Notification[] = [];

      if (Array.isArray(payload)) {
        data = payload as Notification[];
      } else if (isRecord(payload)) {
        if (Array.isArray(payload.data)) {
          data = payload.data as Notification[];
        } else if (Array.isArray(payload.notifications)) {
          data = payload.notifications as Notification[];
        }
      }

      setNotifications(data);
    } catch (error) {
      showToast(
        getErrorMessage(error, "Unable to load notifications."),
        "error",
      );
    } finally {
      setLoadingNotifications(false);
    }
  }, [showToast]);

  const fetchProfile = useCallback(async () => {
    try {
      const response = await api("/user/fetch-user");
      const data = unwrapData<Profile>(response);

      setProfile(data ?? null);
    } catch (error) {
      showToast(
        getErrorMessage(
          error,
          "Unable to load administrator profile.",
        ),
        "error",
      );
    }
  }, [showToast]);

  useEffect(() => {
    void fetchMetrics();
    void fetchNotifications();
    void fetchProfile();
    void fetchAdmins();
    void fetchPlans();
  }, [fetchMetrics, fetchNotifications, fetchProfile, fetchAdmins, fetchPlans]);

  useEffect(() => {
    void fetchSubscriptionMetrics();
  }, [fetchSubscriptionMetrics]);

  useEffect(() => {
    if (directoryType === "negotiations") {
      void fetchNegotiations();
    }
  }, [directoryType, fetchNegotiations]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchUsers();
    }, 350);

    return () => window.clearTimeout(timer);
  }, [fetchUsers]);

  const filteredUsers = useMemo(() => {
    return users.filter((user) => {
      const matchesStatus =
        statusFilter === "all" ||
        user.status?.toLowerCase() === statusFilter;

      const matchesRole =
        roleFilter === "all" ||
        user.role?.toLowerCase() === roleFilter.toLowerCase();

      return matchesStatus && matchesRole;
    });
  }, [roleFilter, statusFilter, users]);

  const roles = useMemo(
    () =>
      Array.from(
        new Set(
          users
            .map((user) => user.role)
            .filter((role): role is string => Boolean(role)),
        ),
      ),
    [users],
  );

  const unreadCount = notifications.filter(
    (notification) => !notification.is_read,
  ).length;

  /**
   * API contract:
   * PATCH /api/v1/admin/update-user-status
   * Body: { id: "uuid-user-id", status: "suspended" | "active" }
   *
   * Update the UI only after the API confirms success.
   */
  const updateUserStatus = async (
    user: DirectoryUser,
    status: UserStatus,
  ) => {
    if (updatingStatus) return;

    setUpdatingStatus(true);

    try {
      const response = await api("/admin/update-user-status", {
        method: "PATCH",
        body: JSON.stringify({
          id: user.id,
          status,
        }),
      });

      const responseData = unwrapData<{
        user?: DirectoryUser;
        message?: string;
      }>(response);

      const responseUser =
        isRecord(response) && isRecord(response.user)
          ? (response.user as unknown as DirectoryUser)
          : responseData?.user;

      const updatedUser: DirectoryUser = {
        ...user,
        ...(responseUser ?? {}),
        id: user.id,
        status: responseUser?.status ?? status,
      };

      setUsers((current) =>
        current.map((item) =>
          item.id === user.id ? updatedUser : item,
        ),
      );

      setSelectedUser((current) =>
        current?.id === user.id ? updatedUser : current,
      );

      showToast(
        status === "suspended"
          ? "User suspended successfully."
          : "User activated successfully.",
      );

      await fetchMetrics();
    } catch (error) {
      showToast(
        getErrorMessage(
          error,
          "Unable to update user status. Please try again.",
        ),
        "error",
      );
    } finally {
      setUpdatingStatus(false);
    }
  };

  const markNotificationRead = async (id: string) => {
    try {
      await api(`/notification/${encodeURIComponent(id)}/read`, {
        method: "PATCH",
      });

      setNotifications((current) =>
        current.map((notification) =>
          notification.id === id
            ? { ...notification, is_read: true }
            : notification,
        ),
      );
    } catch (error) {
      showToast(
        getErrorMessage(
          error,
          "Unable to mark notification as read.",
        ),
        "error",
      );
    }
  };

  const markAllNotificationsRead = async () => {
    try {
      await api("/notification/read-all", {
        method: "PATCH",
      });

      setNotifications((current) =>
        current.map((notification) => ({
          ...notification,
          is_read: true,
        })),
      );

      showToast("All notifications marked as read.");
    } catch (error) {
      showToast(
        getErrorMessage(
          error,
          "Unable to mark notifications as read.",
        ),
        "error",
      );
    }
  };

  const copyUserId = async () => {
    if (!selectedUser?.id) return;

    try {
      await navigator.clipboard.writeText(selectedUser.id);
      showToast("User ID copied to clipboard.");
    } catch {
      showToast("Unable to copy the user ID.", "error");
    }
  };

  const handleSearchChange = (
    event: ChangeEvent<HTMLInputElement>,
  ) => {
    setSearch(event.target.value);
    setPage(1);
  };

  const handleRefresh = async () => {
    await Promise.all([
      fetchUsers(),
      fetchAdmins(),
      fetchMetrics(),
      fetchNotifications(),
      fetchProfile(),
      fetchPlans(),
      fetchNegotiations(),
    ]);

    showToast("User management data refreshed.");
  };

  const handlePreviousPage = () => {
    setPage((current) => Math.max(current - 1, 1));
  };

  const handleNextPage = () => {
    setPage((current) => Math.min(current + 1, totalPages));
  };

  const adminName = profile
    ? `${profile.first_name ?? ""} ${profile.last_name ?? ""}`.trim() ||
      "Administrator"
    : "Administrator";

  const adminInitials = getInitials({
    first_name: profile?.first_name,
    last_name: profile?.last_name,
  });

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-slate-900">
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed right-4 top-20 z-[100] max-w-sm rounded-xl border bg-white px-4 py-3 text-sm font-medium shadow-xl ${
            toast.type === "error"
              ? "border-red-200 text-red-700"
              : toast.type === "info"
                ? "border-blue-200 text-blue-700"
                : "border-emerald-200 text-emerald-700"
          }`}
        >
          <div className="flex items-start gap-3">
            {toast.type === "error" ? (
              <X className="mt-0.5 h-4 w-4 shrink-0" />
            ) : (
              <Check className="mt-0.5 h-4 w-4 shrink-0" />
            )}

            <span>{toast.message}</span>

            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={() => setToast(null)}
              className="ml-2 text-slate-400 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      <aside className="fixed left-0 top-0 z-50 hidden h-screen w-64 border-r border-slate-200 bg-white lg:block">
        <div className="flex h-16 items-center border-b border-slate-200 px-5">
          <div>
            <div className="text-lg font-bold text-[#00366c]">
              DomyHeritage
            </div>
            <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400">
              Administration
            </div>
          </div>
        </div>

        <nav className="space-y-1 p-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = item.path === "/admin/users";

            return (
              <Link
                key={item.path}
                to={item.path}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  active
                    ? "bg-[#00366c] text-white"
                    : "text-slate-600 hover:bg-slate-100 hover:text-[#00366c]"
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="absolute bottom-0 left-0 right-0 border-t border-slate-200 p-3">
          <Link
            to="/settings"
            className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100"
          >
            <Settings className="h-4 w-4" />
            Settings
          </Link>
        </div>
      </aside>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-[60] lg:hidden">
          <button
            type="button"
            aria-label="Close menu"
            onClick={() => setMobileMenuOpen(false)}
            className="absolute inset-0 bg-slate-950/40"
          />

          <aside className="relative h-full w-72 bg-white p-4 shadow-2xl">
            <div className="mb-6 flex items-center justify-between">
              <div>
                <div className="font-bold text-[#00366c]">
                  DomyHeritage
                </div>
                <div className="text-[10px] uppercase tracking-wider text-slate-400">
                  Administration
                </div>
              </div>

              <button
                type="button"
                aria-label="Close menu"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg p-2 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <nav className="space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;

                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium ${
                      item.path === "/admin/users"
                        ? "bg-[#00366c] text-white"
                        : "text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      <main className="lg:ml-64">
        <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
          <div className="flex h-16 items-center justify-between gap-4 px-4 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                aria-label="Open navigation menu"
                onClick={() => setMobileMenuOpen(true)}
                className="rounded-lg p-2 hover:bg-slate-100 lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>

              <div className="min-w-0">
                <h1 className="truncate text-base font-bold text-[#00366c] sm:text-lg">
                  User Management &amp; Access Control
                </h1>
                <p className="hidden text-xs text-slate-500 sm:block">
                  Manage customers, agents, administrators and account
                  status.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative">
                <button
                  type="button"
                  aria-label="Toggle notifications"
                  onClick={() =>
                    setNotificationsOpen((current) => !current)
                  }
                  className="relative rounded-xl border border-slate-200 p-2.5 text-slate-600 hover:bg-slate-50"
                >
                  <Bell className="h-5 w-5" />

                  {unreadCount > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
                      {unreadCount > 9 ? "9+" : unreadCount}
                    </span>
                  )}
                </button>

                {notificationsOpen && (
                  <div className="absolute right-0 top-12 z-50 w-[min(360px,calc(100vw-32px))] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
                    <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
                      <div>
                        <h3 className="font-semibold text-slate-900">
                          Notifications
                        </h3>
                        <p className="text-xs text-slate-500">
                          {unreadCount} unread
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => void markAllNotificationsRead()}
                        disabled={unreadCount === 0}
                        className="text-xs font-semibold text-[#00366c] disabled:text-slate-300"
                      >
                        Mark all read
                      </button>
                    </div>

                    <div className="max-h-96 overflow-y-auto">
                      {loadingNotifications ? (
                        <div className="px-4 py-8 text-center text-sm text-slate-500">
                          Loading notifications...
                        </div>
                      ) : notifications.length === 0 ? (
                        <div className="px-4 py-8 text-center text-sm text-slate-500">
                          No notifications.
                        </div>
                      ) : (
                        notifications.map((notification) => (
                          <button
                            type="button"
                            key={notification.id}
                            onClick={() =>
                              void markNotificationRead(notification.id)
                            }
                            className={`block w-full border-b border-slate-100 px-4 py-3 text-left hover:bg-slate-50 ${
                              notification.is_read
                                ? "bg-white"
                                : "bg-blue-50/60"
                            }`}
                          >
                            <div className="flex items-start gap-3">
                              <div
                                className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${
                                  notification.is_read
                                    ? "bg-slate-300"
                                    : "bg-[#00366c]"
                                }`}
                              />

                              <div className="min-w-0">
                                <div className="font-medium text-slate-900">
                                  {notification.title}
                                </div>
                                <div className="mt-1 text-xs leading-5 text-slate-500">
                                  {notification.message}
                                </div>
                                <div className="mt-1 text-[10px] text-slate-400">
                                  {formatDate(notification.created_at)}
                                </div>
                              </div>
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              <Link
                to="/settings"
                aria-label="Settings"
                className="hidden rounded-xl border border-slate-200 p-2.5 text-slate-600 hover:bg-slate-50 sm:block"
              >
                <Settings className="h-5 w-5" />
              </Link>

              <div className="hidden items-center gap-2 sm:flex">
                {profile?.avatar ? (
                  <img
                    src={profile.avatar}
                    alt={adminName}
                    className="h-9 w-9 rounded-full object-cover"
                  />
                ) : (
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#00366c] text-xs font-bold text-white">
                    {adminInitials}
                  </div>
                )}

                <div className="hidden xl:block">
                  <div className="text-xs font-semibold text-slate-900">
                    {adminName}
                  </div>
                  <div className="text-[10px] text-slate-500">
                    {formatRole(profile?.role)}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </header>

        <div className="p-4 sm:p-6">
          <div className="mx-auto max-w-[1400px]">
            <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
              <MetricCard
                label="Total Users"
                value={metrics.total_users}
                loading={loadingMetrics}
              />
              <MetricCard
                label="Total Agents"
                value={metrics.total_agents}
                loading={loadingMetrics}
              />
              <MetricCard
                label="Active Users"
                value={metrics.active_users}
                loading={loadingMetrics}
              />
              <MetricCard
                label="Suspended"
                value={metrics.suspended_users}
                loading={loadingMetrics}
              />
              <MetricCard
                label="Verified"
                value={metrics.verified_users}
                loading={loadingMetrics}
              />
              <MetricCard
                label="New This Month"
                value={metrics.new_users_this_month}
                loading={loadingMetrics}
              />
            </div>

            <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  {directoryType === "customers"
                    ? "Global Directory"
                    : directoryType === "admins"
                      ? "Administrator Directory"
                      : directoryType === "negotiations"
                        ? "Property Negotiations"
                        : "Subscription Plans"}
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  {directoryType === "customers"
                    ? `${formatNumber(totalUsers)} customers and agents`
                    : directoryType === "admins"
                      ? `${formatNumber(admins.length)} administrators`
                      : directoryType === "negotiations"
                        ? `${formatNumber(negotiations.length)} conversations`
                        : `${formatNumber(plans.length)} subscription plans`}
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void handleRefresh()}
                  disabled={loadingUsers || loadingAdmins || loadingNegotiations}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <RefreshCw
                    className={`h-4 w-4 ${
                      loadingUsers || loadingAdmins || loadingNegotiations ? "animate-spin" : ""
                    }`}
                  />
                  Refresh
                </button>

                {directoryType === "customers" && (
                <button
                  type="button"
                  onClick={() => setShowAddUser(true)}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#00366c] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0b4d91]"
                >
                  <UserPlus className="h-4 w-4" />
                  Add User
                </button>
                )}
              </div>
            </div>

            <div className="mb-5 inline-flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-white p-1.5">
              <button
                type="button"
                onClick={() => {
                  setDirectoryType("customers");
                  setPage(1);
                }}
                className={`rounded-lg px-4 py-2 text-sm font-semibold ${
                  directoryType === "customers"
                    ? "bg-[#00366c] text-white"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                Customers &amp; Agents
              </button>
              <button
                type="button"
                onClick={() => setDirectoryType("admins")}
                className={`rounded-lg px-4 py-2 text-sm font-semibold ${
                  directoryType === "admins"
                    ? "bg-[#00366c] text-white"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                Administrators
              </button>
              <button
                type="button"
                onClick={() => setDirectoryType("plans")}
                className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold ${
                  directoryType === "plans"
                    ? "bg-[#00366c] text-white"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                <Package className="h-4 w-4" />
                Subscription Plans
              </button>

              <button
                type="button"
                onClick={() => setDirectoryType("negotiations")}
                className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold ${
                  directoryType === "negotiations"
                    ? "bg-[#00366c] text-white"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                <MessageSquare className="h-4 w-4" />
                Negotiations
              </button>
            </div>

            {directoryType === "customers" ? (
              <>
                <div className="mb-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
                    <div className="relative min-w-0 flex-1">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        type="search"
                        value={search}
                        onChange={handleSearchChange}
                        placeholder="Search by name or email..."
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm outline-none transition focus:border-[#00366c] focus:bg-white focus:ring-2 focus:ring-[#00366c]/10"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-600">
                        <Filter className="h-4 w-4" />
                        <select
                          value={statusFilter}
                          onChange={(event) =>
                            setStatusFilter(
                              event.target.value as UserStatusFilter,
                            )
                          }
                          className="bg-transparent outline-none"
                        >
                          <option value="all">All Status</option>
                          <option value="active">Active</option>
                          <option value="pending">Pending</option>
                          <option value="suspended">Suspended</option>
                        </select>
                      </div>

                      <select
                        value={roleFilter}
                        onChange={(event) =>
                          setRoleFilter(event.target.value)
                        }
                        className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-600 outline-none focus:border-[#00366c]"
                      >
                        <option value="all">All Roles</option>
                        {roles.map((role) => (
                          <option key={role} value={role}>
                            {formatRole(role)}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
                  <section className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[760px] text-left">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50">
                            <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
                              User
                            </th>
                            <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
                              Role
                            </th>
                            <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
                              Status
                            </th>
                            <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
                              Verification
                            </th>
                            <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
                              Created
                            </th>
                          </tr>
                        </thead>

                        <tbody className="divide-y divide-slate-100">
                          {loadingUsers ? (
                            <tr>
                              <td
                                colSpan={5}
                                className="px-5 py-12 text-center text-sm text-slate-500"
                              >
                                Loading directory...
                              </td>
                            </tr>
                          ) : filteredUsers.length === 0 ? (
                            <tr>
                              <td
                                colSpan={5}
                                className="px-5 py-12 text-center text-sm text-slate-500"
                              >
                                No users found.
                              </td>
                            </tr>
                          ) : (
                            filteredUsers.map((user) => {
                              const active = selectedUser?.id === user.id;

                              return (
                                <tr
                                  key={user.id}
                                  onClick={() => setSelectedUser(user)}
                                  className={`cursor-pointer transition ${
                                    active
                                      ? "bg-blue-50/70"
                                      : "hover:bg-slate-50"
                                  }`}
                                >
                                  <td className="px-5 py-4">
                                    <div className="flex items-center gap-3">
                                      {user.avatar ? (
                                        <img
                                          src={user.avatar}
                                          alt={getFullName(user)}
                                          className="h-10 w-10 rounded-full object-cover"
                                        />
                                      ) : (
                                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#00366c] text-xs font-bold text-white">
                                          {getInitials(user)}
                                        </div>
                                      )}

                                      <div className="min-w-0">
                                        <div className="truncate text-sm font-semibold text-slate-900">
                                          {getFullName(user)}
                                        </div>
                                        <div className="truncate text-xs text-slate-500">
                                          {user.email}
                                        </div>
                                      </div>
                                    </div>
                                  </td>

                                  <td className="px-5 py-4 text-sm text-slate-600">
                                    {formatRole(user.role)}
                                  </td>
                                  <td className="px-5 py-4">
                                    <StatusBadge status={user.status} />
                                  </td>
                                  <td className="px-5 py-4">
                                    {user.is_verified ? (
                                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                                        <Check className="h-3.5 w-3.5" />
                                        Verified
                                      </span>
                                    ) : (
                                      <span className="text-xs font-semibold text-amber-700">
                                        Pending
                                      </span>
                                    )}
                                  </td>
                                  <td className="px-5 py-4 text-sm text-slate-500">
                                    {formatDate(user.created_at)}
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>

                    <div className="flex flex-col gap-3 border-t border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="text-xs text-slate-500">
                        Page {page} of {totalPages}
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={handlePreviousPage}
                          disabled={page <= 1 || loadingUsers}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <ChevronLeft className="h-4 w-4" />
                          Previous
                        </button>

                        <button
                          type="button"
                          onClick={handleNextPage}
                          disabled={page >= totalPages || loadingUsers}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          Next
                          <ChevronRight className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </section>

                  <aside className="rounded-2xl border border-slate-200 bg-white shadow-sm">
                    {selectedUser ? (
                      <div>
                        <div className="border-b border-slate-200 p-5">
                          <div className="flex items-start justify-between gap-4">
                            <div className="flex items-center gap-3">
                              {selectedUser.avatar ? (
                                <img
                                  src={selectedUser.avatar}
                                  alt={getFullName(selectedUser)}
                                  className="h-14 w-14 rounded-full object-cover"
                                />
                              ) : (
                                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#00366c] text-sm font-bold text-white">
                                  {getInitials(selectedUser)}
                                </div>
                              )}

                              <div className="min-w-0">
                                <h3 className="break-words font-bold text-slate-900">
                                  {getFullName(selectedUser)}
                                </h3>
                                <p className="mt-0.5 text-xs text-slate-500">
                                  {formatRole(selectedUser.role)}
                                </p>
                              </div>
                            </div>

                            <StatusBadge status={selectedUser.status} />
                          </div>
                        </div>

                        <div className="space-y-5 p-5">
                          <div>
                            <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                              Contact
                            </div>
                            <div className="space-y-2 text-sm">
                              <div className="break-all text-slate-700">
                                {selectedUser.email}
                              </div>
                              <div className="text-slate-500">
                                {selectedUser.phone || "No phone number"}
                              </div>
                            </div>
                          </div>

                          <div>
                            <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                              Account
                            </div>
                            <div className="rounded-xl bg-slate-50 p-3">
                              <div className="mb-1 flex items-center justify-between gap-2">
                                <span className="text-xs text-slate-500">
                                  User ID
                                </span>
                                <button
                                  type="button"
                                  onClick={() => void copyUserId()}
                                  className="rounded-lg p-1.5 text-slate-400 hover:bg-white hover:text-[#00366c]"
                                  title="Copy user ID"
                                  aria-label="Copy user ID"
                                >
                                  <Copy className="h-3.5 w-3.5" />
                                </button>
                              </div>
                              <div className="break-all font-mono text-xs text-slate-700">
                                {selectedUser.id}
                              </div>
                            </div>
                          </div>

                          <div className="border-t border-slate-200 pt-5">
                            {selectedUser.status.toLowerCase() ===
                            "suspended" ? (
                              <button
                                type="button"
                                disabled={updatingStatus}
                                onClick={() =>
                                  void updateUserStatus(
                                    selectedUser,
                                    "active",
                                  )
                                }
                                className="w-full rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
                              >
                                {updatingStatus
                                  ? "Updating..."
                                  : "Activate Account"}
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={updatingStatus}
                                onClick={() =>
                                  void updateUserStatus(
                                    selectedUser,
                                    "suspended",
                                  )
                                }
                                className="w-full rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700 hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-60"
                              >
                                {updatingStatus
                                  ? "Updating..."
                                  : "Suspend Account"}
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="flex min-h-[400px] items-center justify-center p-6 text-center">
                        <div>
                          <Users className="mx-auto h-10 w-10 text-slate-300" />
                          <h3 className="mt-3 font-semibold text-slate-700">
                            No user selected
                          </h3>
                          <p className="mt-1 text-sm text-slate-500">
                            Select a user from the directory.
                          </p>
                        </div>
                      </div>
                    )}
                  </aside>
                </div>
              </>
            ) : directoryType === "admins" ? (
              <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[650px] text-left">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50">
                        <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
                          Administrator
                        </th>
                        <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
                          Email
                        </th>
                        <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
                          Status
                        </th>
                        <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
                          Created
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {loadingAdmins ? (
                        <tr>
                          <td
                            colSpan={4}
                            className="px-5 py-12 text-center text-sm text-slate-500"
                          >
                            Loading administrators...
                          </td>
                        </tr>
                      ) : admins.length === 0 ? (
                        <tr>
                          <td
                            colSpan={4}
                            className="px-5 py-12 text-center text-sm text-slate-500"
                          >
                            No administrators returned by the API.
                          </td>
                        </tr>
                      ) : (
                        admins.map((admin) => (
                          <tr key={admin.id} className="hover:bg-slate-50">
                            <td className="px-5 py-4">
                              <div className="flex items-center gap-3">
                                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#00366c] text-xs font-bold text-white">
                                  {getInitials(admin)}
                                </div>
                                <div className="min-w-0">
                                  <div className="truncate text-sm font-semibold text-slate-900">
                                    {getFullName(admin)}
                                  </div>
                                  <div className="break-all text-xs text-slate-500">
                                    {admin.id}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="px-5 py-4 text-sm text-slate-600">
                              {admin.email}
                            </td>
                            <td className="px-5 py-4">
                              <StatusBadge status={admin.status} />
                            </td>
                            <td className="px-5 py-4 text-sm text-slate-500">
                              {formatDate(admin.created_at)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            ) : directoryType === "negotiations" ? (
              <section className="space-y-5">
                <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4">
                  <div className="flex items-start gap-3">
                    <Shield className="mt-0.5 h-5 w-5 shrink-0 text-[#00366c]" />
                    <div>
                      <h3 className="text-sm font-semibold text-[#00366c]">
                        Administrator read-only access
                      </h3>
                      <p className="mt-1 text-sm text-blue-800">
                        You can inspect negotiation details, offers, and messages.
                        Only the tenant and landlord participants can send messages,
                        submit offers, or make offer decisions.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid min-w-0 gap-5 xl:grid-cols-[minmax(280px,0.85fr)_minmax(0,1.5fr)]">
                  <section className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                    <div className="border-b border-slate-100 p-5">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <h3 className="font-bold text-slate-900">
                            All conversations
                          </h3>
                          <p className="mt-1 text-xs text-slate-500">
                            {negotiations.length} recorded negotiations
                          </p>
                        </div>
                        <MessageSquare className="h-5 w-5 text-[#00366c]" />
                      </div>
                    </div>

                    {loadingNegotiations ? (
                      <div className="px-5 py-14 text-center text-sm text-slate-500">
                        Loading negotiation conversations...
                      </div>
                    ) : negotiations.length === 0 ? (
                      <div className="px-5 py-14 text-center">
                        <MessageSquare className="mx-auto h-9 w-9 text-slate-300" />
                        <p className="mt-3 text-sm font-semibold text-slate-700">
                          No negotiations found
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          No negotiation conversations were returned by the API.
                        </p>
                      </div>
                    ) : (
                      <div className="max-h-[720px] divide-y divide-slate-100 overflow-y-auto">
                        {negotiations.map((item) => {
                          const propertyName =
                            item.property?.property_title ||
                            item.property?.address ||
                            `Property ${item.property_id || "—"}`;

                          const tenantName = item.tenant
                            ? getFullName(item.tenant)
                            : "Tenant";

                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => void openNegotiation(item.id)}
                              className={`w-full p-4 text-left transition hover:bg-slate-50 ${
                                selectedNegotiationId === item.id
                                  ? "border-l-4 border-[#00366c] bg-blue-50"
                                  : "border-l-4 border-transparent"
                              }`}
                            >
                              <div className="flex items-start justify-between gap-3">
                                <p className="min-w-0 break-words text-sm font-semibold text-slate-900">
                                  {propertyName}
                                </p>
                                <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-semibold uppercase text-slate-600">
                                  {item.status || "Unknown"}
                                </span>
                              </div>

                              <p className="mt-2 text-xs text-slate-500">
                                Tenant: {tenantName}
                              </p>

                              <div className="mt-3 flex items-center justify-between gap-2">
                                <span className="text-xs text-slate-500">
                                  {formatNumber(item._count?.messages ?? item.messages?.length ?? 0)} messages
                                </span>
                                <span className="text-xs font-semibold text-[#00366c]">
                                  View conversation →
                                </span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </section>

                  <section className="min-w-0 rounded-2xl border border-slate-200 bg-white shadow-sm">
                    {loadingNegotiationDetail ? (
                      <div className="px-5 py-20 text-center">
                        <RefreshCw className="mx-auto h-7 w-7 animate-spin text-[#00366c]" />
                        <p className="mt-3 text-sm text-slate-500">
                          Loading conversation details...
                        </p>
                      </div>
                    ) : !negotiationDetail ||
                      negotiationDetail.id !== selectedNegotiationId ? (
                      <div className="px-5 py-20 text-center">
                        <MessageSquare className="mx-auto h-10 w-10 text-slate-300" />
                        <h3 className="mt-3 font-semibold text-slate-800">
                          Select a negotiation
                        </h3>
                        <p className="mt-1 text-sm text-slate-500">
                          Choose a conversation from the list to inspect its details.
                        </p>
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-100">
                        <div className="p-5">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                                Property negotiation
                              </p>
                              <h3 className="mt-1 break-words text-lg font-bold text-slate-900">
                                {negotiationDetail.property?.property_title ||
                                  negotiationDetail.property?.address ||
                                  `Property ${negotiationDetail.property_id || "—"}`}
                              </h3>
                              <p className="mt-1 text-sm text-slate-500">
                                {[
                                  negotiationDetail.property?.address,
                                  negotiationDetail.property?.city,
                                ]
                                  .filter(Boolean)
                                  .join(", ") || "Property location unavailable"}
                              </p>
                            </div>
                            <span className="rounded-full bg-blue-50 px-3 py-1.5 text-xs font-semibold capitalize text-[#00366c]">
                              {negotiationDetail.status || "Unknown status"}
                            </span>
                          </div>

                          <div className="mt-5 grid gap-3 sm:grid-cols-2">
                            <div className="rounded-xl bg-slate-50 p-4">
                              <p className="text-xs text-slate-500">
                                Agreed amount
                              </p>
                              <p className="mt-1 text-lg font-bold text-slate-900">
                                {negotiationDetail.agreed_amount != null
                                  ? `${negotiationDetail.currency || negotiationDetail.property?.currency || ""} ${formatNumber(Number(negotiationDetail.agreed_amount) || 0)}`
                                  : "Not agreed"}
                              </p>
                            </div>
                            <div className="rounded-xl bg-slate-50 p-4">
                              <p className="text-xs text-slate-500">
                                Total offers
                              </p>
                              <p className="mt-1 text-lg font-bold text-slate-900">
                                {formatNumber(negotiationDetail.offers?.length ?? 0)}
                              </p>
                            </div>
                          </div>
                        </div>

                        <div className="grid gap-4 p-5 sm:grid-cols-2">
                          <div>
                            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                              Tenant
                            </p>
                            <p className="mt-2 text-sm font-semibold text-slate-900">
                              {negotiationDetail.tenant
                                ? getFullName(negotiationDetail.tenant)
                                : "Tenant information unavailable"}
                            </p>
                            <p className="mt-1 break-all text-xs text-slate-500">
                              {negotiationDetail.tenant?.email || "—"}
                            </p>
                          </div>

                          <div>
                            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                              Landlord
                            </p>
                            <p className="mt-2 text-sm font-semibold text-slate-900">
                              {negotiationDetail.landlord
                                ? getFullName(negotiationDetail.landlord)
                                : "Landlord information unavailable"}
                            </p>
                            <p className="mt-1 break-all text-xs text-slate-500">
                              {negotiationDetail.landlord?.email || "—"}
                            </p>
                          </div>
                        </div>

                        <div className="p-5">
                          <h4 className="font-bold text-slate-900">
                            Offers
                          </h4>

                          {!negotiationDetail.offers?.length ? (
                            <p className="mt-3 text-sm text-slate-500">
                              No offers recorded for this negotiation.
                            </p>
                          ) : (
                            <div className="mt-3 space-y-3">
                              {negotiationDetail.offers.map((offer) => (
                                <article
                                  key={offer.id}
                                  className="rounded-xl border border-slate-200 p-4"
                                >
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <p className="font-bold text-slate-900">
                                      {offer.currency || negotiationDetail.currency || ""}{" "}
                                      {formatNumber(Number(offer.amount) || 0)}
                                    </p>
                                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold capitalize text-slate-600">
                                      {offer.status || "Unknown"}
                                    </span>
                                  </div>
                                  <p className="mt-2 text-xs text-slate-500">
                                    Submitted by: {offer.user_id || "Unavailable"}
                                  </p>
                                  {offer.message && (
                                    <p className="mt-2 whitespace-pre-wrap break-words text-sm text-slate-700">
                                      {offer.message}
                                    </p>
                                  )}
                                </article>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="p-5">
                          <div className="flex items-center justify-between gap-3">
                            <h4 className="font-bold text-slate-900">
                              Conversation messages
                            </h4>
                            <span className="text-xs text-slate-500">
                              {formatNumber(negotiationDetail.messages?.length ?? 0)} messages
                            </span>
                          </div>

                          {!negotiationDetail.messages?.length ? (
                            <p className="mt-3 text-sm text-slate-500">
                              No messages recorded for this conversation.
                            </p>
                          ) : (
                            <div className="mt-4 max-h-[480px] space-y-3 overflow-y-auto">
                              {negotiationDetail.messages.map((message) => (
                                <article
                                  key={message.id}
                                  className="rounded-xl border border-slate-200 bg-slate-50 p-4"
                                >
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <p className="text-xs font-semibold text-[#00366c]">
                                      {message.sender
                                        ? getFullName(message.sender)
                                        : message.sender_id || "Unknown sender"}
                                    </p>
                                    <span className="text-xs text-slate-400">
                                      {formatDate(message.created_at)}
                                    </span>
                                  </div>
                                  <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-slate-700">
                                    {message.body || "Empty message"}
                                  </p>
                                </article>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="border-t border-slate-200 bg-slate-50 p-5">
                          <p className="text-sm leading-6 text-slate-600">
                            This is a read-only administrative view. You can review
                            negotiation messages and details, but only the
                            negotiation participants can send messages or respond
                            to offers.
                          </p>
                        </div>
                      </div>
                    )}
                  </section>
                </div>
              </section>
            ) : (
              <section className="space-y-5">

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-sm font-medium text-slate-500">
                        Total Subscriptions
                      </p>
                      <Package className="h-5 w-5 text-[#00366c]" />
                    </div>
                    <p className="mt-3 text-3xl font-bold text-slate-900">
                      {loadingSubscriptionMetrics
                        ? "—"
                        : subscriptionMetrics
                          ? formatNumber(subscriptionMetrics.total)
                          : "—"}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      All recorded subscriptions
                    </p>
                  </div>

                  <div className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm">
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-sm font-medium text-slate-500">
                        Active Subscriptions
                      </p>
                      <Check className="h-5 w-5 text-emerald-600" />
                    </div>
                    <p className="mt-3 text-3xl font-bold text-emerald-700">
                      {loadingSubscriptionMetrics
                        ? "—"
                        : subscriptionMetrics
                          ? formatNumber(subscriptionMetrics.active)
                          : "—"}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Currently active subscriptions
                    </p>
                  </div>

                  <div className="rounded-2xl border border-amber-200 bg-white p-5 shadow-sm">
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-sm font-medium text-slate-500">
                        Inactive Subscriptions
                      </p>
                      <X className="h-5 w-5 text-amber-600" />
                    </div>
                    <p className="mt-3 text-3xl font-bold text-amber-700">
                      {loadingSubscriptionMetrics
                        ? "—"
                        : subscriptionMetrics
                          ? formatNumber(subscriptionMetrics.inactive)
                          : "—"}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Currently inactive subscriptions
                    </p>
                  </div>
                </div>

                {!loadingSubscriptionMetrics && !subscriptionMetrics && (
                  <div className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-sm text-amber-800">
                      Subscription metrics could not be loaded.
                    </p>
                    <button
                      type="button"
                      onClick={() => void fetchSubscriptionMetrics()}
                      className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#00366c] bg-white px-4 py-2 text-sm font-semibold text-[#00366c] hover:bg-slate-50"
                    >
                      <RefreshCw className="h-4 w-4" />
                      Retry
                    </button>
                  </div>
                )}

                <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h3 className="text-lg font-bold text-slate-900">
                      Subscription Plans
                    </h3>
                    <p className="mt-1 text-sm text-slate-500">
                      {formatNumber(plans.length)} plans returned by the API.
                      Create and manage the plans available to customers.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={openCreatePlan}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00366c] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0b4d91]"
                  >
                    <Plus className="h-4 w-4" />
                    Create Plan
                  </button>
                </div>

                {loadingPlans ? (
                  <div className="rounded-2xl border border-slate-200 bg-white px-5 py-16 text-center text-sm text-slate-500">
                    Loading subscription plans...
                  </div>
                ) : plans.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-16 text-center">
                    <Package className="mx-auto h-10 w-10 text-slate-300" />
                    <h3 className="mt-3 font-semibold text-slate-800">
                      No subscription plans found
                    </h3>
                    <p className="mt-1 text-sm text-slate-500">
                      Create your first plan to get started.
                    </p>
                    <button
                      type="button"
                      onClick={openCreatePlan}
                      className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#00366c] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0b4d91]"
                    >
                      <Plus className="h-4 w-4" />
                      Create Plan
                    </button>
                  </div>
                ) : (
                  <div className="grid gap-5 md:grid-cols-2 2xl:grid-cols-3">
                    {plans.map((plan) => (
                      <article
                        key={plan.id}
                        className="flex min-w-0 flex-col rounded-2xl border border-slate-200 bg-white shadow-sm"
                      >
                        <div className="border-b border-slate-100 p-5">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <h3 className="break-words text-lg font-bold text-[#00366c]">
                                {plan.name}
                              </h3>
                              <p className="mt-1 text-sm leading-5 text-slate-500">
                                {plan.description || "No description provided."}
                              </p>
                            </div>
                            <span className="shrink-0 rounded-lg bg-blue-50 p-2 text-[#00366c]">
                              <Package className="h-5 w-5" />
                            </span>
                          </div>

                          <div className="mt-5">
                            <span className="text-2xl font-bold text-slate-900">
                              {plan.currency || "NGN"}{" "}
                              {formatNumber(Number(plan.price) || 0)}
                            </span>
                            <span className="ml-2 text-xs text-slate-500">
                              / {plan.duration} days
                            </span>
                          </div>
                        </div>

                        <div className="flex-1 space-y-4 p-5">
                          <div className="grid grid-cols-2 gap-3">
                            <PlanDetail
                              label="Property limit"
                              value={plan.properties_limit}
                            />
                            <PlanDetail
                              label="Listing duration"
                              value={`${plan.listing_duration} days`}
                            />
                            <PlanDetail
                              label="Media uploads"
                              value={plan.media_uploads}
                            />
                            <PlanDetail
                              label="Inquiries"
                              value={plan.inquiries}
                            />
                            <PlanDetail
                              label="Exposure"
                              value={plan.exposure ?? "—"}
                            />
                            <PlanDetail
                              label="Email support"
                              value={plan.email_support ? "Included" : "Not included"}
                            />
                          </div>

                          <div>
                            <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                              Features
                            </h4>
                            {Array.isArray(plan.features) && plan.features.length > 0 ? (
                              <ul className="space-y-2">
                                {plan.features.map((feature, index) => (
                                  <li
                                    key={`${plan.id}-feature-${index}`}
                                    className="flex items-start gap-2 text-sm text-slate-600"
                                  >
                                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                                    <span className="break-words">{feature}</span>
                                  </li>
                                ))}
                              </ul>
                            ) : (
                              <p className="text-sm text-slate-400">
                                No features listed.
                              </p>
                            )}
                          </div>

                          <div className="text-[11px] text-slate-400">
                            {plan.updated_at
                              ? `Updated ${formatDate(plan.updated_at)}`
                              : `Created ${formatDate(plan.created_at)}`}
                          </div>
                        </div>

                        <div className="flex gap-2 border-t border-slate-100 p-4">
                          <button
                            type="button"
                            onClick={() => openEditPlan(plan)}
                            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-[#00366c] bg-white px-3 py-2.5 text-sm font-semibold text-[#00366c] hover:bg-blue-50"
                          >
                            <Pencil className="h-4 w-4" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => void deletePlan(plan)}
                            disabled={deletingPlanId === plan.id}
                            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-red-200 bg-white px-3 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <Trash2 className="h-4 w-4" />
                            {deletingPlanId === plan.id ? "Deleting..." : "Delete"}
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            )}
          </div>
        </div>
      </main>

      {showPlanForm && (
        <div
          className="fixed inset-0 z-[90] flex items-start justify-center overflow-y-auto bg-slate-950/50 p-4 sm:items-center"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !savingPlan) {
              setShowPlanForm(false);
            }
          }}
        >
          <form
            onSubmit={savePlan}
            className="my-4 w-full max-w-3xl overflow-hidden rounded-2xl bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 sm:px-6">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  {editingPlan ? "Edit Subscription Plan" : "Create Subscription Plan"}
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Plan details are saved through the subscription plan API.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close plan form"
                disabled={savingPlan}
                onClick={() => setShowPlanForm(false)}
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 disabled:opacity-50"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid gap-4 p-5 sm:grid-cols-2 sm:p-6">
              <label className="block text-sm font-medium text-slate-700">
                Plan name *
                <input
                  required
                  name="name"
                  value={planForm.name}
                  onChange={handlePlanFieldChange}
                  placeholder="e.g. Premium"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 outline-none focus:border-[#00366c] focus:ring-2 focus:ring-[#00366c]/10"
                />
              </label>

              <label className="block text-sm font-medium text-slate-700">
                Currency *
                <input
                  required
                  name="currency"
                  value={planForm.currency}
                  onChange={handlePlanFieldChange}
                  placeholder="NGN"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 uppercase outline-none focus:border-[#00366c] focus:ring-2 focus:ring-[#00366c]/10"
                />
              </label>

              <label className="block text-sm font-medium text-slate-700 sm:col-span-2">
                Description
                <textarea
                  name="description"
                  rows={3}
                  value={planForm.description}
                  onChange={handlePlanFieldChange}
                  placeholder="Describe what this plan offers."
                  className="mt-1.5 w-full resize-y rounded-xl border border-slate-200 px-3 py-2.5 outline-none focus:border-[#00366c] focus:ring-2 focus:ring-[#00366c]/10"
                />
              </label>

              <label className="block text-sm font-medium text-slate-700">
                Price *
                <input
                  required
                  min="0"
                  step="0.01"
                  type="number"
                  name="price"
                  value={planForm.price}
                  onChange={handlePlanFieldChange}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 outline-none focus:border-[#00366c] focus:ring-2 focus:ring-[#00366c]/10"
                />
              </label>

              <label className="block text-sm font-medium text-slate-700">
                Duration (days) *
                <input
                  required
                  min="0"
                  type="number"
                  name="duration"
                  value={planForm.duration}
                  onChange={handlePlanFieldChange}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 outline-none focus:border-[#00366c] focus:ring-2 focus:ring-[#00366c]/10"
                />
              </label>

              <label className="block text-sm font-medium text-slate-700">
                Property limit *
                <input
                  required
                  min="0"
                  type="number"
                  name="properties_limit"
                  value={planForm.properties_limit}
                  onChange={handlePlanFieldChange}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 outline-none focus:border-[#00366c] focus:ring-2 focus:ring-[#00366c]/10"
                />
              </label>

              <label className="block text-sm font-medium text-slate-700">
                Listing duration (days) *
                <input
                  required
                  min="0"
                  type="number"
                  name="listing_duration"
                  value={planForm.listing_duration}
                  onChange={handlePlanFieldChange}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 outline-none focus:border-[#00366c] focus:ring-2 focus:ring-[#00366c]/10"
                />
              </label>

              <label className="block text-sm font-medium text-slate-700">
                Media uploads *
                <input
                  required
                  min="0"
                  type="number"
                  name="media_uploads"
                  value={planForm.media_uploads}
                  onChange={handlePlanFieldChange}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 outline-none focus:border-[#00366c] focus:ring-2 focus:ring-[#00366c]/10"
                />
              </label>

              <label className="block text-sm font-medium text-slate-700">
                Inquiries *
                <input
                  required
                  min="0"
                  type="number"
                  name="inquiries"
                  value={planForm.inquiries}
                  onChange={handlePlanFieldChange}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 outline-none focus:border-[#00366c] focus:ring-2 focus:ring-[#00366c]/10"
                />
              </label>

              <label className="block text-sm font-medium text-slate-700">
                Exposure
                <input
                  name="exposure"
                  value={planForm.exposure}
                  onChange={handlePlanFieldChange}
                  placeholder="e.g. standard"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 outline-none focus:border-[#00366c] focus:ring-2 focus:ring-[#00366c]/10"
                />
              </label>

              <label className="flex items-center gap-3 self-end rounded-xl border border-slate-200 p-3 text-sm font-medium text-slate-700">
                <input
                  type="checkbox"
                  name="email_support"
                  checked={planForm.email_support}
                  onChange={handlePlanFieldChange}
                  className="h-4 w-4 accent-[#00366c]"
                />
                Email support included
              </label>

              <label className="block text-sm font-medium text-slate-700 sm:col-span-2">
                Features
                <textarea
                  name="features"
                  rows={4}
                  value={planForm.features}
                  onChange={handlePlanFieldChange}
                  placeholder={"One feature per line, or separate features with commas"}
                  className="mt-1.5 w-full resize-y rounded-xl border border-slate-200 px-3 py-2.5 outline-none focus:border-[#00366c] focus:ring-2 focus:ring-[#00366c]/10"
                />
                <span className="mt-1 block text-xs font-normal text-slate-400">
                  Each line or comma-separated item will be sent as a feature.
                </span>
              </label>
            </div>

            <div className="flex flex-col-reverse gap-2 border-t border-slate-200 bg-slate-50 px-5 py-4 sm:flex-row sm:justify-end sm:px-6">
              <button
                type="button"
                disabled={savingPlan}
                onClick={() => setShowPlanForm(false)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingPlan}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00366c] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0b4d91] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {savingPlan
                  ? "Saving..."
                  : editingPlan
                    ? "Save Changes"
                    : "Create Plan"}
              </button>
            </div>
          </form>
        </div>
      )}

      {showAddUser && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h2 className="font-bold text-slate-900">Add User</h2>
                <p className="mt-1 text-xs text-slate-500">
                  Administrator user creation
                </p>
              </div>

              <button
                type="button"
                aria-label="Close dialog"
                onClick={() => setShowAddUser(false)}
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-5">
              <div className="rounded-xl border border-blue-100 bg-blue-50 p-4">
                <div className="text-sm font-semibold text-[#00366c]">
                  No dedicated administrator create-user endpoint was
                  supplied.
                </div>
                <p className="mt-2 text-xs leading-5 text-slate-600">
                  The documented Admin API supports retrieving
                  administrators, retrieving customers and agents, reading
                  user metrics, and changing account status. This page will
                  not create a fake user or submit an unsupported request.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowAddUser(false)}
                className="mt-4 w-full rounded-xl bg-[#00366c] px-4 py-3 text-sm font-semibold text-white hover:bg-[#0b4d91]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
