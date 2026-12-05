import type { XRayAnswerNode, XRaySandboxData, XRaySlider } from "./xray-types";

/** The complete definition, including order, must match before restoring indices. */
export function conditionSchemaKey(sliders: readonly XRaySlider[]): string {
  return JSON.stringify(sliders.map(s => [s.id, s.kind ?? "range", s.label, s.levels]));
}

export function answerSourceKey(node: Pick<XRayAnswerNode, "url" | "id" | "sourceAnswerId">): string {
  try {
    const url = new URL(node.url);
    const answer = url.pathname.match(/\/answer\/(\d+)/);
    if (answer) return "answer:" + answer[1];
    if (url.hostname === "zhuanlan.zhihu.com") return "article:" + url.pathname;
    return url.origin + url.pathname;
  } catch { return node.sourceAnswerId || node.id; }
}

export function independentSourceCount(nodes: readonly XRayAnswerNode[]): number {
  return new Set(nodes.map(answerSourceKey)).size;
}

/** Cache identity covers the submitted evidence payload, never just query id. */
export function factBenchDataKey(data: XRaySandboxData): string {
  const content = JSON.stringify([data.title, data.nodes.map(n => [
    n.id, n.url, n.shortClaim, n.keyPoints, n.summary, n.authorName, n.voteupCount, n.editTime,
  ])]);
  // Two independent 32-bit accumulators keep localStorage keys compact.
  let a = 2166136261, b = 5381;
  for (let i = 0; i < content.length; i++) {
    a = Math.imul(a ^ content.charCodeAt(i), 16777619);
    b = Math.imul(b, 33) ^ content.charCodeAt(i);
  }
  return `v4:${data.id}:${(a >>> 0).toString(16)}:${(b >>> 0).toString(16)}`;
}

export function conditionCoverage(nodes: readonly XRayAnswerNode[], sliderId: string) {
  const covered = new Map<string, boolean>();
  for (const node of nodes) {
    const key = answerSourceKey(node);
    covered.set(key, covered.get(key) === true || node.requirements.some(r => r.sliderId === sliderId));
  }
  return { totalCount: covered.size, missingCount: [...covered.values()].filter(v => !v).length };
}
