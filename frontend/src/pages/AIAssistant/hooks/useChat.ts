import { useState } from "react";
import { chatMessages } from "../data/chat";
import type { ChatMessage } from "../types";
import {
  formatTimestamp,
  generateMessageId,
} from "../utils/aiHelpers";

export function useChat() {
  const [messages, setMessages] =
    useState<ChatMessage[]>(chatMessages);

  const sendMessage = (text: string) => {
    if (!text.trim()) return;

    const userMessage: ChatMessage = {
      id: generateMessageId(),
      role: "user",
      message: text,
      timestamp: formatTimestamp(),
    };

    setMessages((prev) => [...prev, userMessage]);

    setTimeout(() => {
      setMessages((prev) => [
        ...prev,
        {
          id: generateMessageId(),
          role: "assistant",
          message:
            "Thank you. Heritage AI is analyzing your request and preparing personalized investment insights.",
          timestamp: formatTimestamp(),
        },
      ]);
    }, 800);
  };

  return {
    messages,
    sendMessage,
  };
}
