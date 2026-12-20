"use client";

import { useState } from "react";
import { focusRingClassName } from "@/features/reader-ai/motion";
import type { AskText } from "@/features/reader-ai/text";

type Status = "idle" | "sending" | "sent" | "failed";

export function AskOff({ text, owner }: { text: AskText["off"]; owner: string }) {
  const [status, setStatus] = useState<Status>("idle");
  const fill = (value: string) => value.replaceAll("{owner}", owner);

  async function notifyOwner() {
    setStatus("sending");
    try {
      const response = await fetch("/api/ask-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: location.pathname }),
      });
      setStatus(response.ok ? "sent" : "failed");
    } catch {
      setStatus("failed");
    }
  }

  return (
    <div data-ask-off="" className="flex min-h-0 flex-1 flex-col overflow-y-auto px-5.5 pt-4.5 pb-6 scrollbar-rule">
      <div className="flex flex-1 flex-col justify-center pb-3">
        <p className="m-0 font-head text-ask-empty font-light text-balance text-ink opsz-36">{text.title}</p>
        <p className="mt-2.5 text-go leading-(--ask-leading-note) text-pretty text-ink-3">{fill(text.note)}</p>
        <div className="mt-5 flex flex-col items-start gap-2.5">
          <button
            type="button"
            data-ask-off-notify=""
            disabled={status === "sending" || status === "sent"}
            onClick={notifyOwner}
            className={`inline-flex min-h-10 max-w-full cursor-pointer items-center justify-center rounded-7 border border-rule-2 bg-card px-3.5 text-center text-ui-sm leading-(--ask-leading-ui) font-medium text-balance text-ink transition-colors duration-150 ease-standard hover:border-ink hover:bg-hover disabled:cursor-default disabled:border-rule disabled:text-ink-3 disabled:hover:bg-card pointer-coarse:min-h-11 motion-reduce:transition-none ${focusRingClassName}`}
          >
            {status === "sending" ? text.sending : fill(text.button)}
          </button>
          <p role="status" aria-live="polite" className="m-0 min-h-5 text-ui-sm leading-snug text-ink-3">
            {status === "sent" ? fill(text.sent) : status === "failed" ? text.failed : ""}
          </p>
        </div>
      </div>
    </div>
  );
}
