import type { CheckupFamily, CheckupLocale } from "./checkup-schema";

/** Shared routing hints only. User text and confirmed personal facts remain separate inputs. */
export type CheckupDomainId =
  | "study_abroad" | "campus_lab" | "campus_study" | "pet_care"
  | "relationship" | "startup_business" | "job_offer" | "big_purchase"
  | "exam_retry" | "school_choice" | "doctoral_study" | "training_course"
  | "first_job" | "living_arrangement" | "parenthood" | "family_care"
  | "kaoyan_2026" | "city_tier_2026" | "resign_2026" | "house_buy_2026"
  | "civil_service_exam" | "career_change" | "speak_up";

interface TopicRule {
  id: CheckupDomainId;
  family: CheckupFamily;
  pattern: RegExp;
  priority: number;
  hints: readonly [string, string];
}

const rules: readonly TopicRule[] = [
  { id: "study_abroad", family: "resource", pattern: /留学(?!生)|出国(?:读|念|上学|求学|深造)|海外(?:读|求学|深造|交换)|stud(?:y|ying|ies)\s+(?:abroad|overseas)|overseas\s+stud(?:y|ies)/i, priority: 110, hints: ["留学费用与资金来源；项目要求与申请准备", "Study-abroad funding; target programs and application readiness"] },
  { id: "doctoral_study", family: "resource", pattern: /读博|考博|博士|直博|博士后|\bph\.?d\b|doctorate|doctoral/i, priority: 110, hints: ["研究经历与导师方向；资助和长期投入条件", "Research and supervisor fit; funding and long-term commitments"] },
  { id: "exam_retry", family: "resource", pattern: /复读|复考高考|重考高考|retak(?:e|ing).*?(?:entrance|school).*?exam/i, priority: 110, hints: ["当前结果与目标差距；复读安排和支持条件", "Current results versus targets; retake arrangements and support"] },
  { id: "training_course", family: "resource", pattern: /报.{0,8}(?:班|课程|培训)|培训班|培训课|雅思.{0,5}(?:班|课)|托福.{0,5}(?:班|课)|付费课|网课|bootcamp|training\s+course|enroll.*course/i, priority: 105, hints: ["学习目标与现有基础；课程核验和费用安排", "Learning goals and current skills; course checks and costs"] },
  { id: "first_job", family: "resource", pattern: /第一份工作|首次就业|校招|应届.{0,8}(?:求职|找工作|校招|就业|offer)|毕业.{0,5}(?:找工作|就业)|first\s+job|graduate\s+(?:job|recruitment)/i, priority: 105, hints: ["经历与求职准备；实际机会和入职约束", "Experience and job-search readiness; actual opportunities and entry constraints"] },
  { id: "living_arrangement", family: "resource", pattern: /独居|合租|室友|搬出|搬去|租房|住校|住宿|living\s+alone|roommate|shared\s+(?:flat|housing)|move\s+out/i, priority: 85, hints: ["住房预算与通勤；共同生活边界和支持条件", "Housing costs and commute; living boundaries and support"] },
  { id: "parenthood", family: "general", pattern: /生.{0,2}(?:孩子|小孩|宝宝)|要孩子|备孕|生育|二胎|三胎|have\s+(?:a\s+)?(?:baby|child)|parenthood/i, priority: 110, hints: ["个人意愿与相关方沟通；照料人手和现实安排，不作医疗判断", "Personal wishes and relevant conversations; caregiving arrangements, no medical judgments"] },
  { id: "family_care", family: "resource", pattern: /照顾.{0,6}(?:父母|老人|家人|爸爸|妈妈)|照护|养老|赡养|care\s+for\s+(?:my\s+)?(?:parents|family)|elder\s*care|caregiving/i, priority: 110, hints: ["照护需求；可用人手、时间和费用，不作医疗诊断", "Care needs; available helpers, time and costs, no medical diagnosis"] },
  { id: "school_choice", family: "resource", pattern: /择校|选.{0,3}(?:学校|院校|大学)|学校.{0,3}怎么选|专业.{0,3}怎么选|choose.*(?:school|university)|school\s+choice/i, priority: 70, hints: ["申请或录取条件；课程目标和费用约束", "Entry or admission conditions; course goals and costs"] },
  { id: "campus_lab", family: "general", pattern: /实验室|实验组|进组|课题组|科研|导师|大创|发论文|发文章|join.*lab|research\s+group/i, priority: 80, hints: ["课业与科研时间；研究兴趣和带教信息", "Coursework and research time; interests and supervision"] },
  { id: "campus_study", family: "general", pattern: /保研|辅修|双学位|转专业|跨专业|竞赛|学生会|交换生|挂科|延毕|学分|夏令营|change.*major|minor\s+degree/i, priority: 50, hints: ["当前学业负荷；对课程要求与选择的了解", "Current academic load; knowledge of course requirements and choices"] },
  { id: "pet_care", family: "resource", pattern: /养.{0,4}(?:猫|狗|宠物|毛孩子)|领养.{0,4}(?:猫|狗|宠物)|买.{0,4}(?:猫|狗)|adopt.*(?:cat|dog|pet)|get\s+(?:a\s+)?(?:cat|dog|pet)/i, priority: 90, hints: ["预算与住处；日常照料安排", "Budget and housing; everyday care arrangements"] },
  { id: "relationship", family: "general", pattern: /分手|复合|异地|结婚|见家长|领证|彩礼|同居|挽回|暗恋|暧昧|marry|marriage|break\s*up|long.distance/i, priority: 80, hints: ["现实分歧与意愿；过往沟通方式", "Practical differences and wishes; communication patterns"] },
  { id: "startup_business", family: "resource", pattern: /创业|天使轮|种子轮|融资|合伙做|自负盈亏|现金流养|养产品|SaaS|独立开发|收费项目|接单|副业|startup|start.*business|paid\s+product/i, priority: 90, hints: ["可承担的投入；实际需求与验证进度", "Affordable commitment; actual demand and validation progress"] },
  { id: "job_offer", family: "resource", pattern: /offer|跳槽|外包|实习|换部门|转岗|谈薪|裁员|换工作|job\s+offer|switch\s+jobs/i, priority: 60, hints: ["过渡条件；对具体岗位和团队的了解", "Transition conditions; knowledge of the actual role and team"] },
  { id: "big_purchase", family: "resource", pattern: /买.{0,8}(?:车|手机|相机|平板|电脑)|电车|油车|新能源车|换.{0,3}(?:手机|电脑)|花钱|分期|贷款买|buy.*(?:car|phone|camera|tablet|computer)/i, priority: 60, hints: ["可承受预算；实际使用需求", "Affordable budget; actual usage needs"] },
  { id: "kaoyan_2026", family: "resource", pattern: /考研|读研|研究生|初试|复试|postgraduate\s+exam|graduate\s+school/i, priority: 90, hints: ["备考安排与生活支持；目标要求和准备进度", "Exam arrangements and living support; targets and preparation"] },
  { id: "city_tier_2026", family: "resource", pattern: /回老家|留一线|北漂|沪漂|返乡|回二线|换城市|留.{0,3}(?:大城市|一线)|回.{0,3}小城市/i, priority: 90, hints: ["生活成本与支持；职业和城市信息", "Living costs and support; career and city information"] },
  { id: "resign_2026", family: "resource", pattern: /裸辞|辞职|离职|不干了|边上班边找|quit.*job|resign/i, priority: 90, hints: ["过渡期生活安排；当前工作和后续机会", "Living arrangements during transition; current work and future opportunities"] },
  { id: "house_buy_2026", family: "resource", pattern: /买房|购房|首付|房贷|月供|楼盘|六个钱包|buy.*(?:house|home)|mortgage/i, priority: 100, hints: ["购房预算与长期负担；实际居住需求", "Home budget and ongoing commitments; actual housing needs"] },
  { id: "civil_service_exam", family: "resource", pattern: /考(?:[一二三两几123]?(?:次|回|年)|个)?公|公务员|编制|国考|省考|进体制|体制内|考编|civil\s+service/i, priority: 90, hints: ["备考生活安排；岗位资格与准备进度", "Living arrangements during preparation; eligibility and readiness"] },
  { id: "career_change", family: "resource", pattern: /转行|换行|换赛道|转岗|change\s+careers?|career\s+(?:change|switch|pivot)/i, priority: 100, hints: ["转型投入与过渡条件；新方向的实际验证", "Transition commitments; hands-on checks of the new field"] },
  { id: "speak_up", family: "general", pattern: /坦白|要不要说|开口|表白|说清楚|摊牌|speak\s+up|confess/i, priority: 90, hints: ["相处或沟通背景；已有沟通方式与边界", "Communication context; existing conversation patterns and boundaries"] },
];

export interface CheckupTopic {
  family: CheckupFamily;
  domainId: CheckupDomainId | null;
  status: "clear" | "ambiguous" | "none";
  action: string;
  alternatives: readonly string[];
  hints: string;
}

export function resolveCheckupTopic(decision: string, locale: CheckupLocale = "zh"): CheckupTopic {
  const raw = decision.trim().replace(/\s+/g, " ").replace(/[？?！!。]+$/, "");
  const focus = raw.match(/(?:要不要|该不该|值不值得|适不适合|应不应该|能不能|should\s+i|whether\s+to)\s*(.+)$/i)?.[1] ?? raw;
  const action = focus.split(/为了|以便|以备|用来|为以后|为将来/)[0].trim() || focus;
  const comparison = /还是|或者|或是|、|\s(?:or|vs\.?)\s/i.test(action);
  const parts = comparison ? action.split(/还是|或者|或是|、|\s+(?:or|vs\.?)\s+/i).map(s => s.trim()).filter(Boolean) : [action];
  const candidates = new Map<CheckupDomainId, TopicRule>();
  for (const part of parts) {
    const best = rules.filter(rule => rule.pattern.test(part)).sort((a, b) => b.priority - a.priority);
    for (const rule of best.filter(rule => rule.priority === best[0]?.priority)) candidates.set(rule.id, rule);
  }
  // A generic continuation such as “全职备考” may inherit its explicitly stated exam context.
  if (!candidates.size && /^(?:全职|脱产|在职|边上班边)?(?:备考|复习|准备考试)[？?。\s]*$/.test(action)) {
    const exam = rules.find(rule => ["civil_service_exam", "kaoyan_2026"].includes(rule.id) && rule.pattern.test(raw));
    if (exam) candidates.set(exam.id, exam);
  }
  const selected = candidates.size === 1 ? [...candidates.values()][0] : null;
  const family = [...candidates.values()].some(rule => rule.family === "resource") || /钱|成本|费用|收入|工资|预算|储蓄|搬|\bbudget\b|\bcosts?\b/i.test(action) ? "resource" : "general";
  const hints = [...candidates.values()].map(rule => rule.hints[locale === "en" ? 1 : 0]).join("; ");
  return { family, domainId: selected?.id ?? null, status: selected ? "clear" : candidates.size ? "ambiguous" : "none", action, alternatives: comparison ? parts : [], hints };
}

export function checkupEntryMode(pickedId: string | null): "example" | "live" {
  return ["kaoyan_2026", "city_tier_2026", "resign_2026", "house_buy_2026"].includes(pickedId ?? "") ? "example" : "live";
}
