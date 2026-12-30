import { useState } from "react";
import { X, Send, Loader2 } from "lucide-react";

import { createSupportTicket } from "../services/manageListingApi";
import type { ManagedProperty } from "../types";

interface MessageAdminDialogProps {
  property: ManagedProperty | null;
  onClose: () => void;
  onSuccess: () => void;
}

export default function MessageAdminDialog({
  property,
  onClose,
  onSuccess,
}: MessageAdminDialogProps) {
  const [email, setEmail] = useState("");
  const [issueTitle, setIssueTitle] = useState("");
  const [issueDescription, setIssueDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(
    event: React.FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    if (!property) {
      setError("No property selected.");
      return;
    }

    if (!email.trim()) {
      setError("Email is required.");
      return;
    }

    if (!issueTitle.trim()) {
      setError("Subject is required.");
      return;
    }

    if (!issueDescription.trim()) {
      setError("Message is required.");
      return;
    }

    const propertyTitle = property.property_title;
    const propertyId = property.id;

    setSubmitting(true);
    setError("");

    try {
      await createSupportTicket({
        email: email.trim(),
        issue_title: issueTitle.trim(),
        issue_description: `Property: ${propertyTitle} (${propertyId})\n\n${issueDescription.trim()}`,
      });

      setEmail("");
      setIssueTitle("");
      setIssueDescription("");

      onSuccess();
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to create support ticket.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (!property) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Message Admin
            </h2>

            <p className="mt-1 text-xs text-slate-500">
              {property.property_title}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          {error && (
            <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Email
            </label>

            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="your@email.com"
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-slate-500"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Subject
            </label>

            <input
              type="text"
              value={issueTitle}
              onChange={(event) => setIssueTitle(event.target.value)}
              placeholder="What do you need help with?"
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-slate-500"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Message
            </label>

            <textarea
              value={issueDescription}
              onChange={(event) =>
                setIssueDescription(event.target.value)
              }
              rows={5}
              placeholder="Describe your issue..."
              className="w-full resize-none rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-slate-500"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-3 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2
                  className="animate-spin"
                  size={18}
                />
                Sending...
              </>
            ) : (
              <>
                <Send size={18} />
                Send to Admin
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
