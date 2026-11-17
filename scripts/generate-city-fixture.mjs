import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { analyzePrismFixture } from "../lib/analyzer.ts";
import { mergeZhihuAnswers } from "../lib/zhihu.ts";

function readJson(path) {
  return JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
}

try {
  const current = readJson("../data/fixtures/city-choice.json");
  const evidence = "../_research/zhihu-verification/";
  const questionUrl = "https://www.zhihu.com/question/2044846229343954310";
  const answers = readJson(evidence + "city.answers-2044846229343954310.json");
  const search = readJson(evidence + "city.search-09c9d03e417a.json");
  const merged = mergeZhihuAnswers(questionUrl, answers.Data.Items, search.Data.Items);
  const selected = current.cards.map(({ id }) => {
    const answer = merged.find((row) => row.id === id);
    if (!answer) throw new Error("找不到已保存的回答 " + id);
    return answer;
  });
  const generated = await analyzePrismFixture({
    questionId: current.questionId,
    title: current.title,
    updatedAt: current.updatedAt,
    dimensionOptions: current.dimensionOptions,
  }, selected);
  const localDirectory = new URL(evidence, import.meta.url);
  mkdirSync(localDirectory, { recursive: true });
  const preview = new URL("city.ai-preview.json", localDirectory);
  writeFileSync(preview, JSON.stringify(generated, null, 2) + "\n", "utf8");
  console.log("生成成功。请先核对 " + preview.pathname + " 再更新页面案例。");
} catch (error) {
  console.error(error instanceof Error ? error.message : "生成失败");
  process.exitCode = 1;
}
