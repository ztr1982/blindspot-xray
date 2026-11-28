"use client";

import React from "react";
import type { ResolvedMilestone } from "./pre-mortem-types";
import { formatVotes } from "./pre-mortem-evidence";

export interface PreMortemEvidenceProps {
  milestone: ResolvedMilestone;
  isEn: boolean;
}

/**
 * 红蓝证人席：左「当初让你心动的预期」/ 右「知乎真实反证」，下方一条「代价侧」。
 * 所有引文均为摘要中的连续片段（已通过 L2 校验）；元信息缺失时不渲染对应字段。
 */
export function PreMortemEvidence({ milestone, isEn }: PreMortemEvidenceProps) {
  const { evidence, costEvidence } = milestone;

  return (
    <div className="pm-duel">
      <div className="pm-side pm-side-optimism">
        <span className="pm-side-tag">
          {isEn ? "WHY IT LOOKED GOOD" : "当初让你心动的预期"}
        </span>
        <div className="pm-quote">{milestone.optimism}</div>
      </div>

      <div className="pm-side pm-side-counter">
        <span className="pm-side-tag">
          {isEn ? "ZHIHU COUNTER-EVIDENCE" : "知乎真实反证"}
        </span>
        {evidence ? (
          <>
            <div className="pm-quote">{evidence.quote}</div>
            <div className="pm-meta">
              {evidence.authorName && (
                <span>
                  <b>{evidence.authorName}</b>
                </span>
              )}
              <span>{formatVotes(evidence.voteupCount, isEn)}</span>
              <span>{isEn ? "Zhihu summary" : "知乎摘要"}</span>
              <a
                className="pm-link"
                href={evidence.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                {isEn ? "Open on Zhihu ↗" : "去知乎查看 ↗"}
              </a>
            </div>
            {evidence.commentSnippet && (
              <div className="pm-comment">
                <span aria-hidden="true">💬 </span>
                {isEn ? "Selected comment: " : "精选评论："}
                {evidence.commentSnippet}
              </div>
            )}
            {evidence.externalQuote && (
              <div className="pm-comment">
                <span aria-hidden="true">▸ </span>
                {isEn ? "External: " : "站外："}
                {evidence.externalHost}
                {evidence.externalPublishedLabel ? ` · ${evidence.externalPublishedLabel}` : ""}
                {evidence.externalUrl && (
                  <>
                    {" "}
                    <a
                      className="pm-link"
                      href={evidence.externalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {isEn ? "source ↗" : "来源 ↗"}
                    </a>
                  </>
                )}
                <div style={{ marginTop: 3 }}>{evidence.externalQuote}</div>
              </div>
            )}
          </>
        ) : (
          <p className="pm-hint">
            {isEn
              ? "The quote for this stage did not pass verbatim verification, so it is hidden rather than rewritten."
              : "本阶段的引文未通过逐字核验，已隐藏，而不是改写后展示。"}
          </p>
        )}
      </div>
    </div>
  );
}

export interface PreMortemCostSideProps {
  milestone: ResolvedMilestone;
  isEn: boolean;
}

/** 代价侧证言：取材优先低赞但有实质代价的摘要 / 精选评论 / 站外事实。 */
export function PreMortemCostSide({ milestone, isEn }: PreMortemCostSideProps) {
  const cost = milestone.costEvidence;
  const empty = cost.kind === "none";
  return (
    <div className="pm-cost" data-empty={empty ? "true" : "false"}>
      <span className="pm-cost-tag">{empty ? (isEn ? "GAP" : "缺口") : isEn ? "COST" : "代价"}</span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 700 }}>{cost.label}</div>
        {empty ? (
          <div style={{ marginTop: 2 }}>
            {cost.note ||
              (isEn
                ? "We did not find a verifiable cost-side testimony for this stage, and we will not make one up."
                : "本阶段没有找到可核验的代价侧证言，我们不编一条补上。")}
          </div>
        ) : (
          <>
            <div className="pm-quote" style={{ marginTop: 3 }}>
              {cost.quote}
            </div>
            <div className="pm-meta">
              {cost.authorName && (
                <span>
                  <b>{cost.authorName}</b>
                </span>
              )}
              {cost.voteupCount !== null && (
                <span>{formatVotes(cost.voteupCount, isEn)}</span>
              )}
              {cost.url && (
                <a
                  className="pm-link"
                  href={cost.url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {isEn ? "Open ↗" : "去知乎查看 ↗"}
                </a>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
