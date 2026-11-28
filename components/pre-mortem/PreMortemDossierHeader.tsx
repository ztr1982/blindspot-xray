"use client";

import React from "react";

export interface PreMortemDossierHeaderProps {
  code: string;
  decision: string;
  timeLabels: string[];
  citationCount: number;
  isEn: boolean;
}

/**
 * 实验档案视觉头：纯 SVG/CSS，无位图，天然跟随亮/暗主题。
 */
export function PreMortemDossierHeader({
  code,
  decision,
  timeLabels,
  citationCount,
  isEn,
}: PreMortemDossierHeaderProps) {
  return (
    <header className="pm-header">
      <div className="pm-header-row">
        <span className="pm-code" title={isEn ? "Archive code" : "实验档案编号"}>
          <svg
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M9 3h6v5l3.5 8A4 4 0 0 1 15 21H9a4 4 0 0 1-3.5-5L9 8z" />
            <line x1="8" y1="13" x2="16" y2="13" />
          </svg>
          {code}
        </span>

        <span className="pm-header-meta">
          <span>
            {isEn ? "Subject: " : "验尸对象："}
            <b>{decision}</b>
          </span>
          <span>
            {isEn ? "Time scale: " : "时间刻度："}
            <b>
              {timeLabels.length > 0
                ? timeLabels.join(isEn ? " · " : " · ")
                : isEn
                  ? "not loaded"
                  : "待载入"}
            </b>
          </span>
          <span>
            {isEn ? "Witness bench: " : "证人席："}
            <b>
              {citationCount > 0
                ? isEn
                  ? `${citationCount} Zhihu summaries`
                  : `${citationCount} 条知乎摘要`
                : isEn
                  ? "pending"
                  : "待载入"}
            </b>
          </span>
        </span>
      </div>
    </header>
  );
}
