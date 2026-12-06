function stripJsonComments(raw: string): string {
  let out = "", quoted = false, escaped = false;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (quoted) {
      out += ch;
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') quoted = false;
      continue;
    }
    if (ch === '"') { quoted = true; out += ch; continue; }
    if (ch === "/" && raw[i + 1] === "/") {
      while (i < raw.length && raw[i] !== "\n") i++;
      out += "\n";
      continue;
    }
    if (ch === "/" && raw[i + 1] === "*") {
      const end = raw.indexOf("*/", i + 2);
      if (end < 0) throw new Error("Invalid model JSON comment");
      i = end + 1;
      out += " ";
      continue;
    }
    out += ch;
  }
  return out;
}

/** Repair punctuation only outside JSON strings; never rewrite quoted evidence. */
export function repairJsonText(raw: string): string {
  const uncommented = stripJsonComments(raw);
  let out = "", quoted = false, escaped = false;
  for (let i = 0; i < uncommented.length; i++) {
    const ch = uncommented[i];
    if (quoted) {
      out += ch;
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') quoted = false;
      continue;
    }
    if (ch === '"') { quoted = true; out += ch; continue; }
    if (ch === "," && /^[\s]*[}\]]/.test(uncommented.slice(i + 1))) continue;
    out += ch;
  }
  return out;
}

/** Extract complete outer JSON values from text/fences. Truncated values are never completed. */
export function parseModelJson(raw: string, maxChars = 128000): unknown {
  if (raw.length > maxChars) throw new Error("Model response too large");
  const text = raw.replace(/^\uFEFF/, "").trim();
  const parse = (candidate: string): unknown => {
    try { return JSON.parse(candidate); } catch { return JSON.parse(repairJsonText(candidate)); }
  };
  try { return parse(text); } catch { /* explanatory text/fences may surround the JSON */ }
  let start = -1, quoted = false, escaped = false, candidates = 0;
  const stack: string[] = [];
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') quoted = false;
      continue;
    }
    if (stack.length && ch === '"') { quoted = true; continue; }
    if (ch === "{" || ch === "[") { if (!stack.length) start = i; stack.push(ch); continue; }
    if ((ch === "}" || ch === "]") && stack.length) {
      if (stack.pop() !== (ch === "}" ? "{" : "[")) { stack.length = 0; start = -1; continue; }
      if (!stack.length && start >= 0) {
        try { return parse(text.slice(start, i + 1)); } catch { if (++candidates >= 32) break; }
        start = -1;
      }
    }
  }
  throw new Error("Missing JSON or invalid model JSON");
}
