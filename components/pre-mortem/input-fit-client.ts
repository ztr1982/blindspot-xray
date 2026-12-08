import { AI_DEADLINES } from "../../lib/llm-deadlines";
import { readInputFit, type InputFit } from "./checkup-input-fit";

/** Per-mounted-entry memory, never persisted or shared between users. */
export class InputFitClient {
  private cache = new Map<string, { kind: InputFit; expires: number }>();
  private controller: AbortController | null = null;
  private revision = 0;

  get pending(): boolean { return this.controller !== null; }

  cancel(): void {
    this.revision++;
    this.controller?.abort();
    this.controller = null;
  }

  async check(decision: string, locale: "zh" | "en"): Promise<InputFit | null> {
    this.cancel();
    const revision = this.revision;
    const key = JSON.stringify([locale, decision]);
    const saved = this.cache.get(key);
    if (saved && saved.expires > Date.now()) {
      await Promise.resolve();
      return this.revision === revision ? saved.kind : null;
    }
    this.cache.delete(key);
    const controller = new AbortController();
    this.controller = controller;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let onAbort: (() => void) | undefined;
    let successful = false;
    try {
      const stopped = new Promise<InputFit>((resolve) => {
        onAbort = () => resolve("unknown");
        controller.signal.addEventListener("abort", onAbort, { once: true });
        timer = setTimeout(() => controller.abort(), AI_DEADLINES.inputFitClient);
      });
      const request = (async (): Promise<InputFit> => {
        try {
          const response = await fetch("/api/xray/pre-mortem", {
            method: "POST", cache: "no-store", signal: controller.signal,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ mode: "input_fit", decision, locale }),
          });
          if (!response.ok) return "unknown";
          const value: unknown = await response.json();
          if (!value || typeof value !== "object" || !("kind" in value) ||
            value.kind !== "input_fit" || !("classification" in value)) return "unknown";
          const kind = readInputFit(value.classification);
          successful = kind !== "unknown";
          return kind;
        } catch { return "unknown"; }
      })();
      const kind = await Promise.race([request, stopped]);
      if (this.revision !== revision) return null;
      if (successful && !controller.signal.aborted) {
        // Bound page memory even when many different questions are submitted.
        if (this.cache.size >= 32) this.cache.delete(this.cache.keys().next().value!);
        this.cache.set(key, { kind, expires: Date.now() + 5 * 60 * 1000 });
      }
      return kind;
    } finally {
      clearTimeout(timer);
      if (onAbort) controller.signal.removeEventListener("abort", onAbort);
      if (this.revision === revision) this.controller = null;
    }
  }
}
