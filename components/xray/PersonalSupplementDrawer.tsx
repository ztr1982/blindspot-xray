"use client";

import React, { useState } from "react";
import {
  MAX_LINKS_PER_TOPIC,
  type PersonalLinkDigest,
} from "./local-memory-store";

export interface PersonalLinkAttachmentsProps {
  links: readonly PersonalLinkDigest[];
  onChange: (nextLinks: PersonalLinkDigest[]) => void;
  isEn: boolean;
  maxLinks?: number;
  surfaceTone?: "default" | "sidebar" | "pre-mortem";
}

export function PersonalLinkAttachments({
  links,
  onChange,
  isEn,
  maxLinks = MAX_LINKS_PER_TOPIC,
  surfaceTone = "default",
}: PersonalLinkAttachmentsProps) {
  const [urlDraft, setUrlDraft] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedUrl, setExpandedUrl] = useState<string | null>(null);

  const isPm = surfaceTone === "pre-mortem";
  const isSidebar = surfaceTone === "sidebar";
  const limitReached = links.length >= maxLinks;

  async function handleExtractLink() {
    const trimmed = urlDraft.trim();
    if (!trimmed || loading || limitReached) return;
    if (!/^https?:\/\//i.test(trimmed)) {
      setError(
        isEn
          ? "Please enter a full URL starting with http:// or https://"
          : "请输入以 http:// 或 https:// 开头的完整公开链接",
      );
      return;
    }
    if (links.some((l) => l.url === trimmed)) {
      setError(isEn ? "This link is already attached." : "该链接已添加过了。");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const resp = await fetch("/api/personal-context/extract-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: trimmed }),
      });
      const json = (await resp.json().catch(() => null)) as {
        digest?: PersonalLinkDigest;
        message?: string;
      } | null;
      if (!resp.ok || !json?.digest) {
        setError(
          json?.message ||
            (isEn
              ? "Could not extract this public page. Please copy and paste key details into the text box above."
              : "未能读取该链接正文，请复制关键信息粘贴到上方文本框。"),
        );
        return;
      }
      onChange([...links, json.digest].slice(0, maxLinks));
      setUrlDraft("");
      setExpandedUrl(json.digest.url);
    } catch {
      setError(
        isEn
          ? "Network error while reading link. You can paste key text directly above."
          : "读取链接时连接失败，你也可以直接复制重点文字粘贴到上方文本框。",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <span
          className={`text-[11px] font-semibold ${
            isPm ? "text-[#334155]" : "xr-ink-2"
          }`}
        >
          {isEn
            ? `Public reference links (optional, ${links.length}/${maxLinks})`
            : isSidebar
              ? `补充链接（可选，最多 ${maxLinks} 条）`
              : `补充参考链接（可选，最多 ${maxLinks} 条公开网页 / 公众号文章）`}
        </span>
      </div>

      <div className={isSidebar ? "flex flex-col gap-1.5" : "flex items-center gap-1.5"}>
        <input
          type="url"
          value={urlDraft}
          disabled={loading || limitReached}
          onChange={(e) => {
            setUrlDraft(e.target.value);
            if (error) setError(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              e.stopPropagation();
              void handleExtractLink();
            }
          }}
          aria-label={isEn ? "Public webpage or article URL" : "补充公开网页或公众号链接"}
          placeholder={
            limitReached
              ? isEn
                ? `Limit of ${maxLinks} links reached`
                : `已达 ${maxLinks} 条上限，删除后可替换`
              : isSidebar
                ? isEn
                  ? "https://mp.weixin.qq.com/s/..."
                  : "粘贴公开网页或公众号链接"
                : isEn
                  ? "Paste a public URL (e.g. https://mp.weixin.qq.com/s/...)"
                  : "粘贴公开网页或公众号链接（如 https://mp.weixin.qq.com/s/...）"
          }
          className="xr-supplement-input min-w-0 w-full flex-1 rounded-xl border border-[#DFDDD3] bg-[#FAFAF7] px-3 py-1.5 text-xs text-[#1A1917] placeholder:text-[#8A867E] focus:border-[#0066FF] focus:outline-none disabled:opacity-55"
        />
        <button
          type="button"
          disabled={loading || limitReached || !urlDraft.trim()}
          onClick={() => void handleExtractLink()}
          className={`shrink-0 rounded-xl bg-[#0066FF]/10 px-3 py-1.5 text-[11px] font-bold text-[#0066FF] transition-colors hover:bg-[#0066FF]/20 disabled:cursor-not-allowed disabled:opacity-45 ${
            isSidebar ? "w-full text-center" : ""
          }`}
        >
          {loading
            ? isEn
              ? "Reading…"
              : "读取中…"
            : isEn
              ? "Fetch link"
              : "读取链接"}
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start justify-between gap-2 rounded-xl border border-rose-500/30 bg-rose-500/[0.06] px-2.5 py-2 text-[11px] leading-relaxed text-rose-700"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError(null)}
            aria-label={isEn ? "Dismiss error" : "关闭提示"}
            className="shrink-0 font-bold opacity-70 hover:opacity-100"
          >
            ×
          </button>
        </div>
      )}

      {links.length > 0 && (
        <div className="space-y-1.5">
          {links.map((item) => {
            const isExpanded = expandedUrl === item.url;
            return (
              <div
                key={item.url}
                className="rounded-xl border border-[#0066FF]/25 bg-[#0066FF]/[0.04] px-2.5 py-2 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded bg-[#0066FF]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#0066FF]">
                        {isEn ? "User reference" : "外部参考"} · {item.host}
                      </span>
                      <span className="xr-ink truncate font-bold text-[#1A1917]">
                        {item.title}
                      </span>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setExpandedUrl(isExpanded ? null : item.url)}
                      className="text-[10.5px] font-semibold text-[#0066FF] hover:underline"
                    >
                      {isExpanded
                        ? isEn
                          ? "Hide"
                          : "收起"
                        : isEn
                          ? "Preview"
                          : "预览摘要"}
                    </button>
                    <button
                      type="button"
                      onClick={() => onChange(links.filter((l) => l.url !== item.url))}
                      aria-label={isEn ? "Remove link" : "移除该链接"}
                      className="rounded px-1 text-xs font-bold text-[#6E6A63] hover:bg-rose-500/15 hover:text-rose-600"
                    >
                      ×
                    </button>
                  </div>
                </div>
                {isExpanded && (
                  <p className="xr-ink-2 mt-1.5 whitespace-pre-line border-t border-[#0066FF]/15 pt-1.5 text-[11px] leading-relaxed text-[#475569]">
                    {item.snippet}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export interface PersonalSupplementPanelProps {
  noteText: string;
  links: PersonalLinkDigest[];
  onChangeNote: (nextNote: string) => void;
  onChangeLinks: (nextLinks: PersonalLinkDigest[]) => void;
  onBlurNote?: () => void;
  onSaveManual?: () => void;
  saveFeedback?: "idle" | "saved";
  isEn: boolean;
  variant?: "inline" | "sidebar" | "pre-mortem" | "home";
  onOpenGlobalModal?: () => void;
  liveSyncBanner?: React.ReactNode;
}

export function PersonalSupplementPanel({
  noteText,
  links,
  onChangeNote,
  onChangeLinks,
  onBlurNote,
  onSaveManual,
  saveFeedback = "idle",
  isEn,
  variant = "inline",
  onOpenGlobalModal,
  liveSyncBanner,
}: PersonalSupplementPanelProps) {
  const isPm = variant === "pre-mortem";
  const isSidebar = variant === "sidebar";

  return (
    <div
      data-supplement-panel="true"
      data-no-skip
      className={`xr-supplement-panel space-y-2.5 rounded-2xl border shadow-sm ${
        isSidebar ? "p-2.5" : "p-3"
      } ${
        isPm
          ? "border-[#CBD5E1]/90 bg-white/95 backdrop-blur-md"
          : "border-[#DFDDD3] bg-white/95"
      }`}
    >
      <p className="xr-ink-3 text-[11px] leading-snug text-[#6E6A63]">
        {isEn
          ? "Saved locally for this question. Link digests stay separate from public Zhihu sources."
          : "只存本机、按此问题保存；读取的网页摘要会与「知乎公开摘要」严格分区供站内 AI 参考。"}
      </p>

      <textarea
        value={noteText}
        onChange={(e) => onChangeNote(e.target.value.slice(0, 1000))}
        onBlur={onBlurNote}
        rows={isSidebar ? 3 : 2}
        maxLength={1000}
        aria-label={isEn ? "Personal context supplement" : "个人信息补充文本"}
        placeholder={
          isEn
            ? "Add your situation, constraints, or goals..."
            : "写下你的个人情况、现实约束或最在意的顾虑（如专业基础、保研/就业倾向等）…"
        }
        className="xr-supplement-input w-full resize-y rounded-xl border border-[#DFDDD3] bg-[#FAFAF7] px-3 py-2 text-xs leading-relaxed text-[#1A1917] placeholder:text-[#8A867E] focus:border-[#0066FF] focus:outline-none"
      />

      <PersonalLinkAttachments
        links={links}
        onChange={onChangeLinks}
        isEn={isEn}
        surfaceTone={isPm ? "pre-mortem" : isSidebar ? "sidebar" : "default"}
      />

      {liveSyncBanner}

      {(onSaveManual || onOpenGlobalModal) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E8E6DF]/80 pt-2">
          <div className="flex items-center gap-2">
            {onSaveManual && (
              <button
                type="button"
                onClick={onSaveManual}
                className="rounded-full bg-[#0066FF] px-3 py-1 text-[11px] font-bold text-white transition-colors hover:bg-[#0052CC]"
              >
                {saveFeedback === "saved"
                  ? isEn
                    ? "Saved ✓"
                    : "已保存到本机 ✓"
                  : isEn
                    ? "Save supplement"
                    : "保存补充"}
              </button>
            )}
            {!onSaveManual && saveFeedback === "saved" && (
              <span className="text-[11px] font-semibold text-emerald-600">
                {isEn ? "Saved locally ✓" : "已保存本机 ✓"}
              </span>
            )}
          </div>

          {onOpenGlobalModal && (
            <button
              type="button"
              onClick={onOpenGlobalModal}
              className="text-[11px] font-semibold text-[#0066FF] hover:underline"
            >
              {isEn ? "Manage all supplements ↗" : "打开「个人信息补充」弹窗管理 ↗"}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export interface PersonalSupplementDrawerProps {
  noteText: string;
  links: PersonalLinkDigest[];
  onChangeNote: (nextNote: string) => void;
  onChangeLinks: (nextLinks: PersonalLinkDigest[]) => void;
  onBlurNote?: () => void;
  onSaveManual?: () => void;
  saveFeedback?: "idle" | "saved";
  isEn: boolean;
  variant?: "inline" | "sidebar" | "pre-mortem" | "home";
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (nextOpen: boolean) => void;
  onOpenGlobalModal?: () => void;
  liveSyncBanner?: React.ReactNode;
  helperCaption?: string;
  tourAttrName?: "data-tour" | "data-journey-tour";
  tourAttrValue?: string;
  className?: string;
}

export function PersonalSupplementDrawer({
  noteText,
  links,
  onChangeNote,
  onChangeLinks,
  onBlurNote,
  onSaveManual,
  saveFeedback = "idle",
  isEn,
  variant = "inline",
  defaultOpen = false,
  open: controlledOpen,
  onOpenChange,
  onOpenGlobalModal,
  liveSyncBanner,
  helperCaption,
  tourAttrName,
  tourAttrValue,
  className = "mt-2 text-left",
}: PersonalSupplementDrawerProps) {
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const open = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const setOpen = (next: boolean) => {
    if (onOpenChange) onOpenChange(next);
    if (controlledOpen === undefined) setInternalOpen(next);
  };

  const hasContent = noteText.trim().length > 0 || links.length > 0;
  const isPm = variant === "pre-mortem";
  const isSidebar = variant === "sidebar";

  const summaryBits: string[] = [];
  if (noteText.trim().length > 0) {
    summaryBits.push(isEn ? `${noteText.trim().length} chars` : `${noteText.trim().length} 字说明`);
  }
  if (links.length > 0) {
    summaryBits.push(isEn ? `${links.length} link(s)` : `${links.length} 条链接`);
  }

  const tourProps: Record<string, string> =
    tourAttrName && tourAttrValue ? { [tourAttrName]: tourAttrValue } : {};

  return (
    <div className={className} data-no-skip>
      <div className="flex flex-wrap items-center gap-2" {...tourProps}>
        <button
          type="button"
          data-supplement-toggle="true"
          aria-expanded={open}
          onClick={(e) => {
            e.stopPropagation();
            setOpen(!open);
          }}
          className={`inline-flex max-w-full items-center gap-1.5 rounded-full border px-3 py-1 text-[11.5px] font-semibold transition-colors ${
            isSidebar ? "w-full justify-between" : ""
          } ${
            hasContent
              ? "border-[#0066FF]/45 bg-[#0066FF]/10 text-[#0066FF] hover:bg-[#0066FF]/15"
              : isPm
                ? "border-[#CBD5E1]/80 bg-white/85 text-[#334155] backdrop-blur-sm hover:border-[#0066FF]/50 hover:text-[#0066FF]"
                : "xr-ctrl-btn border-[#DFDDD3] bg-white/90 text-[#57534E] hover:border-[#0066FF]/50 hover:text-[#0066FF]"
          }`}
        >
          <span className="flex min-w-0 items-center gap-1.5">
            <span aria-hidden="true">{hasContent ? "✓" : "+"}</span>
            <span className="truncate">
              {hasContent
                ? isEn
                  ? `Personal supplement (${summaryBits.join(", ")})`
                  : `已附个人信息补充（${summaryBits.join(" · ")}）`
                : isEn
                  ? "Add personal info or links (optional)"
                  : "补充个人信息或相关链接（可选）"}
            </span>
          </span>
          <span aria-hidden="true" className="shrink-0 text-[10px] opacity-75">
            {open ? "▴" : "▾"}
          </span>
        </button>

        {!open && onOpenGlobalModal && isSidebar && (
          <button
            type="button"
            onClick={onOpenGlobalModal}
            className="xr-ink-3 text-[10.5px] font-medium hover:text-[#0066FF] hover:underline"
          >
            {isEn ? "All questions ↗" : "去总览弹窗管理 ↗"}
          </button>
        )}
      </div>

      {helperCaption && !open && (
        <p className="xr-ink-3 mt-1 text-[10.5px] leading-snug opacity-85">
          {helperCaption}
        </p>
      )}

      {open && (
        <div className="mt-2">
          <PersonalSupplementPanel
            noteText={noteText}
            links={links}
            onChangeNote={onChangeNote}
            onChangeLinks={onChangeLinks}
            onBlurNote={onBlurNote}
            onSaveManual={onSaveManual}
            saveFeedback={saveFeedback}
            isEn={isEn}
            variant={variant}
            onOpenGlobalModal={onOpenGlobalModal}
            liveSyncBanner={liveSyncBanner}
          />
        </div>
      )}
    </div>
  );
}
