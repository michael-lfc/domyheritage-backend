import { api } from "./api";

export type UserProfile = {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  role: string;
  status: string;
  is_verified: boolean;
  kyc_status: string;
  avatar: string | null;
  phone: string;
  date_of_birth: string;
  gender: string;
  nationality: string;
  state_of_origin: string;
  address: string;
  city: string;
  state: string;
  country: string;
  bio: string;
  agency_name: string;
  agency_address: string;
  years_experience: number;
  license_number: string;
  created_at: string;
  updated_at: string;
};

export type UserProfileResponse = {
  success: boolean;
  data: UserProfile;
};

export type Notification = {
  id: string;
  title: string;
  message: string;
  type: string;
  is_read: boolean;
  created_at: string;
  updated_at: string;
};

export type SupportTicket = {
  id: string;
  email: string;
  issue_title: string;
  issue_description: string;
  user_id: string;
  status: string;
  created_at: string;
  updated_at: string;
};

export type SupportTicketsResponse = {
  data: SupportTicket[];
  meta: {
    total: number;
    page: number;
    limit: number;
    total_pages: number;
  };
};

export type CreateSupportTicketPayload = {
  email: string;
  issue_title: string;
  issue_description: string;
};

export type CreateSupportTicketResponse = {
  message: string;
  ticket: SupportTicket;
};

export type NotificationReadResponse = {
  message: string;
};

export type MessagingCategory =
  | "general"
  | "agent"
  | "legal"
  | "institutional";

export type ConversationParticipant = {
  id: string;
  first_name: string;
  last_name: string;
  avatar: string | null;
  role: string;
};

export type ConversationLastMessage = {
  id: string;
  conversation_id: string;
  sender_id: string;
  body: string;
  attachments: MessagingAttachment[] | null;
  created_at: string;
  is_mine: boolean;
};

export type Conversation = {
  id: string;
  category: MessagingCategory;
  subject: string | null;
  reference: string | null;
  participant: ConversationParticipant;
  last_message: ConversationLastMessage | null;
  unread_count: number;
  last_message_at: string;
};

export type MessagingAttachment = {
  url: string;
  name: string;
  size_bytes?: number;
  mime_type?: string;
};

export type MessagingMessage = {
  id: string;
  conversation_id: string;
  sender_id: string;
  body: string;
  attachments: MessagingAttachment[] | null;
  created_at: string;
  is_mine: boolean;
};

export type ConversationListResponse = {
  success: boolean;
  data: {
    data: Conversation[];
    meta?: {
      total?: number;
      page?: number;
      limit?: number;
      total_pages?: number;
    };
  };
};

export type ConversationResponse = {
  success: boolean;
  data: Conversation;
};

export type ConversationMessagesResponse = {
  success: boolean;
  data: {
    data: MessagingMessage[];
    next_cursor: string | null;
  };
};

export type UnreadCountResponse = {
  success: boolean;
  data: {
    unread_count: number;
  };
};

export type StartConversationPayload = {
  recipient_id: string;
  category?: MessagingCategory;
  subject?: string;
  reference?: string;
  message?: string;
  attachments?: MessagingAttachment[];
};

export type StartConversationResponse = {
  success: boolean;
  data: {
    message: string;
    conversation: Conversation;
  };
};

export type SendConversationMessagePayload = {
  body?: string;
  attachments?: MessagingAttachment[];
};

export type SendConversationMessageResponse = {
  success: boolean;
  data: {
    message: string;
    data: MessagingMessage;
  };
};

export const fetchUserProfile = async () => {
  return api<UserProfileResponse>("/user/fetch-user");
};

export const fetchMyNotifications = async () => {
  return api<Notification[]>(
    "/notification/my-notifications",
  );
};

export const markNotificationAsRead = async (
  notificationId: string,
) => {
  return api<NotificationReadResponse>(
    `/notification/${notificationId}/read`,
    {
      method: "PATCH",
    },
  );
};

export const markAllNotificationsAsRead = async () => {
  return api<NotificationReadResponse>(
    "/notification/read-all",
    {
      method: "PATCH",
    },
  );
};

export const fetchMySupportTickets = async ({
  page = 1,
  limit = 10,
  search = "",
  order = "desc",
}: {
  page?: number;
  limit?: number;
  search?: string;
  order?: "asc" | "desc";
} = {}) => {
  const params = new URLSearchParams();

  params.set("page", String(page));
  params.set("limit", String(limit));
  params.set("order", order);

  if (search.trim()) {
    params.set("search", search.trim());
  }

  return api<SupportTicketsResponse>(
    `/support/my-support?${params.toString()}`,
  );
};

export const createSupportTicket = async (
  payload: CreateSupportTicketPayload,
) => {
  return api<CreateSupportTicketResponse>(
    "/support/new-ticket",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
  );
};

/* -------------------------------------------------------
   UNIFIED MESSAGING — DOCUMENTED SECTION 6 API
------------------------------------------------------- */

export const fetchConversations = async ({
  category,
  search = "",
  page = 1,
  limit = 20,
}: {
  category?: MessagingCategory;
  search?: string;
  page?: number;
  limit?: number;
} = {}) => {
  const params = new URLSearchParams();

  if (category) {
    params.set("category", category);
  }

  if (search.trim()) {
    params.set("search", search.trim());
  }

  params.set("page", String(page));
  params.set("limit", String(limit));

  return api<ConversationListResponse>(
    `/messaging/conversations?${params.toString()}`,
  );
};

export const fetchConversation = async (
  conversationId: string,
) => {
  return api<ConversationResponse>(
    `/messaging/conversations/${encodeURIComponent(conversationId)}`,
  );
};

export const fetchConversationMessages = async (
  conversationId: string,
  {
    limit = 30,
    before,
  }: {
    limit?: number;
    before?: string;
  } = {},
) => {
  const params = new URLSearchParams();

  params.set("limit", String(limit));

  if (before) {
    params.set("before", before);
  }

  return api<ConversationMessagesResponse>(
    `/messaging/conversations/${encodeURIComponent(conversationId)}/messages?${params.toString()}`,
  );
};

export const markConversationAsRead = async (
  conversationId: string,
) => {
  return api<{ success: boolean; data: { message?: string } }>(
    `/messaging/conversations/${encodeURIComponent(conversationId)}/read`,
    {
      method: "POST",
    },
  );
};

export const fetchMessagingUnreadCount = async () => {
  return api<UnreadCountResponse>(
    "/messaging/unread-count",
  );
};

export const startConversation = async (
  payload: StartConversationPayload,
) => {
  return api<StartConversationResponse>(
    "/messaging/conversations",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
  );
};

export const sendConversationMessage = async (
  conversationId: string,
  payload: SendConversationMessagePayload,
) => {
  return api<SendConversationMessageResponse>(
    `/messaging/conversations/${encodeURIComponent(conversationId)}/messages`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
  );
};
