import { useEffect, useRef, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowUp,
  Bell,
  CalendarDays,
  FileText,
  Gavel,
  Image as ImageIcon,
  Link as LinkIcon,
  Menu,
  MoreVertical,
  Paperclip,
  Plus,
  Send,
  X,
} from "lucide-react";
import { api } from "../../services/api";

type Message = {
  id: number | string;
  sender: "me" | "other";
  name: string;
  text?: string;
  time: string;
  createdAt?: string;
  document?: boolean;
  documentUrl?: string;
};

type UserProfile = {
  id: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  role?: string;
  avatar?: string | null;
};

type Notification = {
  id: string;
  title?: string;
  message?: string;
  type?: string;
  is_read?: boolean;
  created_at?: string;
  updated_at?: string;
};

type PropertyImage = {
  url?: string;
  image_url?: string;
  secure_url?: string;
  src?: string;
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
  status?: string;
  availability_status?: string;
  is_verified?: boolean;
};

type DocumentRecord = {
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

type UploadResponse = {
  success?: boolean;
  data?: {
    url?: string;
    secure_url?: string;
    file_url?: string;
    upload_url?: string;
    [key: string]: unknown;
  };
  url?: string;
  secure_url?: string;
  file_url?: string;
  upload_url?: string;
};

type DocumentListResponse = {
  success?: boolean;
  data?:
    | {
        property_id?: string;
        property_title?: string;
        data?: DocumentRecord[];
        total?: number;
      }
    | DocumentRecord[];
};

type UserResponse = {
  success?: boolean;
  data?: UserProfile;
};

type NotificationResponse = unknown;

type NegotiationParticipant = {
  id: string;
  first_name?: string;
  last_name?: string;
  email?: string;
};

type NegotiationMessageRecord = {
  id: string;
  sender_id?: string;
  body?: string;
  created_at?: string;
  sender?: NegotiationParticipant;
};

type NegotiationOfferRecord = {
  id: string;
  user_id?: string;
  amount: string | number;
  currency?: string;
  status: string;
  message?: string;
  created_at?: string;
};

type NegotiationRecord = {
  id: string;
  property_id: string;
  tenant_id: string;
  landlord_id: string;
  status: string;
  agreed_amount?: string | number | null;
  currency?: string;
  property?: Property;
  tenant?: NegotiationParticipant;
  landlord?: NegotiationParticipant;
  messages?: NegotiationMessageRecord[];
  offers?: NegotiationOfferRecord[];
};

type PropertyListResponse = {
  success?: boolean;
  data?: {
    data?: Property[];
    meta?: {
      total?: number;
      page?: number;
      limit?: number;
      total_pages?: number;
    };
  } | Property[];
};

type NegotiationListResponse = {
  success?: boolean;
  data?: NegotiationRecord[] | {
    negotiations?: NegotiationRecord[];
    data?: NegotiationRecord[];
  };
};

type NegotiationDetailResponse = {
  success?: boolean;
  data?: NegotiationRecord | {
    negotiation?: NegotiationRecord;
  };
};


type PropertyResponse = {
  success?: boolean;
  data?: Property;
};

const navItems = ["Dashboard", "Negotiations", "Messages"];


function getInitials(
  firstName?: string,
  lastName?: string,
  fallback = "DP",
) {
  const first = firstName?.trim()?.charAt(0) || "";
  const last = lastName?.trim()?.charAt(0) || "";

  const initials = `${first}${last}`.toUpperCase();

  return initials || fallback;
}

function getPropertyImage(property?: Property | null) {
  const image = property?.images?.[0];

  return (
    image?.url ||
    image?.image_url ||
    image?.secure_url ||
    image?.src ||
    ""
  );
}

function getUploadUrl(response: UploadResponse) {
  return (
    response.data?.secure_url ||
    response.data?.url ||
    response.data?.file_url ||
    response.data?.upload_url ||
    response.secure_url ||
    response.url ||
    response.file_url ||
    response.upload_url ||
    ""
  );
}

function extractArray<T>(
  value: unknown,
  keys: string[],
  depth = 0,
): T[] {
  if (Array.isArray(value)) return value as T[];
  if (!value || typeof value !== "object" || depth >= 5) return [];

  const record = value as Record<string, unknown>;

  for (const key of keys) {
    if (Array.isArray(record[key])) {
      return record[key] as T[];
    }
  }

  for (const key of ["data", "result", "payload"]) {
    if (record[key] && typeof record[key] === "object") {
      const result = extractArray<T>(
        record[key],
        keys,
        depth + 1,
      );
      if (result.length) return result;
    }
  }

  return [];
}

function getDocuments(response: DocumentListResponse): DocumentRecord[] {
  return extractArray<DocumentRecord>(
    response,
    ["documents", "items", "results", "data"],
  );
}

function getPropertyRecords(response: PropertyListResponse): Property[] {
  return extractArray<Property>(
    response,
    ["properties", "items", "results", "data"],
  );
}

function getNegotiationRecords(
  response: NegotiationListResponse,
): NegotiationRecord[] {
  return extractArray<NegotiationRecord>(
    response,
    ["negotiations", "items", "results", "data"],
  );
}

function getNegotiationRecord(
  response: NegotiationDetailResponse,
): NegotiationRecord | null {
  let payload: unknown = response;

  for (let depth = 0; depth < 5; depth += 1) {
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      return null;
    }

    const record = payload as Record<string, unknown>;

    if (
      record.negotiation &&
      typeof record.negotiation === "object" &&
      !Array.isArray(record.negotiation)
    ) {
      payload = record.negotiation;
      continue;
    }

    if (
      record.id &&
      typeof record.id === "string" &&
      record.property_id
    ) {
      return record as unknown as NegotiationRecord;
    }

    if (record.data && typeof record.data === "object") {
      payload = record.data;
      continue;
    }

    return null;
  }

  return null;
}

function getNotifications(response: unknown): Notification[] {
  return extractArray<Notification>(
    response,
    ["notifications", "items", "results", "data"],
  );
}

function getPartyName(
  participant?: NegotiationParticipant,
): string {
  if (!participant) return "Negotiating party";

  const name = [
    participant.first_name,
    participant.last_name,
  ].filter(Boolean).join(" ").trim();

  return name || participant.email || "Negotiating party";
}

function formatNegotiationTime(value?: string): string {
  if (!value) return "";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  return date.toLocaleString([], {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function mapNegotiationMessages(
  negotiation: NegotiationRecord,
  currentUserId?: string,
): Message[] {
  const messages: Message[] = (
    Array.isArray(negotiation.messages) ? negotiation.messages : []
  ).map((item) => {
    const senderId = item.sender_id || item.sender?.id;
    const isMe = Boolean(currentUserId && senderId === currentUserId);

    return {
      id: item.id,
      sender: isMe ? "me" : "other",
      name: isMe ? "You" : getPartyName(item.sender),
      text: item.body || "",
      time: formatNegotiationTime(item.created_at),
      createdAt: item.created_at,
    };
  });

  const offers: Message[] = (
    Array.isArray(negotiation.offers) ? negotiation.offers : []
  ).map((offer) => {
    const isMe = Boolean(
      currentUserId && offer.user_id === currentUserId,
    );

    return {
      id: `offer-${offer.id}`,
      sender: isMe ? "me" : "other",
      name: isMe
        ? "You"
        : getPartyName(
            offer.user_id === negotiation.tenant_id
              ? negotiation.tenant
              : negotiation.landlord,
          ),
      text: [
        `Offer submitted: ${offer.currency || negotiation.currency || "NGN"} ${Number(offer.amount).toLocaleString()}.`,
        `Status: ${offer.status}.`,
        offer.message || "",
      ].filter(Boolean).join(" "),
      time: formatNegotiationTime(offer.created_at),
      createdAt: offer.created_at,
    };
  });

  return [...messages, ...offers].sort((a, b) => {
    const first = Date.parse(a.createdAt || "");
    const second = Date.parse(b.createdAt || "");

    if (Number.isNaN(first)) return 1;
    if (Number.isNaN(second)) return -1;

    return first - second;
  });
}

export default function NegotiationDisputeResolution() {
  const navigate = useNavigate();
  const { id: routePropertyId } = useParams<{ id: string }>();

  const [messages, setMessages] = useState<Message[]>([]);
  const [message, setMessage] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [attachments, setAttachments] = useState<string[]>([]);
  const [attachmentUrls, setAttachmentUrls] = useState<
    Record<string, string>
  >({});
  const [user, setUser] = useState<UserProfile | null>(null);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [property, setProperty] = useState<Property | null>(null);
  const [properties, setProperties] = useState<Property[]>([]);
  const [selectedPropertyId, setSelectedPropertyId] = useState(routePropertyId || "");
  const [propertySearch, setPropertySearch] = useState("");
  const [negotiations, setNegotiations] = useState<NegotiationRecord[]>([]);
  const [selectedNegotiationId, setSelectedNegotiationId] = useState("");
  const [selectedNegotiation, setSelectedNegotiation] =
    useState<NegotiationRecord | null>(null);
  const [sendingMessage, setSendingMessage] = useState(false);
  const [negotiationAccessError, setNegotiationAccessError] = useState("");
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [selectedDocument, setSelectedDocument] =
    useState<DocumentRecord | null>(null);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [notificationActionLoading, setNotificationActionLoading] =
    useState(false);

  const chatRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

  const propertyId = routePropertyId || selectedPropertyId || "";

  useEffect(() => {
    if (chatRef.current) {
      chatRef.current.scrollTop = chatRef.current.scrollHeight;
    }
  }, [messages]);

  useEffect(() => {
    let cancelled = false;

    const loadPageData = async () => {
      setLoading(true);
      setErrorMessage("");

      const requests: [
        Promise<UserResponse>,
        Promise<NotificationResponse>,
        Promise<PropertyListResponse>,
        Promise<PropertyResponse | null>,
        Promise<DocumentListResponse | null>,
        Promise<NegotiationListResponse | null>,
      ] = [
        api<UserResponse>("/user/fetch-user"),
        api<unknown>("/notification/my-notifications"),
        api<PropertyListResponse>("/property/fetch-property?page=1&limit=100"),
        propertyId
          ? api<PropertyResponse>(`/property/${propertyId}`)
          : Promise.resolve(null),
        propertyId
          ? api<DocumentListResponse>(`/document-vault/property/${propertyId}`)
          : Promise.resolve(null),
        propertyId
      ? api<NegotiationListResponse>(
          `/booking/properties/${encodeURIComponent(propertyId)}/negotiations`,
        )
      : api<NegotiationListResponse>("/booking/my-negotiations"),
      ];

      const results = await Promise.allSettled(requests);
      if (cancelled) return;

      const [
        userResult,
        notificationResult,
        propertiesResult,
        propertyResult,
        documentsResult,
        negotiationsResult,
      ] = results;

      if (userResult.status === "fulfilled") {
        setUser(
        userResult.value?.data &&
        typeof userResult.value.data === "object"
          ? userResult.value.data
          : null,
      );
      }

      if (notificationResult.status === "fulfilled") {
        setNotifications(getNotifications(notificationResult.value));
      }

      if (propertiesResult.status === "fulfilled") {
        const loadedProperties = getPropertyRecords(propertiesResult.value);
        setProperties(loadedProperties);

        if (!routePropertyId && !selectedPropertyId && loadedProperties.length) {
          setSelectedPropertyId(loadedProperties[0].id);
        }
      } else if (!routePropertyId && !selectedPropertyId) {
        setNegotiationAccessError(
          "Unable to load the property list. Please try again.",
        );
      }

      if (propertyResult.status === "fulfilled" && propertyResult.value) {
        setProperty(propertyResult.value.data || null);
      } else if (propertyId) {
        setProperty(null);
      }

      if (documentsResult.status === "fulfilled" && documentsResult.value) {
        setDocuments(getDocuments(documentsResult.value));
      } else if (propertyId) {
        setDocuments([]);
      }

      if (negotiationsResult.status === "fulfilled" && negotiationsResult.value) {
        const loadedNegotiations = getNegotiationRecords(
          negotiationsResult.value,
        );

        setNegotiations(loadedNegotiations);
        setNegotiationAccessError("");

        setSelectedNegotiationId((current) =>
          loadedNegotiations.some((item) => item.id === current)
            ? current
            : loadedNegotiations[0]?.id || "",
        );
      } else if (negotiationsResult.status === "rejected") {
        setNegotiations([]);
        setSelectedNegotiationId("");
        setSelectedNegotiation(null);
        setMessages([]);
        setNegotiationAccessError(
          "You do not have permission to view negotiations for this property, or the negotiation service is unavailable.",
        );
      }

      if (
        userResult.status === "rejected" &&
        notificationResult.status === "rejected" &&
        propertiesResult.status === "rejected"
      ) {
        setErrorMessage(
          "Unable to load negotiation data. Please check your connection and try again.",
        );
      }

      setLoading(false);
    };

    void loadPageData();

    return () => {
      cancelled = true;
    };
  }, [propertyId, routePropertyId, selectedPropertyId]);

  useEffect(() => {
    if (!selectedNegotiationId) {
      setSelectedNegotiation(null);
      setMessages([]);
      return;
    }

    let cancelled = false;
    setNegotiationAccessError("");

    api<NegotiationDetailResponse>(
      `/booking/negotiations/${selectedNegotiationId}`,
    )
      .then((response) => {
        if (cancelled) return;

        const record = getNegotiationRecord(response);

        if (!record) {
          setSelectedNegotiation(null);
          setMessages([]);
          setNegotiationAccessError(
            "The selected negotiation returned no conversation data.",
          );
          return;
        }

        setSelectedNegotiation(record);
        setMessages(mapNegotiationMessages(record, user?.id));
      })
      .catch((error: unknown) => {
        if (cancelled) return;

        setSelectedNegotiation(null);
        setMessages([]);
        setNegotiationAccessError(
          error instanceof Error
            ? error.message
            : "You do not have permission to view this negotiation.",
        );
      });

    return () => {
      cancelled = true;
    };
  }, [selectedNegotiationId, user?.id]);

  const sendMessage = async (event: FormEvent) => {
    event.preventDefault();

    const trimmed = message.trim();

    if (!trimmed || !selectedNegotiationId || sendingMessage) return;

    setSendingMessage(true);
    setNegotiationAccessError("");

    try {
      await api(
        `/booking/negotiations/${selectedNegotiationId}/messages`,
        {
          method: "POST",
          body: JSON.stringify({ body: trimmed }),
        },
      );

      setMessage("");

      const refreshed = await api<NegotiationDetailResponse>(
        `/booking/negotiations/${selectedNegotiationId}`,
      );

      const record = getNegotiationRecord(refreshed);

      if (record) {
        setSelectedNegotiation(record);
        setMessages(mapNegotiationMessages(record, user?.id));
      }
    } catch (error) {
      setNegotiationAccessError(
        error instanceof Error
          ? error.message
          : "Your message could not be sent. Check your access and try again.",
      );
    } finally {
      setSendingMessage(false);
    }
  };

  const submitCounterOffer = async () => {
    if (!selectedNegotiationId) return;

    const rawAmount = window.prompt("Enter your counter-offer amount:");
    if (rawAmount === null) return;

    const amount = Number(rawAmount.replace(/,/g, "").trim());

    if (!Number.isFinite(amount) || amount <= 0) {
      setNegotiationAccessError(
        "Enter a valid counter-offer amount greater than zero.",
      );
      return;
    }

    const offerMessage =
      window.prompt("Add an optional message for this offer:") || "";

    try {
      setNegotiationAccessError("");

      await api(
        `/booking/negotiations/${selectedNegotiationId}/offers`,
        {
          method: "POST",
          body: JSON.stringify({
            amount,
            currency:
              selectedNegotiation?.currency ||
              property?.currency ||
              "NGN",
            ...(offerMessage.trim()
              ? { message: offerMessage.trim() }
              : {}),
          }),
        },
      );

      const refreshed = await api<NegotiationDetailResponse>(
        `/booking/negotiations/${selectedNegotiationId}`,
      );

      const record = getNegotiationRecord(refreshed);

      if (record) {
        setSelectedNegotiation(record);
        setMessages(mapNegotiationMessages(record, user?.id));
      }
    } catch (error) {
      setNegotiationAccessError(
        error instanceof Error
          ? error.message
          : "The counter-offer could not be submitted. Check your access and try again.",
      );
    }
  };

  const uploadDocument = async (
    file: File,
    isImage = false,
  ) => {
    if (!propertyId) {
      setErrorMessage(
        "A property ID is required before an attachment can be added.",
      );
      return;
    }

    setUploading(true);
    setErrorMessage("");

    try {
      const formData = new FormData();
      formData.append(isImage ? "file" : "file", file);

      const uploadResponse = await api<UploadResponse>(
        "/upload",
        {
          method: "POST",
          body: formData,
        },
      );

      const uploadedUrl = getUploadUrl(uploadResponse);

      if (!uploadedUrl) {
        throw new Error(
          "The upload completed but no file URL was returned by the server.",
        );
      }

      const documentName = file.name || "Negotiation document";

      await api("/document-vault/upload", {
        method: "POST",
        body: JSON.stringify({
          property_id: propertyId,
          document_name: documentName,
          document_type: isImage ? "image" : "agreement",
          document_url: uploadedUrl,
        }),
      });

      setAttachments((current) => [
        ...current,
        documentName,
      ]);

      setAttachmentUrls((current) => ({
        ...current,
        [documentName]: uploadedUrl,
      }));

      const refreshedDocuments =
        await api<DocumentListResponse>(
          `/document-vault/property/${propertyId}`,
        );

      setDocuments(getDocuments(refreshedDocuments));
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Unable to upload the attachment.",
      );
    } finally {
      setUploading(false);
    }
  };

  const handleFileSelection = async (
    event: ChangeEvent<HTMLInputElement>,
    isImage = false,
  ) => {
    const file = event.target.files?.[0];

    event.target.value = "";

    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      setErrorMessage(
        "The selected file is larger than the 5MB upload limit.",
      );
      return;
    }

    await uploadDocument(file, isImage);
  };

  const removeAttachment = (name: string) => {
    setAttachments((current) =>
      (Array.isArray(current) ? current : []).filter(
        (item) => item !== name,
      ),
    );

    setAttachmentUrls((current) => {
      const next = { ...current };
      delete next[name];
      return next;
    });
  };

  const markNotificationRead = async (
    notificationId: string,
  ) => {
    try {
      setNotificationActionLoading(true);

      await api(
        `/notification/${notificationId}/read`,
        {
          method: "PATCH",
        },
      );

      setNotifications((current) =>
        current.map((notification) =>
          notification.id === notificationId
            ? {
                ...notification,
                is_read: true,
              }
            : notification,
        ),
      );
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Unable to mark notification as read.",
      );
    } finally {
      setNotificationActionLoading(false);
    }
  };

  const markAllNotificationsRead = async () => {
    try {
      setNotificationActionLoading(true);

      await api(
        "/notification/read-all",
        {
          method: "PATCH",
        },
      );

      setNotifications((current) =>
        current.map((notification) => ({
          ...notification,
          is_read: true,
        })),
      );
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Unable to mark notifications as read.",
      );
    } finally {
      setNotificationActionLoading(false);
    }
  };

  const openDocument = async (
    document: DocumentRecord,
  ) => {
    setSelectedDocument(document);

    if (!document.id) return;

    try {
      const response = await api<{
        success?: boolean;
        data?: DocumentRecord;
      }>(`/document-vault/${document.id}`);

      if (response?.data) {
        setSelectedDocument(response.data);
      }
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Unable to load the document.",
      );
    }
  };

  const viewProperty = () => {
    if (!propertyId) return;

    navigate(`/property-details/${propertyId}`);
  };

  const viewDashboard = () => {
    navigate("/dashboard");
  };

  const viewMessages = () => {
    navigate("/messages");
  };

  const viewNegotiations = () => {
    navigate("/negotiations");
  };

  const viewComplianceAudit = () => {
    if (!propertyId || !selectedNegotiationId) {
      setErrorMessage("Select a property and negotiation before opening its audit.");
      return;
    }

    navigate(
      `/negotiation-compliance-audit?propertyId=${encodeURIComponent(propertyId)}&negotiationId=${encodeURIComponent(selectedNegotiationId)}`,
    );
  };

  const downloadDocument = (
    document: DocumentRecord | null,
  ) => {
    const url = document?.document_url;

    if (!url) {
      setErrorMessage(
        "No downloadable document URL is available.",
      );
      return;
    }

    window.open(url, "_blank", "noopener,noreferrer");
  };

  const propertyTitle = property?.property_title || "Selected property";

  const propertyLocation = [
    property?.city,
    property?.state,
  ]
    .filter(Boolean)
    .join(", ");

  const propertyImage = getPropertyImage(property);

  const userInitials = getInitials(
    user?.first_name,
    user?.last_name,
    "DP",
  );

  const unreadCount = (
    Array.isArray(notifications) ? notifications : []
  ).filter(
    (notification) => !notification.is_read,
  ).length;

  const primaryDocument =
    documents[0] ||
    (selectedDocument
      ? selectedDocument
      : null);

  const filteredProperties = (
    Array.isArray(properties) ? properties : []
  ).filter((item) => {
    const extended = item as Property & {
      address?: string;
      property_address?: string;
      property_type?: string;
    };

    const searchableText = [
      item.property_title,
      item.city,
      item.state,
      item.id,
      extended.address,
      extended.property_address,
      extended.property_type,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    return searchableText.includes(propertySearch.trim().toLowerCase());
  });

  return (
    <div className="min-h-screen bg-[#f7f9fc] pb-16 text-[#191c1e] md:pb-0">
      <header className="sticky top-0 z-50 border-b border-[#dfe2e8] bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg p-2 text-[#42474f] hover:bg-[#f0f2f5] md:hidden"
              aria-label="Open menu"
            >
              <Menu size={22} />
            </button>

            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#00366c] text-white">
                <Gavel size={19} />
              </div>

              <span className="hidden text-lg font-bold tracking-tight sm:block">
                DomyHeritage
              </span>
            </div>
          </div>

          <nav className="hidden items-center gap-1 md:flex">
            {navItems.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => {
                  if (item === "Dashboard") {
                    viewDashboard();
                  }

                  if (item === "Negotiations") {
                    viewNegotiations();
                  }

                  if (item === "Messages") {
                    viewMessages();
                  }
                }}
                className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
                  item === "Negotiations"
                    ? "bg-[#e7f0ff] text-[#00366c]"
                    : "text-[#42474f] hover:bg-[#f0f2f5]"
                }`}
              >
                {item}
              </button>
            ))}
          </nav>

          <div className="relative flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setNotificationsOpen(
                  (value) => !value,
                )
              }
              className="relative rounded-full p-2 text-[#42474f] hover:bg-[#f0f2f5]"
              aria-label="Notifications"
            >
              <Bell size={20} />

              {unreadCount > 0 && (
                <span className="absolute right-1.5 top-1.5 flex h-2 min-w-2 rounded-full bg-[#ba1a1a]" />
              )}
            </button>

            <div className="hidden h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-[#dbe8f8] text-sm font-bold text-[#00366c] sm:flex">
              {user?.avatar ? (
                <img
                  src={user.avatar}
                  alt={`${user?.first_name || "User"} avatar`}
                  className="h-full w-full object-cover"
                />
              ) : (
                userInitials
              )}
            </div>

            {notificationsOpen && (
              <div className="absolute right-0 top-12 z-[80] w-[340px] max-w-[calc(100vw-2rem)] rounded-2xl border border-[#dfe2e8] bg-white p-3 shadow-2xl">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-bold">
                      Notifications
                    </h2>

                    <p className="text-xs text-[#777b83]">
                      {unreadCount} unread
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={
                      notificationActionLoading ||
                      unreadCount === 0
                    }
                    onClick={() =>
                      void markAllNotificationsRead()
                    }
                    className="text-xs font-semibold text-[#00366c] disabled:opacity-40"
                  >
                    Mark all read
                  </button>
                </div>

                <div className="max-h-[360px] space-y-2 overflow-y-auto">
                  {notifications.length === 0 ? (
                    <div className="rounded-xl bg-[#f7f9fc] px-3 py-6 text-center text-xs text-[#777b83]">
                      No notifications.
                    </div>
                  ) : (
                    notifications.map(
                      (notification) => (
                        <button
                          key={notification.id}
                          type="button"
                          onClick={() => {
                            if (!notification.is_read) {
                              void markNotificationRead(
                                notification.id,
                              );
                            }
                          }}
                          className={`w-full rounded-xl p-3 text-left transition hover:bg-[#f5f7fa] ${
                            notification.is_read
                              ? "bg-white"
                              : "bg-[#eef5ff]"
                          }`}
                        >
                          <div className="flex items-start gap-2">
                            <span
                              className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                                notification.is_read
                                  ? "bg-[#c7cbd2]"
                                  : "bg-[#00366c]"
                              }`}
                            />

                            <div className="min-w-0">
                              <p className="text-xs font-bold text-[#30343a]">
                                {notification.title ||
                                  "Notification"}
                              </p>

                              <p className="mt-1 text-xs leading-5 text-[#686d75]">
                                {notification.message ||
                                  ""}
                              </p>
                            </div>
                          </div>
                        </button>
                      ),
                    )
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-[70] md:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-black/40"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close menu"
          />

          <aside className="relative h-full w-[280px] bg-white p-5 shadow-2xl">
            <div className="mb-8 flex items-center justify-between">
              <span className="text-lg font-bold">
                DomyHeritage
              </span>

              <button
                type="button"
                onClick={() =>
                  setMobileMenuOpen(false)
                }
                className="rounded-lg p-2 hover:bg-[#f0f2f5]"
              >
                <X size={21} />
              </button>
            </div>

            <nav className="space-y-2">
              {navItems.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);

                    if (item === "Dashboard") {
                      viewDashboard();
                    }

                    if (item === "Negotiations") {
                      viewNegotiations();
                    }

                    if (item === "Messages") {
                      viewMessages();
                    }
                  }}
                  className={`flex w-full items-center rounded-xl px-4 py-3 text-left text-sm font-semibold ${
                    item === "Negotiations"
                      ? "bg-[#e7f0ff] text-[#00366c]"
                      : "text-[#42474f] hover:bg-[#f4f5f7]"
                  }`}
                >
                  {item}
                </button>
              ))}
            </nav>
          </aside>
        </div>
      )}

      <main className="mx-auto flex max-w-[1440px] flex-col">
        <section className="sticky top-16 z-40 border-b border-[#dfe2e8] bg-white shadow-sm">
          <div className="px-4 py-4 sm:px-6 lg:px-8">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex min-w-0 items-center gap-3">
                <button
                  type="button"
                  onClick={() => navigate(-1)}
                  className="rounded-lg p-2 text-[#42474f] hover:bg-[#f0f2f5]"
                  aria-label="Go back"
                >
                  <ArrowLeft size={20} />
                </button>

                {propertyImage ? (
                  <img
                    src={propertyImage}
                    alt={propertyTitle}
                    className="h-12 w-14 shrink-0 rounded-lg object-cover sm:h-14 sm:w-20"
                  />
                ) : (
                  <div className="h-12 w-14 shrink-0 overflow-hidden rounded-lg bg-gradient-to-br from-[#bfd1e5] via-[#e4edf6] to-[#829bb5] sm:h-14 sm:w-20" />
                )}

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="truncate text-base font-bold sm:text-lg">
                      {propertyTitle}{property?.property_type ? ` - ${property.property_type}` : ""}
                    </h1>

                    <span className="rounded-full bg-[#e6f4ea] px-2.5 py-1 text-[11px] font-bold text-[#166534]">
                      {property?.status ||
                        "Active"}
                    </span>
                  </div>

                  <p className="mt-0.5 text-xs text-[#5d6169] sm:text-sm">
                    {selectedNegotiation
                      ? `Tenant: ${getPartyName(selectedNegotiation.tenant)} · Landlord: ${getPartyName(selectedNegotiation.landlord)}`
                      : "Select a negotiation to view its participants"}
                    {propertyLocation
                      ? ` · ${propertyLocation}`
                      : ""}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 pl-11 lg:pl-0">
                <button
                  type="button"
                  onClick={submitCounterOffer}
                  disabled={!selectedNegotiationId || sendingMessage}
                  className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#00366c] px-3 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#002b57] sm:flex-none sm:px-4"
                >
                  <Gavel size={16} />
                  <span>Counter Offer</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setErrorMessage(
                      "Meeting scheduling is not available in the current backend API.",
                    );
                  }}
                  className="hidden items-center gap-2 rounded-lg border border-[#c7cbd2] bg-white px-4 py-2.5 text-sm font-semibold text-[#30343a] hover:bg-[#f7f8fa] sm:flex"
                >
                  <CalendarDays size={16} />
                  Schedule Meeting
                </button>

                <div className="relative">
                  <button
                    type="button"
                    onClick={() =>
                      setMenuOpen(
                        (value) => !value,
                      )
                    }
                    className="rounded-lg border border-[#c7cbd2] bg-white p-2.5 text-[#42474f] hover:bg-[#f7f8fa]"
                    aria-label="More options"
                  >
                    <MoreVertical size={18} />
                  </button>

                  {menuOpen && (
                    <div className="absolute right-0 top-12 z-50 w-52 rounded-xl border border-[#dfe2e8] bg-white p-1.5 shadow-xl">
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          viewProperty();
                        }}
                        className="w-full rounded-lg px-3 py-2.5 text-left text-sm text-[#30343a] hover:bg-[#f2f4f7]"
                      >
                        View property
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);

                          if (primaryDocument) {
                            downloadDocument(
                              primaryDocument,
                            );
                          } else {
                            setErrorMessage(
                              "No agreement document is currently available.",
                            );
                          }
                        }}
                        className="w-full rounded-lg px-3 py-2.5 text-left text-sm text-[#30343a] hover:bg-[#f2f4f7]"
                      >
                        Download agreement
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          setErrorMessage(
                            "Ending a negotiation is not available in the current backend API.",
                          );
                        }}
                        className="w-full rounded-lg px-3 py-2.5 text-left text-sm text-[#30343a] hover:bg-[#f2f4f7]"
                      >
                        End negotiation
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {errorMessage && (
          <div className="mx-4 mt-4 rounded-xl border border-[#f0caca] bg-[#fff5f5] px-4 py-3 text-sm text-[#9b1c1c] sm:mx-6 lg:mx-8">
            <div className="flex items-start justify-between gap-3">
              <p>{errorMessage}</p>

              <button
                type="button"
                onClick={() => setErrorMessage("")}
                className="shrink-0 rounded-md p-1 hover:bg-white"
                aria-label="Dismiss error"
              >
                <X size={16} />
              </button>
            </div>
          </div>
        )}

        {loading && (
          <div className="px-4 py-3 text-center text-xs font-medium text-[#5d6169] sm:px-6 lg:px-8">
            Preparing negotiation details
          </div>
        )}

        <div className="mx-4 my-4 grid gap-3 rounded-2xl border border-[#d5dae2] bg-white p-4 shadow-sm sm:mx-6 lg:mx-8 md:grid-cols-2">
          <div>
            <label
              htmlFor="dispute-property-search"
              className="mb-1.5 block text-xs font-semibold text-[#454a52]"
            >
              Search properties
            </label>
            <input
              id="dispute-property-search"
              type="search"
              value={propertySearch}
              onChange={(event) => setPropertySearch(event.target.value)}
              placeholder="Search name, address, details or property ID"
              className="w-full rounded-lg border border-[#cbd4df] px-3 py-2.5 text-sm outline-none focus:border-[#00366c]"
            />
            <select
              aria-label="Select property"
              value={selectedPropertyId}
              onChange={(event) => setSelectedPropertyId(event.target.value)}
              className="mt-2 w-full rounded-lg border border-[#cbd4df] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#00366c]"
            >
              <option value="">Select a property</option>
              {filteredProperties.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.property_title || "Untitled property"} — {item.id}
                </option>
              ))}
            </select>
            {filteredProperties.length === 0 && (
              <p className="mt-2 text-xs text-[#777b83]">
                No properties match this search.
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="dispute-negotiation"
              className="mb-1.5 block text-xs font-semibold text-[#454a52]"
            >
              All negotiations
            </label>
            <select
              id="dispute-negotiation"
              value={selectedNegotiationId}
              onChange={(event) => setSelectedNegotiationId(event.target.value)}
              disabled={!negotiations.length}
              className="w-full rounded-lg border border-[#cbd4df] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#00366c] disabled:bg-[#f5f6f8]"
            >
              <option value="">Select a negotiation</option>
              {negotiations.map((item) => (
                <option key={item.id} value={item.id}>
                  {getPartyName(item.tenant)} · {item.status} · {item.id}
                </option>
              ))}
            </select>
            <p className="mt-2 text-xs text-[#777b83]">
              Only negotiations returned by the backend are listed.
            </p>
          </div>
        </div>

        {negotiationAccessError && (
          <div className="mx-4 mb-4 rounded-lg border border-[#f0c8c8] bg-[#fff5f5] px-4 py-3 text-sm text-[#9b2525] sm:mx-6 lg:mx-8">
            {negotiationAccessError}
          </div>
        )}

        <div className="grid min-h-[calc(100vh-128px)] grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px]">
          <section className="flex min-h-[calc(100vh-128px)] flex-col border-r border-[#dfe2e8] bg-[#f7f9fc]">
            <div
              ref={chatRef}
              className="flex-1 overflow-y-auto px-4 py-6 sm:px-6 lg:px-10"
            >
              <div className="mx-auto max-w-3xl">
                <div className="mb-6 flex items-center gap-3">
                  <div className="h-px flex-1 bg-[#dfe2e8]" />

                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#777b83]">
                    Today
                  </span>

                  <div className="h-px flex-1 bg-[#dfe2e8]" />
                </div>

                <div className="space-y-5">
                  {messages.map((item) => (
                    <div
                      key={item.id}
                      className={`flex ${
                        item.sender === "me"
                          ? "justify-end"
                          : "justify-start"
                      }`}
                    >
                      <div
                        className={`flex max-w-[88%] gap-2.5 sm:max-w-[75%] ${
                          item.sender === "me"
                            ? "flex-row-reverse"
                            : ""
                        }`}
                      >
                        <div
                          className={`mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                            item.sender === "me"
                              ? "bg-[#00366c] text-white"
                              : "bg-[#dce5ef] text-[#29405b]"
                          }`}
                        >
                          {item.sender === "me"
                            ? userInitials
                            : getInitials(item.name, "", "N")}
                        </div>

                        <div>
                          <div
                            className={`mb-1 flex items-center gap-2 ${
                              item.sender === "me"
                                ? "justify-end"
                                : "justify-start"
                            }`}
                          >
                            <span className="text-xs font-bold text-[#454a52]">
                              {item.sender === "me"
                                ? user?.first_name
                                  ? `${user.first_name} ${user.last_name || ""}`.trim()
                                  : item.name
                                : item.name}
                            </span>

                            <span className="text-[10px] text-[#858990]">
                              {item.time}
                            </span>
                          </div>

                          {item.document ? (
                            <div className="flex items-center gap-3 rounded-2xl border border-[#cbd4df] bg-white p-3 shadow-sm">
                              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#e9f0f8] text-[#00366c]">
                                <FileText size={20} />
                              </div>

                              <div className="min-w-0">
                                <p className="truncate text-sm font-semibold">
                                  {item.text}
                                </p>

                                <p className="text-xs text-[#777b83]">
                                  Purchase agreement
                                </p>
                              </div>

                              <button
                                type="button"
                                onClick={() => {
                                  if (
                                    item.documentUrl
                                  ) {
                                    window.open(
                                      item.documentUrl,
                                      "_blank",
                                      "noopener,noreferrer",
                                    );
                                  } else {
                                    setErrorMessage(
                                      "No document URL is available.",
                                    );
                                  }
                                }}
                                className="ml-auto rounded-lg p-2 text-[#00366c] hover:bg-[#eef3f9]"
                                aria-label="Open document"
                              >
                                <ArrowUp
                                  className="rotate-90"
                                  size={16}
                                />
                              </button>
                            </div>
                          ) : (
                            <div
                              className={`rounded-2xl px-4 py-3 text-sm leading-6 shadow-sm ${
                                item.sender === "me"
                                  ? "rounded-tr-md bg-[#00366c] text-white"
                                  : "rounded-tl-md border border-[#e0e3e8] bg-white text-[#30343a]"
                              }`}
                            >
                              {item.text}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                  {messages.length === 0 && (
                    <div className="rounded-xl border border-dashed border-[#cbd4df] bg-white px-5 py-10 text-center">
                      <p className="text-sm font-semibold text-[#454a52]">
                        No messages or offers yet
                      </p>
                      <p className="mt-1 text-xs text-[#777b83]">
                        Activity will appear here when it is returned by the negotiation API.
                      </p>
                    </div>
                  )}
                </div>


                {documents.length > 0 && (
                  <div className="mb-8 rounded-2xl border border-[#d5dae2] bg-white p-4 shadow-sm sm:p-5">
                    <div className="mb-4 flex items-center justify-between">
                      <div>
                        <h2 className="text-sm font-bold">
                          Property documents
                        </h2>

                        <p className="mt-1 text-xs text-[#777b83]">
                          {documents.length} document
                          {documents.length === 1
                            ? ""
                            : "s"} available
                        </p>
                      </div>

                      <FileText
                        size={19}
                        className="text-[#00366c]"
                      />
                    </div>

                    <div className="space-y-2">
                      {documents.map((document) => (
                        <button
                          key={document.id}
                          type="button"
                          onClick={() =>
                            void openDocument(
                              document,
                            )
                          }
                          className="flex w-full items-center gap-3 rounded-xl border border-[#e0e3e8] p-3 text-left hover:bg-[#f7f9fc]"
                        >
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#edf2f8] text-[#00366c]">
                            <FileText size={17} />
                          </div>

                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-semibold">
                              {document.document_name ||
                                "Document"}
                            </p>

                            <p className="mt-0.5 text-[10px] text-[#777b83]">
                              {document.is_verified
                                ? "Verified"
                                : "Pending verification"}
                            </p>
                          </div>

                          <ArrowUp
                            className="rotate-90 text-[#00366c]"
                            size={15}
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="border-t border-[#dfe2e8] bg-white px-4 py-3 sm:px-6">
              <form
                onSubmit={sendMessage}
                className="mx-auto max-w-3xl"
              >
                {attachments.length > 0 && (
                  <div className="mb-2 flex flex-wrap gap-2">
                    {attachments.map((attachment) => (
                      <span
                        key={attachment}
                        className="flex items-center gap-1.5 rounded-lg bg-[#edf2f8] px-2.5 py-1.5 text-xs font-medium text-[#29405b]"
                      >
                        <FileText size={13} />

                        <button
                          type="button"
                          onClick={() => {
                            const url =
                              attachmentUrls[
                                attachment
                              ];

                            if (url) {
                              window.open(
                                url,
                                "_blank",
                                "noopener,noreferrer",
                              );
                            }
                          }}
                          className="max-w-[180px] truncate hover:underline"
                        >
                          {attachment}
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            removeAttachment(
                              attachment,
                            )
                          }
                          className="ml-1 rounded-full hover:bg-white"
                          aria-label={`Remove ${attachment}`}
                        >
                          <X size={13} />
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                <div className="flex items-end gap-2 rounded-2xl border border-[#c7cbd2] bg-[#fafbfc] p-2 focus-within:border-[#00366c] focus-within:ring-2 focus-within:ring-[#00366c]/10">
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() =>
                      fileInputRef.current?.click()
                    }
                    className="rounded-xl p-2.5 text-[#555b63] hover:bg-[#edf0f4] disabled:opacity-40"
                    aria-label="Add attachment"
                  >
                    <Plus size={20} />
                  </button>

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
                        sendMessage(event);
                      }
                    }}
                    rows={1}
                    placeholder="Write a message..."
                    className="max-h-28 min-h-10 flex-1 resize-none bg-transparent px-2 py-2 text-sm outline-none placeholder:text-[#898d94]"
                  />

                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() =>
                      fileInputRef.current?.click()
                    }
                    className="hidden rounded-xl p-2.5 text-[#555b63] hover:bg-[#edf0f4] disabled:opacity-40 sm:block"
                    aria-label="Attach file"
                  >
                    <Paperclip size={19} />
                  </button>

                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() =>
                      imageInputRef.current?.click()
                    }
                    className="hidden rounded-xl p-2.5 text-[#555b63] hover:bg-[#edf0f4] disabled:opacity-40 sm:block"
                    aria-label="Add image"
                  >
                    <ImageIcon size={19} />
                  </button>

                  <button
                    type="submit"
                    disabled={!message.trim()}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#00366c] text-white transition hover:bg-[#002b57] disabled:cursor-not-allowed disabled:opacity-40"
                    aria-label="Send message"
                  >
                    <Send size={17} />
                  </button>
                </div>

                <p className="mt-2 hidden text-[10px] text-[#858990] sm:block">
                  Press Enter to send · Shift + Enter
                  for a new line
                </p>

                {uploading && (
                  <p className="mt-2 text-[10px] font-medium text-[#00366c]">
                    Uploading attachment...
                  </p>
                )}

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*,.pdf"
                  className="hidden"
                  onChange={(event) =>
                    void handleFileSelection(
                      event,
                      false,
                    )
                  }
                />

                <input
                  ref={imageInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(event) =>
                    void handleFileSelection(
                      event,
                      true,
                    )
                  }
                />
              </form>
            </div>
          </section>

          <aside className="hidden border-l border-[#dfe2e8] bg-white lg:block">
            <div className="sticky top-32 p-6">
              <div className="mb-6">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#777b83]">
                  Negotiation overview
                </p>

                <h2 className="mt-1 text-lg font-bold">
                  Deal details
                </h2>
              </div>

              <div className="space-y-5">
                <div className="rounded-2xl border border-[#e0e3e8] p-4">
                  <p className="text-xs text-[#777b83]">
                    Property
                  </p>

                  <p className="mt-1 text-sm font-bold">
                    {propertyTitle}
                  </p>

                  <p className="text-xs text-[#686d75]">
                    {propertyLocation ||
                      "Property location not provided"}
                  </p>
                </div>

                <div className="rounded-2xl border border-[#e0e3e8] p-4">
                  <p className="text-xs text-[#777b83]">Negotiating parties</p>
                  <div className="mt-3 space-y-3">
                    <div>
                      <p className="text-xs text-[#777b83]">Tenant</p>
                      <p className="mt-1 text-sm font-bold">
                        {getPartyName(selectedNegotiation?.tenant)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-[#777b83]">Landlord</p>
                      <p className="mt-1 text-sm font-bold">
                        {getPartyName(selectedNegotiation?.landlord)}
                      </p>
                    </div>
                  </div>
                </div>
                <div className="rounded-2xl border border-[#e0e3e8] p-4">
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-[#777b83]">
                      Negotiation status
                    </p>

                    <span className="h-2 w-2 rounded-full bg-[#22c55e]" />
                  </div>

                  <p className="mt-1 text-sm font-bold">
                    {selectedNegotiation?.status || 'No negotiation selected'}
                  </p>

                  <p className="mt-1 text-xs leading-5 text-[#686d75]">
                    Status is taken from the selected backend negotiation.
                  </p>
                </div>

                <div className="rounded-2xl border border-[#e0e3e8] p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <p className="text-xs font-semibold text-[#777b83]">
                      Documents
                    </p>

                    <span className="text-xs font-bold text-[#00366c]">
                      {documents.length}
                    </span>
                  </div>

                  {documents.length === 0 ? (
                    <p className="text-xs text-[#777b83]">
                      No property documents found.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {documents.slice(0, 3).map(
                        (document) => (
                          <button
                            key={document.id}
                            type="button"
                            onClick={() =>
                              void openDocument(
                                document,
                              )
                            }
                            className="flex w-full items-center gap-3 rounded-lg p-1 text-left hover:bg-[#f7f9fc]"
                          >
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#edf2f8] text-[#00366c]">
                              <FileText size={17} />
                            </div>

                            <div className="min-w-0">
                              <p className="truncate text-xs font-semibold">
                                {document.document_name ||
                                  "Document"}
                              </p>

                              <p className="text-[10px] text-[#777b83]">
                                {document.is_verified
                                  ? "Verified"
                                  : "Pending verification"}
                              </p>
                            </div>
                          </button>
                        ),
                      )}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={viewProperty}
                  disabled={!propertyId}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#c7cbd2] px-4 py-3 text-sm font-semibold text-[#30343a] hover:bg-[#f5f6f8] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <LinkIcon size={16} />
                  View property details
                </button>
              </div>
            </div>
          </aside>
        </div>
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-[60] flex h-16 items-center justify-around border-t border-[#dfe2e8] bg-white px-2 shadow-[0_-4px_18px_rgba(0,0,0,0.06)] md:hidden">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="flex flex-col items-center gap-1 px-4 text-[#666b73]"
        >
          <ArrowLeft size={19} />
          <span className="text-[10px] font-medium">
            Back
          </span>
        </button>

        <button
          type="button"
          onClick={viewNegotiations}
          className="flex flex-col items-center gap-1 px-4 text-[#00366c]"
        >
          <Gavel size={19} />
          <span className="text-[10px] font-bold">
            Negotiation
          </span>
        </button>

        <button
          type="button"
          onClick={viewComplianceAudit}
          className="flex flex-col items-center gap-1 px-4 text-[#666b73]"
        >
          <FileText size={19} />
          <span className="text-[10px] font-medium">Audit</span>
        </button>
      </nav>

      {selectedDocument && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl">
            <div className="mb-4 flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#777b83]">
                  Document
                </p>

                <h2 className="mt-1 text-lg font-bold">
                  {selectedDocument.document_name ||
                    "Property document"}
                </h2>
              </div>

              <button
                type="button"
                onClick={() =>
                  setSelectedDocument(null)
                }
                className="rounded-lg p-2 hover:bg-[#f0f2f5]"
                aria-label="Close document"
              >
                <X size={18} />
              </button>
            </div>

            <div className="rounded-xl border border-[#e0e3e8] bg-[#f7f9fc] p-4">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#e9f0f8] text-[#00366c]">
                  <FileText size={21} />
                </div>

                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">
                    {selectedDocument.document_name ||
                      "Document"}
                  </p>

                  <p className="mt-1 text-xs text-[#777b83]">
                    {selectedDocument.document_type ||
                      "Property document"}
                  </p>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-lg bg-white p-3">
                  <p className="text-[#777b83]">
                    Verification
                  </p>

                  <p className="mt-1 font-semibold text-[#30343a]">
                    {selectedDocument.is_verified
                      ? "Verified"
                      : "Pending"}
                  </p>
                </div>

                <div className="rounded-lg bg-white p-3">
                  <p className="text-[#777b83]">
                    Document ID
                  </p>

                  <p className="mt-1 truncate font-semibold text-[#30343a]">
                    {selectedDocument.id}
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() =>
                  downloadDocument(
                    selectedDocument,
                  )
                }
                disabled={
                  !selectedDocument.document_url
                }
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#00366c] px-4 py-3 text-sm font-semibold text-white hover:bg-[#002b57] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ArrowUp
                  className="rotate-90"
                  size={16}
                />
                Open document
              </button>

              <button
                type="button"
                onClick={() =>
                  setSelectedDocument(null)
                }
                className="rounded-xl border border-[#c7cbd2] px-4 py-3 text-sm font-semibold text-[#30343a] hover:bg-[#f5f6f8]"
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
