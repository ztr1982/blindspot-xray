"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocale } from "@/components/i18n";
import { AppSidebarShell } from "./AppSidebarShell";
import { DecisionQuestionDialog } from "./DecisionQuestionDialog";
import { XRayLiveLoading } from "./XRayLiveLoading";
import { readXRayStream, recoverXRayRun, XRayStreamError } from "@/lib/xray-stream";
import {
  findArchiveByTarget,
  makeLiveArchiveId,
  normalizeArchiveQuery,
} from "./xray-archive-store";
import { readSupplementPayloadForQuestion } from "./local-memory-store";
import { matchPresetSandboxRoute } from "./xray-flagship-mock";
import { ExplorationPanel } from "./ExplorationPanel";
import { XRaySandbox } from "./XRaySandbox";
import type { XRayLoadPhase, XRayPreviewNode, XRayQuestionPreparation, XRaySandboxData, XRaySourcePreview, XRayStanceOption, XRayStreamEvent } from "./xray-types";

type SuggestedQuestion = Extract<XRayQuestionPreparation, { kind: "suggestion" }>;

type LiveLoadError =
  | { kind: "custom"; message: string }
  | {
      kind:
        | "analyze_failed"
        | "suggestion_incomplete"
        | "analysis_incomplete"
        | "timeout"
        | "network";
    };

function formatLiveError(err: LiveLoadError | null, isEn: boolean): string {
  if (!err) return "";
  if (err.kind === "custom") return err.message;
  switch (err.kind) {
    case "analyze_failed":
      return isEn
        ? "Unable to analyze this question right now. Please try again."
        : "暂时无法整理这个问题，请重试。";
    case "suggestion_incomplete":
      return isEn
        ? "The suggested rewrite was incomplete. Please try again."
        : "返回的问题建议不完整，请重新分析。";
    case "analysis_incomplete":
      return isEn
        ? "The returned analysis was incomplete. Please try again."
        : "返回的分析内容不完整，请重试。";
    case "timeout":
      return isEn
        ? "Analysis timed out. Please try again."
        : "等待分析超时，请稍后重试。";
    case "network":
      return isEn
        ? "Unable to connect right now. Please try again."
        : "暂时无法连接，请稍后重试。";
  }
}

export function LiveXRaySandbox({
  query,
  fresh = false,
}: {
  query: string;
  fresh?: boolean;
}) {
  const router = useRouter();
  const { locale } = useLocale();
  const isEn = locale === "en";
  const localeRef = useRef(locale);
  localeRef.current = locale;

  const normalizedQuery = normalizeArchiveQuery(query);
  const archiveId = normalizedQuery ? makeLiveArchiveId(normalizedQuery) : undefined;

  const [data, setData] = useState<XRaySandboxData | null>(null);
  const [restoredFromCache, setRestoredFromCache] = useState(false);
  const [preparation, setPreparation] = useState<SuggestedQuestion | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selecting, startTransition] = useTransition();
  const [errorState, setErrorState] = useState<LiveLoadError | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [phase, setPhase] = useState<XRayLoadPhase>("preparing");
  const [sources, setSources] = useState<XRaySourcePreview[]>([]);
  const [liveStances, setLiveStances] = useState<XRayStanceOption[]>([]);
  const [livePreviews, setLivePreviews] = useState<XRayPreviewNode[]>([]);
  const [progressTitle, setProgressTitle] = useState("");
  const [analyzedSupplementSignature, setAnalyzedSupplementSignature] = useState<string>("");
  const closeDialog = useCallback(() => setDialogOpen(false), []);

  const handleReanalyzeLive = useCallback(() => {
    setRestoredFromCache(false);
    setAttempt((value) => value + 1);
  }, []);

  useEffect(() => {
    // 非 fresh=1 强制重搜时，命中预置真题直接对齐跳去预置路由，确保任意入口同题 100% 一致
    if (!fresh && attempt === 0) {
      const presetRoute = matchPresetSandboxRoute(query);
      if (presetRoute) {
        const params = new URLSearchParams(typeof window !== "undefined" ? window.location.search : "");
        const from = params.get("from");
        const ctx = params.get("ctx");
        const forward =
          from === "rehearsal" && ctx
            ? `?from=rehearsal&ctx=${encodeURIComponent(ctx)}`
            : "";
        router.replace(`${presetRoute}${forward}`);
        return;
      }
    }

    const currentSupplement = readSupplementPayloadForQuestion({
      id: archiveId,
      query: normalizedQuery || query,
      decision: query,
    });

    // 首次进入且非 fresh=1（attempt === 0）优先命中本地 cachedData 实现 0 秒秒开，但若「个人信息补充」已发生变化则重新对齐
    if (!fresh && attempt === 0 && normalizedQuery) {
      const archived = findArchiveByTarget({ query: normalizedQuery });
      const cached = archived?.cachedData;
      const cacheMatchesSupplement =
        (archived?.cachedSupplementSignature ?? "") === currentSupplement.signature;
      if (
        cacheMatchesSupplement &&
        cached &&
        Array.isArray(cached.nodes) &&
        cached.nodes.length > 0 &&
        Array.isArray(cached.sliders) &&
        cached.sliders.length > 0
      ) {
        setAnalyzedSupplementSignature(currentSupplement.signature);
        setData(cached);
        setRestoredFromCache(true);
        setPreparation(null);
        setDialogOpen(false);
        setErrorState(null);
        setElapsed(0);
        return;
      }
    }

    const controller = new AbortController();
    const deadline = window.setTimeout(() => controller.abort(), 175000);
    const timer = window.setInterval(() => setElapsed((seconds) => seconds + 1), 1000);
    setData(null);
    setRestoredFromCache(false);
    setPreparation(null);
    setDialogOpen(false);
    setErrorState(null);
    setElapsed(0);
    setPhase("preparing");
    setSources([]);
    setLiveStances([]);
    setLivePreviews([]);
    setProgressTitle("");
    let active = true;
    const requestLocale = localeRef.current;

    async function load() {
      const runId = globalThis.crypto?.randomUUID?.();
      function receive(event: XRayStreamEvent) {
        if (!active) return;
        if (event.type === "stage") setPhase(event.phase);
        else if (event.type === "sources") { setSources(event.sources); setProgressTitle(event.title); }
        else if (event.type === "stances") { setLiveStances(event.stances); setLivePreviews([]); }
        else if (event.type === "node") {
          setLivePreviews((prev) => (prev.some((item) => item.id === event.node.id) ? prev : [...prev, event.node]));
        }
        else if (event.type === "done") { setRestoredFromCache(false); setData(event.data); }
        else if (event.type === "suggestion") { setPreparation(event.preparation); setDialogOpen(true); }
        else if (event.type === "error") setErrorState({kind:"custom",message:event.message});
      }
      try {
        const requestBody: Record<string, unknown> = {
          query,
          locale: requestLocale,
          runId,
          ...((fresh || attempt > 0) ? { fresh: true } : {}),
          ...(currentSupplement.noteText ? { personalSupplement: currentSupplement.noteText } : {}),
          ...(currentSupplement.links.length > 0
            ? {
                externalLinks: currentSupplement.links.map((l) => ({
                  url: l.url,
                  host: l.host,
                  title: l.title,
                  snippet: l.snippet,
                })),
              }
            : {}),
        };
        const response = await fetch("/api/xray/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
          body: JSON.stringify(requestBody),
          signal: controller.signal,
        });
        setAnalyzedSupplementSignature(currentSupplement.signature);
        if (response.ok && response.headers.get("content-type")?.startsWith("text/event-stream") && response.body) {
          await readXRayStream(response.body, receive);
          return;
        }
        if ([433, 502, 503, 504, 520, 521, 522, 523, 524, 554].includes(response.status) &&
          !response.headers.get("content-type")?.includes("application/json")) {
          throw new XRayStreamError("INCOMPLETE_STREAM", "The gateway interrupted the analysis response");
        }
        const result = await response.json();
        if (!response.ok) {
          if (active) {
            setErrorState(
              typeof result.message === "string" && result.message.trim()
                ? { kind: "custom", message: result.message }
                : { kind: "analyze_failed" },
            );
          }
          return;
        }
        if (result.preparation?.kind === "suggestion") {
          const suggested = result.preparation;
          if (
            typeof suggested.query !== "string" ||
            typeof suggested.reason !== "string" ||
            typeof suggested.question !== "string" ||
            !suggested.question.trim()
          ) {
            if (active) {
              setErrorState({ kind: "suggestion_incomplete" });
            }
            return;
          }
          if (active) {
            setPreparation(suggested);
            setDialogOpen(true);
          }
          return;
        }
        if (!result.data || !Array.isArray(result.data.nodes) || !Array.isArray(result.data.sliders)) {
          if (active) {
            setErrorState({ kind: "analysis_incomplete" });
          }
          return;
        }
        if (active) {
          setRestoredFromCache(false);
          setData(result.data);
        }
      } catch (failure) {
        if (runId && active && !controller.signal.aborted &&
          (failure instanceof TypeError || (failure instanceof XRayStreamError && failure.code === "INCOMPLETE_STREAM"))) {
          const recovered = await recoverXRayRun(runId, controller.signal).catch(() => null);
          if (recovered) {
            receive(recovered);
            return;
          }
        }
        if (process.env.NODE_ENV === "development") {
          const reasonCode = controller.signal.aborted
            ? "timeout"
            : failure instanceof XRayStreamError
              ? failure.code
              : "network";
          console.warn(
            "[LiveXRaySandbox]",
            reasonCode,
            failure instanceof Error ? failure.message : "",
          );
        }
        if (active) {
          if (controller.signal.aborted) {
            setErrorState({ kind: "timeout" });
          } else if (failure instanceof XRayStreamError) {
            setErrorState({ kind: "analysis_incomplete" });
          } else {
            setErrorState({ kind: "network" });
          }
        }
      } finally {
        window.clearTimeout(deadline);
        window.clearInterval(timer);
      }
    }
    let microCancelled = false;
    Promise.resolve().then(() => {
      if (!microCancelled) void load();
    });
    return () => {
      microCancelled = true;
      active = false;
      controller.abort();
      window.clearTimeout(deadline);
      window.clearInterval(timer);
    };
  }, [query, normalizedQuery, fresh, attempt, router]);

  const error = formatLiveError(errorState, isEn);

  function selectQuestion(question: string) {
    if (selecting) return;
    const params = new URLSearchParams(window.location.search);
    const next = new URLSearchParams({ q: question });
    if (params.get("from") === "rehearsal" && params.get("ctx")) {
      next.set("from", "rehearsal");
      next.set("ctx", params.get("ctx")!);
    }
    if (params.get("fresh") === "1") next.set("fresh", "1");
    startTransition(() => router.push("/xray/search?" + next.toString()));
  }

  if (data?.exploration) return (
    <AppSidebarShell activeNav="home" activeTopicTitle={data.title}>
      <ExplorationPanel question={data.title} exploration={data.exploration} sources={data.availableSources} reason={data.explorationReason} onRetry={handleReanalyzeLive} />
    </AppSidebarShell>
  );

  if (data) {
    return (
      <XRaySandbox
        key={`${data.id}:${attempt}`}
        data={data}
        archiveQuery={query}
        restoredFromCache={restoredFromCache}
        analyzedSupplementSignature={analyzedSupplementSignature}
        onReanalyzeLive={handleReanalyzeLive}
      />
    );
  }

  return (
    <AppSidebarShell
      activeNav="home"
      activeArchiveId={archiveId}
      activeTopicTitle={progressTitle || query}
      activeTopicId={archiveId}
    >
      {!preparation ? <XRayLiveLoading originalQuery={query} query={progressTitle || query} phase={phase} elapsed={elapsed}
        sources={sources} stances={liveStances} previews={livePreviews} isEn={isEn} error={error || undefined} onRetry={() => setAttempt(value => value + 1)} /> : <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-5 py-16 sm:px-8">
        <p className="text-xs font-semibold text-[#0066FF]">
          {isEn ? "Your question" : "你的问题"}
        </p>
        <h1 className="mt-3 break-words text-2xl font-extrabold leading-snug text-[#1A1917]">
          {query || (isEn ? "Enter a question to explore" : "请输入想了解的问题")}
        </h1>
        {preparation && (
          <div className="mt-6 rounded-2xl border border-[#0066FF]/20 bg-[#EBF3FF]/70 p-5">
            <p className="text-sm leading-7 text-[#57534E]">
              {isEn
                ? "We reframed this into an action-oriented question so concrete approaches can be compared side by side. Confirm to generate the quadrant map and condition table."
                : "我们把这个问题整理成一个更便于比较具体做法的行动问题，确认后生成沙盘图和条件对照表。"}
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => setDialogOpen(true)}
                className="rounded-xl bg-[#0066FF] px-4 py-2 text-sm font-semibold text-white"
              >
                {isEn ? "Review suggested question" : "查看建议问题"}
              </button>
              <Link
                href={`/?q=${encodeURIComponent(query)}`}
                className="rounded-xl border border-[#DFDDD3] bg-white px-4 py-2 text-sm font-semibold text-[#57534E]"
              >
                {isEn ? "Edit original question" : "修改原问题"}
              </Link>
            </div>
          </div>
        )}
      </main>}
      {preparation && dialogOpen && (
        <DecisionQuestionDialog
          query={preparation.query}
          reason={preparation.reason}
          question={preparation.question}
          pending={selecting}
          onConfirm={() => selectQuestion(preparation.question)}
          onClose={closeDialog}
        />
      )}
    </AppSidebarShell>
  );
}
