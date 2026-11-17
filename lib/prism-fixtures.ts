import cityChoice from "@/data/fixtures/city-choice.json";
import { getPresetList } from "@/components/prism-data";
import type { PrismResult } from "@/components/prism-constants";

export const CITY_CHOICE = cityChoice as PrismResult;

export const PRISM_CASES = getPresetList().map((preset) =>
  preset.questionId === CITY_CHOICE.questionId ? CITY_CHOICE : preset,
);
