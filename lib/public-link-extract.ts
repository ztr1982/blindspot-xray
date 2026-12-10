import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

export interface ExtractedPublicLink {
  url: string;
  host: string;
  title: string;
  snippet: string;
  fetchedAt: number;
}

export class PublicLinkExtractError extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

const MAX_REDIRECTS = 3;
const FETCH_TIMEOUT_MS = 9000;
const MAX_HTML_BYTES = 5 * 1024 * 1024;
const MAX_TITLE_CHARS = 120;
const MAX_SNIPPET_CHARS = 1200;

const BLOCKED_HOSTNAME_RE = /^(?:localhost|.*\.localhost|.*\.local|.*\.internal|.*\.localdomain|ip6-localhost|ip6-loopback)$/i;
const ZHIHU_HOSTNAME_RE = /(?:^|\.)zhihu\.com$/i;
const ANTI_BOT_OR_LOGIN_RE = /wappoc_appmsgcaptcha|secitptpage|环境异常|验证后即可继续访问|请先登录|登录后查看|cf-browser-verification|Just a moment\.\.\.|Attention Required!\s*\|\s*Cloudflare/i;

function isCloudPaaSEnv(): boolean {
  return (
    process.env.DEPLOYMENT_TARGET === "cloud" ||
    ["VERCEL", "AWS_LAMBDA_FUNCTION_NAME", "K_SERVICE", "TCB_ENV", "SCF_FUNCTIONNAME",
      "RENDER", "RAILWAY_ENVIRONMENT", "WEBSITE_INSTANCE_ID", "NETLIFY", "CF_PAGES"]
      .some((key) => Boolean(process.env[key]))
  );
}

function isBenchmarkFakeIpv4(ip: string): boolean {
  const parts = ip.split(".").map((n) => Number(n));
  return parts.length === 4 && parts[0] === 198 && (parts[1] === 18 || parts[1] === 19);
}

function isPrivateOrReservedIpv4(ip: string, allowFakeIpPool = false): boolean {
  const parts = ip.split(".").map((n) => Number(n));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 192 && b === 0) return true;
  if (!allowFakeIpPool && isBenchmarkFakeIpv4(ip)) return true;
  if (a >= 224) return true;
  return false;
}

function isPrivateOrReservedIp(ipRaw: string, allowFakeIpPool = false): boolean {
  const ip = ipRaw.trim().replace(/^\[|\]$/g, "").split("%")[0].toLowerCase();
  const kind = isIP(ip);
  if (kind === 4) return isPrivateOrReservedIpv4(ip, allowFakeIpPool);
  if (kind === 6) {
    if (ip === "::" || ip === "::1") return true;
    if (ip.startsWith("::ffff:")) {
      return isPrivateOrReservedIpv4(ip.slice(7), allowFakeIpPool);
    }
    if (ip.startsWith("fc") || ip.startsWith("fd")) return true;
    if (ip.startsWith("fe8") || ip.startsWith("fe9") || ip.startsWith("fea") || ip.startsWith("feb")) return true;
    if (ip.startsWith("ff")) return true;
    return false;
  }
  return true;
}

export async function assertSafePublicUrl(
  rawUrl: string,
  options?: { skipDnsLookup?: boolean },
): Promise<URL> {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 1000) {
    throw new PublicLinkExtractError("INVALID_URL", 400, "请输入有效的 http/https 公开网页链接。");
  }
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    throw new PublicLinkExtractError("INVALID_URL", 400, "链接格式有误，请以 http:// 或 https:// 开头。");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new PublicLinkExtractError("INVALID_URL", 400, "仅支持读取 http 或 https 公开网页链接。");
  }
  if (url.username || url.password) {
    throw new PublicLinkExtractError("INVALID_URL", 400, "不支持包含账号密码的链接。");
  }
  if (
    url.port &&
    !((url.protocol === "http:" && url.port === "80") || (url.protocol === "https:" && url.port === "443"))
  ) {
    throw new PublicLinkExtractError("DISALLOWED_PORT", 400, "仅支持标准网页端口的公开链接。");
  }

  const host = url.hostname.toLowerCase();
  const bareHost = host.replace(/^\[|\]$/g, "");
  if (!bareHost || BLOCKED_HOSTNAME_RE.test(bareHost)) {
    throw new PublicLinkExtractError("DISALLOWED_HOST", 400, "不支持访问本地或内网地址。");
  }
  if (ZHIHU_HOSTNAME_RE.test(bareHost)) {
    throw new PublicLinkExtractError(
      "ZHIHU_LINK_NOT_CRAWLED",
      400,
      "知乎链接不在此抓取：若想分析知乎问题，直接把问题链接放进提问框即可走官方接口读取；若为个人参考，请直接粘贴要点文本。",
    );
  }
  if (isIP(bareHost) && isPrivateOrReservedIp(bareHost)) {
    throw new PublicLinkExtractError("DISALLOWED_IP", 400, "不支持访问局域网或保留 IP 地址。");
  }

  if (!options?.skipDnsLookup && !isIP(bareHost)) {
    let records: Array<{ address: string }>;
    try {
      records = await lookup(bareHost, { all: true });
    } catch {
      throw new PublicLinkExtractError("DNS_FAILED", 422, "无法解析该链接域名，请检查网址或改贴关键段落文本。");
    }
    // 本地非云环境开启代理 TUN Fake-IP（198.18.0.0/15）时允许已验证公网域名经 DNS 解析落在该网段，
    // 但直接输 IP 字面量与私有/回环/元数据 IP 及云上运行环境一律拦截。
    const allowDnsFakeIp = !isCloudPaaSEnv();
    if (!records || records.length === 0 || records.some((r) => isPrivateOrReservedIp(r.address, allowDnsFakeIp))) {
      throw new PublicLinkExtractError("DISALLOWED_IP", 400, "该链接指向非公网地址，已按安全策略拦截。");
    }
  }

  return url;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/(?:&nbsp;|&#160;)/gi, " ")
    .replace(/(?:&quot;|&#34;)/gi, '"')
    .replace(/(?:&#39;|&apos;)/gi, "'")
    .replace(/(?:&ldquo;|&rdquo;)/gi, '"')
    .replace(/(?:&lsquo;|&rsquo;)/gi, "'")
    .replace(/&hellip;/gi, "…")
    .replace(/&mdash;/gi, "——")
    .replace(/&ndash;/gi, "–")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&amp;/gi, "&")
    .replace(/&#(\d+);/g, (_, num: string) => {
      const code = Number(num);
      return Number.isInteger(code) && code >= 32 && code <= 0x10ffff ? String.fromCodePoint(code) : " ";
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => {
      const code = Number.parseInt(hex, 16);
      return Number.isInteger(code) && code >= 32 && code <= 0x10ffff ? String.fromCodePoint(code) : " ";
    });
}

function stripTagsToText(raw: string): string {
  return decodeHtmlEntities(
    raw
      .replace(/<!--[\s\S]*?-->/g, " ")
      .replace(/<(script|style|noscript|svg|template)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(?:p|div|section|article|tr|li|h[1-6]|blockquote)>/gi, "\n")
      .replace(/<\/(?:td|th)>/gi, " | ")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/[ \t\f\v]+/g, " ")
    .replace(/\s*\n\s*/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function extractMetaContent(html: string, attrName: string, attrValue: string): string {
  const escaped = attrValue.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const patterns = [
    new RegExp(`<meta[^>]+${attrName}\\s*=\\s*["']${escaped}["'][^>]+content\\s*=\\s*["']([^"']+)["']`, "i"),
    new RegExp(`<meta[^>]+content\\s*=\\s*["']([^"']+)["'][^>]+${attrName}\\s*=\\s*["']${escaped}["']`, "i"),
  ];
  for (const re of patterns) {
    const m = re.exec(html);
    if (m?.[1]) return decodeHtmlEntities(m[1]).replace(/\s+/g, " ").trim();
  }
  return "";
}

function extractBalancedTagBlock(html: string, startTagRe: RegExp): string {
  const m = startTagRe.exec(html);
  if (!m) return "";
  const openIdx = m.index;
  const tagNameMatch = /^<([a-z0-9]+)/i.exec(m[0]);
  const tagName = tagNameMatch ? tagNameMatch[1].toLowerCase() : "div";
  const openTagEnd = openIdx + m[0].length;
  const tokenRe = new RegExp(`<(/?)${tagName}\\b[^>]*>`, "gi");
  tokenRe.lastIndex = openTagEnd;
  let depth = 1;
  let token: RegExpExecArray | null;
  while ((token = tokenRe.exec(html)) !== null) {
    if (token[1] === "/") depth -= 1;
    else if (!token[0].endsWith("/>")) depth += 1;
    if (depth === 0) {
      return html.slice(openTagEnd, token.index);
    }
  }
  return html.slice(openTagEnd, Math.min(html.length, openTagEnd + 160000));
}

export function extractDigestFromHtml(html: string, finalUrl: URL): ExtractedPublicLink {
  const headSlice = html.slice(0, Math.min(html.length, 240000));
  const ogTitle = extractMetaContent(headSlice, "property", "og:title");
  const titleTagMatch = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(headSlice);
  const titleTag = titleTagMatch ? decodeHtmlEntities(titleTagMatch[1]).replace(/\s+/g, " ").trim() : "";
  const ogDesc =
    extractMetaContent(headSlice, "property", "og:description") ||
    extractMetaContent(headSlice, "name", "description");

  const rawTitle = (ogTitle || titleTag || finalUrl.hostname).slice(0, MAX_TITLE_CHARS).trim();

  // Check whether page looks like an anti-bot or login gate before accepting short content
  const headText = stripTagsToText(headSlice);
  if (ANTI_BOT_OR_LOGIN_RE.test(headSlice) && !html.includes('id="js_content"')) {
    throw new PublicLinkExtractError(
      "LINK_GATED",
      422,
      "该网页触发了安全验证或需要登录才能查看，已按合规原则停止读取，请手动复制关键段落到补充说明中。",
    );
  }

  let bodyChunk =
    extractBalancedTagBlock(html, /<div\b[^>]*id=["']js_content["'][^>]*>/i) ||
    extractBalancedTagBlock(html, /<article\b[^>]*>/i) ||
    extractBalancedTagBlock(html, /<main\b[^>]*>/i);

  if (!bodyChunk) {
    const bodyMatch = /<body\b[^>]*>([\s\S]*?)<\/body>/i.exec(html);
    bodyChunk = bodyMatch ? bodyMatch[1] : html;
  }

  let cleanedText = stripTagsToText(bodyChunk);
  if (cleanedText.length < 40 && ogDesc.length >= 20) {
    cleanedText = ogDesc;
  }
  if (!cleanedText && ANTI_BOT_OR_LOGIN_RE.test(headText)) {
    throw new PublicLinkExtractError(
      "LINK_GATED",
      422,
      "该网页触发了安全验证或需要登录，无法直接提取正文，请手动复制关键段落粘贴。",
    );
  }

  const singleLineBody = cleanedText.replace(/\n+/g, " ").replace(/\s+/g, " ").trim();
  const snippet = (singleLineBody || ogDesc || rawTitle).slice(0, MAX_SNIPPET_CHARS).trim();
  if (snippet.length < 12) {
    throw new PublicLinkExtractError(
      "EMPTY_LINK_CONTENT",
      422,
      "未能从该链接提取到足够的正文摘要（可能依赖客户端渲染或受限），请直接复制要点粘贴到文本框。",
    );
  }

  return {
    url: finalUrl.href,
    host: finalUrl.hostname.toLowerCase(),
    title: rawTitle || finalUrl.hostname,
    snippet,
    fetchedAt: Date.now(),
  };
}

async function readBoundedResponseText(response: Response, maxBytes: number): Promise<string> {
  if (!response.body) {
    return (await response.text()).slice(0, maxBytes);
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (!value) continue;
      if (total + value.byteLength > maxBytes) {
        const remain = maxBytes - total;
        if (remain > 0) chunks.push(value.subarray(0, remain));
        try {
          await reader.cancel();
        } catch {
          // ignore
        }
        break;
      }
      chunks.push(value);
      total += value.byteLength;
    }
  } finally {
    reader.releaseLock();
  }
  const combined = new Uint8Array(chunks.reduce((acc, c) => acc + c.byteLength, 0));
  let offset = 0;
  for (const c of chunks) {
    combined.set(c, offset);
    offset += c.byteLength;
  }
  return new TextDecoder("utf-8", { fatal: false }).decode(combined);
}

export interface ExtractLinkDeps {
  fetcher?: typeof fetch;
  skipDnsLookup?: boolean;
}

export async function extractPublicLinkDigest(
  rawUrl: string,
  deps?: ExtractLinkDeps,
): Promise<ExtractedPublicLink> {
  const fetcher = deps?.fetcher ?? fetch;
  let currentUrl = await assertSafePublicUrl(rawUrl, { skipDnsLookup: deps?.skipDnsLookup });

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    let response: Response;
    try {
      response = await fetcher(currentUrl.href, {
        method: "GET",
        redirect: "manual",
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
          Accept: "text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.8",
          "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
        },
      });
    } catch {
      throw new PublicLinkExtractError(
        "LINK_FETCH_FAILED",
        502,
        "读取该链接超时或连接失败，请确认链接可公开访问，或直接粘贴关键段落文本。",
      );
    }

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location || hop >= MAX_REDIRECTS) {
        throw new PublicLinkExtractError("TOO_MANY_REDIRECTS", 422, "该链接重定向过多或地址无效，请改贴最终网页链接或手动粘贴要点。");
      }
      const nextTarget = new URL(location, currentUrl).href;
      currentUrl = await assertSafePublicUrl(nextTarget, { skipDnsLookup: deps?.skipDnsLookup });
      continue;
    }

    if (response.status === 401 || response.status === 403) {
      throw new PublicLinkExtractError(
        "LINK_GATED",
        422,
        "该链接需要登录或无访问权限（已停止读取），请复制重点文字直接粘贴到补充文本框。",
      );
    }
    if (!response.ok) {
      throw new PublicLinkExtractError(
        "LINK_HTTP_ERROR",
        422,
        `读取该页面返回状态 ${response.status}，建议直接复制重点文字粘贴到补充说明。`,
      );
    }

    const contentType = (response.headers.get("content-type") || "").toLowerCase();
    if (contentType && !contentType.includes("text/html") && !contentType.includes("text/plain") && !contentType.includes("application/xhtml+xml")) {
      throw new PublicLinkExtractError(
        "UNSUPPORTED_CONTENT_TYPE",
        422,
        "暂仅支持公开网页文章，不支持图片、压缩包或二进制文件，请直接粘贴关键文字。",
      );
    }

    const rawText = await readBoundedResponseText(response, MAX_HTML_BYTES);
    if (!contentType.includes("html") && contentType.includes("text/plain")) {
      const snippet = rawText.replace(/\s+/g, " ").trim().slice(0, MAX_SNIPPET_CHARS);
      if (snippet.length < 12) {
        throw new PublicLinkExtractError("EMPTY_LINK_CONTENT", 422, "该文本链接内容过少，请手动粘贴核心信息。");
      }
      return {
        url: currentUrl.href,
        host: currentUrl.hostname.toLowerCase(),
        title: currentUrl.hostname,
        snippet,
        fetchedAt: Date.now(),
      };
    }

    return extractDigestFromHtml(rawText, currentUrl);
  }

  throw new PublicLinkExtractError("LINK_FETCH_FAILED", 502, "未能完成该链接读取，请改为直接粘贴文本要点。");
}
