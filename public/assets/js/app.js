import { showReader, readerTopic } from "./reader.js";
import {
  compareDecisionTrees,
  compareDTWSeries,
  computeGower,
  explainGowerPair,
  predictTree,
  runDBSCAN,
  runDTW,
  runHierarchical,
  runKMedoids,
  runPCA,
  searchKMedoids,
  suggestDBSCANEps,
} from "./algorithms.js";
import * as charts from "./charts.js";
import {
  analyzeStructure,
  detectExperiment,
  extractDTWSeries,
  inferDTWConfig,
} from "./dtw-config.js";
import {
  renderDatasetLibrary,
  renderExperimentSampleSwitcher,
} from "./dataset-library.js";
import { renderAiAnswer } from "./rich-text.js";
import { getSample } from "./samples.js";
import { generatePythonCode, toCsv } from "./code-export.js";
import {
  getDatasetTeaching,
  getExperimentDatasets,
  getExperimentTeaching,
} from "./teaching.js";
import {
  chartExplanationToMarkdown,
  tableToHtml,
  tablesToMarkdown,
} from "./report-format.js";
import {
  VOICE_MAX_SECONDS,
  formatVoiceTime,
  startVoiceRecording,
} from "./voice-input.js";

const EXPERIMENT_META = {
  gower: {
    number: "01",
    tone: "#ef6030",
    nav: "Gower 相似性",
    short: "Gower 距离",
    kicker: "MIXED-TYPE SIMILARITY / 混合属性相似性",
    title: "让不同类型，也能被同一把尺衡量",
    lead: "Gower 距离分别处理数值差与类别是否一致，再对当前样本对实际可用的属性等权平均。它最擅长回答：一张表中两个对象究竟像不像。",
    formula: "d(i,j) = Σ wₖδᵢⱼₖsᵢⱼₖ / Σ wₖδᵢⱼₖ",
    theory: "数值属性先按全表范围归一化，再取绝对差；类别与布尔属性相同记 0、不同记 1。当前页面所有纳入字段权重固定为 1，任一属性缺失时只在该样本对中跳过，并对剩余可用属性重新等权平均。",
    concepts: [
      ["01", "数值差", "先除以列的范围，避免“收入 8000”压过“年龄 30”的量纲差异。"],
      ["02", "类别异同", "同一类别得 0，不同类别得 1；类别本身没有大小顺序。"],
      ["03", "成对缺失", "其他属性仍可比较，只用双方都存在的属性计算等权平均值。"],
      ["04", "距离到相似", "相似矩阵直接取 1 − 距离，对角线为 0 / 1，二者完全互补。"],
    ],
    formulaNote: "δ=1 表示两个样本在该字段均有值；s 是字段相似度；当前页面将所有纳入字段的权重固定为 1，界面不支持单独调权。",
    sample: "computer",
  },
  pca: {
    number: "02",
    tone: "#355fd2",
    nav: "PCA 降维",
    short: "PCA 主成分",
    kicker: "PRINCIPAL COMPONENT ANALYSIS / 降维与投影",
    title: "沿着信息最多的方向，重新看数据",
    lead: "PCA 默认先对原始指标做 Z-score 标准化，也可关闭标准化后仅做中心化，再寻找彼此正交、方差依次最大的新方向。前两个主成分组成一张可读的平面，帮助你看清样本分组、异常点与特征贡献。",
    formula: "Z = (X − μ) / σ     Xc = X − μ     Σ = VΛVᵀ",
    theory: "在标准化或仅中心化后的样本上，协方差矩阵的特征向量给出主成分方向，特征值表示该方向保留的方差。载荷等于特征向量乘以对应特征值平方根，用来判断原特征在 PC1、PC2 上贡献多大。",
    concepts: [
      ["01", "标准化", "默认每个特征先减均值、再除标准差；关闭后只减均值并保留原始量纲。"],
      ["02", "正交方向", "PC1 与 PC2 互不相关；PC2 在剩余信息中方差最大。"],
      ["03", "解释率", "单个主成分解释的方差除以总方差；累计值衡量保留了多少信息。"],
      ["04", "载荷", "载荷绝对值越大，原特征越推动对应主成分的得分。"],
    ],
    formulaNote: "Z 是 Z-score 标准化矩阵；关闭标准化时，仅以 Xc = X − μ 做中心化。Σ 是样本协方差矩阵；Λ 的元素为特征值，V 的列为特征向量。",
    sample: "iris",
  },
  dtw: {
    number: "03",
    tone: "#276b5e",
    nav: "DTW 对齐",
    short: "DTW 动态对齐",
    kicker: "DYNAMIC TIME WARPING / 时间轴伸缩",
    title: "形状相似，节奏不同，也能逐点对齐",
    lead: "DTW 不再要求第 1 点只配第 1 点。它用动态规划寻找一条从起点到终点、累计局部代价最小的路径，允许水平与竖直移动，从而匹配被拉伸或压缩的形状。",
    formula: "D(i,j) = c(i,j) + min[D(i−1,j), D(i,j−1), D(i−1,j−1)]",
    theory: "c(i,j) 是两条序列在位置 i 与 j 的局部差值。表格逐格累积最小代价，再从终点回溯，得到最优弯曲路径。窗口限制可阻止相距太远的点发生匹配。",
    concepts: [
      ["01", "局部代价", "通常是两个观测值差的绝对值；数值越小，该匹配越可接受。"],
      ["02", "三条来路", "当前格只能来自左、上或左上，保证路径连续并朝终点前进。"],
      ["03", "时间伸缩", "同一点可匹配多个点，表示一段节奏被压缩到另一段较慢节奏中。"],
      ["04", "窗口约束", "Sakoe–Chiba 窗口限制允许偏离对角线的距离，降低乱匹配与计算量。"],
    ],
    formulaNote: "D 是累计代价矩阵；c 是局部代价；回溯方向用于还原整条最优对齐路径。",
    sample: "metrics",
  },
  trees: {
    number: "04",
    tone: "#c58d19",
    nav: "决策树对比",
    short: "决策树三准则",
    kicker: "DECISION TREES / ID3 · C4.5 · CART",
    title: "同一份数据，三条分裂准则会长出怎样的树",
    lead: "ID3 追求信息增益，C4.5 用增益率修正多类别偏置，CART 用基尼指数或平方误差做二分。把三棵树放在相同数据、深度和评估方式下，差异才清楚。",
    formula: "ID3: Gain     C4.5: Gain / SplitInfo     CART: Gini",
    theory: "信息熵衡量类别混杂程度，增益是分裂前后的熵下降。信息增益率再除以分裂信息，避免偏向取值很多的字段；Gini 不取对数，是另一种杂质度量。",
    concepts: [
      ["01", "信息增益", "父节点熵减子节点加权熵，越大表示纯度提升越多。"],
      ["02", "增益率", "用增益除以分裂本身的熵；多分支若带来过细碎片，会被惩罚。"],
      ["03", "基尼指数", "随机抽两个样本类别不同的概率；CART 每次形成二叉分裂。"],
      ["04", "留一评估", "每次拿走一条样本训练，再让它预测自己；小样本上很严格，但单次结果也可能波动。"],
    ],
    formulaNote: "本教学实现让三类准则都能处理数值阈值以支持公平对比，并明确展示准则名称；C4.5 特指增益率，不冒充带完整悲观剪枝的工业实现。",
    sample: "weather",
  },
  cluster: {
    number: "05",
    tone: "#b74760",
    nav: "密度与划分聚类",
    short: "聚类分析",
    kicker: "CLUSTERING / 簇、层级与噪声",
    title: "没有标签时，数据自己会怎样聚在一起",
    lead: "K-medoids 用真实样本作中心，层次聚类记录逐步合并的树，DBSCAN 从密集区域扩展并识别噪声。三种假定不同，答案也应放在一起比较。",
    formula: "K-medoids: 最小总距离    Hierarchical: 合并高度    DBSCAN: MinPts + ε",
    theory: "聚类结果依赖距离尺度和参数。K-medoids 必须预先给定簇数；层次聚类用树状图展示多尺度结构；DBSCAN 不要求簇数，但 eps 与 minPts 会显著改变噪声比例。",
    concepts: [
      ["01", "中心点", "K-medoids 的中心必须是真实观测点，因此比均值中心更抗离群值。"],
      ["02", "层次合并", "每次合并距离最近的两个簇；树状图高度表示合并时的不相似度。"],
      ["03", "核心点", "半径 ε 内至少有 minPts 个点；彼此密度可达的点属于同一簇。"],
      ["04", "轮廓系数", "比较样本与本簇、最近邻簇的平均距离；越接近 1，分离越清晰。"],
    ],
    formulaNote: "不同算法的“簇”假定并不相同。二维散点图用于展示，实际聚类按全部所选数值特征计算。",
    sample: "mall",
  },
};

const EXPERIMENT_ORDER = ["gower", "pca", "dtw", "trees", "cluster"];
const ALGORITHM_LABEL = { id3: "ID3", c45: "C4.5", cart: "CART" };
const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;
const MAX_ROWS = 5000;
const state = {
  dataset: null,
  recommendation: null,
  charts: new Map(),
  chartObservers: new Map(),
  chartOptions: new Map(),
  results: {},
  contextSummaries: {},
  activeExperiment: "overview",
  sampleId: "",
  codeExport: {
    experiment: "",
    filename: "",
    code: "",
    csv: "",
    datasetName: "",
    requestId: 0,
    trigger: null,
  },
  ai: {
    selection: "",
    experiment: "课程概览",
    context: "",
    messages: [],
    busy: false,
    voice: {
      status: "idle",
      recorder: null,
      timer: null,
      requestId: 0,
      controller: null,
      asrConfigured: null,
      maxSeconds: VOICE_MAX_SECONDS,
    },
  },
};

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

function esc(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function number(value, digits = 3) {
  if (value == null || value === "") return "—";
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return "—";
  if (Math.abs(parsed) >= 1000) return parsed.toLocaleString("zh-CN", { maximumFractionDigits: digits });
  return parsed.toFixed(digits).replace(/\.?0+$/, "");
}

function pct(value, digits = 1) {
  if (value == null || value === "") return "—";
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return "—";
  const shown = Math.abs(parsed) <= 1.000001 ? parsed * 100 : parsed;
  return `${shown.toFixed(digits)}%`;
}

const CHART_TEACHING_KEYS = {
  gower: [
    ["similarity", "similarity-matrix"],
    ["nearest", "nearest-neighbor"],
    ["distribution", "distance-distribution"],
    ["distance", "distance-matrix"],
  ],
  pca: [["scatter", "scores"], ["scree", "scree"], ["loadings", "loadings"], ["correlation", "correlation"]],
  dtw: [["path", "warping-path"], ["cost", "cost-matrix"], ["series", "series"]],
  trees: [
    ["confusion", "confusion-matrix"],
    ["importance", "feature-importance"],
    ["tree-", "tree-structure"],
    ["compare", "model-comparison"],
  ],
  cluster: [
    ["silhouette", "silhouette"],
    ["sizes", "cluster-sizes"],
    ["dendrogram", "dendrogram"],
    ["kdistance", "k-distance"],
    ["ksearch", "k-comparison"],
    ["scatter", "cluster-scatter"],
  ],
};

const CHART_PRACTICAL_USES = {
  "distance-matrix": "筛选最相似或差异最大的对象，并检查近似重复记录。",
  "similarity-matrix": "把距离转成更直观的相似度，用于相似对象检索和矩阵一致性核对。",
  "nearest-neighbor": "找出容易找到近邻的对象，并定位当前字段下缺少相似对象的孤立记录。",
  "distance-distribution": "判断整批样本对是普遍接近、分散还是存在明显差异长尾。",
  scree: "决定保留多少个主成分，给降维维数提供可解释的依据。",
  scores: "检查样本是否自然分组、是否存在离群点，并比较已知类别在主要方差方向上的分布。",
  loadings: "判断每个主成分主要由哪些原始指标推动，以及指标之间的方向是否一致。",
  correlation: "发现高度相关、可能提供重复信息的数值特征，为降维和后续建模提供线索。",
  series: "对齐前先确认峰谷、长度、节奏与幅值是否可比，避免把尺度差异误认成形状差异。",
  "warping-path": "定位哪些时点被一对一、一对多或多对一匹配，并检查弯曲是否符合任务节奏。",
  "cost-matrix": "核对动态规划如何累积局部代价，并比较窗口约束下的全局最优路径。",
  "model-comparison": "在相同数据和参数预算下比较训练拟合、留一表现与模型复杂度。",
  "tree-structure": "阅读实际决策路径、阈值和叶节点类别，检查模型依赖哪些字段作出判断。",
  "feature-importance": "比较各字段对当前树分裂准则的加权贡献，用于模型检查而非因果判断。",
  "confusion-matrix": "识别具体哪些类别被混淆，并判断总体准确率背后是否存在类别偏置。",
  "cluster-scatter": "在二维投影中检查分组分离、重叠与噪声，但需记住高维距离可能不同。",
  silhouette: "找出归属清晰或处于簇边界的样本，并比较候选参数下的分离质量。",
  "cluster-sizes": "检查各组是否过度不均衡、出现极小簇或遗漏边界对象。",
  dendrogram: "观察层次合并顺序和不同尺度上的分组，并选择切树高度或簇数。",
  "k-distance": "观察近邻距离拐点，为 DBSCAN 的 eps 提供探索起点。",
  "k-comparison": "同时查看总距离、簇数与轮廓系数，权衡模型误差和分组可解释性。",
};

function resolveChartTeaching(experiment, descriptor) {
  const meta = getExperimentTeaching(experiment);
  if (!meta) return null;
  const id = String(descriptor.id || descriptor.title || "");
  const key = (CHART_TEACHING_KEYS[experiment] || [])
    .find(([needle]) => id.includes(needle))?.[1];
  return meta.charts.find((chart) => chart.id === key) || null;
}

function enrichChartDescriptors(experiment, descriptors = []) {
  const meta = getExperimentTeaching(experiment);
  return descriptors.map((descriptor) => {
    const chartTeaching = resolveChartTeaching(experiment, descriptor);
    const usage = CHART_PRACTICAL_USES[chartTeaching?.id]
      || meta?.typicalUses?.[0]
      || "";
    const misread = meta?.commonMisreadings?.[0] || "";
    return {
      ...descriptor,
      axes: chartTeaching?.axes,
      encodings: chartTeaching?.encodings || [],
      readingSteps: chartTeaching?.readingSteps || [],
      usage,
      misread,
    };
  });
}

function teachingPanelMarkup(experiment) {
  const meta = getExperimentTeaching(experiment);
  if (!meta) return "";
  const datasets = getExperimentDatasets(experiment);
  const datasetReasons = datasets.map((dataset) => `
    <article class="teaching-dataset">
      <span>${dataset.level === "basic" ? "基础示例" : "进阶示例"} · ${esc(dataset.name)}</span>
      <p>${esc(dataset.fitReason)}</p>
      <small>${esc(dataset.interpretationBoundary)}</small>
    </article>
  `).join("");
  return `
    <section class="teaching-panel ai-readable" aria-label="${esc(meta.name)}教学定位">
      <div class="teaching-grid">
        <article class="teaching-card">
          <span class="eyebrow">WHY USE IT</span>
          <h3>为什么用这个算法</h3>
          <p>${esc(meta.whyUse)}</p>
        </article>
        <article class="teaching-card">
          <span class="eyebrow">IN PRACTICE</span>
          <h3>典型实际用途</h3>
          <ul>${meta.typicalUses.map((item) => `<li>${esc(item)}</li>`).join("")}</ul>
        </article>
        <article class="teaching-card">
          <span class="eyebrow">BOUNDARIES</span>
          <h3>适用边界</h3>
          <ul class="teaching-boundary-list">
            ${meta.suitableProblems.slice(0, 2).map((item) => `<li class="is-suitable">${esc(item)}</li>`).join("")}
            ${meta.unsuitableProblems.slice(0, 2).map((item) => `<li class="is-unsuitable">${esc(item)}</li>`).join("")}
          </ul>
        </article>
      </div>
      <div class="teaching-datasets">
        <div class="teaching-datasets__head">
          <span class="eyebrow">DATASET FIT / 示例为何适合</span>
          <p>${esc(meta.definition)}</p>
        </div>
        <div class="teaching-datasets__grid">${datasetReasons}</div>
      </div>
    </section>
  `;
}

function truncate(value, max = 24) {
  const text = String(value ?? "");
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

function setBusy(button, busy, label = "分析中…") {
  if (!button) return;
  if (busy) {
    button.dataset.originalLabel = button.textContent.trim();
    button.disabled = true;
    button.textContent = label;
  } else {
    button.disabled = false;
    button.textContent = button.dataset.originalLabel || "运行分析";
  }
}

function toast(message, type = "info") {
  const region = $("#toast-region");
  const item = document.createElement("div");
  item.className = `toast${type === "error" ? " is-error" : ""}`;
  item.textContent = message;
  region.append(item);
  window.setTimeout(() => item.remove(), 4200);
}

function normalizeExperiment(experiment) {
  if (experiment === "clustering") return "cluster";
  return EXPERIMENT_META[experiment] ? experiment : "gower";
}

function normalizeView(view) {
  if (view === "code") return view;
  if (view === "overview" || view == null || view === "") return "overview";
  return normalizeExperiment(view);
}

function viewFromLocation() {
  let raw = window.location.hash.replace(/^#/, "").trim();
  try {
    raw = decodeURIComponent(raw);
  } catch {
    return "overview";
  }
  if (!raw || raw === "overview") return "overview";
  const candidate = raw.replace(/^lab-/, "");
  if (candidate === "overview" || candidate === "code") return candidate;
  if (candidate === "clustering") return "cluster";
  return EXPERIMENT_META[candidate] ? candidate : "overview";
}

function viewHash(view) {
  const key = normalizeView(view);
  return key === "overview" ? "#overview" : `#lab-${key}`;
}

function applyViewVisibility(view) {
  const key = normalizeView(view);
  $$("[data-overview-panel]").forEach((panel) => {
    panel.hidden = key !== "overview";
  });
  const labRoot = $("#lab-root");
  if (labRoot) labRoot.hidden = key === "overview" || key === "code";
  $("#lab-code").hidden = key !== "code";
  if (key === "code") showReader();
  $$(".lab-section[data-experiment]").forEach((section) => {
    section.hidden = key === "overview" || section.dataset.experiment !== key;
  });
  document.body.dataset.view = key;
}

function navigateToView(view, options = {}) {
  const key = normalizeView(view);
  const hash = viewHash(key);
  state.activeExperiment = key;
  applyViewVisibility(key);
  updateActiveNavigation(key);

  const historyMode = options.historyMode || "push";
  if (historyMode === "push" && window.location.hash !== hash) {
    window.history.pushState({ view: key }, "", hash);
  } else if (historyMode === "replace" || (historyMode === "push" && window.location.hash === hash)) {
    window.history.replaceState({ view: key }, "", hash);
  }
  if (options.scroll !== false) window.scrollTo({ top: 0, left: 0, behavior: "instant" });
}

function unique(values) {
  return [...new Set(values)];
}

function sortedUnique(rows, field) {
  return unique(
    rows
      .map((row) => row?.[field])
      .filter((value) => value != null && String(value).trim() !== "")
      .map((value) => String(value)),
  ).sort((a, b) => a.localeCompare(b, "zh-CN"));
}

function numericValue(raw) {
  if (raw == null || raw === "") return null;
  if (typeof raw === "number") return Number.isFinite(raw) ? raw : null;
  const cleaned = String(raw).trim().replaceAll(",", "");
  if (!cleaned) return null;
  const result = Number(cleaned);
  return Number.isFinite(result) ? result : null;
}

function sampleLabel(row, index, preferred = "") {
  if (preferred && row?.[preferred] != null) return String(row[preferred]);
  const candidateKey = Object.keys(row || {}).find((key) => /(^id$|sample|编号|名称|name)/i.test(key));
  if (candidateKey && row?.[candidateKey] != null) return String(row[candidateKey]);
  return `样本 ${index + 1}`;
}

function parseDelimited(text, delimiter) {
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (quoted) {
      if (character === '"' && text[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else if (character === '"') {
        quoted = false;
      } else {
        cell += character;
      }
    } else if (character === '"') {
      quoted = true;
    } else if (character === delimiter) {
      row.push(cell);
      cell = "";
    } else if (character === "\n" || character === "\r") {
      if (character === "\r" && text[index + 1] === "\n") index += 1;
      row.push(cell);
      if (row.some((value) => String(value).trim() !== "")) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += character;
    }
  }
  row.push(cell);
  if (row.some((value) => String(value).trim() !== "")) rows.push(row);
  return rows;
}

function detectDelimiter(text) {
  const firstLine = text.split(/\r?\n/, 1)[0] || "";
  const candidates = [",", "\t", ";", "|"];
  return candidates
    .map((delimiter) => ({ delimiter, count: firstLine.split(delimiter).length - 1 }))
    .sort((a, b) => b.count - a.count)[0]?.delimiter || ",";
}

async function decodeTextBuffer(buffer) {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buffer).replace(/^\uFEFF/, "");
  } catch {
    try {
      return new TextDecoder("gb18030").decode(buffer).replace(/^\uFEFF/, "");
    } catch {
      return new TextDecoder().decode(buffer).replace(/^\uFEFF/, "");
    }
  }
}

function inferColumn(name, values, rowCount) {
  const present = values.filter((value) => value != null && String(value).trim() !== "");
  const normalized = present.map((value) => String(value).trim());
  const lowerName = name.toLowerCase();
  const booleanWords = normalized.every((value) => /^(true|false|yes|no|是|否|有|无)$/i.test(value));
  const numericShare = normalized.length
    ? normalized.filter((value) => numericValue(value) !== null).length / normalized.length
    : 0;
  const idLike = /(^id$|_id$|编号|序号|名称|name)/i.test(lowerName) && unique(normalized).length / Math.max(1, normalized.length) > 0.72;
  const textLike = unique(normalized).length / Math.max(1, normalized.length) > 0.82 && (
    normalized.some((value) => value.length > 28) || idLike
  );
  if (booleanWords) return { name, type: "boolean" };
  if (numericShare >= 0.86 && !idLike) return { name, type: "numeric" };
  if (textLike && unique(normalized).length > Math.max(8, rowCount * 0.55)) return { name, type: "text" };
  return { name, type: "categorical" };
}

function tableToDataset(matrix, name) {
  if (!Array.isArray(matrix) || matrix.length < 2) {
    throw new Error("文件至少需要一行表头和一行数据。");
  }
  if (matrix.length - 1 > MAX_ROWS) {
    throw new Error(`数据超过 ${MAX_ROWS} 行。请先在本地筛选或抽样后再上传。`);
  }
  const rawHeaders = matrix[0].map((cell, index) => String(cell ?? "").trim() || `列 ${index + 1}`);
  const used = new Map();
  const headers = rawHeaders.map((header) => {
    const count = used.get(header) || 0;
    used.set(header, count + 1);
    return count ? `${header}_${count + 1}` : header;
  });
  const rawRows = matrix.slice(1).map((cells) => {
    const row = {};
    headers.forEach((header, index) => {
      row[header] = cells[index] ?? null;
    });
    return row;
  });
  const columns = headers.map((header) => inferColumn(header, rawRows.map((row) => row[header]), rawRows.length));
  const rows = rawRows.map((row) => {
    const clean = {};
    columns.forEach((column) => {
      const value = row[column.name];
      if (value == null || value === "") {
        clean[column.name] = null;
      } else if (column.type === "numeric") {
        clean[column.name] = numericValue(value);
      } else if (column.type === "boolean") {
        clean[column.name] = /^(true|yes|是|有|1)$/i.test(String(value).trim());
      } else {
        clean[column.name] = String(value).trim();
      }
    });
    return clean;
  });
  return { id: `upload-${Date.now()}`, name, source: "upload", columns, rows };
}

async function parseUploadedFile(file) {
  if (!file) throw new Error("没有选择文件。");
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error("文件超过 15 MB。请拆分或抽样后再上传。");
  }
  const extension = file.name.split(".").pop().toLowerCase();
  if (["csv", "tsv", "txt"].includes(extension)) {
    const buffer = await file.arrayBuffer();
    const text = await decodeTextBuffer(buffer);
    const delimiter = extension === "tsv" ? "\t" : detectDelimiter(text);
    return tableToDataset(parseDelimited(text, delimiter), file.name);
  }
  if (["xlsx", "xls"].includes(extension)) {
    if (!window.XLSX) throw new Error("Excel 解析组件尚未加载，请刷新页面重试。");
    const buffer = await file.arrayBuffer();
    const workbook = window.XLSX.read(buffer, { type: "array", cellDates: true, raw: true });
    const sheetName = workbook.SheetNames[0];
    if (!sheetName) throw new Error("工作簿中没有可读取的工作表。");
    const matrix = window.XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], {
      header: 1,
      defval: null,
      raw: true,
    });
    return tableToDataset(matrix, `${file.name} · ${sheetName}`);
  }
  throw new Error("暂不支持该文件类型，请上传 CSV、TSV、XLSX 或 XLS。");
}

function prepareSampleDataset(sample) {
  const columns = sample.columns.map((column) => ({ ...column }));
  const rows = sample.rows.map((row) => {
    const clean = {};
    columns.forEach((column) => {
      const value = row[column.name];
      if (value == null || value === "") clean[column.name] = null;
      else if (column.type === "numeric") clean[column.name] = numericValue(value);
      else clean[column.name] = value;
    });
    return clean;
  });
  return {
    id: sample.id,
    name: sample.name,
    source: "sample",
    experiment: sample.experiment,
    description: sample.description,
    columns,
    rows,
    meta: sample.meta ? { ...sample.meta } : undefined,
  };
}

function renderDatasetSummary() {
  const container = $("#dataset-summary");
  if (!container) return;
  const dataset = state.dataset;
  if (!dataset) {
    container.hidden = true;
    container.innerHTML = "";
    return;
  }
  container.hidden = false;
  const structure = analyzeStructure(dataset);
  const missing = pct(structure.missingRate);
  const recommendation = state.recommendation;
  const alternativeText = recommendation.alternatives.length
    ? recommendation.alternatives.map((item) => `<button class="tag" type="button" data-open-experiment="${item}">也可尝试 ${esc(EXPERIMENT_META[item].short)}</button>`).join("")
    : "";
  container.innerHTML = `
    <div class="dataset-main">
      <span class="dataset-file-icon">DATA</span>
      <div>
        <strong>${esc(dataset.name)}</strong>
        <small>${dataset.rows.length} 行 × ${dataset.columns.length} 列 · ${structure.counts.numeric} 数值 / ${structure.counts.categorical + structure.counts.boolean} 类别 · 缺失 ${missing}</small>
      </div>
    </div>
    <div class="dataset-actions">
      <button class="button button-small button-secondary" id="preview-dataset-button" type="button">查看数据</button>
      <button class="button button-small button-ghost" id="change-dataset-button" type="button">更换数据</button>
    </div>
    <div class="recommendation-strip">
      <span><strong>智能推荐 · ${esc(EXPERIMENT_META[recommendation.experiment].short)}</strong>（${esc(recommendation.confidence)}）</span>
      <span>${esc(recommendation.reason)}</span>
      <span class="recommendation-alternatives">${alternativeText}</span>
    </div>
  `;
  $("#preview-dataset-button")?.addEventListener("click", openDataModal);
  $("#change-dataset-button")?.addEventListener("click", () => $("#file-input").click());
}

function tableHtml(columns, rows, numericColumns = new Set(), caption = "") {
  if (!rows?.length) return `<p class="calendar-empty">${esc(caption || "暂无数据")}</p>`;
  return `
    <div class="table-scroll">
      <table class="data-table">
        <thead><tr>${columns.map((column) => `<th>${esc(column.label ?? column)}</th>`).join("")}</tr></thead>
        <tbody>
          ${rows.map((row) => `<tr>${columns.map((column) => {
            const key = column.key ?? column;
            const label = column.label ?? column;
            const value = row[key];
            const numeric = numericColumns.has(key) || (numericColumns instanceof Set && numericColumns.has(label));
            return `<td class="${numeric ? "num" : ""}">${esc(value == null ? "—" : value)}</td>`;
          }).join("")}</tr>`).join("")}
        </tbody>
      </table>
    </div>
  `;
}

function openDataModal() {
  const dataset = state.dataset;
  if (!dataset) return;
  closeCodeExport();
  const numeric = new Set(dataset.columns.filter((column) => column.type === "numeric").map((column) => column.name));
  $("#data-modal-title").textContent = dataset.name;
  $("#data-modal-note").textContent = `仅展示前 ${Math.min(80, dataset.rows.length)} 行。数据类型由系统推断，可在各实验参数区改选具体字段。`;
  $("#data-modal-table").innerHTML = tableHtml(
    dataset.columns.map((column) => ({ key: column.name, label: `${column.name} · ${column.type}` })),
    dataset.rows.slice(0, 80),
    numeric,
  );
  $("#data-modal").hidden = false;
  $("#close-data-modal").focus();
}

function fieldCheckboxes(dataset, idPrefix, selected, filter = () => true, typeSelects = false) {
  const columns = dataset.columns.filter(filter);
  if (!columns.length) return `<p class="field-hint">没有符合要求的字段。</p>`;
  return `
    <div class="check-list">
      ${columns.map((column, index) => {
        const originalIndex = dataset.columns.indexOf(column);
        const checked = selected.includes(column.name) ? "checked" : "";
        const typeOptions = ["numeric", "categorical", "boolean"].map((type) =>
          `<option value="${type}" ${column.type === type ? "selected" : ""}>${type === "numeric" ? "数值" : type === "categorical" ? "类别" : "布尔"}</option>`,
        ).join("");
        return `
          <label class="check-row">
            <span class="check-main">
              <input id="${idPrefix}-${originalIndex}" name="${idPrefix}" type="checkbox" value="${esc(column.name)}" ${checked}>
              <span title="${esc(column.name)}">${esc(column.name)}</span>
            </span>
            ${typeSelects
              ? `<select class="mini-select" name="${idPrefix}-type" data-index="${originalIndex}" aria-label="${esc(column.name)} 类型">${typeOptions}</select>`
              : `<span class="tag">${column.type === "numeric" ? "数值" : column.type === "boolean" ? "布尔" : column.type === "text" ? "文本" : "类别"}</span>`}
          </label>
        `;
      }).join("")}
    </div>
  `;
}

function numberField(id, label, value, min, max, step, hint = "") {
  return `
    <div class="field-group">
      <label class="field-label" for="${id}">${esc(label)}</label>
      <input class="input" id="${id}" type="number" value="${value}" min="${min}" max="${max}" step="${step}">
      ${hint ? `<p class="field-hint">${esc(hint)}</p>` : ""}
    </div>
  `;
}

function selectField(id, label, options, selected, hint = "") {
  return `
    <div class="field-group">
      <label class="field-label" for="${id}">${esc(label)}</label>
      <select class="select" id="${id}">
        ${options.map(([value, text]) => `<option value="${esc(value)}" ${String(value) === String(selected) ? "selected" : ""}>${esc(text)}</option>`).join("")}
      </select>
      ${hint ? `<p class="field-hint">${esc(hint)}</p>` : ""}
    </div>
  `;
}

function switchField(id, label, checked, hint = "") {
  return `
    <label class="switch-row" for="${id}">
      <span>
        ${esc(label)}
        ${hint ? `<small>${esc(hint)}</small>` : ""}
      </span>
      <span class="switch">
        <input id="${id}" type="checkbox" ${checked ? "checked" : ""}>
        <span class="switch-track"></span>
      </span>
    </label>
  `;
}

function defaultTarget(dataset) {
  const candidates = analyzeStructure(dataset).categoricalColumns.filter((name) => {
    const count = sortedUnique(dataset.rows, name).length;
    return count >= 2 && count <= 15;
  });
  return candidates[candidates.length - 1] || dataset.columns[dataset.columns.length - 1]?.name || "";
}

function preferredLabelColumn(dataset) {
  return dataset.columns.find((column) =>
    column.type !== "numeric" && /(^id$|sample|编号|名称|name)/i.test(column.name)
  )?.name || "";
}

function renderGowerControls(dataset) {
  const defaults = dataset.columns.filter((column) => column.type !== "text").map((column) => column.name);
  const selected = defaults.length >= 2 ? defaults : dataset.columns.map((column) => column.name);
  const labelOptions = [["", "按行号"], ...dataset.columns.map((column) => [column.name, column.name])];
  return `
    <div class="field-group">
      <div class="field-label"><span>参与距离的字段</span><small>勾选字段</small></div>
      ${fieldCheckboxes(dataset, "gower-feature", selected, () => true, true)}
      <p class="field-hint">默认把所有非文本字段都纳入；可排除编号或备注，也可手动修正字段类型。</p>
    </div>
    ${selectField("gower-label", "样本标签字段", labelOptions, preferredLabelColumn(dataset), "用于热力图坐标与最近邻名称。")}
    ${switchField("gower-show-raw", "显示局部贡献", true, "分析后列出最相似样本对的字段贡献")}
  `;
}

function renderPCAControls(dataset) {
  const numeric = dataset.columns.filter((column) => column.type === "numeric").map((column) => column.name);
  const colorOptions = [["", "不着色"], ...dataset.columns.filter((column) => column.type !== "numeric").map((column) => [column.name, column.name])];
  return `
    <div class="field-group">
      <div class="field-label"><span>主成分输入特征</span><small>至少 2 列</small></div>
      ${fieldCheckboxes(dataset, "pca-feature", numeric, (column) => column.type === "numeric")}
      <p class="field-hint">仅可选择数值字段。以下结果会剔除任一入选字段缺失的整行样本。</p>
    </div>
    ${switchField("pca-standardize", "执行 Z-score 标准化", true, "强烈建议保留，避免量纲影响方差")}
    ${selectField("pca-color", "散点图分组颜色", colorOptions, dataset.columns.find((column) => /species|class|label|类别|品种|类型/i.test(column.name) && column.type !== "numeric")?.name || "")}
  `;
}

function renderDTWControls(dataset) {
  const inferred = inferDTWConfig(dataset);
  const numericColumns = dataset.columns.filter((column) => column.type === "numeric");
  const allColumns = dataset.columns.map((column) => [
    column.name,
    column.label ? `${column.label} · ${column.name}` : column.name,
  ]);
  const fieldA = inferred.fieldA || numericColumns[0]?.name || "";
  const fieldB = inferred.fieldB || numericColumns.find((column) => column.name !== fieldA)?.name || fieldA;
  const seriesField = inferred.seriesField || dataset.columns[0]?.name || "";
  const orderField = inferred.orderField || "";
  const valueField = inferred.valueField
    || numericColumns.find((column) => column.name !== orderField)?.name
    || numericColumns[0]?.name
    || "";
  const isWide = inferred.mode === "wide";
  return `
    <div class="field-group">
      <div class="field-label"><span>数据结构</span><small>自动预判</small></div>
      <div class="segmented" role="radiogroup" aria-label="DTW 数据结构">
        <label><input type="radio" name="dtw-mode" value="wide"${isWide ? " checked" : ""}><span>宽表：两列各是一条序列</span></label>
        <label><input type="radio" name="dtw-mode" value="long"${isWide ? "" : " checked"}><span>长表：每组多行</span></label>
      </div>
      <p class="field-hint">自动识别：${esc(inferred.reason)} 仍可手动切换结构并修改字段。</p>
    </div>
    <div class="dtw-wide-fields"${isWide ? "" : " hidden"}>
      ${selectField("dtw-field-a", "序列 A 字段", allColumns, fieldA)}
      ${selectField("dtw-field-b", "序列 B 字段", allColumns, fieldB)}
    </div>
    <div class="dtw-long-fields"${isWide ? " hidden" : ""}>
      ${selectField("dtw-series-field", "序列名称字段", allColumns, seriesField)}
      ${selectField("dtw-order-field", "顺序 / 时间字段（可选）", [["", "按原始行顺序"], ...allColumns], orderField)}
      ${selectField("dtw-value-field", "数值字段", numericColumns.map((column) => [column.name, column.label || column.name]), valueField)}
    </div>
    ${switchField("dtw-normalize", "分别做 Z-score 标准化", false, "关闭时保留原始幅值；开启后更能比较纯形状")}
    ${numberField("dtw-window", "Sakoe–Chiba 窗口（0 表示不限制）", 0, 0, 500, 1, "窗口越小，只允许路径偏离对角线越少。")}
  `;
}

function renderTreeControls(dataset) {
  const target = defaultTarget(dataset);
  const features = dataset.columns.map((column) => column.name).filter((name) => name !== target);
  const targetOptions = dataset.columns
    .filter((column) => column.type !== "text")
    .map((column) => [column.name, `${column.name}（${sortedUnique(dataset.rows, column.name).length} 类）`]);
  return `
    ${selectField("tree-target", "分类目标字段", targetOptions, target, "目标应为有限个类别；连续数值目标不用于本实验的三树比较。")}
    <div class="field-group">
      <div class="field-label"><span>训练特征</span><small>排除目标列</small></div>
      ${fieldCheckboxes(dataset, "tree-feature", features, (column) => column.name !== target && column.type !== "text")}
      <p class="field-hint">类别特征形成多分支；数值特征自动搜索相邻取值的中点阈值。</p>
    </div>
    <div class="field-pair">
      ${numberField("tree-depth", "最大深度", 5, 1, 12, 1)}
      ${numberField("tree-min-leaf", "叶节点最少样本", 1, 1, 50, 1)}
    </div>
    ${switchField("tree-loo", "使用留一法评估", true, "样本超过 200 行时自动跳过，避免浏览器长时间计算")}
  `;
}

function renderClusterControls(dataset) {
  const numeric = dataset.columns.filter((column) => column.type === "numeric").map((column) => column.name);
  return `
    <div class="field-group">
      <div class="field-label"><span>聚类特征</span><small>仅数值字段</small></div>
      ${fieldCheckboxes(dataset, "cluster-feature", numeric, (column) => column.type === "numeric")}
      <p class="field-hint">三维及以上特征会在后台按全部字段计算；散点图用前两主成分展示。</p>
    </div>
    ${switchField("cluster-standardize", "执行 Z-score 标准化", true, "避免较大量纲主导欧氏距离")}
    <div class="field-pair">
      ${numberField("cluster-k", "K-medoids / 层次簇数 K", Math.min(3, Math.max(2, numeric.length >= 2 ? 3 : 2)), 2, 10, 1)}
      ${numberField("cluster-minpts", "DBSCAN minPts", Math.max(3, Math.min(6, Math.ceil(dataset.rows.length / 12))), 2, 50, 1)}
    </div>
    ${selectField("cluster-method", "层次聚类连接方式", [["ward", "Ward（最小方差增量）"], ["average", "平均连接"], ["complete", "完全连接"], ["single", "单连接"]], "ward", "Ward 仅与欧氏距离搭配使用。")}
    <div class="field-group">
      <label class="field-label" for="cluster-eps">DBSCAN eps <small>留空表示自动建议</small></label>
      <input class="input" id="cluster-eps" type="number" min="0.01" step="0.05" placeholder="自动建议">
      <p class="field-hint">标准化后 eps 通常在 0.3–2.0 之间；k-距离图会帮助判断合适范围。</p>
    </div>
  `;
}

function renderControls(experiment, dataset) {
  if (!dataset) {
    return `
      <div class="empty-control">
        <p>上传数据或加载示例后，这里会出现字段与参数选项。</p>
        <button class="button button-small button-primary" type="button" data-load-lab-sample="${experiment}">加载推荐示例</button>
      </div>
    `;
  }
  if (experiment === "gower") return renderGowerControls(dataset);
  if (experiment === "pca") return renderPCAControls(dataset);
  if (experiment === "dtw") return renderDTWControls(dataset);
  if (experiment === "trees") return renderTreeControls(dataset);
  return renderClusterControls(dataset);
}

function renderEmptyResult(experiment, hasDataset) {
  return `
    <div class="empty-state">
      <div class="empty-art" aria-hidden="true"></div>
      <h4>${hasDataset ? "参数已准备好" : "先选一份数据"}</h4>
      <p>${hasDataset ? "点击左侧“运行分析”，或直接从页面上方上传自己的文件。" : "上传 CSV / XLSX，或加载课程样例，图表与逐图解释会自动生成。"}</p>
      <button class="button button-primary" type="button" data-run-empty="${experiment}" ${hasDataset ? "" : "disabled"}>${hasDataset ? "运行本实验" : "等待数据"}</button>
    </div>
  `;
}

function configActionsMarkup(experiment) {
  return `
    <div class="config-actions">
      <button class="button button-primary" type="submit">运行分析</button>
      <button class="button button-secondary" type="button" data-export-code="${experiment}" title="按当前数据和参数生成可运行的 Python 脚本">导出代码</button>
      <button class="button button-ghost" type="button" data-reset-config="${experiment}" title="用推荐设置重置参数">重置</button>
    </div>
  `;
}

function renderLabs() {
  disposeCharts();
  const root = $("#lab-root");
  const dataset = state.dataset;
  root.innerHTML = EXPERIMENT_ORDER.map((experiment) => {
    const meta = EXPERIMENT_META[experiment];
    return `
      <section class="lab-section lab-tone-${experiment}" id="lab-${experiment}" data-experiment="${experiment}">
        <header class="lab-header ai-readable">
          <div class="lab-header-copy">
            <button class="lab-back" type="button" data-open-view="overview">
              <span aria-hidden="true">←</span>
              返回课程概览
            </button>
            <span class="eyebrow">${esc(meta.kicker)}</span>
            <div class="lab-title-row">
              <span class="lab-number">${meta.number}</span>
              <h2 class="lab-title">${esc(meta.title)}</h2>
            </div>
            <p class="lab-lead">${esc(meta.lead)}</p>
          </div>
          <div class="lab-theory">
            <span class="eyebrow">算法核心 / FORMULA</span>
            <div class="formula">${esc(meta.formula)}</div>
            <p>${esc(meta.theory)}</p>
            <p><strong>符号说明：</strong>${esc(meta.formulaNote)}</p>
          </div>
        </header>
        ${teachingPanelMarkup(experiment)}
        ${dataset ? renderExperimentSampleSwitcher(experiment, state.sampleId) : ""}
        <div class="lab-concepts ai-readable">
          ${meta.concepts.map(([index, title, text]) => `
            <article class="concept-card">
              <span>${esc(index)} / CONCEPT</span>
              <strong>${esc(title)}</strong>
              <p>${esc(text)}</p>
            </article>
          `).join("")}
        </div>
        <div class="lab-workspace">
          <form class="config-panel" data-config-form="${experiment}" novalidate>
            <div class="panel-head">
              <div>
                <span class="eyebrow">CONTROL DESK</span>
                <strong>数据与参数</strong>
              </div>
              <span class="tag">${dataset ? `${dataset.rows.length} × ${dataset.columns.length}` : "无数据"}</span>
            </div>
            <div class="config-body">
              ${renderControls(experiment, dataset)}
              ${dataset ? configActionsMarkup(experiment) : ""}
            </div>
          </form>
          <section class="result-panel" aria-labelledby="result-title-${experiment}">
            <div class="result-panel-head">
              <div>
                <span class="eyebrow">RESULT PLATE / 实验证据</span>
                <h3 id="result-title-${experiment}">图表与解释</h3>
              </div>
              <div class="result-actions" id="result-actions-${experiment}"></div>
            </div>
            <div class="result-body" id="result-body-${experiment}">
              ${renderEmptyResult(experiment, Boolean(dataset))}
            </div>
          </section>
        </div>
      </section>
    `;
  }).join("");
  applyViewVisibility(state.activeExperiment);
}

function markdownReport(experiment, report) {
  const meta = EXPERIMENT_META[experiment];
  const teaching = getExperimentTeaching(experiment);
  const datasetTeaching = getDatasetTeaching(experiment, state.sampleId);
  const dataset = state.dataset;
  const chartSections = enrichChartDescriptors(experiment, report.charts).flatMap((chart, index) => {
    const block = chartExplanationToMarkdown({
      title: `图 ${index + 1} · ${chart.title}`,
      reading: chart.reading,
      meaning: chart.meaning,
      usage: chart.usage,
      misread: chart.misread,
      readingSteps: chart.readingSteps,
    }, { headingLevel: 3 });
    return block ? [block, ""] : [];
  });
  const lines = [
    `# ${meta.number} ${meta.short} 实验报告`,
    "",
    `- 数据：${dataset?.name || "未记录"}`,
    `- 规模：${dataset?.rows.length || 0} 行 × ${dataset?.columns.length || 0} 列`,
    `- 生成时间：${new Date().toLocaleString("zh-CN")}`,
    ...(datasetTeaching ? [`- 示例定位：${datasetTeaching.fitReason}`] : []),
    ...(datasetTeaching ? [`- 解释边界：${datasetTeaching.interpretationBoundary}`] : []),
    "",
    ...(teaching ? [
      "## 算法定位",
      "",
      `**它解决什么：** ${teaching.definition}`,
      "",
      `**为什么使用：** ${teaching.whyUse}`,
      "",
      "**典型用途：**",
      "",
      ...teaching.typicalUses.map((item) => `- ${item}`),
      "",
      "**适用边界：**",
      "",
      ...teaching.suitableProblems.map((item) => `- 适合：${item}`),
      ...teaching.unsuitableProblems.map((item) => `- 不适合：${item}`),
      "",
      "**常见误读：**",
      "",
      ...teaching.commonMisreadings.map((item) => `- ${item}`),
      "",
    ] : []),
    "## 结果摘要",
    "",
    stripMarkup(report.summary),
    "",
    "## 指标",
    "",
    ...report.metrics.map((metric) => `- ${metric.label}：${metric.value}${metric.detail ? `（${metric.detail}）` : ""}`),
    "",
    "## 图表与解释",
    "",
    ...chartSections,
    ...(report.tableData?.length ? ["## 数据表格", "", tablesToMarkdown(report.tableData), ""] : []),
    ...(report.notes?.length ? ["## 注意", "", ...report.notes.map((note) => `- ${note}`), ""] : []),
  ];
  return lines.join("\n");
}

function stripMarkup(html) {
  const element = document.createElement("div");
  element.innerHTML = html;
  return element.textContent || "";
}

function downloadFile(filename, content, type = "text/plain;charset=utf-8") {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function safeFilename(value, fallback = "dataset") {
  const cleaned = String(value ?? "")
    .replace(/\.[a-z0-9]{1,8}$/i, "")
    .replace(/[<>:"/\\|?*\u0000-\u001f]+/g, "-")
    .replace(/\s+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 72);
  return cleaned || fallback;
}

function selectedNames(name, root = document) {
  return $$(`input[name="${name}"]:checked`, root).map((input) => input.value);
}

function collectExperimentConfig(experiment, dataset, root = document) {
  if (experiment === "gower") {
    const features = selectedNames("gower-feature", root).map((name) => {
      const index = dataset.columns.findIndex((column) => column.name === name);
      const select = $(`select[name="gower-feature-type"][data-index="${index}"]`, root);
      const original = dataset.columns[index];
      const selectedType = select?.value || original?.type || "categorical";
      const type = selectedType === "boolean"
        && !dataset.rows.some((row) => typeof row[name] === "boolean")
        ? "categorical"
        : selectedType;
      return { name, type, weight: 1 };
    });
    return {
      features,
      labelField: $("#gower-label", root)?.value || "",
      showRaw: $("#gower-show-raw", root)?.checked ?? true,
    };
  }
  if (experiment === "pca") {
    return {
      features: selectedNames("pca-feature", root),
      standardize: $("#pca-standardize", root)?.checked ?? true,
      colorField: $("#pca-color", root)?.value || "",
    };
  }
  if (experiment === "dtw") {
    const inferred = inferDTWConfig(dataset);
    const mode = $('input[name="dtw-mode"]:checked', root)?.value || inferred.mode;
    const common = {
      mode,
      normalize: $("#dtw-normalize", root)?.checked ?? false,
      window: Math.max(0, Math.floor(Number($("#dtw-window", root)?.value || 0))),
    };
    if (mode === "long") {
      return {
        ...common,
        seriesField: $("#dtw-series-field", root)?.value || inferred.seriesField || "",
        orderField: $("#dtw-order-field", root)?.value ?? inferred.orderField ?? "",
        valueField: $("#dtw-value-field", root)?.value || inferred.valueField || "",
      };
    }
    return {
      ...common,
      fieldA: $("#dtw-field-a", root)?.value || inferred.fieldA || "",
      fieldB: $("#dtw-field-b", root)?.value || inferred.fieldB || "",
      orderField: $("#dtw-order-field", root)?.value ?? inferred.orderField ?? "",
    };
  }
  if (experiment === "trees") {
    return {
      target: $("#tree-target", root)?.value || "",
      features: selectedNames("tree-feature", root),
      maxDepth: Math.max(1, Math.min(12, Number($("#tree-depth", root)?.value || 5))),
      minLeaf: Math.max(1, Number($("#tree-min-leaf", root)?.value || 1)),
      loo: $("#tree-loo", root)?.checked ?? true,
    };
  }

  const features = selectedNames("cluster-feature", root);
  const standardize = $("#cluster-standardize", root)?.checked ?? true;
  const minPts = Math.max(2, Number($("#cluster-minpts", root)?.value || 4));
  const rawEps = $("#cluster-eps", root)?.value?.trim() || "";
  let eps = rawEps ? Math.max(0.01, Number(rawEps)) : null;
  if (!Number.isFinite(eps)) eps = null;
  if (eps == null && features.length) {
    const retainedRows = dataset.rows.filter((row) =>
      features.every((name) => numericValue(row[name]) != null)
    );
    if (retainedRows.length >= 4) {
      const suggestion = suggestDBSCANEps(
        retainedRows,
        features.map((name) => ({ name, label: name, type: "numeric" })),
        { minPts, standardize },
      );
      const candidate = Number(
        suggestion?.eps ?? suggestion?.suggestedEps ?? suggestion?.candidate ?? 0.8,
      );
      const rounded = Number(number(candidate, 3));
      eps = Math.max(0.01, Number.isFinite(rounded) ? rounded : 0.8);
    }
  }
  return {
    features,
    standardize,
    k: Math.max(2, Math.min(10, Number($("#cluster-k", root)?.value || 3))),
    minPts,
    method: $("#cluster-method", root)?.value || "ward",
    eps,
  };
}

function exportParameterSummary(experiment, config) {
  if (experiment === "gower") {
    const customTypes = config.features.filter((feature) => feature.type !== "numeric" && feature.type !== "categorical").length;
    return `${config.features.length} 个字段 · 权重均为 1 · 标签字段：${config.labelField || "按行号"}${customTypes ? ` · ${customTypes} 个布尔字段` : ""}`;
  }
  if (experiment === "pca") {
    return `${config.features.length} 个数值特征 · ${config.standardize ? "Z-score 标准化" : "保留原始尺度"} · 着色：${config.colorField || "无"}`;
  }
  if (experiment === "dtw") {
    const fields = config.mode === "long"
      ? `${config.seriesField} / ${config.orderField || "原始顺序"} / ${config.valueField}`
      : `${config.fieldA} ↔ ${config.fieldB}`;
    return `${config.mode === "long" ? "长表" : "宽表"} · ${fields} · ${config.normalize ? "已标准化" : "原始幅值"} · 窗口 ${config.window || "不限"}`;
  }
  if (experiment === "trees") {
    return `目标：${config.target} · ${config.features.length} 个训练特征 · 最大深度 ${config.maxDepth} · 最少叶节点 ${config.minLeaf} · ${config.loo ? "留一法评估" : "训练集评估"}`;
  }
  return `${config.features.length} 个数值特征 · ${config.standardize ? "Z-score 标准化" : "原始尺度"} · K=${config.k} · minPts=${config.minPts} · ${config.method} · eps=${config.eps ?? "自动"}`;
}

const EXPORT_DEPENDENCIES = {
  gower: "NumPy · matplotlib",
  pca: "pandas · NumPy · scikit-learn · matplotlib",
  dtw: "NumPy · matplotlib",
  trees: "NumPy · matplotlib",
  cluster: "pandas · NumPy · SciPy · scikit-learn · matplotlib",
};

function normalizeExportResult(result, experiment) {
  const fallbackFilename = `class-skylery-${experiment}-reproduce.py`;
  if (typeof result === "string") {
    return {
      code: result,
      filename: fallbackFilename,
      dependencies: EXPORT_DEPENDENCIES[experiment],
      parameterSummary: "",
    };
  }
  const code = result?.code ?? result?.script ?? "";
  if (!code) throw new Error("代码生成器没有返回可用的 Python 脚本。");
  const dependencies = Array.isArray(result.dependencies)
    ? result.dependencies.join(" · ")
    : result.dependencies || EXPORT_DEPENDENCIES[experiment];
  return {
    code,
    filename: result.filename || fallbackFilename,
    dependencies,
    parameterSummary: result.parameterSummary || result.summary || "",
  };
}

async function copyText(text) {
  const previousFocus = document.activeElement;
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch {
      // Clipboard API can be denied outside a direct user gesture; use a local fallback.
    }
  }
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.append(textarea);
  textarea.select();
  const copied = document.execCommand("copy");
  textarea.remove();
  previousFocus?.focus?.();
  if (!copied) throw new Error("浏览器不允许访问剪贴板，请手动选择代码复制。");
}

async function openCodeExport(experiment, trigger = null) {
  const dataset = state.dataset;
  if (!dataset) {
    toast("请先上传数据或加载示例，再导出代码。", "error");
    return;
  }
  experiment = normalizeExperiment(experiment);
  const requestId = (state.codeExport.requestId || 0) + 1;
  state.codeExport.requestId = requestId;
  if (!$("#data-modal").hidden) $("#data-modal").hidden = true;
  try {
    const root = document.getElementById(`lab-${experiment}`) || document;
    const config = collectExperimentConfig(experiment, dataset, root);
    const result = normalizeExportResult(
      await generatePythonCode({ experiment, dataset, config }),
      experiment,
    );
    if (state.codeExport.requestId !== requestId || state.dataset !== dataset) return;
    const csv = toCsv(dataset);
    const summary = result.parameterSummary || exportParameterSummary(experiment, config);
    state.codeExport = {
      experiment,
      filename: safeFilename(result.filename, `class-skylery-${experiment}-reproduce`) + ".py",
      code: result.code,
      csv,
      datasetName: dataset.name || "current-dataset",
      trigger,
    };
    const modal = $("#code-export-modal");
    $("#code-export-experiment").textContent = `${EXPERIMENT_META[experiment].number} · ${EXPERIMENT_META[experiment].short}`;
    $("#code-export-dataset").textContent = dataset.name || "当前数据";
    $("#code-export-size").textContent = `${dataset.rows.length} 行 × ${dataset.columns.length} 列`;
    $("#code-export-dependencies").textContent = result.dependencies;
    $("#code-export-parameter-summary").textContent = summary;
    $("#code-export-preview").textContent = result.code;
    modal.scrollTop = 0;
    modal.hidden = false;
    document.body.classList.add("modal-open");
    $(".code-export-preview", modal).scrollTop = 0;
    window.setTimeout(() => $("#close-code-export").focus(), 0);
  } catch (error) {
    console.error(error);
    toast(error instanceof Error ? error.message : "代码生成失败", "error");
  }
}

function closeCodeExport() {
  const modal = $("#code-export-modal");
  if (!modal || modal.hidden) return;
  const trigger = state.codeExport.trigger;
  modal.hidden = true;
  document.body.classList.remove("modal-open");
  if (trigger?.isConnected) trigger.focus();
  else {
    document.querySelector(".lab-section:not([hidden]) [data-export-code]")?.focus();
  }
}

function reportActions(experiment, report) {
  const actions = $(`#result-actions-${experiment}`);
  if (!actions) return;
  actions.innerHTML = `
    <button class="button button-small button-secondary" type="button" data-export-code="${experiment}">导出代码</button>
    <button class="button button-small button-secondary" type="button" data-export-report="${experiment}">导出报告</button>
  `;
  actions.querySelector("[data-export-report]").addEventListener("click", () => {
    const filename = `class-skylery-${experiment}-${new Date().toISOString().slice(0, 10)}.md`;
    downloadFile(filename, markdownReport(experiment, report), "text/markdown;charset=utf-8");
    toast("实验报告已导出");
  });
}

function metricCards(metrics) {
  return `
    <div class="metric-grid">
      ${metrics.slice(0, 4).map((metric) => `
        <article class="metric-card">
          <span>${esc(metric.label)}</span>
          <strong>${esc(metric.value)}</strong>
          <small>${esc(metric.detail || "")}</small>
        </article>
      `).join("")}
    </div>
  `;
}

function summaryHtml(title, paragraphs, bullets = []) {
  return `
    <section class="analysis-summary ai-readable">
      <h4>${esc(title)}</h4>
      ${(Array.isArray(paragraphs) ? paragraphs : [paragraphs]).map((paragraph) => `<p>${esc(paragraph)}</p>`).join("")}
      ${bullets.length ? `<ul>${bullets.map((item) => `<li>${esc(item)}</li>`).join("")}</ul>` : ""}
    </section>
  `;
}

function chartCardsMarkup(experiment, descriptors) {
  return `
    <div class="chart-grid">
      ${descriptors.map((chart, index) => `
        <article class="chart-card ${chart.wide ? "wide" : ""}">
          <div class="chart-head">
            <div>
              <span class="chart-index">FIG. ${String(index + 1).padStart(2, "0")}</span>
              <h4>${esc(chart.title)}</h4>
            </div>
            <div class="chart-tools">
              <button class="chart-tool" type="button" data-export-chart="${chart.id}">导出 PNG</button>
            </div>
          </div>
          <div class="chart-host ${chart.size || ""}" id="${chart.id}" role="img" aria-label="${esc(chart.title)}"></div>
          <dl class="chart-reading ai-readable">
            <dt>这张图做什么</dt>
            <dd>
              <p>${esc(chart.reading)}</p>
              <p class="meaning"><strong>从当前数据看到：</strong>${esc(chart.meaning)}</p>
            </dd>
            ${chart.usage ? `<dt>实际用途</dt><dd>${esc(chart.usage)}</dd>` : ""}
            ${chart.misread ? `<dt>常见误读</dt><dd>${esc(chart.misread)}</dd>` : ""}
            ${chart.readingSteps?.length ? `
              <dt>读图步骤</dt>
              <dd>
                <ol class="chart-steps">${chart.readingSteps.map((step) => `<li>${esc(step)}</li>`).join("")}</ol>
              </dd>
            ` : ""}
          </dl>
        </article>
      `).join("")}
    </div>
  `;
}

function bindResultActions(experiment, report) {
  reportActions(experiment, report);
  $$(`#result-body-${experiment} [data-export-chart]`).forEach((button) => {
    button.addEventListener("click", () => {
      const chart = state.charts.get(button.dataset.exportChart);
      if (!chart) return;
      const url = chart.getDataURL({ type: "png", pixelRatio: 2, backgroundColor: "#fbf8f1" });
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `${button.dataset.exportChart}.png`;
      anchor.click();
    });
  });
}

function mountCharts(descriptors) {
  descriptors.forEach((descriptor) => {
    const host = document.getElementById(descriptor.id);
    if (!host) return;
    const instance = window.echarts.init(host, null, { renderer: "canvas" });
    instance.setOption(descriptor.option, true);
    state.charts.set(descriptor.id, instance);
    state.chartOptions.set(descriptor.id, descriptor.option);
    if ("ResizeObserver" in window) {
      const observer = new ResizeObserver(() => instance.resize());
      observer.observe(host);
      state.chartObservers.set(descriptor.id, observer);
    }
  });
}

function disposeCharts() {
  state.charts.forEach((chart) => chart.dispose());
  state.charts.clear();
  state.chartOptions.clear();
  state.chartObservers.forEach((observer) => observer.disconnect());
  state.chartObservers.clear();
}

function renderReport(experiment, report) {
  const body = $(`#result-body-${experiment}`);
  const charts = enrichChartDescriptors(experiment, report.charts);
  const tables = (report.tableData || []).map((table) => `
    <div class="table-card">
      ${tableToHtml(table)}
    </div>
  `).join("");
  body.innerHTML = `
    <div class="analysis-status is-success">已完成计算 · ${esc(state.dataset?.name || "")}</div>
    ${report.notes?.length ? report.notes.map((note) => `<div class="inline-notice">${esc(note)}</div>`).join("") : ""}
    ${metricCards(report.metrics)}
    ${summaryHtml(report.summaryTitle || "结果解读", report.summary, report.bullets)}
    ${chartCardsMarkup(experiment, charts)}
    ${tables}
    ${report.tables || ""}
  `;
  const enrichedReport = { ...report, charts };
  bindResultActions(experiment, enrichedReport);
  window.requestAnimationFrame(() => mountCharts(charts));
}

function renderLoading(experiment, message = "正在执行算法并准备图表…") {
  const body = $(`#result-body-${experiment}`);
  body.innerHTML = `<div class="loading-card"><i></i><span>${esc(message)}</span></div>`;
  const actions = $(`#result-actions-${experiment}`);
  actions.innerHTML = "";
}

function renderError(experiment, error) {
  const body = $(`#result-body-${experiment}`);
  const message = error instanceof Error ? error.message : String(error);
  body.innerHTML = `
    <div class="empty-state">
      <div class="empty-art" aria-hidden="true"></div>
      <h4>暂时无法完成这次分析</h4>
      <p>${esc(message || "请检查字段和参数后重试。")}</p>
      <button class="button button-secondary" type="button" data-run-empty="${experiment}">调整后重试</button>
    </div>
  `;
  state.contextSummaries[experiment] = `实验 ${experiment} 运算失败：${message}`;
}

function readChecked(name) {
  return $$(`input[name="${name}"]:checked`).map((input) => input.value);
}

function normalizeScores(values) {
  const clean = values.map(numericValue);
  const present = clean.filter((value) => value != null);
  if (!present.length) throw new Error("序列中没有可用的数值。");
  const mean = present.reduce((sum, value) => sum + value, 0) / present.length;
  const variance = present.reduce((sum, value) => sum + (value - mean) ** 2, 0) / present.length;
  const std = Math.sqrt(variance);
  return clean.map((value) => value == null ? null : (std ? (value - mean) / std : 0));
}

async function runGower(experiment) {
  const dataset = state.dataset;
  let features = readChecked("gower-feature").map((name) => {
    const index = dataset.columns.findIndex((column) => column.name === name);
    const select = $(`select[name="gower-feature-type"][data-index="${index}"]`);
    const original = dataset.columns[index];
    const type = select?.value === "boolean" && !dataset.rows.some((row) => typeof row[name] === "boolean")
      ? "categorical"
      : select?.value || original?.type || "categorical";
    return { name, label: name, type: type === "text" ? "categorical" : type, weight: 1 };
  });
  features = features.filter((feature) => feature.name);
  if (features.length < 1) throw new Error("至少选择一个参与距离计算的字段。");
  if (dataset.rows.length > 220) {
    throw new Error("Gower 会构造 N×N 矩阵，当前数据超过 220 行。请先抽样后再分析。");
  }
  const rows = dataset.rows;
  const result = computeGower(rows, features);
  const labelField = $("#gower-label")?.value || "";
  result.labels = rows.map((row, index) => sampleLabel(row, index, labelField));
  result.sampleNames = result.labels;

  const finitePairs = [];
  let incomparablePairs = 0;
  for (let row = 0; row < result.n; row += 1) {
    for (let column = row + 1; column < result.n; column += 1) {
      const distance = result.matrix[row][column];
      if (distance == null || !Number.isFinite(Number(distance))) {
        incomparablePairs += 1;
        continue;
      }
      finitePairs.push({ a: row, b: column, distance });
    }
  }
  finitePairs.sort((a, b) => a.distance - b.distance);
  const closest = finitePairs[0];
  const farthest = finitePairs[finitePairs.length - 1];
  let contributionNote = "";
  let contributionRows = [];
  if (closest && $("#gower-show-raw")?.checked) {
    const details = explainGowerPair(rows, features, closest.a, closest.b);
    const detailRows = Array.isArray(details)
      ? details
      : (details?.terms || details?.contributions || details?.fields || []);
    contributionRows = detailRows.map((item) => ({
      feature: item.feature ?? item.name,
      type: item.type,
      valueA: item.valueA == null ? "—" : String(item.valueA),
      valueB: item.valueB == null ? "—" : String(item.valueB),
      difference: item.participated === false ? "—" : number(item.difference, 3),
      contribution: item.participated === false
        ? "—"
        : number(item.contribution ?? item.weightedDifference ?? item.similarity, 4),
      participated: item.participated === false ? "否（缺失忽略）" : "是",
    }));
    if (contributionRows.length) {
      contributionNote = `最相似样本对的字段贡献表用于核对样本对差异；缺失字段不参与该样本对计算。`;
    }
  }
  const typeLabels = { numeric: "数值", categorical: "类别", boolean: "布尔" };
  const coverageRows = features.map((feature) => {
    const range = result.ranges?.[feature.name];
    const distribution = result.distributions?.[feature.name];
    const uniqueCount = distribution?.frequencies
      ? Object.keys(distribution.frequencies).length
      : distribution?.bins?.length;
    const coverage = feature.type === "numeric" && range
      ? `${number(range.min, 3)} – ${number(range.max, 3)}`
      : uniqueCount != null
        ? `${uniqueCount} 个取值`
        : "—";
    const missing = result.missingByFeature?.[feature.name] ?? 0;
    return {
      feature: feature.name,
      type: typeLabels[feature.type] || feature.type,
      coverage,
      missing,
      missingRate: pct(missing / Math.max(1, result.n)),
      weight: number(feature.weight ?? 1, 2),
    };
  });
  const labelFieldsSelected = features
    .map((feature) => feature.name)
    .filter((name) => /^(hired|approved|buys_computer|play|species|wine_class)$/i.test(name));
  const tableData = [
    {
      title: "参与距离计算的字段概览",
      caption: "数值字段按本次最小值—最大值跨度缩放；类别和布尔字段按相同或不同计分。表格展示当前选择，而不是数据全表的所有列。",
      columns: [
        { key: "feature", label: "字段" },
        { key: "type", label: "类型" },
        { key: "coverage", label: "覆盖范围 / 取值数" },
        { key: "missing", label: "缺失数", align: "right" },
        { key: "missingRate", label: "缺失率", align: "right" },
        { key: "weight", label: "当前权重", align: "right" },
      ],
      rows: coverageRows,
    },
  ];
  if (contributionRows.length) {
    tableData.push({
      title: "最相似样本对的逐字段贡献",
      caption: `样本 ${result.labels[closest.a]} 与 ${result.labels[closest.b]}；贡献按样本对实际可用字段重新等权平均，缺失字段不参与本行计算。`,
      columns: [
        { key: "feature", label: "字段" },
        { key: "type", label: "类型" },
        { key: "valueA", label: "样本 A 值" },
        { key: "valueB", label: "样本 B 值" },
        { key: "difference", label: "归一化差", align: "right" },
        { key: "contribution", label: "本次贡献", align: "right" },
        { key: "participated", label: "是否参与" },
      ],
      rows: contributionRows,
    });
  }
  const descriptors = [
    {
      id: `${experiment}-distance`,
      title: "Gower 相异度矩阵",
      option: charts.gowerHeatmapOption(result, "distance"),
      reading: "整张热力图同时比较所有样本。对角线为 0；格子越深，两个样本在所选字段上的差异越大。",
      meaning: closest && farthest
        ? `当前 ${result.n} 个样本中，距离最小的一对是 ${result.labels[closest.a]} ↔ ${result.labels[closest.b]}（${number(closest.distance, 3)}），最大的一组是 ${result.labels[farthest.a]} ↔ ${result.labels[farthest.b]}（${number(farthest.distance, 3)}）。`
        : "当前没有样本对共享至少一个有效字段，距离无法计算；不要把空白格解释为完全相同。",
      wide: true,
    },
    {
      id: `${experiment}-similarity`,
      title: "Gower 相似矩阵（1 − 距离）",
      option: charts.gowerHeatmapOption(result, "similarity"),
      reading: "相似度由 1 减去 Gower 距离得到。它保持同一排序，数值越大表示两个样本越像。",
      meaning: "相似矩阵与距离矩阵完全互补。检查二者颜色方向相反，可验证转换没有改变样本间关系。",
    },
    {
      id: `${experiment}-nearest`,
      title: "每个样本的最近邻",
      option: charts.gowerNearestOption(result, features),
      reading: "每根柱子表示一个样本到其最相似邻居的距离。柱子越短，说明该样本在数据中越容易找到“近亲”。",
      meaning: result.nearest?.length
        ? (() => {
          const nearestDistances = result.nearest
            .map((item) => item.distance)
            .filter((value) => value != null && Number.isFinite(Number(value)));
          return nearestDistances.length
            ? `最近邻距离的范围为 ${number(Math.min(...nearestDistances), 3)}–${number(Math.max(...nearestDistances), 3)}。较短的长条可优先检查是否存在重复对象或强相似群。`
            : "没有样本能找到具备共同有效字段的邻居，因此最近邻距离不可计算。";
        })()
        : "没有样本能找到具备共同有效字段的邻居，因此最近邻距离不可计算。",
    },
    {
      id: `${experiment}-distribution`,
      title: "样本对距离分布",
      option: charts.gowerDistributionOption(result),
      reading: "直方图把全部样本对按距离分组。集中在一侧表示样本整体接近；长尾往往意味着离群对象。",
      meaning: "分布形状比单个最小距离更能反映数据整体结构。若尾部很长，可回到热力图定位离群样本。",
    },
  ];
  return {
    metrics: [
      { label: "样本数", value: String(result.n), detail: `${features.length} 个属性` },
      { label: "最小成对距离", value: closest ? number(closest.distance, 3) : "—", detail: closest ? `${truncate(result.labels[closest.a], 10)} ↔ ${truncate(result.labels[closest.b], 10)}` : "无可比较样本对" },
      { label: "最大距离", value: farthest ? number(farthest.distance, 3) : "—", detail: "样本差异最大" },
      { label: "距离范围", value: finitePairs.length ? "0–1" : "—", detail: incomparablePairs ? `另有 ${incomparablePairs} 对不可比较` : "已按可用字段归一化" },
    ],
    summaryTitle: "距离结构告诉我们什么",
    summary: `Gower 将 ${result.n} 个样本和 ${features.length} 个属性压缩成 ${result.n}×${result.n} 的距离矩阵。每个格子的值已经综合数值缩放与类别异同，不需要再假设所有属性都是连续数值。`,
    bullets: [
      closest ? `最相似样本对为 ${result.labels[closest.a]} 与 ${result.labels[closest.b]}，距离 ${number(closest.distance, 4)}。` : "",
      incomparablePairs
        ? `${incomparablePairs} 个样本对没有任何共同有效字段，距离和相似度保留为空值，不当作 0 或 1。`
        : "缺失值按样本对单独忽略，因此不同格子参与计算的字段数可能不同，并按剩余可用字段重新等权平均。",
      "Gower 距离依赖字段选择与数值范围；替换字段集合后，需要重新解释整张矩阵。",
    ].filter(Boolean),
    notes: [
      ...contributionNote ? [contributionNote] : [],
      ...labelFieldsSelected.length
        ? [`当前把结果字段「${labelFieldsSelected.join("、")}」纳入距离。用于无监督结构探索时通常应移除结果列，避免把已知标签当作相似性依据。`]
        : [],
      ...features.some((feature) => rows.some((row) => {
        const raw = row[feature.name];
        if (feature.type === "numeric") return numericValue(raw) == null;
        return raw == null || String(raw).trim() === "";
      }))
        ? ["部分字段含缺失值：对应样本对会忽略该字段，并对剩余可用字段重新等权平均；若没有共同有效字段，则该对不可比较。"]
        : [],
    ],
    charts: descriptors,
    tableData,
    contextSummary: `Gower 实验：${result.n} 个样本、${features.length} 个字段；最小成对距离 ${closest ? number(closest.distance, 4) : "无"}，最大距离 ${farthest ? number(farthest.distance, 4) : "无"}；不可比较样本对 ${incomparablePairs} 个。`,
  };
}

async function runPCAExperiment(experiment) {
  const dataset = state.dataset;
  const features = readChecked("pca-feature").map((name) => ({ name, label: name, type: "numeric" }));
  if (features.length < 2) throw new Error("PCA 至少需要选择两个数值字段。");
  if (dataset.rows.length > 5000) throw new Error("PCA 当前最多处理 5000 行，请先抽样。");
  const standardize = $("#pca-standardize")?.checked ?? true;
  const featureNames = features.map((feature) => feature.name);
  const retainedRows = dataset.rows.filter((row) => featureNames.every((name) => numericValue(row[name]) != null));
  const dropped = dataset.rows.length - retainedRows.length;
  if (retainedRows.length < 2) throw new Error("删除缺失行后不足 2 个样本，无法计算 PCA。");
  const result = runPCA(retainedRows, features, { standardize });
  const noVariance = !(Number(result.totalVariance) > 1e-12);
  result.labels = retainedRows.map((row, index) => sampleLabel(row, index, preferredLabelColumn(dataset)));
  result.sampleNames = result.labels;
  result.retainedIndices = retainedRows.map((row) => dataset.rows.indexOf(row));
  const explained = result.explained.map((value) => Math.abs(value) <= 1.00001 ? value : value / 100);
  const cumulative = result.cumulative?.length
    ? result.cumulative.map((value) => Math.abs(value) <= 1.00001 ? value : value / 100)
    : explained.reduce((list, value) => {
      list.push((list[list.length - 1] || 0) + value);
      return list;
    }, []);
  result.explained = explained;
  result.cumulative = cumulative;
  const colorField = $("#pca-color")?.value || "";
  const firstTwo = cumulative[Math.min(1, cumulative.length - 1)] || 0;
  const indexFor80 = noVariance ? -1 : cumulative.findIndex((value) => value >= 0.799999);
  const dimsFor80 = indexFor80 >= 0 ? indexFor80 + 1 : null;
  const topFeature = noVariance ? null : features
    .map((feature, index) => ({ name: feature.name, value: Math.abs(Array.isArray(result.loadings?.[index]) ? result.loadings[index][0] : result.loadings?.[index]?.pc1 ?? result.vectors?.[index]?.[0] ?? 0) }))
    .sort((a, b) => b.value - a.value)[0];
  const descriptors = [
    {
      id: `${experiment}-scree`,
      title: "碎石图与累计方差解释率",
      option: charts.pcaScreeOption(result),
      reading: "橙色柱表示单个主成分解释的方差比例，折线表示保留到该维时的累计比例。寻找柱子骤降的“肘部”和累计值的平台。",
      meaning: noVariance
        ? "所选特征在保留样本中没有方差，所有特征值为 0；碎石图没有可用于确定主成分方向的信号。"
        : `PC1 解释 ${pct(explained[0])}，PC2 解释 ${pct(explained[1])}，前两维合计 ${pct(firstTwo)}；${dimsFor80
          ? `达到 80% 约需 ${dimsFor80} 个主成分。`
          : "保留全部主成分后累计解释率仍未达到 80%。"}`,
      wide: true,
    },
    {
      id: `${experiment}-scatter`,
      title: "样本在前两个主成分上的得分",
      option: charts.pcaScatterOption(result, retainedRows, colorField),
      reading: "每个点是一条样本在 PC1、PC2 上的新坐标。距离近的点在主要方差方向上相似；颜色可检查已知类别是否自然分开。",
      meaning: noVariance
        ? "所有样本在新坐标中都落在原点；由于没有方差，这张图不能用于区分样本或解释主成分方向。"
        : colorField
          ? `散点按「${colorField}」着色，可用于比较类别分布；点群分离表示该类别在该二维平面上较有区分度，但二维投影仍可能把重叠类别拉开或压近。`
          : "未指定颜色字段，所有样本使用同一颜色。可以返回上方为分类字段着色，检查它是否与主成分方向一致。",
    },
    {
      id: `${experiment}-loadings`,
      title: "原始特征在主成分上的载荷",
      option: charts.pcaLoadingsOption(result),
      reading: "载荷表示原始特征与主成分的相关方向与强弱。绝对值越大，该字段越推动 PC1 或 PC2；符号相反表示方向相反。",
      meaning: noVariance
        ? "总方差为 0 时特征值全部为 0，载荷无法区分哪个特征真正推动主成分；不能据此选“贡献最大”的字段。"
        : topFeature
          ? `对 PC1 贡献最大的特征是「${topFeature.name}」（绝对载荷 ${number(topFeature.value, 3)}）。可结合载荷正负解释散点轴的物理方向。`
          : "观察哪些原特征主导了前两个主成分。",
    },
    {
      id: `${experiment}-correlation`,
      title: "原始特征相关性",
      option: charts.pcaCorrelationOption(result),
      reading: "橙色为强正相关，蓝色为强负相关，浅色接近不相关。高相关特征提供重复信息，会让 PCA 把较多方差分配给同一方向。",
      meaning: "相关性矩阵只描述线性关系。接近 ±1 的特征对可以互相解释，但非线性关系未必在矩阵中显现。",
    },
  ];
  const componentRows = result.values.map((eigenvalue, index) => ({
    component: `PC${index + 1}`,
    eigenvalue: number(eigenvalue, 4),
    explained: pct(explained[index]),
    cumulative: pct(cumulative[index]),
    reached80: cumulative[index] >= 0.799999 ? "是" : "否",
  }));
  const loadingRows = features.map((feature, featureIndex) => ({
    feature: feature.name,
    pc1: number(result.loadings?.[featureIndex]?.[0], 4),
    pc2: result.loadings?.[featureIndex]?.[1] == null
      ? "—"
      : number(result.loadings[featureIndex][1], 4),
    pc1Raw: Math.abs(Number(result.loadings?.[featureIndex]?.[0]) || 0),
    pc2Raw: Math.abs(Number(result.loadings?.[featureIndex]?.[1]) || 0),
  })).sort((a, b) => b.pc1Raw - a.pc1Raw || b.pc2Raw - a.pc2Raw)
    .map(({ pc1Raw, pc2Raw, ...row }) => row);
  const tableData = [
    {
      title: "主成分方差解释表",
      caption: noVariance
        ? "所选特征没有方差，特征值与解释率全部为 0；这不是有效的降维方向，也不能据此解释信息保留比例。"
        : "累计解释率回答“保留这些维度概括了多少原始方差”，不等同于分类准确率或业务预测能力。",
      columns: [
        { key: "component", label: "主成分" },
        { key: "eigenvalue", label: "特征值", align: "right" },
        { key: "explained", label: "单维解释率", align: "right" },
        { key: "cumulative", label: "累计解释率", align: "right" },
        { key: "reached80", label: "达到 80%" },
      ],
      rows: componentRows,
    },
    {
      title: "前两个主成分的原始特征载荷",
      caption: "按 PC1 载荷绝对值排序。正负号表示方向，绝对值越大表示该特征越能推动对应主成分；这些数值不是因果权重。",
      columns: [
        { key: "feature", label: "原始特征" },
        { key: "pc1", label: "PC1 载荷", align: "right" },
        { key: "pc2", label: "PC2 载荷", align: "right" },
      ],
      rows: loadingRows,
    },
  ];
  return {
    metrics: [
      { label: "有效样本", value: String(result.n), detail: dropped ? `剔除 ${dropped} 行缺失` : "无缺失行" },
      { label: "PC1 解释率", value: noVariance ? "不适用" : pct(explained[0]), detail: noVariance ? "数据无方差" : "第一主成分" },
      { label: "PC1 + PC2", value: noVariance ? "不适用" : pct(firstTwo), detail: noVariance ? "方向不可解释" : "二维保留信息" },
      { label: "达到 80%", value: noVariance ? "不适用" : (dimsFor80 ? `${dimsFor80} 维` : "未达到"), detail: `原始 ${features.length} 维` },
    ],
    summaryTitle: "降维保留了多少，又损失了什么",
    summary: noVariance
      ? `所选 ${features.length} 个特征在 ${result.n} 条完整样本中没有方差，因此特征值和全部解释率均为 0。虽然算法仍返回正交向量，但主成分方向不可解释，不能把全零载荷当作有效降维结果。`
      : `${standardize ? "标准化后的" : "中心化后保留原始量纲的"} ${features.length} 个特征被重新组合为 ${result.values.length} 个正交主成分。前两个主成分保留了 ${pct(firstTwo)} 的原始方差，因此散点图适合观察主要结构，但仍有 ${pct(Math.max(0, 1 - firstTwo))} 的信息不在平面内。`,
    bullets: [
      noVariance
        ? "数据没有方差，不存在可解释的“差异最大方向”。"
        : `PC1 解释 ${pct(explained[0])} 的方差，是样本差异最大的单一方向。`,
      noVariance
        ? "应先检查特征是否恒定、样本是否完全相同或选列是否错误。"
        : `PC2 解释 ${pct(explained[1])}，且与 PC1 正交。`,
      "方差解释率描述信息保留比例，不直接等于预测准确率或业务价值。",
    ],
    notes: [
      ...dropped ? [`有 ${dropped} 行因至少一个所选特征缺失而整行剔除。`] : [],
      ...(!standardize ? ["未启用标准化，原始量纲较大的字段会主导方差。"] : []),
    ],
    charts: descriptors,
    tableData,
    contextSummary: `PCA 实验：${result.n} 个样本、${features.length} 维；${noVariance ? "所选特征无方差，主成分方向不可解释" : `PC1 解释 ${pct(explained[0])}，PC2 解释 ${pct(explained[1])}，前两维累计 ${pct(firstTwo)}`}。`,
  };
}

async function runDTWExperiment(experiment) {
  const dataset = state.dataset;
  const inferred = inferDTWConfig(dataset);
  const mode = $('input[name="dtw-mode"]:checked')?.value || inferred.mode;
  const config = mode === "long"
    ? {
      mode,
      seriesField: $("#dtw-series-field")?.value || inferred.seriesField,
      valueField: $("#dtw-value-field")?.value || inferred.valueField,
      orderField: $("#dtw-order-field")?.value ?? inferred.orderField,
    }
    : {
      mode,
      fieldA: $("#dtw-field-a")?.value || inferred.fieldA,
      fieldB: $("#dtw-field-b")?.value || inferred.fieldB,
      orderField: $("#dtw-order-field")?.value ?? inferred.orderField,
    };
  const extracted = extractDTWSeries(dataset, config);
  let allSeries = extracted.allSeries;
  let seriesA = [...extracted.seriesA];
  let seriesB = [...extracted.seriesB];
  const nameA = extracted.nameA;
  const nameB = extracted.nameB;
  if (Math.max(seriesA.length, seriesB.length) > 800) {
    throw new Error("单条序列超过 800 点，DTW 矩阵会过大。请先抽样或分段。");
  }
  const normalize = $("#dtw-normalize")?.checked ?? false;
  const rawA = [...seriesA];
  const rawB = [...seriesB];
  if (normalize) {
    seriesA = normalizeScores(seriesA);
    seriesB = normalizeScores(seriesB);
    allSeries = allSeries.map((item) => ({ ...item, values: normalizeScores(item.values) }));
  }
  const windowInput = Number($("#dtw-window")?.value || 0);
  const windowSize = windowInput > 0 ? windowInput : Infinity;
  const result = runDTW(seriesA, seriesB, { window: windowSize });
  const multiple = compareDTWSeries(allSeries, { window: windowSize });
  const repeatedA = new Set(result.path.map((step) => step.i)).size < result.path.length;
  const repeatedB = new Set(result.path.map((step) => step.j)).size < result.path.length;
  const rankRows = Array.isArray(multiple)
    ? multiple
    : multiple?.comparisons || multiple?.distances || multiple?.results || [];
  const rankedRows = [...rankRows].sort((a, b) => (a.distance ?? Infinity) - (b.distance ?? Infinity));
  const baselineName = rankRows[0]?.baseline || allSeries[0]?.name || "第一条序列";
  const pathDirection = (previous, current) => {
    if (!previous) return "起点";
    const advanceA = current.i - previous.i;
    const advanceB = current.j - previous.j;
    if (advanceA === 1 && advanceB === 1) return "同步前进";
    if (advanceA === 1 && advanceB === 0) return "仅 A 前进（B 重复匹配）";
    if (advanceA === 0 && advanceB === 1) return "仅 B 前进（A 重复匹配）";
    return "—";
  };
  const selectedPathIndices = new Set();
  if (result.path.length <= 14) {
    result.path.forEach((_step, index) => selectedPathIndices.add(index));
  } else {
    selectedPathIndices.add(0);
    selectedPathIndices.add(result.path.length - 1);
    for (let slot = 1; slot <= 6; slot += 1) {
      selectedPathIndices.add(Math.round((slot / 7) * (result.path.length - 1)));
    }
    [...result.path.keys()]
      .sort((left, right) => (result.path[right].localCost ?? 0) - (result.path[left].localCost ?? 0))
      .slice(0, 6)
      .forEach((index) => selectedPathIndices.add(index));
  }
  const sampledPathRows = [...selectedPathIndices]
    .sort((left, right) => left - right)
    .map((index) => {
      const step = result.path[index];
      return {
        step: index + 1,
        positionA: step.i + 1,
        positionB: step.j + 1,
        valueA: number(seriesA[step.i], 4),
        valueB: number(seriesB[step.j], 4),
        localCost: number(step.localCost, 4),
        total: number(step.total, 4),
        direction: pathDirection(result.path[index - 1], step),
      };
    });
  const rankTableRows = rankedRows.map((item, index) => ({
    rank: index + 1,
    series: item.name || item.label || `序列 ${index + 2}`,
    distance: number(item.distance, 4),
    normalizedDistance: number(
      item.normalizedDistance
      ?? (item.distance != null && item.pathLength
        ? item.distance / (seriesA.length + item.pathLength)
        : null),
      4,
    ),
    pathLength: item.pathLength ?? item.path?.length ?? "—",
  }));
  const tableData = [
    {
      title: "最优弯曲路径关键步骤",
      caption: `路径共 ${result.path.length} 步；表格在长路径中选取起点、终点、均匀间隔步骤与局部代价较高的步骤，数值为本次${normalize ? "标准化后" : "原始"}序列。`,
      columns: [
        { key: "step", label: "步骤", align: "right" },
        { key: "positionA", label: `${truncate(nameA, 12)} 位置`, align: "right" },
        { key: "positionB", label: `${truncate(nameB, 12)} 位置`, align: "right" },
        { key: "valueA", label: `${truncate(nameA, 12)} 值`, align: "right" },
        { key: "valueB", label: `${truncate(nameB, 12)} 值`, align: "right" },
        { key: "localCost", label: "局部代价", align: "right" },
        { key: "total", label: "累计代价", align: "right" },
        { key: "direction", label: "前进方式" },
      ],
      rows: sampledPathRows,
    },
  ];
  if (rankTableRows.length) {
    tableData.push({
      title: "多序列 DTW 距离对照",
      caption: `均以「${baselineName}」为基准、使用相同窗口和${normalize ? "标准化" : "原始尺度"}设置。归一化距离定义为距离 ÷（两序列长度之和），用于降低长度差带来的直接量级影响，不是“平均每步代价”。`,
      columns: [
        { key: "rank", label: "距离名次", align: "right" },
        { key: "series", label: "比较序列" },
        { key: "distance", label: "DTW 距离", align: "right" },
        { key: "normalizedDistance", label: "归一化距离", align: "right" },
        { key: "pathLength", label: "路径步数", align: "right" },
      ],
      rows: rankTableRows,
    });
  }
  const descriptors = [
    {
      id: `${experiment}-series`,
      title: `${nameA} 与 ${nameB} 的${normalize ? "标准化后" : "原始"}形状`,
      option: charts.dtwSeriesOption(seriesA, seriesB, nameA, nameB),
      reading: `在同一条轴上观察两条曲线。它展示${normalize ? "标准化后" : "原始尺度"}的峰谷位置、长度和节奏差异，是解释 DTW 对齐路径的参照。`,
      meaning: `${nameA} 有 ${seriesA.length} 个观测，${nameB} 有 ${seriesB.length} 个观测。${normalize ? "当前图表使用 Z-score 标准化后的值。" : "当前图表保留原始数值尺度。"}`,
      wide: true,
    },
    {
      id: `${experiment}-path`,
      title: "最优弯曲路径",
      option: charts.dtwPathOption(result, nameA, nameB),
      reading: "每个点是一组匹配位置 (i, j)。连续路径从起点走到终点；斜线表示同速前进，水平或竖直段表示一侧被重复匹配。",
      meaning: `最优路径共 ${result.path.length} 步，${repeatedA ? `${nameB} 的多个时点匹配到 ${nameA}` : "两点基本一对一"}；${repeatedB ? `${nameA} 的多个时点匹配到 ${nameB}` : "两侧没有明显单点对多点"}。`,
    },
    {
      id: `${experiment}-cost`,
      title: "累计代价矩阵",
      option: charts.dtwCostMatrixOption(result),
      reading: "热力图的每个格子表示从起点累加到当前位置的最小代价。越深的区域通常累计误差越大，最优路径已叠加其中。",
      meaning: `终点累计代价为 ${number(result.distance, 4)}。${windowSize === Infinity ? "当前未施加窗口限制，允许整张表内的任意合法路径。" : `当前窗口限制为 ${windowInput}，路径被约束在对角线附近。`}`,
      wide: true,
    },
  ];
  return {
    metrics: [
      { label: "DTW 距离", value: number(result.distance, 4), detail: normalize ? "标准化序列" : "原始尺度" },
      { label: "路径步数", value: String(result.path.length), detail: `长度 ${seriesA.length} × ${seriesB.length}` },
      { label: "序列长度", value: `${seriesA.length} / ${seriesB.length}`, detail: `${truncate(nameA, 9)} / ${truncate(nameB, 9)}` },
      { label: "窗口", value: windowSize === Infinity ? "不限" : String(windowInput), detail: "Sakoe–Chiba" },
    ],
    summaryTitle: "时间轴怎样伸缩后完成对齐",
    summary: `${nameA} 与 ${nameB} 的最优路径累计代价为 ${number(result.distance, 4)}，由 ${result.path.length} 个匹配步骤组成。DTW 允许一对一、一对多和多对一，因此形状相似但节奏不同的局部峰谷可以对应起来。`,
    bullets: [
      "路径必须从 (1, 1) 出发并在末尾结束，每一步只能向右、向下或斜向右下移动。",
      normalize ? "本次先分别做 Z-score 标准化，距离重点反映形状而不是绝对幅值。" : "本次保留原始幅值，距离同时包含水平和垂直差异。",
      "DTW 距离本身不是相似度的固定比例，比较不同数据集前应保持相同预处理与窗口设置。",
    ],
    notes: [
      ...rankedRows.length > 2
        ? [`多序列以「${baselineName}」为共同基准时，距离最小的是「${rankedRows[0].name || rankedRows[0].label || "—"}」（${number(rankedRows[0].distance, 4)}），最大的是「${rankedRows[rankedRows.length - 1].name || rankedRows[rankedRows.length - 1].label || "—"}」（${number(rankedRows[rankedRows.length - 1].distance, 4)}）。`]
        : [],
      "更换标准化、局部代价、窗口或基准序列后，DTW 距离和名次都可能变化；只应在相同设置内比较。",
    ],
    charts: descriptors,
    tableData,
    contextSummary: `DTW 实验：${nameA}（${seriesA.length} 点）与 ${nameB}（${seriesB.length} 点），窗口 ${windowSize === Infinity ? "不限" : windowInput}，${normalize ? "已" : "未"}标准化，距离 ${number(result.distance, 4)}，路径 ${result.path.length} 步。`,
  };
}

async function runTreesExperiment(experiment) {
  const dataset = state.dataset;
  const target = $("#tree-target")?.value;
  if (!target) throw new Error("请选择分类目标字段。");
  const selectedFeatures = readChecked("tree-feature");
  if (!selectedFeatures.length) throw new Error("至少选择一个训练特征。");
  const features = selectedFeatures.map((name) => dataset.columns.find((column) => column.name === name)).filter(Boolean);
  const rows = dataset.rows.filter((row) => row[target] != null && String(row[target]).trim() !== "");
  const labels = sortedUnique(rows, target);
  if (labels.length < 2) throw new Error("目标列只包含一个类别，无法训练分类树。");
  if (labels.length > 20) throw new Error("目标类别超过 20 个，请在参数区选择一个类别数更少的目标字段。");
  if (rows.length > 500) throw new Error("当前教学版决策树最多处理 500 行，请先抽样。");
  const maxDepth = Math.max(1, Math.min(12, Number($("#tree-depth")?.value || 5)));
  const minLeaf = Math.max(1, Number($("#tree-min-leaf")?.value || 1));
  const loo = $("#tree-loo")?.checked ?? true;
  const results = compareDecisionTrees(rows, features, target, { maxDepth, minLeaf, loo, maxLooRows: 200 });
  const items = Array.isArray(results) ? results : results.models || results.results || Object.values(results);
  if (!items?.length) throw new Error("没有返回可用的决策树结果。");
  const looAvailable = items.some((item) => item.loo && !item.loo.skipped);
  const evaluationFor = (item) => {
    const hasLoo = Boolean(item.loo && !item.loo.skipped);
    return {
      source: hasLoo ? "留一法" : "训练集",
      accuracy: hasLoo ? item.loo.accuracy : item.accuracy,
      macroF1: hasLoo ? item.loo.macroF1 : item.macroF1,
      hasLoo,
    };
  };
  const best = [...items].sort((a, b) => {
    const left = evaluationFor(a);
    const right = evaluationFor(b);
    if (looAvailable && left.hasLoo !== right.hasLoo) return left.hasLoo ? -1 : 1;
    return (right.accuracy ?? -1) - (left.accuracy ?? -1)
      || (right.macroF1 ?? -1) - (left.macroF1 ?? -1)
      || (a.nodeCount ?? Infinity) - (b.nodeCount ?? Infinity);
  })[0];
  const bestEvaluation = evaluationFor(best);
  const bestName = best.label || ALGORITHM_LABEL[best.algorithm] || best.algorithm;
  const selectionLabel = looAvailable
    ? "本次设置下留一准确率最高"
    : "当前训练评估中准确率最高";
  const bestTopFeature = (best.featureImportance || [])
    .find((entry) => Number(entry.importance) > 1e-12);
  const accuracyDifference = (item) => {
    if (!item.loo || item.loo.skipped) return "—";
    const gap = (item.loo.accuracy - item.accuracy) * 100;
    return `${gap > 0 ? "+" : ""}${gap.toFixed(1)} 个百分点`;
  };
  const evaluationRows = items.map((item) => ({
    algorithm: item.label || ALGORITHM_LABEL[item.algorithm] || item.algorithm,
    trainAccuracy: pct(item.accuracy),
    looAccuracy: item.loo && !item.loo.skipped ? pct(item.loo.accuracy) : "未评估",
    trainMacroF1: number(item.macroF1, 3),
    looMacroF1: item.loo && !item.loo.skipped ? number(item.loo.macroF1, 3) : "未评估",
    accuracyDifference: accuracyDifference(item),
    nodes: item.nodeCount ?? "—",
    leaves: item.leafCount ?? "—",
    depth: item.depth ?? "—",
  }));
  const importanceNames = [...new Set([
    ...features.map((feature) => feature.name),
    ...items.flatMap((item) => (item.featureImportance || []).map((entry) => entry.feature)),
  ])];
  const importanceRows = importanceNames.map((feature) => {
    const values = {};
    let sortValue = -1;
    items.forEach((item) => {
      const found = (item.featureImportance || []).find((entry) => entry.feature === feature);
      const raw = found?.importance;
      values[item.algorithm] = raw == null ? "—" : number(raw, 3);
      if (raw != null && raw > sortValue) sortValue = raw;
    });
    return {
      feature,
      id3: values.id3 ?? "—",
      c45: values.c45 ?? "—",
      cart: values.cart ?? "—",
      sortValue,
    };
  }).sort((a, b) => b.sortValue - a.sortValue)
    .map(({ sortValue, ...row }) => row);
  const descriptors = [
    {
      id: `${experiment}-compare`,
      title: "三种准则的对比",
      option: charts.treeCompareOption(items),
      reading: "同一数据、深度与特征集合下并排比较评估指标和树规模。指标越高越好，树越小越易解释。",
      meaning: looAvailable
        ? `本次设置下留一准确率最高的是 ${bestName}（准确率 ${pct(bestEvaluation.accuracy)}，宏 F1 ${number(bestEvaluation.macroF1, 3)}）。这是当前数据与参数预算下的比较，不是算法普遍排名。`
        : `本次未执行留一法，当前只展示训练集指标；当前训练准确率最高的是 ${bestName}（准确率 ${pct(bestEvaluation.accuracy)}，宏 F1 ${number(bestEvaluation.macroF1, 3)}）。`,
      wide: true,
    },
    ...items.map((item, index) => ({
      id: `${experiment}-tree-${item.algorithm || index}`,
      title: `${item.label || ALGORITHM_LABEL[item.algorithm] || item.algorithm} · 树结构`,
      option: charts.treeOption(item.tree, item.label || ALGORITHM_LABEL[item.algorithm] || item.algorithm),
      reading: "内部节点写出该节点选择的分裂字段与阈值，叶子写出最终预测类别。节点的样本数和不纯度帮助判断每次分裂是否有效。",
      meaning: `${item.label || item.algorithm} 共 ${item.leafCount ?? "—"} 个叶节点、最大深度 ${item.depth ?? "—"}；根节点准则值为 ${number(item.rootCriterion?.value, 4)}。`,
      wide: true,
      size: "tall",
    })),
    {
      id: `${experiment}-importance`,
      title: `${best.label || best.algorithm} · 特征重要性`,
      option: charts.treeImportanceOption(best),
      reading: "按准则下降的加权贡献排序。它表示模型在这份数据上有多依赖某字段，不代表因果作用大小。",
      meaning: bestTopFeature
        ? `当前 ${bestName} 中依赖最多的是「${bestTopFeature.feature}」（重要性 ${number(bestTopFeature.importance, 3)}）。相关字段可能互相替代，交换或删列后排序可能变化。`
        : "当前树没有形成可归因于输入字段的分裂，重要性均为 0 或不可用。",
    },
    {
      id: `${experiment}-confusion`,
      title: `${best.label || best.algorithm} · 混淆矩阵`,
      option: charts.confusionMatrixOption(best.loo && !best.loo.skipped
        ? { ...best, confusionMatrix: best.loo.confusionMatrix, labels: best.loo.labels, loo: best.loo }
        : { ...best, loo: { skipped: true } }),
      reading: "行为真实类别，列为预测类别，对角线是正确判断。非对角线格子暴露了具体哪两类容易混淆。",
      meaning: bestEvaluation.hasLoo ? "该矩阵来自留一法预测，因此每个格子都是一次“模型没见过这条样本”的判断。" : "本次未启用或跳过留一法，矩阵来自训练集预测，可能比真实泛化更乐观。",
    },
  ];
  const tableData = [
    {
      title: "三种树的结构与评估对照",
      caption: `相同数据、最大深度 ${maxDepth}、最少叶 ${minLeaf} 个的设置下比较。“准确率差”定义为留一准确率减训练准确率；未执行留一法时标为“未评估”，不会当作 0。小样本上单次准确率差异可能只是划分波动。`,
      columns: [
        { key: "algorithm", label: "算法" },
        { key: "trainAccuracy", label: "训练准确率", align: "right" },
        { key: "looAccuracy", label: "留一准确率", align: "right" },
        { key: "trainMacroF1", label: "训练宏 F1", align: "right" },
        { key: "looMacroF1", label: "留一宏 F1", align: "right" },
        { key: "accuracyDifference", label: "准确率差", align: "right" },
        { key: "nodes", label: "节点数", align: "right" },
        { key: "leaves", label: "叶节点", align: "right" },
        { key: "depth", label: "深度", align: "right" },
      ],
      rows: evaluationRows,
    },
    {
      title: "三种树共享字段的重要性对照",
      caption: "重要性按各算法自身分裂准则的加权贡献归一化。不同准则的量纲不直接可比，这张表用于比较同一算法内部重视哪些字段，以及三种结构是否采用不同线索。",
      columns: [
        { key: "feature", label: "字段" },
        { key: "id3", label: "ID3", align: "right" },
        { key: "c45", label: "C4.5", align: "right" },
        { key: "cart", label: "CART", align: "right" },
      ],
      rows: importanceRows,
    },
  ];
  return {
    metrics: [
      { label: "样本 / 类别", value: `${rows.length} / ${labels.length}`, detail: "分类任务" },
      { label: "当前最高表现", value: bestName, detail: selectionLabel },
      { label: "准确率", value: pct(bestEvaluation.accuracy), detail: bestEvaluation.source },
      { label: "宏 F1", value: number(bestEvaluation.macroF1, 3), detail: "每类同等加权" },
    ],
    summaryTitle: "三条准则的差异落在哪里",
    summary: `在最大深度 ${maxDepth}、最少叶节点 ${minLeaf} 的设置下，三种树给出了各自的特征选择顺序。ID3 直接用信息增益，C4.5 额外惩罚分裂本身的复杂度，CART 用 Gini 杂质并形成二叉树。`,
    bullets: [
      `${bestName} ${selectionLabel}，但这不意味着它在所有数据或所有准则下都更优。`,
      "根节点准则值只在同一算法内部可直接比较；不同准则的量纲与方向需要结合具体指标阅读。",
      "特征重要性描述树的预测依赖，不是因果效应。",
    ],
    notes: [
      ...items.some((item) => item.loo?.skipped) ? ["样本或计算规模超过留一法预算，部分或全部模型仅展示训练集结果。"] : [],
      "教学实现让 ID3、C4.5、CART 都可处理数值阈值，便于做公平对比；C4.5 此处采用增益率，不包含完整悲观剪枝。",
    ],
    charts: descriptors,
    tableData,
    contextSummary: `决策树实验：${rows.length} 个样本，目标「${target}」共 ${labels.length} 类，最大深度 ${maxDepth}；${selectionLabel} ${bestName}，${bestEvaluation.source}准确率 ${pct(bestEvaluation.accuracy)}，宏 F1 ${number(bestEvaluation.macroF1, 3)}。`,
  };
}

function projectionPointsForClustering(dataset, featureNames, standardizedRows, retainedRows, standardize) {
  if (featureNames.length === 2) {
    return {
      points: standardizedRows.map((row) => [row[0], row[1]]),
      note: standardize ? "二维坐标直接对应两个标准化特征。" : "二维坐标直接对应两个原始数值特征。",
    };
  }
  const pca = runPCA(
    retainedRows,
    featureNames.map((name) => ({ name, label: name, type: "numeric" })),
    { standardize },
  );
  const scores = pca.scores.map((score) => [score[0] ?? 0, score[1] ?? 0]);
  return {
    points: scores,
    note: `聚类按全部 ${featureNames.length} 个${standardize ? "标准化" : "原始尺度"}特征计算；散点图以 PCA 前两个主成分展示，仅用于观察，不参与距离计算。`,
  };
}

async function runClusterExperiment(experiment) {
  const dataset = state.dataset;
  const featureNames = readChecked("cluster-feature");
  if (featureNames.length < 1) throw new Error("至少选择一个数值特征用于聚类。");
  if (dataset.rows.length > 1200) throw new Error("聚类当前最多处理 1200 行，请先抽样。");
  const features = featureNames.map((name) => ({ name, label: name, type: "numeric" }));
  const retainedRows = dataset.rows.filter((row) => featureNames.every((name) => numericValue(row[name]) != null));
  if (retainedRows.length < 4) throw new Error("删除缺失行后样本不足 4 个，无法稳定聚类。");
  const standardize = $("#cluster-standardize")?.checked ?? true;
  const k = Math.max(2, Math.min(Number($("#cluster-k")?.value || 3), Math.max(2, retainedRows.length - 1)));
  const minPts = Math.max(2, Number($("#cluster-minpts")?.value || 4));
  const method = $("#cluster-method")?.value || "ward";
  const rawEps = $("#cluster-eps")?.value?.trim();
  if (!rawEps) {
    const suggested = suggestDBSCANEps(retainedRows, features, { minPts, standardize });
    const epsCandidate = suggested?.eps ?? suggested?.suggestedEps ?? suggested?.candidate ?? 0.8;
    $("#cluster-eps").value = number(epsCandidate, 3);
  }
  const eps = Math.max(0.01, Number($("#cluster-eps")?.value || 0.8));
  const kmedoids = runKMedoids(retainedRows, features, { k, standardize });
  const hierarchical = runHierarchical(retainedRows, features, { method, k, standardize });
  const dbscan = runDBSCAN(retainedRows, features, { eps, minPts, standardize });
  let kSearch = null;
  try {
    kSearch = searchKMedoids(retainedRows, features, { maxK: Math.min(8, retainedRows.length - 1), standardize });
  } catch {
    kSearch = null;
  }
  const suggestion = suggestDBSCANEps(retainedRows, features, { minPts, standardize });
  const projection = projectionPointsForClustering(dataset, featureNames, kmedoids.standardizedRows, retainedRows, standardize);
  const sharedLabels = retainedRows.map((row, index) => sampleLabel(row, index, preferredLabelColumn(dataset)));
  [kmedoids, hierarchical, dbscan].forEach((result) => {
    result.labels = sharedLabels;
    result.sampleNames = sharedLabels;
    result.features = features;
  });
  const clusterCount = (result) => new Set((result.assignments || []).filter((value) => Number(value) >= 0)).size;
  const noiseCount = (result) => (result.assignments || []).filter((value) => Number(value) < 0).length;
  const finiteNumbers = (values) => (Array.isArray(values) ? values : [])
    .filter((value) => value != null && Number.isFinite(Number(value)))
    .map(Number);
  const silhouetteAvg = (result) => {
    // The aggregate returned by the algorithm layer is authoritative. It is
    // null when fewer than two effective clusters exist; deriving a value from
    // a partial profile would incorrectly turn "not applicable" into a score.
    if (result && Object.prototype.hasOwnProperty.call(result, "silhouette")) {
      const aggregate = result.silhouette;
      if (aggregate == null) return null;
      if (typeof aggregate === "number") {
        return Number.isFinite(aggregate) ? aggregate : null;
      }
      const nested = aggregate.average ?? aggregate.mean;
      if (nested == null) return null;
      return Number.isFinite(Number(nested)) ? Number(nested) : null;
    }
    if (Array.isArray(result?.silhouetteProfile)) {
      const values = finiteNumbers(result.silhouetteProfile);
      return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
    }
    if (Array.isArray(result?.silhouette)) {
      const values = finiteNumbers(result.silhouette);
      return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
    }
    const value = typeof result?.silhouette === "number"
      ? result.silhouette
      : result?.silhouette?.average ?? result?.silhouette?.mean ?? null;
    return value != null && Number.isFinite(Number(value)) ? Number(value) : null;
  };
  const clusterSizeSummary = (result) => {
    const counts = new Map();
    (result.assignments || []).forEach((label) => {
      if (Number(label) >= 0) counts.set(Number(label), (counts.get(Number(label)) || 0) + 1);
    });
    return [...counts.entries()]
      .sort(([a], [b]) => a - b)
      .map(([cluster, size]) => ({ cluster, size }));
  };
  const kmedoidsSizes = clusterSizeSummary(kmedoids);
  const kmedoidsSizeText = kmedoidsSizes.length
    ? kmedoidsSizes.map(({ cluster, size }) => `簇 ${cluster + 1} 有 ${size} 个样本`).join("，")
    : "当前没有形成有效簇";
  const kmedoidsSizeRange = kmedoidsSizes.length
    ? `最小 ${Math.min(...kmedoidsSizes.map((item) => item.size))}，最大 ${Math.max(...kmedoidsSizes.map((item) => item.size))}`
    : "无可用簇规模";
  const kmedoidsClusterCount = clusterCount(kmedoids);
  const kmedoidsSilhouette = silhouetteAvg(kmedoids);
  const silhouetteMeaning = kmedoidsClusterCount >= 2 && kmedoidsSilhouette != null
    ? `平均轮廓系数为 ${number(kmedoidsSilhouette, 3)}。系数越接近 1，样本通常越贴近本簇、远离邻簇；接近 0 表示簇边界重叠，负值样本应回到散点图检查归属。`
    : kmedoidsClusterCount < 2
      ? "当前只有一个有效簇，轮廓系数不适用；不能把缺失值当作 0，也不能据此比较簇结构。"
      : "有效轮廓值不足，轮廓系数不适用；不能把缺失值当作 0，也不能据此比较簇结构。";
  const sizeMeaning = kmedoidsSizes.length
    ? `${kmedoidsSizeText}（${kmedoidsSizeRange}）。${kmedoidsClusterCount >= 2 && kmedoidsSilhouette != null
      ? `本次平均轮廓系数为 ${number(kmedoidsSilhouette, 3)}；簇规模接近并不能单独证明成员相似，应结合散点图和样本轮廓。`
      : "当前轮廓系数不适用；簇规模只能说明各组的样本数，不能证明聚类质量。"}`
    : "当前参数下没有形成有效簇，需检查特征、样本量或 K 与样本量的关系。";
  const kmedoidsIntraMeanDistance = (clusterLabel) => {
    const members = (kmedoids.assignments || [])
      .map((label, index) => (Number(label) === Number(clusterLabel) ? index : -1))
      .filter((index) => index >= 0);
    if (members.length < 2) return null;
    const rows = kmedoids.standardizedRows || [];
    const distance = (a, b) => Math.sqrt(rows[a].reduce((sum, value, featureIndex) =>
      sum + (Number(value) - Number(rows[b][featureIndex])) ** 2, 0));
    const perMember = members.map((member) =>
      members
        .filter((other) => other !== member)
        .reduce((sum, other) => sum + distance(member, other), 0)
        / (members.length - 1));
    return perMember.reduce((sum, value) => sum + value, 0) / perMember.length;
  };
  const kmedoidsProfileRows = kmedoidsSizes.map(({ cluster, size }) => {
    const medoidRowIndex = kmedoids.medoids?.[cluster];
    const profileValues = (kmedoids.assignments || [])
      .map((label, index) => {
        if (Number(label) !== cluster) return null;
        const value = kmedoids.silhouetteProfile?.[index];
        return value != null && Number.isFinite(Number(value)) ? Number(value) : null;
      })
      .filter((value) => value != null);
    const avgSilhouette = profileValues.length
      ? profileValues.reduce((sum, value) => sum + value, 0) / profileValues.length
      : null;
    return {
      cluster: `簇 ${cluster + 1}`,
      size,
      silhouette: avgSilhouette == null ? "—" : number(avgSilhouette, 3),
      medoid: sharedLabels[medoidRowIndex] ?? "—",
      intraDistance: number(kmedoidsIntraMeanDistance(cluster), 3),
    };
  });
  const dbscanRoleCounts = [
    {
      role: "核心点",
      count: dbscan.corePointIndices?.length ?? 0,
      meaning: "在 eps 邻域内至少有 minPts 个样本，是扩张簇的核心。",
    },
    {
      role: "边界点",
      count: dbscan.borderPointIndices?.length ?? 0,
      meaning: "自身邻域不够密，但落在某个核心点的邻域内，因此归入其簇。",
    },
    {
      role: "噪声点",
      count: dbscan.noiseIndices?.length ?? noiseCount(dbscan),
      meaning: "未被任何密度连通区域吸收，保留为噪声而不强行分配。",
    },
  ].map((row) => ({
    ...row,
    ratio: pct(row.count / Math.max(1, retainedRows.length)),
  }));
  const campusLifeRows = [];
  if (dataset.columns.some((column) => column.name === "campus_life_type")) {
    const clusterLabels = [...new Set((kmedoids.assignments || []).filter((value) => Number(value) >= 0))]
      .sort((a, b) => a - b);
    const crossTab = new Map();
    retainedRows.forEach((row, index) => {
      const lifeType = row.campus_life_type;
      if (lifeType == null || lifeType === "") return;
      if (!crossTab.has(lifeType)) crossTab.set(lifeType, new Map());
      const counts = crossTab.get(lifeType);
      const cluster = Number(kmedoids.assignments?.[index]);
      if (cluster >= 0) counts.set(cluster, (counts.get(cluster) || 0) + 1);
    });
    [...crossTab.entries()].forEach(([lifeType, counts]) => {
      const row = {
        lifeType,
        total: [...counts.values()].reduce((sum, value) => sum + value, 0),
      };
      clusterLabels.forEach((cluster) => {
        row[`cluster${cluster}`] = counts.get(cluster) || 0;
      });
      campusLifeRows.push(row);
    });
  }
  const descriptors = [
    {
      id: `${experiment}-kmedoids-scatter`,
      title: "K-medoids 聚类结果",
      option: charts.clusterScatterOption(kmedoids, projection.points),
      reading: "颜色与圆形、圆角矩形、三角形区分 K-medoids 簇；图中未单独标记 Medoid，二维坐标仅用于观察投影后的簇间关系。",
      meaning: `K=${k} 时共发现 ${clusterCount(kmedoids)} 个簇，平均轮廓系数 ${silhouetteAvg(kmedoids) == null ? "不适用" : number(silhouetteAvg(kmedoids), 3)}；${projection.note}`,
    },
    {
      id: `${experiment}-hierarchical-scatter`,
      title: "层次聚类结果",
      option: charts.clusterScatterOption(hierarchical, projection.points),
      reading: "把层次树在指定簇数处切开后得到的样本分组。与 K-medoids 对比可以观察不同距离假定是否一致。",
      meaning: `${method} 连接、K=${k} 时有 ${clusterCount(hierarchical)} 个簇，平均轮廓系数 ${silhouetteAvg(hierarchical) == null ? "不适用" : number(silhouetteAvg(hierarchical), 3)}。`,
    },
    {
      id: `${experiment}-dbscan-scatter`,
      title: "DBSCAN 核心区域与噪声",
      option: charts.clusterScatterOption(dbscan, projection.points),
      reading: "灰色菱形是噪声点（标签 −1），其余颜色是由密度连通形成的簇。噪声不应被强行并入某簇。",
      meaning: `eps=${number(eps, 3)}、minPts=${minPts} 时发现 ${clusterCount(dbscan)} 个簇和 ${noiseCount(dbscan)} 个噪声点（${pct(noiseCount(dbscan) / retainedRows.length)}）。`,
      wide: true,
    },
    {
      id: `${experiment}-silhouette`,
      title: "K-medoids 样本轮廓系数",
      option: charts.clusterSilhouetteOption(kmedoids),
      reading: "逐个样本比较簇内距离与最近邻簇距离。接近 1 表示归属清晰，接近 0 位于边界，负值可能被分到不合适的簇。",
      meaning: silhouetteMeaning,
    },
    {
      id: `${experiment}-sizes`,
      title: "K-medoids 各簇规模",
      option: charts.clusterSizeOption(kmedoids),
      reading: "柱形展示各簇样本数，用于发现极小簇、空簇或被忽略的边界结构。",
      meaning: sizeMeaning,
    },
    {
      id: `${experiment}-dendrogram`,
      title: "层次聚类树状图",
      option: charts.dendrogramOption(hierarchical),
      reading: "每个叶节点是一条样本，内部节点是两次簇合并。合并高度越大，被合并的两个团体差异越大。",
      meaning: `当前使用 ${method} 连接。树在高度方向上切成 ${k} 个分支即可得到对应分组；纵轴表示不相似度，不是时间。`,
      wide: true,
      size: "tall",
    },
    {
      id: `${experiment}-kdistance`,
      title: "DBSCAN k-距离曲线",
      option: charts.dbscanKDistanceOption(eps, suggestion),
      reading: "点是每个样本到第 k 个近邻的距离，从大到小排列。拐弯越明显，越容易在该处附近选 eps。",
      meaning: `当前 eps=${number(eps, 3)}，自动候选约 ${number(suggestion?.eps ?? suggestion?.suggestedEps ?? suggestion?.candidate ?? NaN, 3)}。自动值只是探索起点，应结合结果簇数和噪声比例调整。`,
      wide: true,
    },
  ];
  if (kSearch) {
    descriptors.splice(3, 0, {
      id: `${experiment}-ksearch`,
      title: "K-medoids 候选 K 对比",
      option: {
        animationDuration: 420,
        backgroundColor: "transparent",
        color: ["#ef6030", "#276b5e"],
        title: { text: "不同 K 的总距离与平均轮廓系数", left: 4, textStyle: { fontSize: 15, color: "#192a26" } },
        tooltip: { trigger: "axis" },
        legend: { top: 34, textStyle: { fontSize: 10 } },
        grid: { left: 58, right: 58, top: 76, bottom: 46 },
        xAxis: { type: "category", name: "K", data: kSearch.map((item) => item.k), axisLine: { lineStyle: { color: "#cec6b6" } } },
        yAxis: [
          { type: "value", name: "总距离", splitLine: { lineStyle: { type: "dashed", color: "#e4ded1" } } },
          { type: "value", name: "轮廓系数", min: -1, max: 1, splitLine: { show: false } },
        ],
        series: [
          { name: "总距离", type: "bar", data: kSearch.map((item) => item.totalDistance), itemStyle: { color: "#ef6030", borderRadius: [7, 7, 0, 0] } },
          { name: "轮廓系数", type: "line", yAxisIndex: 1, smooth: true, data: kSearch.map((item) => silhouetteAvg(item)), lineStyle: { color: "#276b5e", width: 3 }, itemStyle: { color: "#276b5e" } },
        ],
      },
      reading: "比较不同 K 的总距离和轮廓系数。总距离随 K 增大常会下降，因此不能只追最低值；应同时看轮廓系数与可解释性。",
      meaning: "没有唯一“正确 K”。业务目标决定需要更粗还是更细的分组，轮廓系数只是几何结构的一种证据。",
    });
  }
  const comparisonRows = [
    { algorithm: "K-medoids", clusters: clusterCount(kmedoids), noise: 0, silhouette: kmedoidsSilhouette == null ? "—" : number(kmedoidsSilhouette, 3), parameter: `K=${k}` },
    { algorithm: "层次聚类", clusters: clusterCount(hierarchical), noise: 0, silhouette: silhouetteAvg(hierarchical) == null ? "—" : number(silhouetteAvg(hierarchical), 3), parameter: `K=${k} · ${method}` },
    { algorithm: "DBSCAN", clusters: clusterCount(dbscan), noise: noiseCount(dbscan), silhouette: silhouetteAvg(dbscan) == null ? "—" : number(silhouetteAvg(dbscan), 3), parameter: `ε=${number(eps, 3)} · MinPts=${minPts}` },
  ];
  const tableData = [
    {
      title: "K-medoids 簇画像",
      caption: `簇内平均距离在本轮${standardize ? "标准化后" : "原始"}空间中按欧氏距离计算。Medoid 是实际样本而非人工均值；平均轮廓为该簇成员的样本轮廓均值。`,
      columns: [
        { key: "cluster", label: "簇" },
        { key: "size", label: "样本数", align: "right" },
        { key: "silhouette", label: "平均轮廓", align: "right" },
        { key: "medoid", label: "Medoid 样本" },
        { key: "intraDistance", label: "簇内平均距离", align: "right" },
      ],
      rows: kmedoidsProfileRows,
    },
    {
      title: "DBSCAN 点角色分布",
      caption: `eps=${number(eps, 3)}、minPts=${minPts}、${standardize ? "标准化" : "原始"}尺度下，各角色由密度定义决定。核心点 + 边界点 + 噪声点等于参与聚类的有效样本数。`,
      columns: [
        { key: "role", label: "角色" },
        { key: "count", label: "样本数", align: "right" },
        { key: "ratio", label: "占有效样本", align: "right" },
        { key: "meaning", label: "判定含义" },
      ],
      rows: dbscanRoleCounts,
    },
    {
      title: "三种聚类算法的结果对照",
      caption: "轮廓系数仅对有至少两个非噪声簇的结果有意义，不适用时标为“—”，不会当作 0。DBSCAN 噪声点不参与普通簇的轮廓解释；三个算法的簇编号没有天然对应关系。",
      columns: [
        { key: "algorithm", label: "算法" },
        { key: "clusters", label: "非噪声簇数", align: "right" },
        { key: "noise", label: "噪声点", align: "right" },
        { key: "silhouette", label: "平均轮廓", align: "right" },
        { key: "parameter", label: "关键参数" },
      ],
      rows: comparisonRows,
    },
  ];
  if (campusLifeRows.length) {
    const clusterLabels = [...new Set((kmedoids.assignments || []).filter((value) => Number(value) >= 0))]
      .sort((a, b) => a - b);
    tableData.push({
      title: "参考生活类型 × K-medoids 簇交叉表",
      caption: "campus_life_type 是合成数据生成时保留的参考标签，未参与聚类，只用于核对簇成员是否与参考类型一致。交叉表不能替代轮廓系数或外部业务评估。",
      columns: [
        { key: "lifeType", label: "参考生活类型" },
        ...clusterLabels.map((cluster) => ({
          key: `cluster${cluster}`,
          label: `簇 ${cluster + 1}`,
          align: "right",
        })),
        { key: "total", label: "合计", align: "right" },
      ],
      rows: campusLifeRows,
    });
  }
  const rankedSilhouettes = [kmedoids, hierarchical]
    .map((result, index) => ({ result, value: silhouetteAvg(result), name: index === 0 ? "K-medoids" : "层次聚类" }))
    .filter((item) => clusterCount(item.result) >= 2 && item.value != null)
    .sort((a, b) => b.value - a.value);
  const silhouetteGap = rankedSilhouettes.length === 2
    ? rankedSilhouettes[0].value - rankedSilhouettes[1].value
    : null;
  const silhouetteLeader = rankedSilhouettes.length === 0
    ? "两者平均轮廓均不适用"
    : rankedSilhouettes.length === 1
      ? `仅${rankedSilhouettes[0].name}可计算`
      : Math.abs(silhouetteGap) < 1e-9
        ? "两者平均轮廓相同"
        : `${rankedSilhouettes[0].name}的平均轮廓较高`;
  const silhouetteLeaderDetail = rankedSilhouettes.length
    ? `K-medoids ${number(silhouetteAvg(kmedoids), 3)} · 层次聚类 ${number(silhouetteAvg(hierarchical), 3)}`
    : "两者平均轮廓均不适用";
  const summary = comparisonRows.map((row) => `${row.algorithm} 得到 ${row.clusters} 个簇`).join("，") +
    `。DBSCAN 额外识别出 ${noiseCount(dbscan)} 个噪声点，占总样本 ${pct(noiseCount(dbscan) / retainedRows.length)}。不同算法假定不同，因此簇编号彼此没有对应关系。`;
  return {
    metrics: [
      { label: "有效样本 / 特征", value: `${retainedRows.length} / ${featureNames.length}`, detail: standardize ? "已标准化" : "原始尺度" },
      { label: "K-medoids", value: `${clusterCount(kmedoids)} 簇`, detail: `轮廓 ${kmedoidsSilhouette == null ? "不适用" : number(kmedoidsSilhouette, 3)}` },
      { label: "DBSCAN 噪声", value: `${noiseCount(dbscan)} 个`, detail: `${pct(noiseCount(dbscan) / retainedRows.length)} · eps ${number(eps, 3)}` },
      { label: "K-medoids / 层次聚类轮廓", value: silhouetteLeader, detail: silhouetteLeaderDetail },
    ],
    summaryTitle: "三种算法看到的结构是否一致",
    summary,
    bullets: [
      kmedoidsSilhouette == null
        ? `K-medoids 用真实样本作中心，K=${k} 时${kmedoidsClusterCount < 2 ? "只有一个有效簇" : "有效轮廓值不足"}，轮廓系数不适用。`
        : `K-medoids 用真实样本作中心，K=${k} 时平均轮廓系数为 ${number(kmedoidsSilhouette, 3)}。`,
      `层次聚类采用 ${method} 连接，给出可追溯的多尺度合并过程。`,
      `DBSCAN 以 eps=${number(eps, 3)} 与 minPts=${minPts} 划分高密度区域，并将 ${noiseCount(dbscan)} 个点保留为噪声。`,
    ],
    notes: [
      projection.note,
      ...(standardize ? [] : ["未标准化时，量纲较大的特征会主导欧氏距离。"]),
      "如果 DBSCAN 几乎把所有点判为噪声，可适当增大 eps 或增大 minPts 后重新比较。",
    ],
    charts: descriptors,
    tableData,
    contextSummary: `聚类实验：${retainedRows.length} 个样本，${featureNames.length} 个特征；K-medoids K=${k}，轮廓 ${kmedoidsSilhouette == null ? "不适用" : number(kmedoidsSilhouette, 3)}；DBSCAN eps=${number(eps, 3)}、minPts=${minPts}，发现 ${clusterCount(dbscan)} 簇与 ${noiseCount(dbscan)} 个噪声点。`,
  };
}

const RUNNERS = {
  gower: runGower,
  pca: runPCAExperiment,
  dtw: runDTWExperiment,
  trees: runTreesExperiment,
  cluster: runClusterExperiment,
};

async function runExperiment(experiment, trigger = null) {
  if (!state.dataset) {
    toast("请先选择一份数据或加载示例。", "error");
    return;
  }
  experiment = normalizeExperiment(experiment);
  state.activeExperiment = experiment;
  updateActiveNavigation(experiment);
  renderLoading(experiment, experiment === "trees" && $("#tree-loo")?.checked ? "正在训练三棵树并执行留一法评估…" : "正在执行算法并准备图表…");
  setBusy(trigger, true);
  await new Promise((resolve) => window.setTimeout(resolve, 30));
  try {
    const report = await RUNNERS[experiment](experiment);
    state.results[experiment] = report;
    state.contextSummaries[experiment] = report.contextSummary || stripMarkup(report.summary);
    renderReport(experiment, report);
    setBusy(trigger, false);
    toast(`${EXPERIMENT_META[experiment].short} 分析完成`);
  } catch (error) {
    console.error(error);
    renderError(experiment, error);
    setBusy(trigger, false);
    toast(error instanceof Error ? error.message : "分析失败", "error");
  }
}

function resetConfig(experiment) {
  const section = document.getElementById(`lab-${experiment}`);
  const form = section?.querySelector(`[data-config-form="${experiment}"]`);
  if (!form) return;
  form.innerHTML = `
    <div class="panel-head">
      <div>
        <span class="eyebrow">CONTROL DESK</span>
        <strong>数据与参数</strong>
      </div>
      <span class="tag">${state.dataset ? `${state.dataset.rows.length} × ${state.dataset.columns.length}` : "无数据"}</span>
    </div>
    <div class="config-body">
      ${renderControls(experiment, state.dataset)}
      ${state.dataset ? configActionsMarkup(experiment) : ""}
    </div>
  `;
  toast("参数已重置，点击运行即可应用");
}

function updateActiveNavigation(experiment) {
  const key = normalizeView(experiment);
  $$(".rail-link").forEach((link) => {
    const active = link.dataset.nav === key;
    link.classList.toggle("is-active", active);
    if (active) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
  const label = key === "code" ? "06 手写代码展示" : key === "overview" ? "课程概览" : `${EXPERIMENT_META[key].number} ${EXPERIMENT_META[key].short}`;
  $("#current-position").textContent = label;
  $("#ai-experiment-label").textContent = label;
  document.title = key === "overview" ? "观测台｜数据挖掘与分析实验" : `${label}｜观测台`;
}

async function loadDataset(dataset, options = {}) {
  state.dataset = dataset;
  state.sampleId = options.sampleId || "";
  state.recommendation = detectExperiment(dataset);
  state.results = {};
  state.contextSummaries = {};
  const recommended = normalizeExperiment(options.experiment || state.recommendation.experiment);
  state.activeExperiment = recommended;
  renderDatasetSummary();
  renderLabs();
  navigateToView(recommended, { historyMode: "push", scroll: options.scroll !== false });
  toast(`已载入 ${dataset.rows.length} 行 × ${dataset.columns.length} 列数据`);
  if (options.autoAnalyze !== false) {
    await runExperiment(recommended);
  }
}

async function loadSample(sampleId, options = {}) {
  const sample = getSample(sampleId);
  if (!sample) {
    toast("没有找到这个示例。", "error");
    return;
  }
  const dataset = prepareSampleDataset(sample);
  await loadDataset(dataset, {
    experiment: normalizeExperiment(sample.experiment),
    sampleId,
    ...options,
  });
}

async function handleFile(file) {
  if (!file) return;
  try {
    toast(`正在读取 ${file.name}`);
    const dataset = await parseUploadedFile(file);
    await loadDataset(dataset);
  } catch (error) {
    console.error(error);
    toast(error instanceof Error ? error.message : "文件读取失败", "error");
  }
}

function openExperiment(experiment) {
  experiment = normalizeExperiment(experiment);
  if (!state.dataset) {
    loadSample(EXPERIMENT_META[experiment].sample);
    return;
  }
  navigateToView(experiment, { historyMode: "push" });
  if (!state.results[experiment]) runExperiment(experiment);
}

function bindUploadEvents() {
  const input = $("#file-input");
  const dropZone = $("#drop-zone");
  const openPicker = () => input.click();
  $("#hero-upload-button").addEventListener("click", openPicker);
  $("#header-upload-button").addEventListener("click", openPicker);
  dropZone.addEventListener("click", openPicker);
  dropZone.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      openPicker();
    }
  });
  input.addEventListener("change", () => {
    const file = input.files?.[0];
    input.value = "";
    if (file) handleFile(file);
  });
  ["dragenter", "dragover"].forEach((eventName) => {
    dropZone.addEventListener(eventName, (event) => {
      event.preventDefault();
      dropZone.classList.add("is-dragging");
    });
  });
  ["dragleave", "drop"].forEach((eventName) => {
    dropZone.addEventListener(eventName, (event) => {
      event.preventDefault();
      dropZone.classList.remove("is-dragging");
    });
  });
  dropZone.addEventListener("drop", (event) => {
    const file = event.dataTransfer?.files?.[0];
    if (file) handleFile(file);
  });
}

function bindLabEvents() {
  const root = $("#lab-root");
  root.addEventListener("submit", (event) => {
    const form = event.target.closest("[data-config-form]");
    if (!form) return;
    event.preventDefault();
    runExperiment(form.dataset.configForm, form.querySelector('button[type="submit"]'));
  });
  root.addEventListener("click", (event) => {
    const run = event.target.closest("[data-run-empty]");
    if (run) {
      event.preventDefault();
      runExperiment(run.dataset.runEmpty);
      return;
    }
    const exportCode = event.target.closest("[data-export-code]");
    if (exportCode) {
      event.preventDefault();
      openCodeExport(exportCode.dataset.exportCode, exportCode);
      return;
    }
    const load = event.target.closest("[data-load-lab-sample]");
    if (load) {
      event.preventDefault();
      const sampleId = EXPERIMENT_META[load.dataset.loadLabSample]?.sample;
      if (sampleId) loadSample(sampleId);
      return;
    }
    const reset = event.target.closest("[data-reset-config]");
    if (reset) {
      event.preventDefault();
      resetConfig(reset.dataset.resetConfig);
    }
  });
  root.addEventListener("change", (event) => {
    const target = event.target;
    const form = target.closest("[data-config-form]");
    if (!form) return;
    if (target.name === "dtw-mode") {
      const wide = form.querySelector(".dtw-wide-fields");
      const long = form.querySelector(".dtw-long-fields");
      if (wide && long) {
        wide.hidden = target.value !== "wide";
        long.hidden = target.value !== "long";
      }
    }
    if (target.id === "tree-target") {
      const targetName = target.value;
      $$('input[name="tree-feature"]', form).forEach((input) => {
        input.disabled = input.value === targetName;
        if (input.disabled) input.checked = false;
      });
    }
  });
}

function bindStaticNavigation() {
  document.addEventListener("click", (event) => {
    const button = event.target.closest("[data-open-experiment]");
    if (button) {
      event.preventDefault();
      openExperiment(button.dataset.openExperiment);
      return;
    }
    const librarySample = event.target.closest("[data-library-sample]");
    if (librarySample) {
      event.preventDefault();
      loadSample(librarySample.dataset.librarySample);
      return;
    }
    const viewButton = event.target.closest("[data-open-view]");
    if (viewButton) {
      event.preventDefault();
      navigateToView(viewButton.dataset.openView, { historyMode: "push" });
    }
  });
  $("#load-featured-sample").addEventListener("click", () => loadSample("iris"));
  $$("#quick-samples [data-sample]").forEach((button) => {
    button.addEventListener("click", () => loadSample(button.dataset.sample));
  });
  $$(".rail-link").forEach((link) => {
    link.addEventListener("click", (event) => {
      event.preventDefault();
      navigateToView(link.dataset.nav, { historyMode: "push" });
    });
  });
}

function bindViewHistory() {
  window.addEventListener("popstate", () => {
    navigateToView(viewFromLocation(), { historyMode: "none", scroll: true });
  });
  window.addEventListener("hashchange", () => {
    if (state.activeExperiment !== viewFromLocation()) {
      navigateToView(viewFromLocation(), { historyMode: "none", scroll: true });
    }
  });
}

function bindCodeExportModal() {
  const modal = $("#code-export-modal");
  $("#close-code-export").addEventListener("click", closeCodeExport);
  modal.addEventListener("click", (event) => {
    if (event.target === modal) closeCodeExport();
  });
  $("#code-export-download").addEventListener("click", () => {
    if (!state.codeExport.code) return;
    downloadFile(
      state.codeExport.filename,
      state.codeExport.code,
      "text/x-python;charset=utf-8",
    );
    toast("Python 脚本已下载");
  });
  $("#code-export-csv").addEventListener("click", () => {
    if (!state.codeExport.csv) return;
    const csvName = safeFilename(
      state.codeExport.datasetName,
      `${state.codeExport.experiment}-data`,
    ) + ".csv";
    downloadFile(
      csvName,
      `\uFEFF${state.codeExport.csv}`,
      "text/csv;charset=utf-8",
    );
    toast("当前数据 CSV 已下载");
  });
  $("#code-export-copy").addEventListener("click", async (event) => {
    if (!state.codeExport.code) return;
    const button = event.currentTarget;
    const original = button.textContent;
    try {
      await copyText(state.codeExport.code);
      button.textContent = "已复制";
      toast("Python 代码已复制");
      window.setTimeout(() => {
        button.textContent = original;
      }, 1600);
    } catch (error) {
      toast(error instanceof Error ? error.message : "复制失败", "error");
    }
  });
  document.addEventListener("keydown", (event) => {
    if (modal.hidden) return;
    if (event.key === "Escape") {
      event.preventDefault();
      closeCodeExport();
      return;
    }
    if (event.key !== "Tab") return;
    const focusable = $$(
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      modal,
    ).filter((node) => node.getClientRects().length > 0);
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });
}

function bindDataModal() {
  $("#close-data-modal").addEventListener("click", () => {
    $("#data-modal").hidden = true;
  });
  $("#data-modal").addEventListener("click", (event) => {
    if (event.target === $("#data-modal")) $("#data-modal").hidden = true;
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !$("#data-modal").hidden) $("#data-modal").hidden = true;
  });
}

async function checkAiHealth() {
  const status = $("#ai-config-status");
  try {
    const response = await fetch("/api/health", { headers: { Accept: "application/json" } });
    const payload = await response.json();
    state.ai.voice.asrConfigured = Boolean(payload.asrConfigured);
    if (Number.isFinite(Number(payload.asrMaxSeconds)) && Number(payload.asrMaxSeconds) > 0) {
      state.ai.voice.maxSeconds = Math.min(VOICE_MAX_SECONDS, Number(payload.asrMaxSeconds));
    }
    if (payload.aiConfigured) {
      status.textContent = "AI 助教在线";
      status.className = "status-pill is-online";
    } else {
      status.textContent = "AI 待配置";
      status.className = "status-pill is-offline";
    }
    if (!state.ai.voice.asrConfigured && state.ai.voice.status === "idle") {
      setAiVoiceStatus("error", "语音转写服务尚未配置，当前仅可使用文字提问。");
    } else {
      syncAiVoiceControls();
    }
  } catch {
    status.textContent = "AI 状态未知";
    status.className = "status-pill is-offline";
    syncAiVoiceControls();
  }
}

const AI_VOICE_LABELS = {
  starting: "准备录音…",
  recording: "停止录音",
  transcribing: "正在转写",
  idle: "语音输入",
  success: "语音输入",
  error: "语音输入",
};

function syncAiVoiceControls() {
  const voice = state.ai.voice;
  const button = $("#ai-voice-button");
  const submit = $("#ai-submit-button");
  const label = $("#ai-voice-label");
  if (!button || !submit || !label) return;
  const captureActive = ["starting", "recording"].includes(voice.status);
  const workflowActive = ["starting", "recording", "transcribing"].includes(voice.status);
  button.disabled = state.ai.busy
    || (voice.asrConfigured === false && voice.status !== "recording")
    || ["starting", "transcribing"].includes(voice.status);
  button.setAttribute("aria-pressed", captureActive ? "true" : "false");
  button.setAttribute("aria-label", voice.status === "recording" ? "停止录音并转写" : "开始语音输入");
  button.dataset.state = voice.status;
  submit.disabled = state.ai.busy || workflowActive;
  label.textContent = AI_VOICE_LABELS[voice.status] || "语音输入";
}

function setAiVoiceStatus(status, message) {
  state.ai.voice.status = status;
  const statusNode = $("#ai-voice-status");
  if (statusNode) {
    statusNode.dataset.state = status;
    const messageNode = $("#ai-voice-status-message");
    const elapsedNode = $("#ai-voice-elapsed");
    if (messageNode) {
      messageNode.textContent = message;
      if (elapsedNode) elapsedNode.textContent = "";
    } else {
      statusNode.textContent = message;
    }
  }
  syncAiVoiceControls();
}

function clearAiVoiceTimer() {
  if (state.ai.voice.timer !== null) {
    window.clearInterval(state.ai.voice.timer);
    state.ai.voice.timer = null;
  }
}

function updateAiVoiceRecordingStatus() {
  const recorder = state.ai.voice.recorder;
  if (!recorder || state.ai.voice.status !== "recording") return;
  const elapsed = Math.min(state.ai.voice.maxSeconds, recorder.getElapsedSeconds());
  const status = $("#ai-voice-status");
  status.dataset.state = "recording";
  const elapsedNode = $("#ai-voice-elapsed");
  if (elapsedNode) {
    elapsedNode.textContent = ` ${formatVoiceTime(elapsed)} / ${formatVoiceTime(state.ai.voice.maxSeconds)}`;
  }
}

function startAiVoiceClock() {
  clearAiVoiceTimer();
  updateAiVoiceRecordingStatus();
  state.ai.voice.timer = window.setInterval(() => {
    const recorder = state.ai.voice.recorder;
    if (!recorder || state.ai.voice.status !== "recording") return;
    updateAiVoiceRecordingStatus();
    if (recorder.getElapsedSeconds() >= state.ai.voice.maxSeconds) {
      void stopAiVoiceCapture();
    }
  }, 250);
}

function aiVoiceErrorMessage(error) {
  const code = String(error?.code || error?.name || "");
  const message = error instanceof Error ? error.message.trim() : "";
  if (["NotAllowedError", "SecurityError", "permission-denied"].includes(code)) {
    return "未获得麦克风权限。请在浏览器地址栏允许本站使用麦克风后再试。";
  }
  if (["NotFoundError", "DevicesNotFoundError", "microphone-missing"].includes(code)) {
    return "没有检测到可用的麦克风，请连接设备后再试。";
  }
  if (["NotReadableError", "TrackStartError", "microphone-busy"].includes(code)) {
    return "麦克风正被其他应用占用，请关闭占用设备后再试。";
  }
  if (["NotSupportedError", "unsupported"].includes(code)) {
    return "当前浏览器不支持录音所需的音频能力，请使用新版 Chrome、Edge 或 Safari。";
  }
  if (["too-short", "empty-recording"].includes(code)) {
    return "录音时间太短，请靠近麦克风说完问题后再停止。";
  }
  if (["AbortError", "cancelled"].includes(code)) {
    return "录音已取消。";
  }
  if (message && /[\u3400-\u9fff]/.test(message)) return message;
  return "语音输入失败，请检查麦克风权限后重试。";
}

function insertAiVoiceTranscript(rawText) {
  const field = $("#ai-question");
  const text = String(rawText || "").replace(/\s+/g, " ").trim();
  if (!text) return { inserted: false, truncated: false };
  const current = field.value.trimEnd();
  const combined = current ? `${current} ${text}` : text;
  const limit = Number(field.maxLength) > 0 ? Number(field.maxLength) : 500;
  const next = combined.slice(0, limit);
  field.value = next;
  field.focus({ preventScroll: true });
  field.setSelectionRange(next.length, next.length);
  return { inserted: next !== current, truncated: combined.length > limit };
}

async function transcribeAiVoice(result, captureId) {
  const voice = state.ai.voice;
  if (captureId !== voice.requestId || !$("#ai-drawer").classList.contains("is-open")) return;
  if (!(result?.wav instanceof Uint8Array) || result.wav.byteLength === 0) {
    throw Object.assign(new Error("没有录到有效音频，请重新录制。"), { code: "audio-empty" });
  }
  const controller = new AbortController();
  voice.controller = controller;
  setAiVoiceStatus(
    "transcribing",
    `正在转写 ${formatVoiceTime((result.durationMs || 0) / 1000)} 的录音，请稍候…`,
  );
  try {
    const response = await fetch("/api/ai/transcribe", {
      method: "POST",
      headers: { "Content-Type": "audio/wav", Accept: "application/json" },
      body: new Blob([result.wav], { type: "audio/wav" }),
      signal: controller.signal,
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(payload.error || `语音转写失败（${response.status}）`);
    }
    if (captureId !== voice.requestId || !$("#ai-drawer").classList.contains("is-open")) return;
    const inserted = insertAiVoiceTranscript(payload.text);
    if (!inserted.inserted) throw new Error("没有识别到清晰语音，请靠近麦克风后重试。");
    setAiVoiceStatus(
      "success",
      inserted.truncated
        ? "转写文本已填入输入框，超过 500 字的部分已截断，请检查后发送。"
        : "转写文本已填入输入框，请检查并修改后再发送。",
    );
  } catch (error) {
    if (captureId !== voice.requestId) return;
    if (error?.name === "AbortError") return;
    setAiVoiceStatus("error", aiVoiceErrorMessage(error));
  } finally {
    if (voice.controller === controller) voice.controller = null;
    if (captureId === voice.requestId) syncAiVoiceControls();
  }
}

async function stopAiVoiceCapture() {
  const voice = state.ai.voice;
  if (voice.status !== "recording" || !voice.recorder) return;
  const recorder = voice.recorder;
  const captureId = voice.requestId;
  clearAiVoiceTimer();
  setAiVoiceStatus("transcribing", "正在整理录音并准备转写…");
  try {
    const result = await recorder.stop();
    if (captureId !== voice.requestId || !$("#ai-drawer").classList.contains("is-open")) return;
    voice.recorder = null;
    await transcribeAiVoice(result, captureId);
  } catch (error) {
    if (captureId !== voice.requestId) return;
    voice.recorder = null;
    setAiVoiceStatus("error", aiVoiceErrorMessage(error));
  } finally {
    if (captureId === voice.requestId && voice.recorder === recorder) voice.recorder = null;
  }
}

async function startAiVoiceCapture() {
  const voice = state.ai.voice;
  if (["starting", "recording", "transcribing"].includes(voice.status) || state.ai.busy) return;
  if (voice.asrConfigured === false) {
    setAiVoiceStatus("error", "语音转写服务尚未配置，当前仅可使用文字提问。");
    return;
  }
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
    setAiVoiceStatus("error", "当前页面无法使用麦克风，请通过 HTTPS 打开站点并使用新版浏览器。");
    return;
  }
  const captureId = ++voice.requestId;
  setAiVoiceStatus("starting", "正在请求麦克风权限…");
  try {
    const recorder = await startVoiceRecording({
      onEnded: () => {
        if (captureId !== voice.requestId || voice.status !== "recording") return;
        cancelAiVoice("麦克风连接已中断，请检查设备后重试。", "error");
      },
    });
    if (captureId !== voice.requestId || !$("#ai-drawer").classList.contains("is-open")) {
      await recorder.cancel().catch(() => {});
      return;
    }
    voice.recorder = recorder;
    setAiVoiceStatus("recording", "正在录音，再次点击即可停止并转写。");
    startAiVoiceClock();
  } catch (error) {
    if (captureId !== voice.requestId) return;
    voice.recorder = null;
    setAiVoiceStatus("error", aiVoiceErrorMessage(error));
  }
}

function cancelAiVoice(
  message = "点击麦克风开始录音，最长 120 秒；识别结果会先填入输入框，供你修改确认。",
  status = "idle",
) {
  const voice = state.ai.voice;
  voice.requestId += 1;
  clearAiVoiceTimer();
  if (voice.controller) {
    voice.controller.abort();
    voice.controller = null;
  }
  const recorder = voice.recorder;
  voice.recorder = null;
  setAiVoiceStatus(status, message);
  if (recorder) {
    void recorder.cancel().catch(() => {});
  }
}

function openAiDrawer(selection = "") {
  const drawer = $("#ai-drawer");
  const experiment = normalizeView(state.activeExperiment);
  state.ai.selection = selection;
  state.ai.experiment = experiment === "code" ? readerTopic() : experiment === "overview" ? "课程概览" : EXPERIMENT_META[experiment].short;
  state.ai.context = experiment === "code" ? `用户正在阅读 ${readerTopic()}，请用中文给初学者解释 Python 语法、数据变化和算法作用。` : state.contextSummaries[experiment] || (experiment === "overview" ? "用户正在浏览数据挖掘实验站首页。" : EXPERIMENT_META[experiment].lead);
  $("#ai-experiment-label").textContent = state.ai.experiment;
  const preview = $("#ai-selection-preview");
  if (selection) {
    preview.hidden = false;
    $("#ai-selection-text").textContent = selection;
    const question = $("#ai-question");
    if (!question.value.trim()) question.value = "请解释这段内容，并结合当前实验说明它在讲什么。";
  } else {
    preview.hidden = true;
    $("#ai-selection-text").textContent = "";
  }
  drawer.classList.add("is-open");
  drawer.setAttribute("aria-hidden", "false");
  drawer.inert = false;
  $("#drawer-scrim").hidden = false;
  window.setTimeout(() => {
    if (drawer.classList.contains("is-open") && !drawer.contains(document.activeElement)) {
      $("#ai-question").focus();
    }
  }, 260);
  $("#selection-popover").hidden = true;
  if (state.ai.voice.asrConfigured === false) {
    setAiVoiceStatus("error", "语音转写服务尚未配置，当前仅可使用文字提问。");
  } else {
    syncAiVoiceControls();
  }
}

function closeAiDrawer() {
  const drawer = $("#ai-drawer");
  cancelAiVoice();
  drawer.classList.remove("is-open");
  drawer.setAttribute("aria-hidden", "true");
  drawer.inert = true;
  $("#drawer-scrim").hidden = true;
}

function appendAiMessage(role, content, options = {}) {
  const list = $("#ai-messages");
  const welcome = $(".ai-welcome", list);
  if (welcome) welcome.remove();
  const article = document.createElement("article");
  article.className = `ai-message ${role === "user" ? "is-user" : ""} ${options.error ? "is-error" : ""}`;
  const label = document.createElement("span");
  label.className = "ai-message-role";
  label.textContent = role === "user" ? "YOU" : "AI TEACHING ASSISTANT";
  const bubble = document.createElement("div");
  bubble.className = "ai-message-bubble";
  if (options.selection) {
    const quote = document.createElement("div");
    quote.className = "ai-message-quote";
    quote.textContent = `引用：${options.selection}`;
    bubble.append(quote);
  }
  if (options.loading) {
    bubble.innerHTML = '<span class="ai-loading-dots" aria-label="正在思考"><i></i><i></i><i></i></span>';
  } else {
    const contentNode = document.createElement("div");
    contentNode.className = "ai-message-content";
    if (role === "assistant" && !options.error) {
      renderAiAnswer(contentNode, content);
    } else {
      contentNode.textContent = content;
    }
    bubble.append(contentNode);
  }
  article.append(label, bubble);
  list.append(article);
  list.scrollTop = list.scrollHeight;
  return article;
}

async function submitAiQuestion(question) {
  const cleaned = question.trim();
  const voiceActive = ["starting", "recording", "transcribing"].includes(state.ai.voice.status);
  if (!cleaned || state.ai.busy || voiceActive) return;
  state.ai.busy = true;
  $("#ai-submit-button").disabled = true;
  $("#ai-submit-button span").textContent = "思考中…";
  syncAiVoiceControls();
  const selection = state.ai.selection;
  appendAiMessage("user", cleaned, { selection });
  const loading = appendAiMessage("assistant", "", { loading: true });
  $("#ai-question").value = "";
  try {
    const response = await fetch("/api/ai/ask", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        question: cleaned,
        selection,
        experiment: state.ai.experiment,
        context: state.ai.context,
      }),
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error || `请求失败（${response.status}）`);
    loading.remove();
    appendAiMessage("assistant", payload.answer || "没有收到回答。");
  } catch (error) {
    loading.remove();
    appendAiMessage("assistant", error instanceof Error ? error.message : "AI 暂时无法回答，请稍后再试。", { error: true });
  } finally {
    state.ai.busy = false;
    $("#ai-submit-button span").textContent = "发送问题";
    syncAiVoiceControls();
  }
}

function bindAiEvents() {
  $("#open-ai-button").addEventListener("click", () => openAiDrawer(""));
  $("#close-ai-button").addEventListener("click", closeAiDrawer);
  $("#drawer-scrim").addEventListener("click", closeAiDrawer);
  $("#remove-ai-selection").addEventListener("click", () => {
    state.ai.selection = "";
    $("#ai-selection-preview").hidden = true;
    $("#ai-selection-text").textContent = "";
  });
  $$("[data-ai-suggest]").forEach((button) => {
    button.addEventListener("click", () => {
      $("#ai-question").value = button.dataset.aiSuggest;
      $("#ai-question").focus();
    });
  });
  $("#ai-form").addEventListener("submit", (event) => {
    event.preventDefault();
    submitAiQuestion($("#ai-question").value);
  });
  $("#ai-voice-button").addEventListener("click", () => {
    if (state.ai.voice.status === "recording") {
      void stopAiVoiceCapture();
    } else {
      void startAiVoiceCapture();
    }
  });
  $("#ai-question").addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      submitAiQuestion($("#ai-question").value);
    }
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && $("#ai-drawer").classList.contains("is-open")) closeAiDrawer();
  });
  window.addEventListener("pagehide", () => {
    cancelAiVoice();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) cancelAiVoice();
  });
  syncAiVoiceControls();
}

function validSelectionTarget(range) {
  const ancestor = range.commonAncestorContainer.nodeType === Node.TEXT_NODE
    ? range.commonAncestorContainer.parentElement
    : range.commonAncestorContainer;
  return ancestor?.closest?.(".ai-readable") || null;
}

function bindSelectionAsk() {
  const popover = $("#selection-popover");
  let pending = "";
  let pendingExperiment = "overview";
  popover.addEventListener("pointerdown", (event) => event.preventDefault());
  $("#selection-ai-button").addEventListener("click", () => {
    if (!pending) return;
    state.activeExperiment = pendingExperiment;
    updateActiveNavigation(pendingExperiment);
    openAiDrawer(pending);
  });
  document.addEventListener("mouseup", (event) => {
    if (event.target.closest?.("#selection-popover, #ai-drawer")) return;
    if ($("#ai-drawer").classList.contains("is-open")) return;
    window.setTimeout(() => {
      const selection = window.getSelection();
      if (!selection || selection.rangeCount === 0 || selection.isCollapsed) {
        popover.hidden = true;
        return;
      }
      const text = selection.toString().trim().replace(/\s+/g, " ");
      if (text.length < 2 || text.length > 1200) {
        popover.hidden = true;
        return;
      }
      const range = selection.getRangeAt(0);
      if (!validSelectionTarget(range)) {
        popover.hidden = true;
        return;
      }
      const rect = range.getBoundingClientRect();
      if (!rect.width && !rect.height) {
        popover.hidden = true;
        return;
      }
      const lab = range.commonAncestorContainer.parentElement?.closest?.("[data-experiment]");
      pending = text;
      pendingExperiment = lab?.dataset.experiment || normalizeView(state.activeExperiment);
      const left = Math.max(92, Math.min(window.innerWidth - 92, rect.left + rect.width / 2));
      const top = Math.max(70, Math.min(window.innerHeight - 56, rect.top - 8));
      popover.style.left = `${left}px`;
      popover.style.top = `${top}px`;
      popover.hidden = false;
    }, 0);
  });
  document.addEventListener("mousedown", (event) => {
    if (!popover.contains(event.target)) popover.hidden = true;
  });
  window.addEventListener("scroll", () => {
    popover.hidden = true;
  }, { passive: true });
}

async function init() {
  bindUploadEvents();
  bindLabEvents();
  bindStaticNavigation();
  bindViewHistory();
  bindCodeExportModal();
  bindDataModal();
  bindAiEvents();
  bindSelectionAsk();
  state.activeExperiment = viewFromLocation();
  renderDatasetLibrary($("#dataset-library"));
  renderLabs();
  navigateToView(state.activeExperiment, { historyMode: "replace", scroll: false });
  checkAiHealth();
}

init();
