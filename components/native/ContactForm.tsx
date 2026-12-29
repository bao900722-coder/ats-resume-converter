"use client";
// The contact form: the one working way to reach the site's owner. Posts to
// the site's own Worker (POST /api/_site/contact), which stores the message
// in D1; the status line reports whether it was stored.
import { useState } from "react";
import type { FormEvent } from "react";

export type ContactLabels = {
  emailLabel: string;
  emailPlaceholder: string;
  messageLabel: string;
  messagePlaceholder: string;
  sendLabel: string;
  sendingLabel: string;
  storedNote: string;
  errInvalid: string;
  errRate: string;
  errStorage: string;
  errNetwork: string;
};

type Status = "idle" | "sending" | "stored" | "error";

export function ContactForm({ labels }: { labels: ContactLabels }): React.ReactElement {
  const [status, setStatus] = useState<Status>("idle");
  const [note, setNote] = useState("");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const email = String(new FormData(form).get("email") ?? "").trim();
    const message = String(new FormData(form).get("message") ?? "").trim();
    setStatus("sending");
    setNote("");
    try {
      const response = await fetch("/api/_site/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, message }),
      });
      const data = (await response.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (response.ok && data?.ok) {
        setStatus("stored");
        setNote(labels.storedNote.replace("{email}", email));
        form.reset();
        return;
      }
      setStatus("error");
      const error = data?.error;
      setNote(
        error === "rate_limited"
          ? labels.errRate
          : error === "storage_unavailable"
            ? labels.errStorage
            : labels.errInvalid,
      );
    } catch {
      setStatus("error");
      setNote(labels.errNetwork);
    }
  }

  return (
    <form className="contact-form" data-clarity-mask="true" data-shipsite-contact onSubmit={onSubmit}>
      <div className="ss-field">
        <label htmlFor="contact-email">{labels.emailLabel}</label>
        <input
          id="contact-email"
          name="email"
          type="email"
          required
          maxLength={200}
          autoComplete="email"
          placeholder={labels.emailPlaceholder}
        />
      </div>
      <div className="ss-field">
        <label htmlFor="contact-message">{labels.messageLabel}</label>
        <textarea
          id="contact-message"
          name="message"
          required
          maxLength={5000}
          rows={7}
          placeholder={labels.messagePlaceholder}
        />
      </div>
      <div className="contact-actions">
        <button className="ss-primary" type="submit" aria-busy={status === "sending" || undefined}>
          {status === "sending" ? labels.sendingLabel : labels.sendLabel}
        </button>
        <p
          className={status === "error" ? "contact-status is-error" : "contact-status"}
          data-shipsite-status
          role="status"
          aria-live="polite"
        >
          {note}
        </p>
      </div>
    </form>
  );
}
