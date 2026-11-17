import cityChoice from "@/data/fixtures/city-choice.json";
import { PRESET_LIST } from "@/components/prism-constants";
import type { PrismResult } from "@/components/prism-constants";

export const CITY_CHOICE = cityChoice as PrismResult;

export const PRISM_CASES = PRESET_LIST.map((preset) =>
  preset.questionId === CITY_CHOICE.questionId ? CITY_CHOICE : preset,
);
