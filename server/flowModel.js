/**
 * 从自然语言描述解析泳道图数据模型（供 /api/parse 使用）
 */

const DEPT_KEYWORDS = [
  { name: "客户", keys: ["客户", "用户", "甲方"] },
  { name: "销售", keys: ["销售", "商务"] },
  { name: "产品", keys: ["产品", "产品经理", "需求"] },
  { name: "研发", keys: ["研发", "开发", "工程", "技术"] },
  { name: "测试", keys: ["测试", "qa", "验证"] },
  { name: "运维", keys: ["运维", "部署", "infra"] },
  { name: "运营", keys: ["运营", "推广", "增长"] },
  { name: "财务", keys: ["财务", "预算", "成本"] },
  { name: "法务", keys: ["法务", "合规", "合同"] },
  { name: "管理层", keys: ["管理层", "总监", "决策", "审批"] }
];

const STAGE_KEYWORDS = [
  { name: "需求/立项", keys: ["需求", "立项", "调研", "沟通", "澄清"] },
  { name: "方案设计", keys: ["方案", "设计", "评审", "规划"] },
  { name: "开发实现", keys: ["开发", "实现", "编码"] },
  { name: "测试验证", keys: ["测试", "验证", "回归", "验收"] },
  { name: "上线交付", keys: ["上线", "发布", "部署", "交付"] },
  { name: "运营优化", keys: ["运营", "优化", "复盘", "迭代"] }
];

const DEFAULT_DEPTS = ["客户", "销售", "产品", "研发", "测试", "运营"];
const DEFAULT_STAGES = [
  "需求/立项",
  "方案设计",
  "开发实现",
  "测试验证",
  "上线交付",
  "运营优化"
];

/**
 * 按句号、分号、换行等切分句子
 * @param {string} text
 * @returns {string[]}
 */
function splitSentences(text) {
  return text
    .split(/[。；;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * 根据关键词命中推断部门；未命中时默认「产品」
 * @param {string} sentence
 * @returns {string}
 */
function inferDept(sentence) {
  const lower = sentence.toLowerCase();
  const hit = DEPT_KEYWORDS.find((d) => d.keys.some((k) => lower.includes(k)));
  return hit ? hit.name : "产品";
}

/**
 * 根据关键词命中推断阶段；未命中时默认「需求/立项」
 * @param {string} sentence
 * @returns {string}
 */
function inferStage(sentence) {
  const lower = sentence.toLowerCase();
  const hit = STAGE_KEYWORDS.find((s) => s.keys.some((k) => lower.includes(k)));
  return hit ? hit.name : "需求/立项";
}

/**
 * 保序去重；若结果为空则返回默认列表
 * @param {string[]} list
 * @param {string[]} defaults
 * @returns {string[]}
 */
function collectOrderedUnique(list, defaults) {
  const unique = [];
  for (const item of list) {
    if (!unique.includes(item)) unique.push(item);
  }
  if (!unique.length) return defaults.slice();
  return unique;
}

/**
 * 从自然语言描述解析泳道图数据模型（供 /api/parse 使用）
 * @param {string} text - 用户输入的流程描述
 * @returns {{
 *   steps: Array<{ id: number, sentence: string, dept: string, stage: string }>,
 *   departments: string[],
 *   stages: string[]
 * }}
 */
function buildFlowModel(text) {
  const sentences = splitSentences(text);
  const steps = sentences.map((sentence, idx) => ({
    id: idx + 1,
    sentence,
    dept: inferDept(sentence),
    stage: inferStage(sentence)
  }));

  const departments = collectOrderedUnique(
    steps.map((s) => s.dept),
    DEFAULT_DEPTS
  );
  const stages = collectOrderedUnique(
    steps.map((s) => s.stage),
    DEFAULT_STAGES
  );

  return { steps, departments, stages };
}

module.exports = { buildFlowModel };
