import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import type { LucideIcon } from "lucide-react";
import {
  Archive,
  ArrowRight,
  Check,
  CheckCircle2,
  CircleHelp,
  FileText,
  Filter,
  Handshake,
  Landmark,
  Menu,
  MessageCircle,
  MoreVertical,
  Paperclip,
  Phone,
  Search,
  Send,
  Settings,
  Sparkles,
  Star,
  Upload,
  UserRound,
  Users,
  Video,
  X,
} from "lucide-react";
import api from "../../services/api";

type UserProfile = {
  id?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  role?: string;
  status?: string;
  is_verified?: boolean;
  avatar?: string | null;
};

type PropertyImage = {
  id?: string;
  image_url?: string;
  is_primary?: boolean;
};

type Property = {
  id: string;
  property_title?: string;
  property_type?: string;
  property_category?: string;
  price?: string | number;
  currency?: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  bedrooms?: number;
  bathrooms?: number;
  parking_spaces?: number;
  property_description?: string;
  images?: PropertyImage[];
  amenities?: unknown[];
  reviews?: unknown[];
  avg_rating?: number;
  view_count?: number;
  status?: string;
  availability_status?: string;
  is_verified?: boolean;
  user?: {
    id?: string;
    first_name?: string;
    last_name?: string;
  };
  created_at?: string;
};

type DocumentItem = {
  id: string;
  user_id?: string;
  property_id?: string;
  document_name?: string;
  document_type?: string;
  document_url?: string;
  qr_code?: string;
  is_verified?: boolean;
  created_at?: string;
  property?: {
    id?: string;
    property_title?: string;
    city?: string;
    state?: string;
  };
};

type SupportTicket = {
  id: string;
  email?: string;
  issue_title?: string;
  issue_description?: string;
  user_id?: string;
  status?: string;
  created_at?: string;
  updated_at?: string;
};

type Negotiation = {
  id: string;
  property: string;
  counterpartLabel: string;
  counterpart: string;
  time: string;
  status: string;
  statusClass: string;
  price: string;
  active?: boolean;
  muted?: boolean;
  propertyId?: string;
};

type NavItem = {
  label: string;
  icon: LucideIcon;
  active?: boolean;
};

const fallbackNegotiations: Negotiation[] = [
  {
    id: "highland",
    property: "Highland Estate - Villa A",
    counterpartLabel: "Buyer",
    counterpart: "Julian Montgomery",
    time: "2m ago",
    status: "IN REVIEW",
    statusClass: "bg-[#ffc641] text-[#261a00]",
    price: "$4.2M",
  },
  {
    id: "skyline",
    property: "Skyline Penthouse 402",
    counterpartLabel: "Buyer",
    counterpart: "Sarah K. Chen",
    time: "1h ago",
    status: "OFFER SENT",
    statusClass: "bg-[#dde2f3] text-[#414754]",
    price: "$2.8M",
  },
  {
    id: "heritage",
    property: "Heritage Row Townhome",
    counterpartLabel: "Agent",
    counterpart: "Marcus Thorne",
    time: "4h ago",
    status: "DRAFT",
    statusClass: "bg-[#e0e3e6] text-[#424751]",
    price: "$1.9M",
  },
  {
    id: "coastal",
    property: "Coastal Retreat Plot 12",
    counterpartLabel: "Buyer",
    counterpart: "Elite Holdings LLC",
    time: "Yesterday",
    status: "WAITING",
    statusClass: "bg-[#ffdad6] text-[#93000a]",
    price: "$7.5M",
    muted: true,
  },
];

const primaryNav: NavItem[] = [
  { label: "Active Chats", icon: MessageCircle, active: true },
  { label: "Negotiations", icon: Handshake },
  { label: "Archive", icon: Archive },
  { label: "Starred", icon: Star },
];

const supportNav: NavItem[] = [
  { label: "Team Hub", icon: Users },
  { label: "Help Center", icon: CircleHelp },
];

const suggestions = [
  {
    title: "Strategic Concession",
    text: '"The seller can offer a $15k credit toward repairs if we close by the 15th..."',
    gold: true,
  },
  {
    title: "Comparative Defense",
    text: '"Based on similar closings in Highland, this credit is already surpassed by..."',
    gold: false,
  },
];

const fallbackTimeline = [
  {
    title: "Offer Received",
    detail: "Oct 12, 2023 • 09:15 AM",
    completed: true,
  },
  {
    title: "Initial Inspection",
    detail: "Oct 14, 2023 • 02:00 PM",
    completed: true,
  },
  {
    title: "Negotiation Phase",
    detail: "Ongoing • In Review",
    current: true,
  },
  {
    title: "Closing Documents",
    detail: "Pending Acceptance",
    pending: true,
  },
];

function formatPrice(
  value: string | number | undefined,
  currency = "NGN",
) {
  if (value === undefined || value === null || value === "") {
    return "Price unavailable";
  }

  const numericValue =
    typeof value === "number"
      ? value
      : Number(String(value).replace(/,/g, ""));

  if (Number.isNaN(numericValue)) {
    return `${currency} ${value}`;
  }

  try {
    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(numericValue);
  } catch {
    return `${currency} ${numericValue.toLocaleString()}`;
  }
}

function getApiData<T>(response: unknown): T | null {
  if (!response || typeof response !== "object") {
    return null;
  }

  const value = response as {
    data?: unknown;
  };

  return (value.data as T) ?? null;
}

function getPropertyList(response: unknown): Property[] {
  const outer = getApiData<unknown>(response);

  if (!outer || typeof outer !== "object") {
    return [];
  }

  const first = outer as {
    data?: unknown;
  };

  if (Array.isArray(first.data)) {
    return first.data as Property[];
  }

  if (first.data && typeof first.data === "object") {
    const second = first.data as {
      data?: unknown;
    };

    if (Array.isArray(second.data)) {
      return second.data as Property[];
    }
  }

  return [];
}

function getDocuments(response: unknown): DocumentItem[] {
  const outer = getApiData<unknown>(response);

  if (!outer || typeof outer !== "object") {
    return [];
  }

  const value = outer as {
    data?: unknown;
  };

  if (Array.isArray(value.data)) {
    return value.data as DocumentItem[];
  }

  return [];
}

function getSupportTickets(response: unknown): SupportTicket[] {
  const outer = getApiData<unknown>(response);

  if (!outer || typeof outer !== "object") {
    return [];
  }

  const value = outer as {
    data?: unknown;
  };

  if (Array.isArray(value.data)) {
    return value.data as SupportTicket[];
  }

  return [];
}

function AgentAvatar({
  small = false,
  src,
  initials = "PA",
}: {
  small?: boolean;
  src?: string | null;
  initials?: string;
}) {
  if (src) {
    return (
      <img
        src={src}
        alt="Profile"
        className={`shrink-0 rounded-full border border-[#c2c6d2] object-cover ${
          small ? "h-10 w-10" : "h-12 w-12"
        }`}
      />
    );
  }

  return (
    <div
      className={`flex shrink-0 items-center justify-center rounded-full border border-[#c2c6d2] bg-[#d5e3ff] font-bold text-[#00366c] ${
        small ? "h-10 w-10 text-xs" : "h-12 w-12 text-sm"
      }`}
    >
      {initials}
    </div>
  );
}

function SidebarButton({
  item,
  onClick,
}: {
  item: NavItem;
  onClick?: () => void;
}) {
  const Icon = item.icon;

  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center gap-3 rounded-lg p-3 text-left text-sm font-semibold transition-all ${
        item.active
          ? "bg-[#0b4d91] text-[#99c0ff] shadow-sm"
          : "text-[#424751] hover:bg-[#e6e8eb] hover:text-[#00366c]"
      }`}
    >
      <Icon
        className="h-5 w-5 shrink-0"
        strokeWidth={item.active ? 2.2 : 1.9}
      />
      <span>{item.label}</span>
    </button>
  );
}

export default function InstitutionalBookerageHub() {
  /*
   * NOTHING is selected when the page opens.
   */
  const [selectedId, setSelectedId] =
    useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("");
  const [sentMessages, setSentMessages] = useState<string[]>([]);
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const [showNegotiationList, setShowNegotiationList] = useState(false);
  const [notice, setNotice] = useState("");

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [properties, setProperties] = useState<Property[]>([]);
  const [selectedProperty, setSelectedProperty] =
    useState<Property | null>(null);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [supportTickets, setSupportTickets] = useState<SupportTicket[]>([]);
  const [loadingProperties, setLoadingProperties] = useState(true);
  const [loadingDocuments, setLoadingDocuments] = useState(false);
  const [loadingSupport, setLoadingSupport] = useState(false);

  const chatRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [showSupportModal, setShowSupportModal] = useState(false);
  const [showDocumentsModal, setShowDocumentsModal] = useState(false);
  const [showUploadModal, setShowUploadModal] = useState(false);

  const [ticketTitle, setTicketTitle] = useState("");
  const [ticketDescription, setTicketDescription] = useState("");
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [documentName, setDocumentName] = useState("");
  const [documentType, setDocumentType] = useState("other");
  const [uploading, setUploading] = useState(false);

  const userInitials = useMemo(() => {
    const first = profile?.first_name?.charAt(0) ?? "";
    const last = profile?.last_name?.charAt(0) ?? "";

    return `${first}${last}`.toUpperCase() || "PA";
  }, [profile]);

  /*
   * Build negotiation rows.
   *
   * IMPORTANT:
   * The property name is NOT rendered by the row anymore.
   * The row displays the contact/person.
   *
   * Therefore:
   *
   * BEFORE CLICK:
   * Julian Montgomery
   *
   * AFTER CLICK:
   * Highland Estate - Villa A
   */
  const negotiations = useMemo<Negotiation[]>(() => {
    if (!properties.length) {
      return fallbackNegotiations;
    }

    return properties.slice(0, 4).map((property, index) => {
      const fallback = fallbackNegotiations[index];

      const firstName = property.user?.first_name;
      const lastName = property.user?.last_name;

      const ownerName =
        `${firstName ?? ""} ${lastName ?? ""}`.trim();

      return {
        id: property.id,
        property:
          property.property_title ||
          fallback?.property ||
          "Property",
        counterpartLabel: ownerName
          ? "Agent"
          : fallback?.counterpartLabel || "Buyer",
        counterpart:
          ownerName ||
          fallback?.counterpart ||
          "Property Contact",
        time: fallback?.time || "Recently",
        status: fallback?.status || "ACTIVE",
        statusClass:
          fallback?.statusClass ||
          "bg-[#dde2f3] text-[#414754]",
        price:
          formatPrice(property.price, property.currency) ||
          fallback?.price ||
          "Price unavailable",
        active: false,
        muted: fallback?.muted,
        propertyId: property.id,
      };
    });
  }, [properties]);

  const selectedNegotiation = useMemo(() => {
    if (!selectedId) {
      return null;
    }

    return (
      negotiations.find(
        (item) => item.id === selectedId,
      ) ?? null
    );
  }, [negotiations, selectedId]);

  useEffect(() => {
    if (!selectedNegotiation) {
      setSelectedProperty(null);
      return;
    }

    const property = properties.find(
      (item) =>
        item.id ===
        (selectedNegotiation.propertyId ||
          selectedNegotiation.id),
    );

    setSelectedProperty(property ?? null);
  }, [selectedNegotiation, properties]);

  const filteredNegotiations = useMemo(() => {
    const term = search.trim().toLowerCase();

    if (!term) {
      return negotiations;
    }

    return negotiations.filter((item) =>
      [
        item.counterpart,
        item.counterpartLabel,
        item.status,
        item.price,
      ]
        .join(" ")
        .toLowerCase()
        .includes(term),
    );
  }, [search, negotiations]);

  const activePropertyId =
    selectedNegotiation?.propertyId ||
    selectedNegotiation?.id ||
    null;

  useEffect(() => {
    let cancelled = false;

    const loadInitialData = async () => {
      setLoadingProperties(true);

      try {
        const [profileResponse, propertyResponse] =
          await Promise.all([
            api("/user/fetch-user"),
            api(
              "/property/fetch-approve-property?page=1&limit=10&order=desc&sort=newest",
            ),
          ]);

        if (cancelled) {
          return;
        }

        const profileData =
          getApiData<UserProfile>(profileResponse);

        const propertyData =
          getPropertyList(propertyResponse);

        setProfile(profileData);
        setProperties(propertyData);

        /*
         * NEVER select propertyData[0].
         */
        setSelectedId(null);
        setSelectedProperty(null);
      } catch (error) {
        console.error(
          "Unable to load Institutional Bookerage Hub data:",
          error,
        );

        if (!cancelled) {
          setNotice(
            "Unable to load live portal data. Showing available information.",
          );
        }
      } finally {
        if (!cancelled) {
          setLoadingProperties(false);
        }
      }
    };

    void loadInitialData();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!activePropertyId) {
      setDocuments([]);
      return;
    }

    let cancelled = false;

    const loadDocuments = async () => {
      setLoadingDocuments(true);

      try {
        const response = await api(
          `/document-vault/property/${activePropertyId}`,
        );

        if (!cancelled) {
          setDocuments(getDocuments(response));
        }
      } catch (error) {
        console.error(
          "Unable to load property documents:",
          error,
        );

        if (!cancelled) {
          setDocuments([]);
        }
      } finally {
        if (!cancelled) {
          setLoadingDocuments(false);
        }
      }
    };

    void loadDocuments();

    return () => {
      cancelled = true;
    };
  }, [activePropertyId]);

  useEffect(() => {
    if (!showDocumentsModal && !showSupportModal) {
      return;
    }

    let cancelled = false;

    const loadSupportAndDocuments = async () => {
      if (showDocumentsModal) {
        try {
          const response = await api(
            "/document-vault/my-documents",
          );

          if (!cancelled) {
            setDocuments(getDocuments(response));
          }
        } catch (error) {
          console.error(
            "Unable to load user documents:",
            error,
          );
        }
      }

      if (showSupportModal) {
        setLoadingSupport(true);

        try {
          const response = await api(
            "/support/my-support?page=1&limit=10&order=desc",
          );

          if (!cancelled) {
            setSupportTickets(
              getSupportTickets(response),
            );
          }
        } catch (error) {
          console.error(
            "Unable to load support tickets:",
            error,
          );
        } finally {
          if (!cancelled) {
            setLoadingSupport(false);
          }
        }
      }
    };

    void loadSupportAndDocuments();

    return () => {
      cancelled = true;
    };
  }, [showDocumentsModal, showSupportModal]);

  useEffect(() => {
    if (chatRef.current) {
      chatRef.current.scrollTop =
        chatRef.current.scrollHeight;
    }
  }, [selectedId, sentMessages.length]);

  useEffect(() => {
    if (!notice) {
      return;
    }

    const timer = window.setTimeout(
      () => setNotice(""),
      3000,
    );

    return () => window.clearTimeout(timer);
  }, [notice]);

  const handlePropertySelect = (id: string) => {
    const negotiation = negotiations.find(
      (item) => item.id === id,
    );

    if (!negotiation) {
      return;
    }

    const property = properties.find(
      (item) => item.id === id,
    );

    /*
     * THIS is the exact point where the property becomes visible.
     *
     * Before this click:
     * Highland Estate is hidden.
     *
     * After clicking Julian Montgomery:
     * Highland Estate - Villa A becomes visible.
     */
    setSelectedId(id);
    setSelectedProperty(property ?? null);
    setSentMessages([]);
    setMessage("");
    setDocuments([]);
  };

  const handleSend = () => {
    const trimmed = message.trim();

    if (!trimmed) {
      return;
    }

    if (!selectedNegotiation) {
      setNotice(
        "Select a negotiation before sending a message.",
      );
      return;
    }

    setSentMessages((current) => [
      ...current,
      trimmed,
    ]);

    setMessage("");

    setNotice(
      "Message added to the conversation. No messaging API is available in the supplied backend routes.",
    );
  };

  const handleSuggestion = (suggestion: string) => {
    if (!selectedNegotiation) {
      setNotice(
        "Select a negotiation before using an AI suggestion.",
      );
      return;
    }

    const cleaned = suggestion.replace(/^"|"$/g, "");

    setMessage(cleaned);

    setNotice(
      "AI suggestion added to your message",
    );
  };

  const handleCreateTicket = async () => {
    const email =
      profile?.email?.trim() || "";

    if (
      !email ||
      !ticketTitle.trim() ||
      !ticketDescription.trim()
    ) {
      setNotice(
        "Please provide your email, issue title, and issue description.",
      );
      return;
    }

    setLoadingSupport(true);

    try {
      await api("/support/new-ticket", {
        method: "POST",
        body: JSON.stringify({
          email,
          issue_title: ticketTitle.trim(),
          issue_description:
            ticketDescription.trim(),
        }),
      });

      setTicketTitle("");
      setTicketDescription("");
      setShowSupportModal(false);

      setNotice(
        "Support ticket created successfully.",
      );

      const response = await api(
        "/support/my-support?page=1&limit=10&order=desc",
      );

      setSupportTickets(
        getSupportTickets(response),
      );
    } catch (error) {
      console.error(
        "Unable to create support ticket:",
        error,
      );

      setNotice(
        error instanceof Error
          ? error.message
          : "Unable to create support ticket.",
      );
    } finally {
      setLoadingSupport(false);
    }
  };

  const handleUpload = async () => {
    if (!uploadFile) {
      setNotice("Select a file to upload.");
      return;
    }

    if (!activePropertyId) {
      setNotice(
        "Select a negotiation/property before uploading a document.",
      );
      return;
    }

    if (!documentName.trim()) {
      setNotice("Enter a document name.");
      return;
    }

    setUploading(true);

    try {
      const formData = new FormData();

      formData.append("file", uploadFile);

      const uploadResponse = await api<unknown>(
        "/upload",
        {
          method: "POST",
          body: formData,
        },
      );

      const uploadedData =
        getApiData<unknown>(uploadResponse);

      let documentUrl = "";

      if (
        uploadedData &&
        typeof uploadedData === "object"
      ) {
        const value = uploadedData as {
          url?: string;
          secure_url?: string;
          image_url?: string;
          document_url?: string;
        };

        documentUrl =
          value.url ||
          value.secure_url ||
          value.image_url ||
          value.document_url ||
          "";
      }

      if (!documentUrl) {
        throw new Error(
          "The file was uploaded, but the server did not return a document URL.",
        );
      }

      await api("/document-vault/upload", {
        method: "POST",
        body: JSON.stringify({
          property_id: activePropertyId,
          document_name: documentName.trim(),
          document_type: documentType,
          document_url: documentUrl,
        }),
      });

      setUploadFile(null);
      setDocumentName("");
      setDocumentType("other");
      setShowUploadModal(false);

      setNotice(
        "Document uploaded successfully and submitted for verification.",
      );

      const response = await api(
        `/document-vault/property/${activePropertyId}`,
      );

      setDocuments(getDocuments(response));
    } catch (error) {
      console.error(
        "Unable to upload document:",
        error,
      );

      setNotice(
        error instanceof Error
          ? error.message
          : "Unable to upload document.",
      );
    } finally {
      setUploading(false);
    }
  };

  const handleDocumentClick = async (
    document: DocumentItem,
  ) => {
    try {
      const response = await api(
        `/document-vault/${document.id}`,
      );

      const detail =
        getApiData<DocumentItem>(response);

      if (detail?.document_url) {
        window.open(
          detail.document_url,
          "_blank",
          "noopener,noreferrer",
        );

        return;
      }

      setNotice(
        `${document.document_name || "Document"} selected`,
      );
    } catch (error) {
      console.error(
        "Unable to load document:",
        error,
      );

      if (document.document_url) {
        window.open(
          document.document_url,
          "_blank",
          "noopener,noreferrer",
        );
      } else {
        setNotice(
          "Unable to open this document.",
        );
      }
    }
  };

  /*
   * Property information is EMPTY until a negotiation
   * has actually been clicked.
   */
  const propertyTitle = selectedNegotiation
    ? selectedProperty?.property_title ||
      selectedNegotiation.property ||
      "Property"
    : "";

  const propertyAddress = selectedNegotiation
    ? [
        selectedProperty?.address,
        selectedProperty?.city,
        selectedProperty?.state,
      ]
        .filter(Boolean)
        .join(", ")
    : "";

  const propertyPrice = selectedNegotiation
    ? selectedProperty
      ? formatPrice(
          selectedProperty.price,
          selectedProperty.currency,
        )
      : selectedNegotiation.price ||
        "Price unavailable"
    : "";

  const propertyStatus = selectedNegotiation
    ? selectedProperty?.availability_status ||
      selectedProperty?.status ||
      "Active"
    : "";

  const profileName =
    `${profile?.first_name ?? ""} ${profile?.last_name ?? ""}`.trim() ||
    "Prestige Agent";

  const primaryImage = selectedNegotiation
    ? selectedProperty?.images?.find(
        (image) => image.is_primary,
      )?.image_url ||
      selectedProperty?.images?.[0]?.image_url
    : undefined;

  const visibleDocuments = selectedNegotiation
    ? documents.slice(0, 3)
    : [];

  return (
    <div className="min-h-screen bg-[#f7f9fc] font-sans text-[#191c1e]">
      <header className="sticky top-0 z-50 flex h-16 w-full items-center justify-between border-b border-[#c2c6d2] bg-[#f7f9fc] px-5 shadow-sm md:px-8 xl:px-12">
        <div className="flex items-center gap-3">
          <button
            type="button"
            aria-label="Open navigation"
            onClick={() =>
              setShowMobileMenu(
                (current) => !current,
              )
            }
            className="rounded-xl p-2 text-[#424751] transition hover:bg-[#e6e8eb] lg:hidden"
          >
            {showMobileMenu ? (
              <X className="h-6 w-6" />
            ) : (
              <Menu className="h-6 w-6" />
            )}
          </button>

          <Link
            to="/dashboard"
            className="flex items-center gap-3"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#00366c] text-sm font-bold text-white shadow-sm">
              EC
            </div>

            <h1 className="text-xl font-bold tracking-tight text-[#00366c] sm:text-2xl">
              EstateComm Hub
            </h1>
          </Link>
        </div>

        <div className="hidden items-center gap-6 md:flex">
          <nav className="mr-2 flex items-center gap-5">
            <Link
              to="/dashboard"
              className="text-sm font-bold text-[#00366c] transition hover:text-[#0b4d91]"
            >
              Dashboard
            </Link>

            <Link
              to="/properties"
              className="text-sm font-semibold text-[#424751] transition hover:text-[#00366c]"
            >
              Portfolio
            </Link>

            <Link
              to="/dashboard"
              className="text-sm font-semibold text-[#424751] transition hover:text-[#00366c]"
            >
              Analytics
            </Link>
          </nav>

          <label className="flex items-center gap-2 rounded-full border border-[#c2c6d2] bg-[#f2f4f7] px-3 py-1.5">
            <Search className="h-4 w-4 text-[#00366c]" />

            <input
              type="search"
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
              placeholder="Search interactions..."
              className="w-48 border-none bg-transparent text-sm font-medium text-[#191c1e] outline-none placeholder:text-[#737782] focus:ring-0"
            />
          </label>

          <Link
            to="/profile"
            className="flex items-center gap-2 rounded-full p-1 transition hover:bg-[#eceef1]"
          >
            <AgentAvatar
              small
              src={profile?.avatar}
              initials={userInitials}
            />

            <Settings className="h-5 w-5 text-[#424751]" />
          </Link>
        </div>

        <Link
          to="/profile"
          className="md:hidden"
        >
          <AgentAvatar
            small
            src={profile?.avatar}
            initials={userInitials}
          />
        </Link>
      </header>

      {showMobileMenu && (
        <div className="fixed inset-x-0 top-16 z-40 border-b border-[#c2c6d2] bg-white p-4 shadow-lg lg:hidden">
          <div className="mb-4 flex items-center gap-3 border-b border-[#e0e3e6] pb-4">
            <AgentAvatar
              src={profile?.avatar}
              initials={userInitials}
            />

            <div>
              <p className="text-sm font-bold text-[#00366c]">
                {profileName}
              </p>

              <p className="mt-0.5 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#424751]">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                {profile?.is_verified
                  ? "Verified Heritage Partner"
                  : "Heritage Partner"}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {[...primaryNav, ...supportNav].map(
              (item) => (
                <SidebarButton
                  key={item.label}
                  item={item}
                  onClick={() => {
                    setShowMobileMenu(false);

                    if (
                      item.label === "Help Center"
                    ) {
                      setShowSupportModal(true);
                    } else {
                      setNotice(
                        `${item.label} selected`,
                      );
                    }
                  }}
                />
              ),
            )}
          </div>
        </div>
      )}

      <main className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-[1600px]">
        <aside className="hidden w-72 shrink-0 flex-col overflow-y-auto border-r border-[#c2c6d2] bg-[#f2f4f7] p-4 lg:flex xl:w-80">
          <div className="mb-6 flex items-center gap-3 border-b border-[#c2c6d2]/40 px-2 py-4">
            <AgentAvatar
              src={profile?.avatar}
              initials={userInitials}
            />

            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-[#00366c]">
                {profileName}
              </p>

              <p className="mt-0.5 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#424751]">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                {profile?.is_verified
                  ? "Verified Heritage Partner"
                  : "Heritage Partner"}
              </p>
            </div>
          </div>

          <nav className="space-y-1">
            <div className="mb-1 px-2 py-2">
              <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#424751]">
                Primary Access
              </span>
            </div>

            {primaryNav.map((item) => (
              <SidebarButton
                key={item.label}
                item={item}
                onClick={() =>
                  setNotice(
                    `${item.label} selected`,
                  )
                }
              />
            ))}

            <div className="mb-1 mt-8 px-2 py-2">
              <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#424751]">
                Team &amp; Support
              </span>
            </div>

            {supportNav.map((item) => (
              <SidebarButton
                key={item.label}
                item={item}
                onClick={() => {
                  if (
                    item.label === "Help Center"
                  ) {
                    setShowSupportModal(true);
                  } else {
                    setNotice(
                      `${item.label} is available from the portal`,
                    );
                  }
                }}
              />
            ))}
          </nav>

          <div className="mt-auto pt-6">
            <div className="rounded-xl border border-[#d4a017]/30 bg-[#d4a017]/10 p-4">
              <p className="mb-1 text-xs font-bold text-[#795900]">
                PREMIUM INSIGHTS
              </p>

              <p className="mb-3 text-[13px] leading-5 text-[#191c1e]">
                {loadingProperties
                  ? "Loading current property insights..."
                  : `${properties.length} approved properties are available in your current property feed.`}
              </p>

              <Link
                to="/dashboard"
                className="flex items-center gap-1 text-xs font-bold text-[#00366c] transition-all hover:gap-2"
              >
                View Report
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col xl:flex-row">
          <section className="flex w-full shrink-0 flex-col border-b border-[#c2c6d2] bg-[#f7f9fc] xl:w-80 xl:border-b-0 xl:border-r">
            <div className="flex items-center justify-between border-b border-[#e0e3e6] bg-white p-5">
              <div>
                <h2 className="text-lg font-bold text-[#00366c]">
                  Negotiations
                </h2>

                {loadingProperties && (
                  <p className="mt-1 text-[10px] text-[#737782]">
                    Loading properties...
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  setShowNegotiationList(
                    (current) => !current,
                  );
                  setNotice(
                    showNegotiationList
                      ? "Negotiation list hidden"
                      : "Negotiation list opened",
                  );
                }}
                aria-label="Filter negotiations"
                className="rounded-lg p-2 text-[#737782] transition hover:bg-[#e6e8eb] hover:text-[#00366c]"
              >
                <Filter className="h-5 w-5" />
              </button>
            </div>

            {showNegotiationList && (
              <div className="flex max-h-72 flex-col overflow-y-auto xl:max-h-none xl:flex-1">
                {filteredNegotiations.length > 0 ? (
                  filteredNegotiations.map((item) => {
                  const isSelected =
                    item.id === selectedId;

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() =>
                        handlePropertySelect(
                          item.id,
                        )
                      }
                      className={`border-b border-[#c2c6d2]/30 p-4 text-left transition-colors ${
                        isSelected
                          ? "border-l-4 border-l-[#00366c] bg-[#f2f4f7]"
                          : "border-l-4 border-l-transparent hover:bg-white"
                      } ${
                        item.muted
                          ? "opacity-70"
                          : ""
                      }`}
                    >
                      <div className="mb-1 flex items-start justify-between gap-2">
                        <h3 className="truncate text-sm font-bold text-[#191c1e]">
                          {/*
                           * PROPERTY NAME IS HIDDEN
                           * UNTIL THIS ROW IS CLICKED.
                           */}
                          {isSelected
                            ? item.property
                            : item.counterpart}
                        </h3>

                        <span className="shrink-0 text-[10px] text-[#424751]">
                          {item.time}
                        </span>
                      </div>

                      <p className="mb-2 truncate text-xs text-[#424751]">
                        {isSelected
                          ? `${item.counterpartLabel}: ${item.counterpart}`
                          : "Negotiation contact"}
                      </p>

                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${item.statusClass}`}
                        >
                          {item.status}
                        </span>

                        {isSelected && (
                          <span className="text-xs font-bold text-[#00366c]">
                            {item.price}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })
              ) : (
                <div className="p-8 text-center">
                  <Search className="mx-auto mb-2 h-6 w-6 text-[#737782]" />

                  <p className="text-sm font-semibold text-[#191c1e]">
                    No negotiations found
                  </p>
                </div>
                )}
              </div>
            )}
          </section>

          <section className="flex min-h-[680px min-w-0 flex-1 flex-col bg-white">
            <div className="flex min-h-16 items-center justify-between gap-3 border-b border-[#c2c6d2] px-4 py-3 sm:px-6">
              <div className="flex min-w-0 items-center gap-3">
                <AgentAvatar
                  small
                  initials={
                    selectedNegotiation?.counterpart
                      ?.split(" ")
                      .map((part) =>
                        part.charAt(0),
                      )
                      .join("")
                      .slice(0, 2)
                      .toUpperCase() ||
                    "CT"
                  }
                />

                <div className="min-w-0">
                  <h2 className="truncate text-sm font-bold text-[#00366c] sm:text-base">
                    {selectedNegotiation?.counterpart ||
                      "Select a negotiation"}
                  </h2>

                  <p className="flex items-center gap-1 truncate text-[11px] font-bold text-emerald-600">
                    {selectedNegotiation ? (
                      <>
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                        Active Negotiator •{" "}
                        {selectedNegotiation.property}
                      </>
                    ) : (
                      <span className="text-[#737782]">
                        Click a negotiation to begin
                      </span>
                    )}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1 sm:gap-2">
                <button
                  type="button"
                  aria-label="Start video call"
                  onClick={() =>
                    setNotice(
                      "Video call requested. No call API is available in the supplied backend routes.",
                    )
                  }
                  disabled={!selectedNegotiation}
                  className="rounded-full p-2 text-[#00366c] transition hover:bg-[#eceef1] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Video className="h-5 w-5" />
                </button>

                <button
                  type="button"
                  aria-label="Start phone call"
                  onClick={() =>
                    setNotice(
                      "Call requested. No call API is available in the supplied backend routes.",
                    )
                  }
                  disabled={!selectedNegotiation}
                  className="rounded-full p-2 text-[#00366c] transition hover:bg-[#eceef1] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Phone className="h-5 w-5" />
                </button>

                <button
                  type="button"
                  aria-label="More conversation options"
                  onClick={() =>
                    setNotice(
                      "Conversation options opened",
                    )
                  }
                  disabled={!selectedNegotiation}
                  className="rounded-full p-2 text-[#00366c] transition hover:bg-[#eceef1] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <MoreVertical className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div
              ref={chatRef}
              className="flex-1 space-y-6 overflow-y-auto bg-white p-4 sm:p-6"
            >
              {!selectedNegotiation ? (
                <div className="flex min-h-[520px] flex-col items-center justify-center px-6 text-center">
                  <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#d5e3ff] text-[#00366c]">
                    <Handshake className="h-8 w-8" />
                  </div>

                  <h2 className="text-xl font-bold text-[#00366c]">
                    Select a negotiation
                  </h2>

                  <p className="mt-2 max-w-md text-sm leading-6 text-[#737782]">
                    Click the horizontal negotiation
                    element containing Julian
                    Montgomery to reveal Highland
                    Estate - Villa A and its associated
                    conversation.
                  </p>
                </div>
              ) : (
                <>
                  <div className="flex max-w-[90%] flex-col items-start sm:max-w-[78%]">
                    <div className="rounded-2xl rounded-tl-none border border-[#c2c6d2]/30 bg-[#f2f4f7] p-4 text-sm leading-6 text-[#191c1e] shadow-sm">
                      <p>
                        Hi there. We&apos;ve reviewed the
                        latest inspection report for{" "}
                        {propertyTitle}. The roofing
                        concerns were noted, but we&apos;d
                        like to see an adjustment in the
                        closing credits to cover the
                        immediate repairs mentioned in
                        Section 4.
                      </p>
                    </div>

                    <span className="ml-2 mt-1 text-[10px] text-[#424751]">
                      10:42 AM
                    </span>
                  </div>

                  <div className="ml-auto flex max-w-[90%] flex-col items-end sm:max-w-[78%]">
                    <div className="rounded-2xl rounded-tr-none bg-[#00366c] p-4 text-sm leading-6 text-white shadow-md">
                      <p>
                        Good morning. I understand the
                        concern. The seller is open to
                        discussion, but they&apos;ve already
                        factored the property&apos;s condition
                        into the current listing price. I&apos;ll
                        get a formal response shortly.
                      </p>
                    </div>

                    <span className="mr-2 mt-1 text-[10px] text-[#424751]">
                      10:45 AM
                    </span>
                  </div>

                  {sentMessages.map(
                    (sentMessage, index) => (
                      <div
                        key={`${sentMessage}-${index}`}
                        className="ml-auto flex max-w-[90%] flex-col items-end sm:max-w-[78%]"
                      >
                        <div className="rounded-2xl rounded-tr-none bg-[#00366c] p-4 text-sm leading-6 text-white shadow-md">
                          <p>{sentMessage}</p>
                        </div>

                        <span className="mr-2 mt-1 text-[10px] text-[#424751]">
                          Just now
                        </span>
                      </div>
                    ),
                  )}

                  <div className="border-t border-dashed border-[#c2c6d2] pt-5">
                    <div className="mb-4 flex items-center gap-2">
                      <Sparkles className="h-5 w-5 text-[#d4a017]" />

                      <h3 className="text-xs font-bold uppercase tracking-wide text-[#795900]">
                        Heritage AI Suggested Responses
                      </h3>
                    </div>

                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      {suggestions.map(
                        (suggestion) => (
                          <button
                            key={suggestion.title}
                            type="button"
                            onClick={() =>
                              handleSuggestion(
                                suggestion.text,
                              )
                            }
                            className={`group relative overflow-hidden rounded-xl border p-4 text-left transition-colors ${
                              suggestion.gold
                                ? "border-[#d4a017]/40 bg-[#d4a017]/5 hover:bg-[#d4a017]/10"
                                : "border-[#c2c6d2] bg-white hover:border-[#00366c] hover:bg-[#d5e3ff]/20"
                            }`}
                          >
                            <p
                              className={`mb-1 text-xs font-bold ${
                                suggestion.gold
                                  ? "text-[#795900]"
                                  : "text-[#00366c]"
                              }`}
                            >
                              {suggestion.title}
                            </p>

                            <p className="pr-5 text-sm italic leading-5 text-[#191c1e]">
                              {suggestion.text}
                            </p>

                            <Send
                              className={`absolute right-3 top-3 h-4 w-4 opacity-0 transition-opacity group-hover:opacity-100 ${
                                suggestion.gold
                                  ? "text-[#795900]"
                                  : "text-[#00366c]"
                              }`}
                            />
                          </button>
                        ),
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="border-t border-[#c2c6d2] bg-white p-4 sm:p-5">
              <div className="flex items-end gap-2 rounded-2xl border border-[#c2c6d2] bg-[#f2f4f7] p-2 transition focus-within:border-[#00366c]">
                <button
                  type="button"
                  aria-label="Attach file"
                  onClick={() =>
                    fileInputRef.current?.click()
                  }
                  disabled={!selectedNegotiation}
                  className="rounded-lg p-2 text-[#424751] transition hover:text-[#00366c] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Paperclip className="h-5 w-5" />
                </button>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg"
                  className="hidden"
                  onChange={(event) => {
                    const file =
                      event.target.files?.[0];

                    if (!file) {
                      return;
                    }

                    if (
                      file.size >
                      5 * 1024 * 1024
                    ) {
                      setNotice(
                        "File must not exceed 5MB.",
                      );
                      return;
                    }

                    setUploadFile(file);
                    setDocumentName(
                      file.name.replace(
                        /\.[^/.]+$/,
                        "",
                      ),
                    );
                    setShowUploadModal(true);
                  }}
                />

                <textarea
                  value={message}
                  onChange={(event) =>
                    setMessage(event.target.value)
                  }
                  onKeyDown={(event) => {
                    if (
                      event.key === "Enter" &&
                      !event.shiftKey
                    ) {
                      event.preventDefault();
                      handleSend();
                    }
                  }}
                  rows={1}
                  disabled={!selectedNegotiation}
                  placeholder={
                    selectedNegotiation
                      ? "Type a message or use AI suggest..."
                      : "Select a negotiation to start..."
                  }
                  className="max-h-28 min-h-10 flex-1 resize-none border-none bg-transparent px-2 py-2 text-sm text-[#191c1e] outline-none placeholder:text-[#737782] focus:ring-0 disabled:cursor-not-allowed"
                />

                <button
                  type="button"
                  onClick={handleSend}
                  aria-label="Send message"
                  disabled={!selectedNegotiation}
                  className="rounded-xl bg-[#00366c] p-3 text-white shadow-md transition hover:bg-[#0b4d91] active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Send className="h-5 w-5" />
                </button>
              </div>
            </div>
          </section>

          <aside className="hidden w-96 shrink-0 overflow-y-auto border-l border-[#c2c6d2] bg-[#f7f9fc] xl:flex xl:flex-col">
            {!selectedNegotiation ? (
              <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
                <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#d5e3ff] text-[#00366c]">
                  <Landmark className="h-7 w-7" />
                </div>

                <h3 className="text-lg font-bold text-[#00366c]">
                  Property Details
                </h3>

                <p className="mt-2 text-sm leading-6 text-[#737782]">
                  Select the negotiation containing
                  Julian Montgomery to reveal Highland
                  Estate and its property information.
                </p>
              </div>
            ) : (
              <>
                <div className="border-b border-[#c2c6d2] p-6">
                  <div className="relative mb-4 flex h-48 items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-[#00366c] via-[#0b4d91] to-[#d5e3ff] shadow-sm">
                    {primaryImage && (
                      <img
                        src={primaryImage}
                        alt={propertyTitle}
                        className="absolute inset-0 h-full w-full object-cover opacity-80"
                      />
                    )}

                    <div className="absolute inset-0 bg-[#00366c]/30" />

                    <div className="absolute left-3 top-3 z-10 rounded-full bg-[#00366c] px-3 py-1 text-[10px] font-bold uppercase tracking-tight text-white">
                      {selectedProperty?.id
                        ? `Listing #${selectedProperty.id.slice(
                            0,
                            6,
                          )}`
                        : "Property Listing"}
                    </div>

                    {!primaryImage && (
                      <>
                        <div className="absolute inset-x-8 bottom-7 h-20 rounded-t-[40%] border border-white/20 bg-white/15 backdrop-blur-sm" />

                        <div className="absolute bottom-6 left-12 h-12 w-20 rounded-t-lg bg-white/80 shadow-lg" />

                        <div className="absolute bottom-6 right-12 h-16 w-24 rounded-t-lg bg-white/90 shadow-lg" />
                      </>
                    )}

                    <Landmark className="relative z-10 h-16 w-16 text-white/90" />
                  </div>

                  <h3 className="mb-1 text-xl font-semibold text-[#00366c]">
                    {propertyTitle}
                  </h3>

                  <p className="mb-4 flex items-start gap-1 text-sm text-[#424751]">
                    <Landmark className="mt-0.5 h-4 w-4 shrink-0 text-[#00366c]" />
                    {propertyAddress ||
                      "Property address unavailable"}
                  </p>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-lg border border-[#c2c6d2] bg-white p-3">
                      <p className="text-[10px] font-bold uppercase text-[#424751]">
                        List Price
                      </p>

                      <p className="mt-1 break-words font-bold text-[#00366c]">
                        {propertyPrice}
                      </p>
                    </div>

                    <div className="rounded-lg border border-[#c2c6d2] bg-white p-3">
                      <p className="text-[10px] font-bold uppercase text-[#424751]">
                        Status
                      </p>

                      <p className="mt-1 font-bold capitalize text-[#795900]">
                        {propertyStatus}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="border-b border-[#c2c6d2] p-6">
                  <h4 className="mb-6 text-xs font-bold uppercase tracking-[0.16em] text-[#00366c]">
                    Transaction Timeline
                  </h4>

                  <div className="relative space-y-6">
                    <div className="absolute bottom-2 left-[11px] top-2 w-0.5 bg-[#c2c6d2]" />

                    {fallbackTimeline.map(
                      (item) => (
                        <div
                          key={item.title}
                          className={`relative flex gap-3 ${
                            item.pending
                              ? "opacity-40"
                              : ""
                          }`}
                        >
                          <div
                            className={`z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
                              item.completed
                                ? "bg-emerald-500 text-white"
                                : item.current
                                  ? "bg-[#00366c] text-white ring-4 ring-[#d5e3ff]"
                                  : "bg-[#c2c6d2] text-white"
                            }`}
                          >
                            {item.completed ? (
                              <Check className="h-3.5 w-3.5" />
                            ) : item.current ? (
                              <span className="h-2 w-2 animate-pulse rounded-full bg-white" />
                            ) : null}
                          </div>

                          <div>
                            <p
                              className={`text-sm font-bold ${
                                item.current
                                  ? "text-[#00366c]"
                                  : "text-[#191c1e]"
                              }`}
                            >
                              {item.title}
                            </p>

                            <p className="text-[11px] text-[#424751]">
                              {item.detail}
                            </p>
                          </div>
                        </div>
                      ),
                    )}
                  </div>
                </div>

                <div className="p-6">
                  <div className="mb-5 flex items-center justify-between">
                    <h4 className="text-xs font-bold uppercase tracking-[0.16em] text-[#00366c]">
                      Documents
                    </h4>

                    <button
                      type="button"
                      onClick={() =>
                        setShowDocumentsModal(true)
                      }
                      className="text-[11px] font-bold text-[#00366c] hover:underline"
                    >
                      Manage All
                    </button>
                  </div>

                  <div className="space-y-2">
                    {loadingDocuments ? (
                      <div className="rounded-xl border border-[#c2c6d2] bg-white p-4 text-center text-xs text-[#737782]">
                        Loading documents...
                      </div>
                    ) : visibleDocuments.length >
                      0 ? (
                      visibleDocuments.map(
                        (document) => (
                          <button
                            key={document.id}
                            type="button"
                            onClick={() =>
                              void handleDocumentClick(
                                document,
                              )
                            }
                            className="flex w-full items-center justify-between rounded-xl border border-[#c2c6d2] bg-white p-3 text-left transition-all hover:border-[#00366c]"
                          >
                            <span className="flex min-w-0 items-center gap-2">
                              <FileText className="h-5 w-5 shrink-0 text-[#00366c]" />

                              <span className="truncate text-xs font-medium text-[#191c1e]">
                                {document.document_name ||
                                  "Untitled document"}
                              </span>
                            </span>

                            {document.is_verified ? (
                              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-500" />
                            ) : (
                              <span className="h-5 w-5 shrink-0 rounded-full border-2 border-[#795900] border-t-transparent" />
                            )}
                          </button>
                        ),
                      )
                    ) : (
                      <div className="rounded-xl border border-[#c2c6d2] bg-white p-4 text-center text-xs text-[#737782]">
                        No documents found for this property.
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      if (!selectedNegotiation) {
                        setNotice(
                          "Select a negotiation first.",
                        );
                        return;
                      }

                      setShowUploadModal(true);
                    }}
                    disabled={!selectedNegotiation}
                    className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#c2c6d2] py-3 text-sm font-semibold text-[#424751] transition hover:bg-[#e0e3e6] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Upload className="h-5 w-5" />
                    Upload New Asset
                  </button>
                </div>
              </>
            )}
          </aside>
        </div>
      </main>

      <nav className="fixed bottom-0 left-0 z-50 flex w-full items-center justify-around border-t border-[#c2c6d2] bg-white/90 px-2 py-2 shadow-lg backdrop-blur-md lg:hidden">
        <button
          type="button"
          onClick={() =>
            setNotice("Messages selected")
          }
          className="flex min-w-[68px] flex-col items-center justify-center rounded-xl bg-[#ffc641] px-3 py-1 text-[#261a00] transition active:scale-95"
        >
          <MessageCircle className="h-5 w-5" />
          <span className="mt-1 text-[10px] font-medium">
            Messages
          </span>
        </button>

        <button
          type="button"
          onClick={() =>
            setNotice("Negotiations selected")
          }
          className="flex min-w-[68px] flex-col items-center justify-center rounded-xl px-3 py-1 text-[#424751] transition hover:bg-[#e6e8eb] active:scale-95"
        >
          <Handshake className="h-5 w-5" />
          <span className="mt-1 text-[10px] font-medium">
            Negotiations
          </span>
        </button>

        <button
          type="button"
          onClick={() =>
            setShowDocumentsModal(true)
          }
          className="flex min-w-[68px] flex-col items-center justify-center rounded-xl px-3 py-1 text-[#424751] transition hover:bg-[#e6e8eb] active:scale-95"
        >
          <FileText className="h-5 w-5" />
          <span className="mt-1 text-[10px] font-medium">
            Documents
          </span>
        </button>

        <Link
          to="/profile"
          className="flex min-w-[68px] flex-col items-center justify-center rounded-xl px-3 py-1 text-[#424751] transition hover:bg-[#e6e8eb] active:scale-95"
        >
          <UserRound className="h-5 w-5" />
          <span className="mt-1 text-[10px] font-medium">
            Profile
          </span>
        </Link>
      </nav>

      {showDocumentsModal && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/40 p-4">
          <div className="max-h-[85vh] w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#c2c6d2] p-5">
              <div>
                <h3 className="text-lg font-bold text-[#00366c]">
                  My Documents
                </h3>

                <p className="text-xs text-[#737782]">
                  Documents available in your vault
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  setShowDocumentsModal(false)
                }
                className="rounded-lg p-2 text-[#424751] hover:bg-[#e6e8eb]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="max-h-[60vh] overflow-y-auto p-5">
              {documents.length > 0 ? (
                <div className="space-y-3">
                  {documents.map(
                    (document) => (
                      <button
                        key={document.id}
                        type="button"
                        onClick={() =>
                          void handleDocumentClick(
                            document,
                          )
                        }
                        className="flex w-full items-center justify-between rounded-xl border border-[#c2c6d2] p-4 text-left transition hover:border-[#00366c] hover:bg-[#f7f9fc]"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <FileText className="h-5 w-5 shrink-0 text-[#00366c]" />

                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-[#191c1e]">
                              {document.document_name ||
                                "Untitled document"}
                            </p>

                            <p className="mt-1 text-xs text-[#737782]">
                              {document.document_type ||
                                "Document"}
                            </p>
                          </div>
                        </div>

                        <span
                          className={`rounded-full px-2 py-1 text-[10px] font-bold ${
                            document.is_verified
                              ? "bg-emerald-100 text-emerald-700"
                              : "bg-[#fff3cd] text-[#795900]"
                          }`}
                        >
                          {document.is_verified
                            ? "Verified"
                            : "Pending"}
                        </span>
                      </button>
                    ),
                  )}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-[#c2c6d2] p-10 text-center">
                  <FileText className="mx-auto mb-3 h-8 w-8 text-[#737782]" />

                  <p className="text-sm font-semibold">
                    No documents found
                  </p>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-3 border-t border-[#c2c6d2] p-5">
              <button
                type="button"
                onClick={() =>
                  setShowDocumentsModal(false)
                }
                className="rounded-xl border border-[#c2c6d2] px-4 py-2 text-sm font-semibold text-[#424751]"
              >
                Close
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowDocumentsModal(false);
                  setShowUploadModal(true);
                }}
                disabled={!selectedNegotiation}
                className="flex items-center gap-2 rounded-xl bg-[#00366c] px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Upload className="h-4 w-4" />
                Upload New
              </button>
            </div>
          </div>
        </div>
      )}

      {showUploadModal && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#c2c6d2] p-5">
              <div>
                <h3 className="text-lg font-bold text-[#00366c]">
                  Upload New Asset
                </h3>

                <p className="text-xs text-[#737782]">
                  Upload a document and add it to the property vault.
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  setShowUploadModal(false)
                }
                className="rounded-lg p-2 text-[#424751] hover:bg-[#e6e8eb]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4 p-5">
              <div>
                <label className="mb-1 block text-xs font-bold text-[#424751]">
                  Property
                </label>

                <div className="rounded-xl border border-[#c2c6d2] bg-[#f7f9fc] px-3 py-3 text-sm">
                  {propertyTitle}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[#424751]">
                  Document Name
                </label>

                <input
                  type="text"
                  value={documentName}
                  onChange={(event) =>
                    setDocumentName(
                      event.target.value,
                    )
                  }
                  placeholder="Land Title Document"
                  className="w-full rounded-xl border border-[#c2c6d2] px-3 py-3 text-sm outline-none focus:border-[#00366c]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[#424751]">
                  Document Type
                </label>

                <select
                  value={documentType}
                  onChange={(event) =>
                    setDocumentType(
                      event.target.value,
                    )
                  }
                  className="w-full rounded-xl border border-[#c2c6d2] bg-white px-3 py-3 text-sm outline-none focus:border-[#00366c]"
                >
                  <option value="title_deed">
                    Title Deed
                  </option>

                  <option value="contract">
                    Contract
                  </option>

                  <option value="inspection_report">
                    Inspection Report
                  </option>

                  <option value="financial_proof">
                    Financial Proof
                  </option>

                  <option value="purchase_offer">
                    Purchase Offer
                  </option>

                  <option value="other">
                    Other
                  </option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[#424751]">
                  File
                </label>

                <label className="flex cursor-pointer items-center gap-3 rounded-xl border-2 border-dashed border-[#c2c6d2] p-4 transition hover:bg-[#f7f9fc]">
                  <Upload className="h-5 w-5 text-[#00366c]" />

                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-[#191c1e]">
                      {uploadFile
                        ? uploadFile.name
                        : "Choose image or PDF"}
                    </span>

                    <span className="text-xs text-[#737782]">
                      Maximum file size: 5MB
                    </span>
                  </span>

                  <input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg"
                    className="hidden"
                    onChange={(event) => {
                      const file =
                        event.target.files?.[0];

                      if (!file) {
                        return;
                      }

                      if (
                        file.size >
                        5 * 1024 * 1024
                      ) {
                        setNotice(
                          "File must not exceed 5MB.",
                        );
                        return;
                      }

                      setUploadFile(file);

                      if (!documentName) {
                        setDocumentName(
                          file.name.replace(
                            /\.[^/.]+$/,
                            "",
                          ),
                        );
                      }
                    }}
                  />
                </label>
              </div>
            </div>

            <div className="flex justify-end gap-3 border-t border-[#c2c6d2] p-5">
              <button
                type="button"
                onClick={() =>
                  setShowUploadModal(false)
                }
                disabled={uploading}
                className="rounded-xl border border-[#c2c6d2] px-4 py-2 text-sm font-semibold text-[#424751]"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={() =>
                  void handleUpload()
                }
                disabled={uploading}
                className="flex items-center gap-2 rounded-xl bg-[#00366c] px-5 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Upload className="h-4 w-4" />

                {uploading
                  ? "Uploading..."
                  : "Upload Asset"}
              </button>
            </div>
          </div>
        </div>
      )}

      {showSupportModal && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/40 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#c2c6d2] p-5">
              <div>
                <h3 className="text-lg font-bold text-[#00366c]">
                  Help Center
                </h3>

                <p className="text-xs text-[#737782]">
                  Create and review your support tickets.
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  setShowSupportModal(false)
                }
                className="rounded-lg p-2 text-[#424751] hover:bg-[#e6e8eb]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="max-h-[70vh] overflow-y-auto p-5">
              <div className="mb-6 rounded-xl border border-[#c2c6d2] bg-[#f7f9fc] p-4">
                <h4 className="mb-4 text-sm font-bold text-[#00366c]">
                  Create Support Ticket
                </h4>

                <div className="space-y-3">
                  <input
                    type="email"
                    value={profile?.email || ""}
                    readOnly
                    placeholder="Email"
                    className="w-full rounded-xl border border-[#c2c6d2] bg-white px-3 py-3 text-sm text-[#737782] outline-none"
                  />

                  <input
                    type="text"
                    value={ticketTitle}
                    onChange={(event) =>
                      setTicketTitle(
                        event.target.value,
                      )
                    }
                    placeholder="Issue title"
                    className="w-full rounded-xl border border-[#c2c6d2] bg-white px-3 py-3 text-sm outline-none focus:border-[#00366c]"
                  />

                  <textarea
                    value={ticketDescription}
                    onChange={(event) =>
                      setTicketDescription(
                        event.target.value,
                      )
                    }
                    rows={4}
                    placeholder="Describe the issue..."
                    className="w-full resize-none rounded-xl border border-[#c2c6d2] bg-white px-3 py-3 text-sm outline-none focus:border-[#00366c]"
                  />

                  <button
                    type="button"
                    onClick={() =>
                      void handleCreateTicket()
                    }
                    disabled={loadingSupport}
                    className="rounded-xl bg-[#00366c] px-5 py-3 text-sm font-bold text-white disabled:opacity-60"
                  >
                    {loadingSupport
                      ? "Submitting..."
                      : "Submit Ticket"}
                  </button>
                </div>
              </div>

              <div>
                <h4 className="mb-3 text-sm font-bold text-[#00366c]">
                  My Support Tickets
                </h4>

                {loadingSupport ? (
                  <div className="rounded-xl border border-[#c2c6d2] p-6 text-center text-sm text-[#737782]">
                    Loading support tickets...
                  </div>
                ) : supportTickets.length >
                  0 ? (
                  <div className="space-y-3">
                    {supportTickets.map(
                      (ticket) => (
                        <div
                          key={ticket.id}
                          className="rounded-xl border border-[#c2c6d2] p-4"
                        >
                          <div className="mb-2 flex items-start justify-between gap-3">
                            <p className="text-sm font-bold text-[#191c1e]">
                              {ticket.issue_title ||
                                "Support request"}
                            </p>

                            <span
                              className={`rounded-full px-2 py-1 text-[10px] font-bold ${
                                ticket.status ===
                                "closed"
                                  ? "bg-[#e0e3e6] text-[#424751]"
                                  : "bg-emerald-100 text-emerald-700"
                              }`}
                            >
                              {ticket.status ||
                                "open"}
                            </span>
                          </div>

                          <p className="text-xs leading-5 text-[#424751]">
                            {ticket.issue_description ||
                              "No description provided."}
                          </p>

                          <p className="mt-2 text-[10px] text-[#737782]">
                            {ticket.created_at
                              ? new Date(
                                  ticket.created_at,
                                ).toLocaleString()
                              : ""}
                          </p>
                        </div>
                      ),
                    )}
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-[#c2c6d2] p-8 text-center">
                    <CircleHelp className="mx-auto mb-2 h-7 w-7 text-[#737782]" />

                    <p className="text-sm font-semibold">
                      No support tickets found.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="fixed bottom-20 left-1/2 z-[80] flex max-w-[90vw] -translate-x-1/2 items-center gap-2 rounded-xl bg-[#00366c] px-4 py-3 text-sm font-semibold text-white shadow-xl lg:bottom-6"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}
    </div>
  );
}
