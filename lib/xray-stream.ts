import {
  MAX_XRAY_CANDIDATE_SOURCES,
  MAX_XRAY_NODES,
  MAX_XRAY_SLIDERS,
  type XRayStreamEvent,
} from "../components/xray/xray-types";

export type XRayStreamErrorCode =
  | "INVALID_EVENT"
  | "INVALID_DATA"
  | "PAYLOAD_TOO_LARGE"
  | "INCOMPLETE_STREAM";

export class XRayStreamError extends Error {
  constructor(
    readonly code: XRayStreamErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "XRayStreamError";
    Object.setPrototypeOf(this, XRayStreamError.prototype);
  }
}

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function sourceUrl(value: unknown): boolean {
  if (typeof value !== "string") return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && !url.port &&
      (["zhihu.com", "www.zhihu.com"].includes(url.hostname)
        ? /^\/(?:question\/\d+\/)?answer\/\d+\/?$/.test(url.pathname)
        : url.hostname === "zhuanlan.zhihu.com" && /^\/p\/\d+\/?$/.test(url.pathname));
  } catch { return false; }
}

function eventData(name: string, value: unknown): XRayStreamEvent {
  if (!record(value) || value.type !== name) {
    throw new XRayStreamError("INVALID_EVENT", "Invalid progress event");
  }
  if (name === "stage" && ["preparing", "searching", "analyzing", "verifying"].includes(String(value.phase)))
    return value as XRayStreamEvent;
  if (name === "sources" && typeof value.title === "string" && value.title.length <= 200 &&
      Number.isSafeInteger(value.sourceCount) && Number(value.sourceCount) >= 0 &&
      Number(value.sourceCount) <= MAX_XRAY_CANDIDATE_SOURCES &&
      Array.isArray(value.sources) && value.sources.length <= MAX_XRAY_NODES && value.sources.every(s =>
        record(s) && typeof s.id === "string" && typeof s.title === "string" && typeof s.summary === "string" &&
        s.summary.length <= 1000 && sourceUrl(s.url) && (s.authorName === null || typeof s.authorName === "string") &&
        (s.voteupCount === null || typeof s.voteupCount === "number" && Number.isFinite(s.voteupCount) && s.voteupCount >= 0)))
    return value as XRayStreamEvent;
  if (name === "suggestion" && record(value.preparation) && value.preparation.kind === "suggestion" &&
      ["query", "reason", "question"].every(k => typeof (value.preparation as Record<string, unknown>)[k] === "string"))
    return value as XRayStreamEvent;
  if (name === "done" && record(value.data) && typeof value.data.title === "string" &&
      Array.isArray(value.data.nodes) && value.data.nodes.length <= MAX_XRAY_NODES &&
      Array.isArray(value.data.sliders) && value.data.sliders.length <= MAX_XRAY_SLIDERS)
    return value as XRayStreamEvent;
  if (name === "stances" && Array.isArray(value.stances) && value.stances.length <= 6 &&
      value.stances.every(s => record(s) && typeof s.id === "string" && typeof s.label === "string" &&
        typeof s.tone === "string" && s.label.length <= 40))
    return value as XRayStreamEvent;
  if (name === "node" && record(value.node) && typeof value.node.id === "string" &&
      typeof value.node.displayClaim === "string" && value.node.displayClaim.length <= 200 &&
      (value.node.stanceId === undefined || typeof value.node.stanceId === "string"))
    return value as XRayStreamEvent;
  if (name === "error" && typeof value.error === "string" && typeof value.message === "string" &&
      value.message.length <= 500 && typeof value.status === "number" && value.status >= 400 && value.status <= 599)
    return value as XRayStreamEvent;
  throw new XRayStreamError("INVALID_DATA", "Invalid progress data");
}

export async function recoverXRayRun(runId: string, signal: AbortSignal): Promise<XRayStreamEvent | null> {
  while (!signal.aborted) {
    const response = await fetch("/api/xray/analyze", {
      headers: { "X-XRay-Run-ID": runId },
      cache: "no-store",
      signal,
    });
    if (response.status !== 202) {
      if (!response.ok) return null;
      const result: unknown = await response.json();
      if (!record(result) || !["done", "suggestion", "error"].includes(String(result.type))) return null;
      return eventData(String(result.type), result);
    }
    await new Promise<void>((resolve) => {
      const stop = () => {
        clearTimeout(timer);
        signal.removeEventListener("abort", stop);
        resolve();
      };
      const timer = setTimeout(stop, 6000);
      signal.addEventListener("abort", stop, { once: true });
      if (signal.aborted) stop();
    });
  }
  return null;
}

/** POST-based SSE: handle split UTF-8 and frames without buffering the full generation. */
export async function readXRayStream(body: ReadableStream<Uint8Array>, receive: (event: XRayStreamEvent) => void): Promise<void> {
  const reader = body.getReader(), decoder = new TextDecoder("utf-8", { fatal: true });
  let buffer = "", total = 0, complete = false;
  function frame(text: string) {
    const lines = text.split(/\r?\n/);
    const name = lines.find(line => line.startsWith("event:"))?.slice(6).trim();
    if (!name || !["stage", "sources", "suggestion", "done", "error", "stances", "node"].includes(name)) return;
    const data = lines.filter(line => line.startsWith("data:")).map(line => line.slice(5).trimStart()).join("\n");
    let parsed: unknown;
    try {
      parsed = JSON.parse(data);
    } catch {
      throw new XRayStreamError("INVALID_DATA", "Invalid progress JSON");
    }
    const event = eventData(name, parsed);
    receive(event);
    if (["done", "suggestion", "error"].includes(event.type)) complete = true;
  }
  try {
    while (!complete) {
      const { value, done } = await reader.read();
      const chunk = decoder.decode(value, { stream: !done });
      total += chunk.length;
      if (total > 1048576) throw new XRayStreamError("PAYLOAD_TOO_LARGE", "Progress response too large");
      buffer += chunk;
      let separator: RegExpExecArray | null;
      while ((separator = /\r?\n\r?\n/.exec(buffer))) {
        if (separator.index > 262144) throw new XRayStreamError("PAYLOAD_TOO_LARGE", "Progress event too large");
        frame(buffer.slice(0, separator.index));
        buffer = buffer.slice(separator.index + separator[0].length);
        if (complete) break;
      }
      if (buffer.length > 262144) throw new XRayStreamError("PAYLOAD_TOO_LARGE", "Progress event too large");
      if (done) {
        if (!complete && buffer.trim()) frame(buffer);
        break;
      }
    }
    if (!complete) throw new XRayStreamError("INCOMPLETE_STREAM", "Progress stream ended before completion");
  } finally {
    try { await reader.cancel(); } catch { /* The request may already have been aborted. */ }
    reader.releaseLock();
  }
}
