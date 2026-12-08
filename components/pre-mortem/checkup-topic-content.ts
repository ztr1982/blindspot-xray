import { CLOSER_KEYS, type LocalizedPackDefinition, type LocalizedText } from "./checkup-schema";

type Text = readonly [string, string];
type Choices = readonly [Text, Text, Text];
const t = ([zh, en]: Text): LocalizedText => ({ zh, en });

/** Every summary describes the selected answer, including uncertainty, rather than guessed facts. */
function defineTopic(id: string, name: Text, family: "resource" | "general", axes: readonly [string, string],
  prompts: readonly [Text, Text], labels: readonly [Choices, Choices], summaries: readonly [Choices, Choices],
): LocalizedPackDefinition {
  const polarities = ["low", "mid", "high"] as const;
  const closers: Record<string, LocalizedText> = {};
  CLOSER_KEYS.forEach((key, index) => {
    const a = summaries[0][Math.floor(index / 3)], b = summaries[1][index % 3];
    closers[key] = { zh: `${a[0]}，${b[0]}；接下来沿不同路线核对具体条件。`, en: `${a[1]}; ${b[1]}. Follow the possible paths from here.` };
  });
  return {
    family,
    questions: prompts.map((prompt, qi) => ({
      axis: axes[qi], prompt: t(prompt),
      options: labels[qi].map((label, oi) => ({
        id: `${id}-q${qi + 1}-${polarities[oi]}`, label: t(label), polarity: polarities[oi],
        echo: qi === 1 && oi === 0 ? { zh: `或许还想核对，${name[0]}的准备到哪一步了？`, en: `What remains unchecked about ${name[1]}?` } : null,
      })),
    })),
    voices: { thought: { zh: `或许还想弄清，${name[0]}需要哪些现实条件。`, en: `What practical conditions would ${name[1]} need?` } },
    closers,
    closerGeneric: { zh: `关于${name[0]}，已有信息与待确认的条件先放在一起，后续沿不同路线继续核对。`, en: `For ${name[1]}, keep confirmed information and open questions together while exploring each path.` },
    neutralTitle: { zh: "眼下的条件先理到这里。", en: "The current conditions are laid out." },
  };
}

export const EXTRA_TOPIC_DEFINITIONS: Readonly<Record<string, LocalizedPackDefinition>> = {
  exam_retry: defineTopic("retry", ["复读", "retaking the exam"], "resource", ["target_gap", "study_support"], [
    ["先看复读目标：当前结果与目标要求的差距，你核对到哪一步？", "For an exam retake, how well have you checked the gap between current results and target requirements?"],
    ["再看复读安排：学习计划、日常支持与可投入时间，目前落实得怎样？", "For a retake, how clear are your study plan, daily support and available time?"],
  ], [
    [["尚未核清目标与差距", "Targets and gap not checked"], ["有目标，薄弱部分还在核对", "Target set, gaps partly checked"], ["核过目标要求与主要差距", "Target requirements and gaps checked"]],
    [["学习安排与支持尚未落实", "Study arrangements not settled"], ["已有计划，部分支持待落实", "Plan drafted, some support pending"], ["计划、时间与支持已核实", "Plan, time and support checked"]],
  ], [
    [["复读目标与差距还未核清", "The retake target and gap remain open"], ["复读目标已有轮廓", "The retake target is taking shape"], ["复读目标与差距已有依据", "The retake target and gap are checked"]],
    [["学习与支持安排仍需确认", "Study and support arrangements remain open"], ["部分学习安排已有着落", "Some study arrangements are in place"], ["学习时间与支持已有安排", "Study time and support are arranged"]],
  ]),
  school_choice: defineTopic("school", ["择校", "school selection"], "resource", ["eligibility", "program_fit"], [
    ["先核对择校条件：申请要求或已有录取信息，你了解得怎样？", "For school selection, how well have you checked entry requirements or existing admission offers?"],
    ["再看学校差别：课程方向、费用与就读安排，目前核对到哪一步？", "For these schools, how far have you checked courses, costs and attendance arrangements?"],
  ], [
    [["申请或录取条件尚未核清", "Entry or admission conditions unclear"], ["了解部分要求，仍有待确认", "Some requirements checked"], ["已核实资格与录取条件", "Eligibility and admission checked"]],
    [["主要看印象，具体差别未核对", "Mostly impressions, details unchecked"], ["比过部分课程和费用", "Some course and cost comparisons done"], ["课程费用与安排均已核对", "Courses, costs and arrangements checked"]],
  ], [
    [["择校的申请条件仍待核清", "School entry conditions remain open"], ["择校条件已有部分依据", "Some school conditions are checked"], ["择校资格与条件已核实", "School eligibility is checked"]],
    [["学校差别仍需具体了解", "School differences need closer checks"], ["课程与费用已有初步比较", "Courses and costs are partly compared"], ["课程费用与安排较明确", "Courses, costs and arrangements are clear"]],
  ]),
  doctoral_study: defineTopic("doctorate", ["读博", "doctoral study"], "resource", ["research_fit", "funding_commitment"], [
    ["先看读博方向：研究经历、课题兴趣与导师信息，目前明确到哪一步？", "For doctoral study, how clear are your research experience, topic interests and supervisor information?"],
    ["再看读博投入：资助条件、时间安排与其他责任，你核对得怎样？", "For doctoral study, how well have you checked funding, time commitments and other responsibilities?"],
  ], [
    [["方向未定，研究与导师了解较少", "Research direction and supervisors unclear"], ["有方向，课题与导师仍在核对", "Direction forming, supervision under review"], ["做过研究，核对过课题与导师", "Research experience and supervision checked"]],
    [["资助与长期安排尚未核清", "Funding and long-term plans unchecked"], ["部分条件明确，仍有待落实", "Some conditions clear, others pending"], ["资助时间与责任安排已核对", "Funding, time and responsibilities checked"]],
  ], [
    [["读博方向与导师信息仍待了解", "Doctoral direction and supervision remain open"], ["读博方向已有初步线索", "A doctoral direction is forming"], ["研究方向与导师信息有依据", "Research and supervision are checked"]],
    [["长期投入条件仍需核对", "Long-term commitments need checking"], ["部分资助与安排已有着落", "Some funding and arrangements are in place"], ["资助与长期安排较明确", "Funding and long-term arrangements are clear"]],
  ]),
  training_course: defineTopic("course", ["报课", "taking a course"], "resource", ["learning_goal", "course_check"], [
    ["先看报课目的：想补的能力与目前基础，你明确到哪一步？", "For this course, how clear are the skills you want and your current starting point?"],
    ["再核对课程：内容、授课安排与费用，目前有哪些已确认？", "For this course, how far have you checked content, teaching arrangements and fees?"],
  ], [
    [["目标较模糊，基础还没核对", "Goals and starting point unclear"], ["有学习目标，具体缺口待核对", "Goals set, skill gaps partly checked"], ["目标明确，知道要补哪些能力", "Goals and skill gaps are clear"]],
    [["主要看介绍，课程费用未核清", "Mostly promotion, details unchecked"], ["核过部分内容与费用", "Some content and costs checked"], ["内容安排费用与条款已核实", "Content, schedule, fees and terms checked"]],
  ], [
    [["报课目标与基础仍待理清", "Course goals and starting point remain open"], ["报课目标已有初步方向", "Course goals are taking shape"], ["学习目标与能力缺口较清楚", "Learning goals and skill gaps are clear"]],
    [["课程与费用信息仍待核对", "Course details and fees need checking"], ["部分课程条件已有依据", "Some course conditions are checked"], ["课程安排与费用已有依据", "Course arrangements and fees are checked"]],
  ]),
  first_job: defineTopic("first-job", ["首次就业", "a first job"], "resource", ["job_readiness", "entry_conditions"], [
    ["先看首次求职：目前的经历、作品或岗位准备，更接近哪种状态？", "For your first job search, where do your experience, portfolio and role preparation stand?"],
    ["再看就业机会：岗位要求、入职时间与实际工作条件，你核对得怎样？", "For these opportunities, how well have you checked role requirements, start dates and working conditions?"],
  ], [
    [["方向未定，经历与材料待整理", "Direction and application materials unclear"], ["方向初定，材料或面试准备中", "Direction forming, applications in progress"], ["目标明确，相关经历材料已备好", "Targets and relevant materials prepared"]],
    [["尚未拿到具体岗位信息", "No concrete role information yet"], ["了解部分条件，仍有待确认", "Some role conditions checked"], ["已核实岗位与入职条件", "Role and entry conditions verified"]],
  ], [
    [["首次求职方向与材料仍待整理", "First-job direction and materials remain open"], ["首次求职已有初步准备", "First-job preparation is underway"], ["求职目标与材料较明确", "Job targets and materials are clear"]],
    [["具体岗位条件仍待了解", "Actual role conditions remain open"], ["部分就业条件已核对", "Some entry conditions are checked"], ["岗位与入职条件有依据", "Role and entry conditions are checked"]],
  ]),
  living_arrangement: defineTopic("living", ["居住安排", "housing arrangements"], "resource", ["housing_budget", "living_boundaries"], [
    ["先看居住条件：租住费用、通勤与可用预算，你核对得怎样？", "For your housing choice, how well have you checked rent, commuting and the available budget?"],
    ["再看独居或合租：生活边界、日常支持与住处规则，目前了解多少？", "For living alone or sharing, how clear are daily boundaries, support and housing rules?"],
  ], [
    [["费用通勤与预算尚未核清", "Costs, commute and budget unchecked"], ["核过部分费用与通勤安排", "Some costs and commuting checked"], ["费用通勤与预算均已核对", "Costs, commute and budget checked"]],
    [["生活规则与支持还没想清", "Living rules and support unclear"], ["有初步安排，部分边界待确认", "Initial plans, some boundaries pending"], ["生活边界与支持安排已确认", "Boundaries and support confirmed"]],
  ], [
    [["住房费用与通勤仍待核清", "Housing costs and commute remain open"], ["部分居住成本已核对", "Some housing costs are checked"], ["住房预算与通勤较明确", "Housing budget and commute are clear"]],
    [["日常边界与支持还需确认", "Daily boundaries and support need checking"], ["生活安排已有初步轮廓", "Living arrangements are taking shape"], ["生活边界与支持较明确", "Living boundaries and support are clear"]],
  ]),
  parenthood: defineTopic("parenthood", ["生育计划", "parenthood plans"], "general", ["personal_wishes", "care_arrangements"], [
    ["先看生育意愿：自己的想法与相关人的沟通，目前到哪一步？", "For parenthood, how clear are your own wishes and conversations with relevant people?"],
    ["再看日常安排：照料人手、时间与费用，目前哪些条件已确认？", "For parenthood, which caregiving, time and cost arrangements have been checked?"],
  ], [
    [["个人意愿还在理清", "Still clarifying personal wishes"], ["有初步想法，沟通尚未充分", "Initial wishes, conversations ongoing"], ["意愿明确，相关沟通已进行", "Wishes clear, relevant conversations held"]],
    [["照料时间与费用尚未核对", "Care, time and costs unchecked"], ["有部分安排，仍有待确认", "Some arrangements, others pending"], ["照料人手时间与费用已核对", "Caregivers, time and costs checked"]],
  ], [
    [["生育意愿仍在理清", "Parenthood wishes remain open"], ["生育想法与沟通在推进", "Parenthood wishes and conversations are developing"], ["生育意愿与沟通较明确", "Parenthood wishes and conversations are clear"]],
    [["日常照料条件仍待核对", "Everyday care conditions need checking"], ["部分照料安排已有着落", "Some care arrangements are in place"], ["照料时间与费用有依据", "Care time and costs are checked"]],
  ]),
  family_care: defineTopic("care", ["家庭照护", "family caregiving"], "resource", ["care_needs", "available_support"], [
    ["先看家庭照护：日常需要哪些帮助，目前了解得怎样？", "For family caregiving, how well do you understand the everyday help that is needed?"],
    ["再看照护安排：可用人手、时间和费用，目前落实到哪一步？", "For caregiving, how far have available helpers, time and costs been arranged?"],
  ], [
    [["具体照护需求尚未核清", "Specific care needs unclear"], ["知道部分需求，细节待核对", "Some needs known, details pending"], ["已核对主要日常照护需求", "Main everyday care needs checked"]],
    [["人手时间与费用尚未落实", "Helpers, time and costs unsettled"], ["部分支持已有，仍有缺口待确认", "Some support available, gaps under review"], ["人手时间与费用安排已核对", "Helpers, time and costs checked"]],
  ], [
    [["家庭照护需求仍待了解", "Family care needs remain open"], ["家庭照护需求已了解一部分", "Some family care needs are understood"], ["日常照护需求已有依据", "Everyday care needs are checked"]],
    [["支持人手与费用仍待确认", "Helpers and costs need checking"], ["部分照护支持已有着落", "Some caregiving support is in place"], ["照护支持与费用较明确", "Caregiving support and costs are clear"]],
  ]),
};
