"use client";

/**
 * 事前验尸实验室 · 本地档案
 * 只存「实验编号 + 决定 + 已拆雷」这类无隐私数据；与主站 xray_archives_v1 相互独立。
 */

const STORAGE_KEY = "premortem_dossiers_v1";
const MAX_RECORDS = 20;

export interface LocalDossier {
  code: string;
  decision: string;
  presetId: string | null;
  createdAt: string;
  defusedCount: number;
  riskScore: number;
}

function pad(n: number, len: number): string {
  let s = String(n);
  while (s.length < len) s = "0" + s;
  return s;
}

/** 生成形如 PM-2026-0417 的档案编号（年内序号，按本地存储递增）。 */
export function makeDossierCode(now: Date = new Date()): string {
  const year = now.getFullYear();
  let seq = 1;
  if (typeof window !== "undefined") {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) {
        const prefix = "PM-" + year + "-";
        for (const item of parsed) {
          if (item && typeof item === "object" && typeof (item as LocalDossier).code === "string") {
            const code = (item as LocalDossier).code;
            if (code.indexOf(prefix) === 0) {
              const n = Number(code.slice(prefix.length));
              if (Number.isFinite(n) && n >= seq) seq = n + 1;
            }
          }
        }
      }
    } catch {
      seq = 1;
    }
  }
  const salt = typeof window !== "undefined" ? Math.floor(Math.random() * 9) : 0;
  return "PM-" + year + "-" + pad(seq * 10 + salt, 4);
}

export function formatDossierDate(now: Date = new Date()): string {
  return (
    now.getFullYear() +
    "-" +
    pad(now.getMonth() + 1, 2) +
    "-" +
    pad(now.getDate(), 2)
  );
}

export function readDossiers(): LocalDossier[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is LocalDossier =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof (item as LocalDossier).code === "string" &&
        typeof (item as LocalDossier).decision === "string",
    );
  } catch {
    return [];
  }
}

export function saveDossier(record: LocalDossier): void {
  if (typeof window === "undefined") return;
  try {
    const list = readDossiers().filter((item) => item.code !== record.code);
    list.unshift(record);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(0, MAX_RECORDS)));
  } catch {
    // 隐私模式或配额受限时静默失败：档案单本身仍可导出
  }
}

export function clearDossiers(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}
