import assert from "node:assert/strict";
import test from "node:test";

import {
  chartExplanationToMarkdown,
  escapeMarkdownTableCell,
  normalizeTable,
  normalizeTables,
  reportSectionToMarkdown,
  tableToHtml,
  tableToMarkdown,
  tablesToHtml,
  tablesToMarkdown,
} from "../public/assets/js/report-format.js";

test("normalizeTable normalizes columns and rows without losing falsy cell values", () => {
  const table = normalizeTable({
    title: "入口数据",
    caption: "前两行",
    columns: ["name", { key: "count", label: "数量", align: "right" }, { label: "状态" }],
    rows: [
      { name: "甲", count: 0, 状态: false },
      { name: "", count: null, 状态: undefined },
      ["乙", 2, "可用", "多余值"],
      ["丙"],
    ],
  });

  assert.deepEqual(table, {
    title: "入口数据",
    caption: "前两行",
    columns: [
      { key: "name", label: "name" },
      { key: "count", label: "数量", align: "right" },
      { key: "状态", label: "状态" },
    ],
    rows: [
      ["甲", 0, false],
      ["", null, undefined],
      ["乙", 2, "可用"],
      ["丙", undefined, undefined],
    ],
  });
  assert.equal("caption" in normalizeTable({ columns: [], rows: [] }), false);
});

test("normalizeTables accepts a single table, a list, and empty input", () => {
  const one = normalizeTables({ title: "单表", columns: ["x"], rows: [[1]] });
  assert.equal(one.length, 1);
  assert.equal(one[0].title, "单表");

  const many = normalizeTables([
    { title: "A", columns: ["x"], rows: [{ x: "a" }] },
    { title: "B", columns: ["y"], rows: [["b"]] },
  ]);
  assert.deepEqual(many.map((table) => table.title), ["A", "B"]);
  assert.deepEqual(normalizeTables(null), []);
  assert.deepEqual(normalizeTables(undefined), []);
});

test("tableToHtml escapes markup and preserves falsy values, alignment, and safe line breaks", () => {
  const html = tableToHtml({
    title: "结果 <表> & 明细",
    caption: '说明 "第一行"\n说明第二行',
    columns: [
      { key: "name", label: "名称" },
      { key: "score", label: "得分", align: "right" },
      { key: "flag", label: "标记" },
      { key: "note", label: "备注" },
    ],
    rows: [
      {
        name: '<img src=x onerror="alert(1)">',
        score: 0,
        flag: false,
        note: "第一行\r\n第二行",
      },
      {
        name: "缺省",
        score: null,
        flag: undefined,
        note: "",
      },
    ],
  });

  assert.match(html, /^<div class="table-scroll"><table class="data-table">/);
  assert.match(html, /<caption><strong>结果 &lt;表&gt; &amp; 明细<\/strong> <span>说明 &quot;第一行&quot;<br>说明第二行<\/span><\/caption>/);
  assert.match(html, /<th scope="col">名称<\/th>/);
  assert.match(html, /&lt;img src=x onerror=&quot;alert\(1\)&quot;&gt;/);
  assert.doesNotMatch(html, /<img\b/);
  assert.match(html, /<td class="num">0<\/td>/);
  assert.match(html, />false<\/td>/);
  assert.match(html, />第一行<br>第二行<\/td>/);
  assert.equal((html.match(/>—<\/td>/g) || []).length, 2);
  assert.match(html, />—<\/td><td>—<\/td><td><\/td>/);
});

test("tableToHtml allows an empty-value override and numeric column hints", () => {
  const html = tableToHtml(
    {
      columns: [{ key: "x", label: "X" }, { key: "y", label: "Y" }],
      rows: [{ x: null, y: 12 }],
    },
    {
      emptyValue: "N/A",
      numericColumns: new Set(["y"]),
    },
  );

  assert.match(html, />N\/A<\/td>/);
  assert.match(html, /<td class="num">12<\/td>/);
  assert.ok(!html.includes("<caption>"));
  assert.ok(tableToHtml(
    { columns: ["x"], rows: [[undefined]] },
    { emptyValue: "" },
  ).includes("<td></td>"));
});

test("tableToHtml pads or truncates rows to the declared column count", () => {
  const html = tableToHtml({
    columns: ["a", "b"],
    rows: [["only-a"], ["a", "b", "extra"]],
  });

  assert.equal((html.match(/<td/g) || []).length, 4);
  assert.match(html, /<td>only-a<\/td><td>—<\/td>/);
  assert.match(html, /<td>a<\/td><td>b<\/td>/);
  assert.doesNotMatch(html, />extra</);
});

test("tablesToHtml renders one scroll wrapper per table", () => {
  const html = tablesToHtml([
    { columns: ["a"], rows: [[1]] },
    { columns: ["b"], rows: [[2]] },
  ]);

  assert.equal((html.match(/<div class="table-scroll">/g) || []).length, 2);
  assert.match(html, /<td>1<\/td>[\s\S]*<td>2<\/td>/);
  assert.equal(tablesToHtml(null), "");
});

test("escapeMarkdownTableCell escapes backslashes, pipes, HTML, and all newline forms", () => {
  assert.equal(
    escapeMarkdownTableCell("a\\b | c\r\nd\re\nf <tag> & g"),
    "a\\\\b \\| c<br>d<br>e<br>f &lt;tag&gt; &amp; g",
  );
  assert.equal(escapeMarkdownTableCell("\\|", "—"), "\\\\\\|");
  assert.equal(escapeMarkdownTableCell(null), "—");
  assert.equal(escapeMarkdownTableCell(undefined, "N/A"), "N/A");
  assert.equal(escapeMarkdownTableCell(0), "0");
  assert.equal(escapeMarkdownTableCell(false), "false");
  assert.equal(escapeMarkdownTableCell(""), "");
});

test("tableToMarkdown renders aligned columns, titles, captions, and multiline-safe cells", () => {
  const markdown = tableToMarkdown({
    title: "模型 | 对照\n第二行",
    caption: "第一行说明\n第二行说明",
    columns: [
      { key: "name", label: "名称 | 字段", align: "left" },
      { key: "score", label: "得分", align: "right" },
      { key: "flag", label: "启用", align: "center" },
    ],
    rows: [
      { name: "A\\B", score: 0, flag: false },
      { name: "多行\n值", score: null, flag: undefined },
      ["仅有首列"],
    ],
  });

  assert.match(markdown, /^### 模型 \| 对照 第二行\n\n第一行说明\n第二行说明\n\n/);
  assert.match(markdown, /\| 名称 \\\| 字段 \| 得分 \| 启用 \|/);
  assert.match(markdown, /\| :--- \| ---: \| :---: \|/);
  assert.match(markdown, /\| A\\\\B \| 0 \| false \|/);
  assert.match(markdown, /\| 多行<br>值 \| — \| — \|/);
  assert.match(markdown, /\| 仅有首列 \| — \| — \|/);
});

test("tableToMarkdown honors title, caption, heading level, and empty-value options", () => {
  const table = {
    title: "明细",
    caption: "说明",
    columns: ["x"],
    rows: [[undefined]],
  };

  assert.equal(
    tableToMarkdown(table, {
      headingLevel: 5,
      emptyValue: "无",
      includeCaption: false,
    }),
    "##### 明细\n\n| x |\n| --- |\n| 无 |",
  );
  assert.equal(
    tableToMarkdown(table, {
      includeTitle: false,
      includeCaption: false,
    }),
    "| x |\n| --- |\n| — |",
  );
  assert.equal(
    tableToMarkdown({ title: "只有标题", columns: [], rows: [] }),
    "### 只有标题",
  );
});

test("tablesToMarkdown separates non-empty tables with one blank line", () => {
  const markdown = tablesToMarkdown([
    { columns: ["a"], rows: [[1]] },
    { columns: ["b"], rows: [[2]] },
  ]);

  assert.equal(
    markdown,
    "| a |\n| --- |\n| 1 |\n\n| b |\n| --- |\n| 2 |",
  );
  assert.equal(tablesToMarkdown([]), "");
});

test("reportSectionToMarkdown renders all supported fields from strings", () => {
  const markdown = reportSectionToMarkdown({
    title: "误差曲线",
    reading: "先看横轴与纵轴。",
    meaning: "曲线在第 3 轮后趋稳。",
    usage: "用于选择停止轮次。",
    misread: "不要把纵轴当准确率。",
    readingSteps: "先读坐标轴。\n再找拐点。",
  });

  assert.match(markdown, /^### 误差曲线\n\n/);
  assert.match(markdown, /\*\*作用：\*\* 先看横轴与纵轴。/);
  assert.match(markdown, /\*\*实际结果：\*\* 曲线在第 3 轮后趋稳。/);
  assert.match(markdown, /\*\*使用方式：\*\* 用于选择停止轮次。/);
  assert.match(markdown, /\*\*常见误读：\*\* 不要把纵轴当准确率。/);
  assert.match(markdown, /\*\*读图步骤：\*\* 先读坐标轴。  \n再找拐点。/);
});

test("reportSectionToMarkdown renders arrays as lists and readingSteps as ordered steps", () => {
  const markdown = reportSectionToMarkdown(
    {
      title: "柱状对比",
      reading: ["比较高度", "同时检查坐标轴"],
      meaning: ["第一组最高", "第二组样本较少"],
      usage: ["报告结论", "复核极端值"],
      misread: ["勿把柱高差当显著性"],
      readingSteps: ["找类别轴", "比较柱高", "核对样本数"],
    },
    {
      headingLevel: 4,
      labels: { reading: "读图提示" },
    },
  );

  assert.match(markdown, /^#### 柱状对比/);
  assert.match(markdown, /\*\*读图提示：\*\*\n\n- 比较高度\n- 同时检查坐标轴/);
  assert.match(markdown, /\*\*实际结果：\*\*\n\n- 第一组最高\n- 第二组样本较少/);
  assert.match(markdown, /\*\*使用方式：\*\*\n\n- 报告结论\n- 复核极端值/);
  assert.match(markdown, /\*\*常见误读：\*\*\n\n- 勿把柱高差当显著性/);
  assert.match(markdown, /\*\*读图步骤：\*\*\n\n1\. 找类别轴\n2\. 比较柱高\n3\. 核对样本数/);
});

test("reportSectionToMarkdown omits empty fields and keeps zero and false content", () => {
  const markdown = reportSectionToMarkdown({
    reading: "",
    meaning: null,
    usage: undefined,
    misread: false,
    readingSteps: [0, "", null, "最后一步"],
  });

  assert.equal(
    markdown,
    "**常见误读：** false\n\n**读图步骤：**\n\n1. 0\n2. 最后一步",
  );
  assert.equal(reportSectionToMarkdown(null), "");
  assert.equal(chartExplanationToMarkdown({ reading: "别名可用" }), "**作用：** 别名可用");
});

test("reportSectionToMarkdown preserves hard breaks inside multiline list items", () => {
  const markdown = reportSectionToMarkdown({
    meaning: ["第一行\n第二行", "下一项"],
    readingSteps: ["步骤一\n补充说明", "步骤二"],
  });

  assert.match(markdown, /\*\*实际结果：\*\*\n\n- 第一行  \n  第二行\n- 下一项/);
  assert.match(markdown, /\*\*读图步骤：\*\*\n\n1\. 步骤一  \n   补充说明\n2\. 步骤二/);
});
