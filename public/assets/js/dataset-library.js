import {
  EXPERIMENT_SAMPLE_GROUPS,
  SAMPLE_LIBRARY,
} from "./samples.js";

const GROUP_PRESENTATION = {
  gower: {
    number: "01",
    tone: "orange",
    eyebrow: "混合属性相似度",
    intro: "从全类别决策表过渡到数值、类别与布尔字段并存的数据，观察不同度量方式如何改变邻居关系。",
  },
  pca: {
    number: "02",
    tone: "blue",
    eyebrow: "主成分降维",
    intro: "用维度较少和维度较多的两组数值数据，比较解释率、碎石结构以及二维投影是否保留群体差异。",
  },
  dtw: {
    number: "03",
    tone: "green",
    eyebrow: "时间序列对齐",
    intro: "先看宽表中的两条曲线，再用较长的时间序列长表观察峰值错位、弯曲路径与多序列比较。",
  },
  trees: {
    number: "04",
    tone: "yellow",
    eyebrow: "决策树分类",
    intro: "类别数据适合直观比较分支，混合数据会加入连续阈值，三棵树的分裂偏好也会更容易区分。",
  },
  clustering: {
    number: "05",
    tone: "rose",
    eyebrow: "无监督分群",
    intro: "从低维会员画像到高维校园行为，结合轮廓系数、树状图和 k-距离曲线判断参数与簇结构。",
  },
};

const ESCAPE_PATTERN = /[&<>"']/g;
const ESCAPE_MAP = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export function escapeHtml(value) {
  return String(value ?? "").replace(ESCAPE_PATTERN, (character) => ESCAPE_MAP[character]);
}

function resolveGroup(experiment, groups = EXPERIMENT_SAMPLE_GROUPS) {
  const normalized = experiment === "clustering" ? "cluster" : experiment;
  const aliases = normalized === "cluster" ? ["cluster", "clustering"] : [normalized];
  return groups.find((group) => aliases.includes(group.experiment)) || null;
}

function groupPresentation(group, index = 0) {
  return GROUP_PRESENTATION[group.experiment] || {
    number: String(index + 1).padStart(2, "0"),
    tone: ["orange", "blue", "green", "yellow", "rose"][index % 5],
    eyebrow: "课程数据集",
    intro: "按实验目标整理的课堂数据，可直接载入并比较算法结果。",
  };
}

function renderFacts(sample) {
  return `
    <dl class="dataset-card__facts" aria-label="数据规模">
      <div>
        <dt>样本</dt>
        <dd>${escapeHtml(sample.rows)}<span>行</span></dd>
      </div>
      <div>
        <dt>字段</dt>
        <dd>${escapeHtml(sample.columns)}<span>列</span></dd>
      </div>
    </dl>
  `;
}

function renderDatasetCard(sample, group, presentation) {
  const level = sample.level || "课程示例";
  const isAdvanced = level === "进阶";
  const tags = (sample.tags || [])
    .map((tag) => `<span class="dataset-card__tag">${escapeHtml(tag)}</span>`)
    .join("");
  const prompt = sample.teachingPrompt
    ? `
      <p class="dataset-card__prompt">
        <span>课堂观察</span>
        ${escapeHtml(sample.teachingPrompt)}
      </p>
    `
    : "";

  return `
    <article class="dataset-card${isAdvanced ? " is-advanced" : " is-foundation"}"
      data-library-card="${escapeHtml(sample.id)}"
      data-library-level="${escapeHtml(level)}">
      <header class="dataset-card__head">
        <span class="dataset-card__level">${escapeHtml(level)}</span>
        <span class="dataset-card__algorithm">${escapeHtml(group.title)}</span>
      </header>
      <div class="dataset-card__body">
        <h4>${escapeHtml(sample.name)}</h4>
        <p class="dataset-card__description">${escapeHtml(sample.description)}</p>
        ${renderFacts(sample)}
        <div class="dataset-card__tags" aria-label="数据特征">
          ${tags}
        </div>
        ${prompt}
      </div>
      <footer class="dataset-card__footer">
        <span>${escapeHtml(presentation.eyebrow)}</span>
        <button class="dataset-card__cta" type="button"
          data-library-sample="${escapeHtml(sample.id)}"
          data-library-experiment="${escapeHtml(group.experiment)}"
          aria-label="载入${escapeHtml(sample.name)}">
          载入这份数据
          <span aria-hidden="true">→</span>
        </button>
      </footer>
    </article>
  `;
}

function renderDatasetGroup(group, index, samples) {
  const presentation = groupPresentation(group, index);
  const cards = group.samples
    .map((item) => samples.find((sample) => sample.id === item.id))
    .filter(Boolean)
    .map((sample) => renderDatasetCard(sample, group, presentation))
    .join("");

  return `
    <section class="dataset-group dataset-group--${escapeHtml(presentation.tone)}"
      data-library-group="${escapeHtml(group.experiment)}"
      aria-labelledby="dataset-group-${escapeHtml(group.experiment)}">
      <header class="dataset-group__head">
        <span class="dataset-group__number">${escapeHtml(presentation.number)}</span>
        <div>
          <span class="dataset-group__eyebrow">${escapeHtml(presentation.eyebrow)}</span>
          <h3 id="dataset-group-${escapeHtml(group.experiment)}">${escapeHtml(group.title)}</h3>
          <p>${escapeHtml(presentation.intro)}</p>
        </div>
      </header>
      <div class="dataset-group__cards">
        ${cards}
      </div>
    </section>
  `;
}

export function datasetLibraryMarkup({
  groups = EXPERIMENT_SAMPLE_GROUPS,
  samples = SAMPLE_LIBRARY,
} = {}) {
  const totalSamples = groups.reduce((total, group) => total + group.samples.length, 0);
  return `
    <section class="dataset-library" aria-labelledby="dataset-library-title">
      <header class="dataset-library__head">
        <div>
          <span class="dataset-library__eyebrow">DATASET LIBRARY · 课程数据集库</span>
          <h2 id="dataset-library-title">先选一份数据，再看算法如何工作</h2>
          <p>每类实验都提供基础与进阶数据。点击任意卡片即可切换到对应实验，并在浏览器本地完成解析、计算与绘图。</p>
        </div>
        <div class="dataset-library__count" aria-label="数据集规模">
          <strong>${escapeHtml(groups.length)}</strong>
          <span>类实验</span>
          <i aria-hidden="true"></i>
          <strong>${escapeHtml(totalSamples)}</strong>
          <span>份数据</span>
        </div>
      </header>
      <div class="dataset-library__groups">
        ${groups.map((group, index) => renderDatasetGroup(group, index, samples)).join("")}
      </div>
      <p class="dataset-library__note">
        <span aria-hidden="true">i</span>
        所有示例都是可复现的教学数据；载入后可继续查看原始表格，或上传自己的 CSV、TSV、XLSX、XLS 文件。
      </p>
    </section>
  `;
}

export function renderDatasetLibrary(container) {
  const markup = datasetLibraryMarkup();
  const target = typeof container === "string"
    ? globalThis.document?.querySelector?.(container)
    : container;
  if (target) target.innerHTML = markup;
  return markup;
}

export function renderExperimentSampleSwitcher(experiment, activeSampleId = "") {
  const group = resolveGroup(experiment);
  if (!group) return "";

  const activeSample = group.samples.find((sample) => sample.id === activeSampleId) || null;
  const currentName = activeSample ? activeSample.label : "自定义上传数据";
  const currentNote = activeSample
    ? `${activeSample.level}示例 · ${activeSample.note}`
    : "正在使用你上传的数据";
  const options = group.samples.map((sample) => {
    const active = sample.id === activeSampleId;
    return `
      <button class="dataset-switcher__option${active ? " is-active" : ""}" type="button"
        data-library-sample="${escapeHtml(sample.id)}"
        data-library-experiment="${escapeHtml(group.experiment)}"
        aria-pressed="${active ? "true" : "false"}"
        aria-label="载入${escapeHtml(sample.level)}示例：${escapeHtml(sample.label)}">
        <span>${escapeHtml(sample.level)}示例</span>
        <strong>${escapeHtml(sample.label)}</strong>
        <small>${escapeHtml(sample.note)}</small>
      </button>
    `;
  }).join("");

  return `
    <div class="dataset-switcher" data-library-switcher="${escapeHtml(group.experiment)}" role="group"
      aria-label="${escapeHtml(group.title)}示例切换">
      <div class="dataset-switcher__current" aria-live="polite">
        <span>当前数据</span>
        <strong>${escapeHtml(currentName)}</strong>
        <small>${escapeHtml(currentNote)}</small>
      </div>
      <div class="dataset-switcher__options">
        ${options}
      </div>
    </div>
  `;
}
