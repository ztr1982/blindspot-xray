export class BodyReadError extends Error {
  constructor(readonly code: "BODY_TOO_LARGE" | "BODY_TIMEOUT") { super(code); }
}

/** Bound actual streamed bytes, including chunked bodies without Content-Length. */
export async function readBoundedText(
  body: ReadableStream<Uint8Array> | null,
  maxBytes: number,
  timeoutMs = 15000,
): Promise<string> {
  if (!body) return "";
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new BodyReadError("BODY_TIMEOUT")), timeoutMs);
  });
  let bytes = 0;
  let text = "";
  try {
    while (true) {
      const { value, done } = await Promise.race([reader.read(), timeout]);
      if (done) return text + decoder.decode();
      bytes += value.byteLength;
      if (bytes > maxBytes) throw new BodyReadError("BODY_TOO_LARGE");
      text += decoder.decode(value, { stream: true });
    }
  } finally {
    clearTimeout(timer);
    // A slow producer's cancellation hook must not hold the rejection open.
    void reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
