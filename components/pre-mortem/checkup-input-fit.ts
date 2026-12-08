/** Advisory entry check only. Unknown output must never block a decision. */
export type InputFit = "decision" | "advice" | "topic" | "invalid" | "unsupported" | "unknown";

export function readInputFit(value: unknown): InputFit {
  return value === "decision" || value === "advice" || value === "topic" ||
    value === "invalid" || value === "unsupported" ? value : "unknown";
}

export function inputFitCopy(kind: InputFit, isEn: boolean): string {
  if (isEn) {
    switch (kind) {
      case "advice": return "This question is better suited to Advice Filtering. You can still rehearse it here.";
      case "topic": return "What are you considering doing, or which options are you choosing between? Add a little detail, or rehearse this topic directly.";
      case "invalid": return "Please describe a decision you are considering, such as studying abroad or staying to work.";
      case "unsupported": return "This space explores decisions. Please describe an action or choice you are considering.";
      default: return "";
    }
  }
  switch (kind) {
    case "advice": return "这个问题更适合建议筛选。你也可以继续在这里推演。";
    case "topic": return "你打算做什么，或在纠结哪几个选项？可以补充一句，也可以直接推演这个主题。";
    case "invalid": return "请说一个你正在考虑的决定，例如留学还是留在国内工作。";
    case "unsupported": return "这里用来推演决定，请改成你正在考虑的行动或选择。";
    default: return "";
  }
}
