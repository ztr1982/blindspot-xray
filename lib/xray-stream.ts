import type { XRayStreamEvent } from "../components/xray/xray-types";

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
  if (!record(value) || value.type !== name) throw new Error("Invalid progress event");
  if (name === "stage" && ["preparing", "searching", "analyzing", "verifying"].includes(String(value.phase)))
    return value as XRayStreamEvent;
  if (name === "sources" && typeof value.title === "string" && value.title.length <= 200 &&
      Number.isSafeInteger(value.sourceCount) && Number(value.sourceCount) >= 0 && Number(value.sourceCount) <= 24 &&
      Array.isArray(value.sources) && value.sources.length <= 10 && value.sources.every(s =>
        record(s) && typeof s.id === "string" && typeof s.title === "string" && typeof s.summary === "string" &&
        s.summary.length <= 1000 && sourceUrl(s.url) && (s.authorName === null || typeof s.authorName === "string") &&
        (s.voteupCount === null || typeof s.voteupCount === "number" && Number.isFinite(s.voteupCount) && s.voteupCount >= 0)))
    return value as XRayStreamEvent;
  if (name === "suggestion" && record(value.preparation) && value.preparation.kind === "suggestion" &&
      ["query", "reason", "question"].every(k => typeof (value.preparation as Record<string, unknown>)[k] === "string"))
    return value as XRayStreamEvent;
  if (name === "done" && record(value.data) && typeof value.data.title === "string" &&
      Array.isArray(value.data.nodes) && value.data.nodes.length <= 8 && Array.isArray(value.data.sliders) && value.data.sliders.length <= 4)
    return value as XRayStreamEvent;
  if (name === "error" && typeof value.error === "string" && typeof value.message === "string" &&
      value.message.length <= 500 && typeof value.status === "number" && value.status >= 400 && value.status <= 599)
    return value as XRayStreamEvent;
  throw new Error("Invalid progress data");
}

/** POST-based SSE: handle split UTF-8 and frames without buffering the full generation. */
export async function readXRayStream(body: ReadableStream<Uint8Array>, receive: (event: XRayStreamEvent) => void): Promise<void> {
  const reader = body.getReader(), decoder = new TextDecoder("utf-8", { fatal: true });
  let buffer = "", total = 0, complete = false;
  function frame(text: string) {
    const lines = text.split(/\r?\n/);
    const name = lines.find(line => line.startsWith("event:"))?.slice(6).trim();
    if (!name || !["stage", "sources", "suggestion", "done", "error"].includes(name)) return;
    const data = lines.filter(line => line.startsWith("data:")).map(line => line.slice(5).trimStart()).join("\n");
    const event = eventData(name, JSON.parse(data));
    receive(event);
    if (["done", "suggestion", "error"].includes(event.type)) complete = true;
  }
  try {
    while (!complete) {
      const { value, done } = await reader.read();
      const chunk = decoder.decode(value, { stream: !done });
      total += chunk.length;
      if (total > 1048576) throw new Error("Progress response too large");
      buffer += chunk;
      let separator: RegExpExecArray | null;
      while ((separator = /\r?\n\r?\n/.exec(buffer))) {
        if (separator.index > 262144) throw new Error("Progress event too large");
        frame(buffer.slice(0, separator.index));
        buffer = buffer.slice(separator.index + separator[0].length);
        if (complete) break;
      }
      if (buffer.length > 262144) throw new Error("Progress event too large");
      if (done) {
        if (!complete && buffer.trim()) frame(buffer);
        break;
      }
    }
    if (!complete) throw new Error("Progress stream ended before completion");
  } finally {
    try { await reader.cancel(); } catch { /* The request may already have been aborted. */ }
    reader.releaseLock();
  }
}
