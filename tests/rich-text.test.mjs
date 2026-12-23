import assert from "node:assert/strict";
import test from "node:test";

import { renderAiAnswer, renderRichText } from "../public/assets/js/rich-text.js";

test("renders common assistant Markdown without allowing raw HTML", () => {
  const html = renderRichText(
    "第一段 **重点**，还有 `code` 与 ~~旧结论~~。\n\n- 项目一\n- 项目二\n\n> 注意边界\n\n[安全链接](https://example.com/a?x=1&y=2)",
  );
  assert.match(html, /<strong>重点<\/strong>/);
  assert.match(html, /<code class="rich-code-inline">code<\/code>/);
  assert.match(html, /<del>旧结论<\/del>/);
  assert.match(html, /<ul><li>项目一<\/li><li>项目二<\/li><\/ul>/);
  assert.match(html, /<blockquote class="rich-blockquote"><p>注意边界<\/p><\/blockquote>/);
  assert.match(html, /href="https:\/\/example.com\/a\?x=1&amp;y=2"/);
  assert.doesNotMatch(html, /<script/i);

  const unsafe = renderRichText('<img src=x onerror="alert(1)"> [点我](javascript:alert(1))');
  assert.match(unsafe, /&lt;img src=x onerror=&quot;alert\(1\)&quot;&gt;/);
  assert.doesNotMatch(unsafe, /<img|javascript:|href=/i);
});

test("renders inline, display, and multiline LaTeX formulas with KaTeX", () => {
  const html = renderRichText(
    "距离为 $d(i,j)=1-s(i,j)$，协方差满足 \\(Z=(X-\\mu)/\\sigma\\)。\n\n"
      + "$$\\Sigma = V\\Lambda V^T$$\n\n"
      + "\\[\n\\begin{aligned}\nD(i,j)&=c(i,j)+\\\\\n&\\min\\{D(i-1,j),D(i,j-1)\\}\n\\end{aligned}\n\\]",
  );
  assert.match(html, /class="rich-math-inline"/);
  assert.match(html, /class="rich-math-display"/);
  assert.match(html, /class="katex"/);
  assert.match(html, /<math xmlns="http:\/\/www.w3.org\/1998\/Math\/MathML"/);
  assert.match(html, /aria-label="d\(i,j\)=1-s\(i,j\)"/);
});

test("renders matrices and preserves symbols that overlap Markdown syntax", () => {
  const html = renderRichText(
    "$$A=\\begin{bmatrix}a_{11}&a_{12}\\\\a_{21}&a_{22}\\end{bmatrix}$$",
  );
  assert.match(html, /class="rich-math-display"/);
  assert.match(html, /<mtable/);
  assert.match(html, /aria-label="A=\\begin\{bmatrix\}a_\{11\}&amp;a_\{12\}/);
  assert.doesNotMatch(html, /<em>|<strong>/);
});

test("keeps code literal and does not turn currency into math", () => {
  const html = renderRichText(
    "```python\nprice = f\"$x_1$\"\n```\n\n价格 $5 与 $10 并不是公式；两个公式 $x_1$ 和 $y^2$ 都应显示。",
  );
  assert.match(html, /<div class="rich-code-block" data-language="python">/);
  assert.match(html, /\$x_1\$/);
  assert.match(html, /价格 \$5 与 \$10 并不是公式/);
  assert.equal((html.match(/class="rich-math-inline"/g) || []).length, 2);
});

test("renders tables with formula cells and uses a horizontal scroll wrapper", () => {
  const html = renderRichText(
    "| 方法 | 核心公式 | 适用场景 |\n"
      + "| :--- | :---: | ---: |\n"
      + "| Gower | $d(i,j)$ | 混合属性 |\n"
      + "| DTW | $D(i,j)$ | 序列对齐 |",
  );
  assert.match(html, /<div class="rich-table-scroll"><table>/);
  assert.match(html, /<th class="is-center">核心公式<\/th>/);
  assert.match(html, /<th class="is-right">适用场景<\/th>/);
  assert.equal((html.match(/class="rich-math-inline"/g) || []).length, 2);
});

test("falls back to visible source instead of dropping an invalid or unfinished formula", () => {
  const invalid = renderRichText("损坏公式 $\\frac{1}{$ 仍应完整保留。");
  assert.match(invalid, /rich-math-fallback/);
  assert.match(invalid, /\\frac\{1\}\{/);

  const unfinished = renderRichText("未闭合公式 $x_1 + x_2，继续解释。");
  assert.match(unfinished, /\$x_1 \+ x_2/);
});

test("keeps KaTeX trust disabled for links and raw style commands", () => {
  const html = renderRichText(
    "$\\href{javascript:alert(1)}{点我}$ 与 $\\htmlStyle{color:red}{危险}$",
  );
  assert.doesNotMatch(html, /href\s*=\s*["']javascript:/i);
  assert.doesNotMatch(html, /style\s*=\s*["']color:red|onerror\s*=|<\s*(?:a|style|img|script)\b/i);
  assert.match(html, /aria-label="\\href\{javascript:alert\(1\)\}\{点我\}"/);
  assert.match(html, /aria-label="\\htmlStyle\{color:red\}\{危险\}"/);
});

test("convenience renderer writes the complete rich answer into a target element", () => {
  const element = { innerHTML: "" };
  const html = renderAiAnswer(element, "公式 $$x^2+y^2=z^2$$");
  assert.equal(element.innerHTML, html);
  assert.match(element.innerHTML, /class="rich-math-display"/);
});
