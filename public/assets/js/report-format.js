const DEFAULT_EMPTY_VALUE = "—";
const VALID_ALIGNMENTS = new Set(["left", "center", "right"]);

const DEFAULT_SECTION_LABELS = Object.freeze({
  reading: "作用",
  meaning: "实际结果",
  usage: "使用方式",
  misread: "常见误读",
  readingSteps: "读图步骤",
});

const SECTION_FIELDS = [
  ["reading", "reading", false],
  ["meaning", "meaning", false],
  ["usage", "usage", false],
  ["misread", "misread", false],
  ["readingSteps", "readingSteps", true],
];

function hasOwn(value, key) {
  return Object.prototype.hasOwnProperty.call(value, key);
}

function optionalText(value) {
  return value == null ? "" : String(value);
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function escapeHtmlWithLineBreaks(value) {
  return escapeHtml(value).replace(/\r\n|\r|\n/g, "<br>");
}

function normalizeColumn(column, index) {
  if (column !== null && typeof column === "object" && !Array.isArray(column)) {
    const hasKey = hasOwn(column, "key") && column.key != null;
    const hasLabel = hasOwn(column, "label") && column.label != null;
    const key = hasKey ? String(column.key) : hasLabel ? String(column.label) : String(index);
    const label = hasLabel ? String(column.label) : hasKey ? String(column.key) : "";
    const normalized = { key, label };
    if (VALID_ALIGNMENTS.has(column.align)) normalized.align = column.align;
    return normalized;
  }

  const text = optionalText(column);
  return { key: text || String(index), label: text };
}

function normalizeRows(rows, columns) {
  if (!Array.isArray(rows) || columns.length === 0) return [];

  return rows.map((row) => {
    if (Array.isArray(row)) {
      return columns.map((_column, index) => row[index]);
    }
    if (row !== null && typeof row === "object") {
      return columns.map((column) =>
        hasOwn(row, column.key) ? row[column.key] : undefined
      );
    }
    return columns.map((_column, index) => (index === 0 ? row : undefined));
  });
}

function resolveEmptyValue(options, fallback = DEFAULT_EMPTY_VALUE) {
  if (!options || !hasOwn(options, "emptyValue")) return fallback;
  return options.emptyValue == null ? "" : String(options.emptyValue);
}

function isNumericColumn(numericColumns, column, index) {
  if (!numericColumns) return false;
  if (numericColumns instanceof Set) {
    return numericColumns.has(column.key)
      || numericColumns.has(column.label)
      || numericColumns.has(index);
  }
  if (Array.isArray(numericColumns)) {
    return numericColumns.includes(column.key)
      || numericColumns.includes(column.label)
      || numericColumns.includes(index);
  }
  return typeof numericColumns === "function"
    ? Boolean(numericColumns(column, index))
    : false;
}

function markdownHtmlText(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function normalizeMarkdownText(value) {
  return optionalText(value).replace(/\r\n?/g, "\n").trim();
}

function normalizeHeading(value) {
  return markdownHtmlText(optionalText(value).replace(/\s*\n+\s*/g, " ").trim());
}

function normalizeHeadingLevel(value) {
  const parsed = Number(value);
  if (!Number.isInteger(parsed)) return 3;
  return Math.min(6, Math.max(1, parsed));
}

function markdownTableRow(cells, emptyValue) {
  return `| ${cells.map((cell) => escapeMarkdownTableCell(cell, emptyValue)).join(" | ")} |`;
}

function markdownAlignment(column) {
  if (column.align === "left") return ":---";
  if (column.align === "center") return ":---:";
  if (column.align === "right") return "---:";
  return "---";
}

function normalizeReportItems(value) {
  const values = Array.isArray(value) ? value : [value];
  return values
    .filter((item) => item !== null && item !== undefined)
    .map((item) => normalizeMarkdownText(item))
    .filter(Boolean);
}

function formatInlineMarkdown(text) {
  const lines = text.split("\n");
  return lines.map((line, index) => {
    const hardBreak = index < lines.length - 1 && line !== "";
    return `${line}${hardBreak ? "  " : ""}`;
  }).join("\n");
}

function formatMarkdownListItem(text, marker) {
  const lines = text.split("\n");
  if (lines.length === 1) return `${marker}${lines[0]}`;

  const indent = " ".repeat(marker.length);
  return lines.map((line, index) => {
    const hardBreak = index < lines.length - 1 && line !== "";
    return index === 0
      ? `${marker}${line}${hardBreak ? "  " : ""}`
      : `${indent}${line}${hardBreak ? "  " : ""}`;
  }).join("\n");
}

function explanationFieldToMarkdown(label, value, ordered = false) {
  const items = normalizeReportItems(value);
  const title = normalizeHeading(label);
  if (!title || items.length === 0) return "";

  if (!Array.isArray(value)) {
    return `**${title}：** ${formatInlineMarkdown(items[0])}`;
  }

  const entries = items.map((item, index) => {
    const marker = ordered ? `${index + 1}. ` : "- ";
    return formatMarkdownListItem(item, marker);
  });
  return `**${title}：**\n\n${entries.join("\n")}`;
}

/**
 * 将输入表格规范化。
 *
 * 输入列支持字符串或 `{ key, label, align? }`，行支持对象或数组。输出列固定为
 * `{ key, label, align? }`，输出行为与列等宽的数组。数组行缺失的位置以及对象行
 * 缺少的键以 `undefined` 补齐，多余的数组单元格忽略；原始单元格值不在规范化阶段
 * 转成字符串，因此 `0`、`false`、空字符串与 `null` 保持各自语义。
 *
 * @param {object | null | undefined} table
 * @returns {{ title: string, columns: Array<{key: string, label: string, align?: string}>, rows: unknown[][], caption?: string }}
 */
export function normalizeTable(table) {
  const source = table !== null && typeof table === "object" ? table : {};
  const columns = Array.isArray(source.columns)
    ? source.columns.map(normalizeColumn)
    : [];
  const rows = normalizeRows(source.rows, columns);
  const normalized = {
    title: optionalText(source.title),
    columns,
    rows,
  };
  if (source.caption !== null && source.caption !== undefined) {
    normalized.caption = String(source.caption);
  }
  return normalized;
}

/**
 * 规范化一个或多个表格。单个非数组输入会包装为单项数组，空输入返回空数组。
 *
 * @param {object | object[] | null | undefined} tables
 * @returns {ReturnType<typeof normalizeTable>[]}
 */
export function normalizeTables(tables) {
  if (tables === null || tables === undefined) return [];
  const list = Array.isArray(tables) ? tables : [tables];
  return list.map(normalizeTable);
}

/**
 * 将一张表渲染为可安全插入现有结果区的 HTML 字符串。
 *
 * 单元格、表头、标题和说明均会转义，换行会渲染为 `<br>`。外层默认使用
 * `table-scroll` 以保持移动端横向滚动能力，表格使用现有的 `data-table` 类。
 * `options.emptyValue` 控制 `null`/`undefined` 的显示内容，默认是 `—`。
 * `options.numericColumns` 可传 Set、数组或判定函数，用于为数值单元格添加 `num` 类。
 *
 * @param {object} table
 * @param {{ emptyValue?: unknown, numericColumns?: Set<unknown> | unknown[] | ((column: object, index: number) => boolean) }} [options]
 * @returns {string}
 */
export function tableToHtml(table, options = {}) {
  const normalized = normalizeTable(table);
  const emptyValue = resolveEmptyValue(options);
  const captionParts = [];
  if (normalized.title) {
    captionParts.push(`<strong>${escapeHtmlWithLineBreaks(normalized.title)}</strong>`);
  }
  if (normalized.caption) {
    captionParts.push(`<span>${escapeHtmlWithLineBreaks(normalized.caption)}</span>`);
  }

  const caption = captionParts.length > 0
    ? `<caption>${captionParts.join(" ")}</caption>`
    : "";
  const headers = normalized.columns
    .map((column) => `<th scope="col">${escapeHtmlWithLineBreaks(column.label)}</th>`)
    .join("");
  const body = normalized.rows.map((row) => {
    const cells = normalized.columns.map((column, index) => {
      const value = row[index];
      const shown = value === null || value === undefined
        ? emptyValue
        : String(value);
      const numeric = column.align === "right"
        || isNumericColumn(options.numericColumns, column, index);
      return `<td${numeric ? ' class="num"' : ""}>${escapeHtmlWithLineBreaks(shown)}</td>`;
    }).join("");
    return `<tr>${cells}</tr>`;
  }).join("");

  return `<div class="table-scroll"><table class="data-table">${caption}`
    + `<thead><tr>${headers}</tr></thead><tbody>${body}</tbody></table></div>`;
}

/**
 * 批量渲染表格 HTML；多个表格之间用换行分隔。
 *
 * @param {object | object[] | null | undefined} tables
 * @param {Parameters<typeof tableToHtml>[1]} [options]
 * @returns {string}
 */
export function tablesToHtml(tables, options = {}) {
  return normalizeTables(tables)
    .map((table) => tableToHtml(table, options))
    .join("\n");
}

/**
 * 将单个值转换为 Markdown 表格单元格。
 *
 * 反斜线、竖线和 HTML 特殊字符会转义，CRLF、CR、LF 转为 `<br>`；`null` 与
 * `undefined` 使用配置的空值。这样换行不会提前结束 Markdown 表格行，单元格中的
 * 原始 HTML 也不会被当作标签执行。
 *
 * @param {unknown} value
 * @param {unknown} [emptyValue]
 * @returns {string}
 */
export function escapeMarkdownTableCell(value, emptyValue = DEFAULT_EMPTY_VALUE) {
  const shown = value === null || value === undefined
    ? optionalText(emptyValue)
    : String(value);
  return shown
    .replace(/\\/g, "\\\\")
    .replace(/\|/g, "\\|")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\r\n|\r|\n/g, "<br>");
}

/**
 * 将表格渲染为 Markdown。
 *
 * `title` 默认生成三级标题，`caption` 放在表格之前。列定义中的 `align` 映射为
 * Markdown 对齐标记。调用方可通过 `headingLevel`、`includeTitle` 或
 * `includeCaption` 控制标题与说明。
 *
 * @param {object} table
 * @param {{ emptyValue?: unknown, headingLevel?: number, includeTitle?: boolean, includeCaption?: boolean }} [options]
 * @returns {string}
 */
export function tableToMarkdown(table, options = {}) {
  const normalized = normalizeTable(table);
  const emptyValue = resolveEmptyValue(options);
  const blocks = [];

  if (options.includeTitle !== false && normalized.title.trim()) {
    const level = normalizeHeadingLevel(options.headingLevel ?? 3);
    blocks.push(`${"#".repeat(level)} ${normalizeHeading(normalized.title)}`);
  }
  if (options.includeCaption !== false) {
    const caption = normalizeMarkdownText(normalized.caption);
    if (caption) blocks.push(markdownHtmlText(caption));
  }
  if (normalized.columns.length > 0) {
    const header = markdownTableRow(
      normalized.columns.map((column) => column.label),
      emptyValue,
    );
    const separator = `| ${normalized.columns.map(markdownAlignment).join(" | ")} |`;
    const rows = normalized.rows.map((row) => markdownTableRow(row, emptyValue));
    blocks.push([header, separator, ...rows].join("\n"));
  }

  return blocks.join("\n\n");
}

/**
 * 批量渲染 Markdown 表格；非空表格之间用一个空行分隔。
 *
 * @param {object | object[] | null | undefined} tables
 * @param {Parameters<typeof tableToMarkdown>[1]} [options]
 * @returns {string}
 */
export function tablesToMarkdown(tables, options = {}) {
  return normalizeTables(tables)
    .map((table) => tableToMarkdown(table, options))
    .filter(Boolean)
    .join("\n\n");
}

/**
 * 将一个图表或教学说明对象渲染为 Markdown 块。
 *
 * 支持 `title`、`reading`、`meaning`、`usage`、`misread` 与 `readingSteps`。
 * 文本字段可传字符串或数组：字符串按单段 Markdown 输出，多行字符串保留硬换行；
 * 数组输出无序列表，`readingSteps` 的数组输出有序步骤。空值和空字符串会被省略，
 * `0` 与 `false` 会转为对应文本保留。
 *
 * `options.labels` 可覆盖字段标签，`options.headingLevel` 可控制标题层级（1–6，
 * 默认 3）。说明正文按作者提供的 Markdown 输出，可用于公式、强调和行内代码。
 *
 * @param {object | null | undefined} section
 * @param {{ headingLevel?: number, labels?: Partial<typeof DEFAULT_SECTION_LABELS> }} [options]
 * @returns {string}
 */
export function reportSectionToMarkdown(section, options = {}) {
  const source = section !== null && typeof section === "object" ? section : {};
  const labels = { ...DEFAULT_SECTION_LABELS, ...(options.labels || {}) };
  const blocks = [];

  const title = normalizeHeading(source.title);
  if (title) {
    const level = normalizeHeadingLevel(options.headingLevel ?? 3);
    blocks.push(`${"#".repeat(level)} ${title}`);
  }

  SECTION_FIELDS.forEach(([key, labelKey, ordered]) => {
    const block = explanationFieldToMarkdown(labels[labelKey], source[key], ordered);
    if (block) blocks.push(block);
  });

  return blocks.join("\n\n");
}

/**
 * `reportSectionToMarkdown` 的语义化别名，明确用于单个图表说明。
 *
 * @param {Parameters<typeof reportSectionToMarkdown>[0]} section
 * @param {Parameters<typeof reportSectionToMarkdown>[1]} [options]
 * @returns {string}
 */
export function chartExplanationToMarkdown(section, options = {}) {
  return reportSectionToMarkdown(section, options);
}
