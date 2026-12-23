async page => {
  const currentOrigin = /^https?:\/\//.test(page.url()) ? new URL(page.url()).origin : "";
  const baseUrl = (
    globalThis.process?.env?.CLASS_LAB_BASE_URL
    || currentOrigin
    || "http://127.0.0.1:18765"
  ).replace(/\/+$/, "");
  const assert = (condition, message) => {
    if (!condition) throw new Error(message);
  };
  const errors = [];
  page.on("pageerror", error => errors.push(`pageerror: ${error.message}`));
  page.on("console", message => {
    if (message.type() === "error") errors.push(`console: ${message.text()}`);
  });

  const cases = [
    ["computer", "gower"],
    ["candidates", "gower"],
    ["iris", "pca"],
    ["wine", "pca"],
    ["metrics", "dtw"],
    ["energy", "dtw"],
    ["weather", "trees"],
    ["loans", "trees"],
    ["mall", "cluster"],
    ["campus", "cluster"],
  ];
  const expectedCharts = {
    computer: 4,
    candidates: 4,
    iris: 4,
    wine: 4,
    metrics: 3,
    energy: 3,
    weather: 6,
    loans: 6,
    mall: 8,
    campus: 8,
  };
  const chartWaitTimeout = 20000;
  const results = [];

  for (const [sampleId, experiment] of cases) {
    await page.goto(`${baseUrl}/?sample=${sampleId}#overview`, {
      waitUntil: "domcontentloaded",
    });
    await page.locator("#dataset-library:not(:empty)").waitFor();
    const library = await page.evaluate(() => ({
      cards: document.querySelectorAll("[data-library-card]").length,
      groups: document.querySelectorAll("[data-library-group]").length,
      levels: Array.from(document.querySelectorAll("[data-library-card]"))
        .reduce((counts, card) => {
          const level = card.dataset.libraryLevel;
          counts[level] = (counts[level] || 0) + 1;
          return counts;
        }, {}),
    }));
    assert(library.cards === 10, `Expected 10 dataset cards, got ${library.cards}`);
    assert(library.groups === 5, `Expected five dataset groups, got ${library.groups}`);
    assert(library.levels["基础"] === 5, "Dataset library is missing basic samples");
    assert(library.levels["进阶"] === 5, "Dataset library is missing advanced samples");

    await page.locator(`[data-library-sample="${sampleId}"]`).click();
    await page.locator(`#lab-${experiment}:not([hidden])`).waitFor();
    await page.locator(`#result-body-${experiment} .analysis-status.is-success`).waitFor({
      timeout: chartWaitTimeout,
    });
    try {
      await page.waitForFunction(
        ({ experimentId, minimumCharts }) => {
          const canvases = Array.from(
            document.querySelectorAll(`#result-body-${experimentId} .chart-host canvas`),
          );
          return canvases.length >= minimumCharts
            && canvases.slice(0, minimumCharts).every((canvas) => {
              const rect = canvas.getBoundingClientRect();
              return rect.width > 0 && rect.height > 0;
            });
        },
        { experimentId: experiment, minimumCharts: expectedCharts[sampleId] },
        { timeout: chartWaitTimeout, polling: 100 },
      );
    } catch (error) {
      const current = await page.evaluate(({ experimentId }) => {
        const canvases = Array.from(
          document.querySelectorAll(`#result-body-${experimentId} .chart-host canvas`),
        );
        return {
          charts: canvases.length,
          visibleCharts: canvases.filter((canvas) => {
            const rect = canvas.getBoundingClientRect();
            return rect.width > 0 && rect.height > 0;
          }).length,
          status: document.querySelector(
            `#result-body-${experimentId} .analysis-status`,
          )?.textContent.trim() || "无状态文本",
        };
      }, { experimentId: experiment });
      throw new Error(
        `${sampleId}: 在 ${chartWaitTimeout}ms 内未等到 ${expectedCharts[sampleId]} 张可见图表`
        + `（canvas=${current.charts}，可见=${current.visibleCharts}，状态=${current.status}）：`
        + `${error instanceof Error ? error.message : String(error)}`,
      );
    }

    const state = await page.evaluate(({ sampleId, experiment }) => ({
      hash: window.location.hash,
      active: document.querySelector(".rail-link.is-active")?.dataset.nav,
      overflow: document.documentElement.scrollWidth > window.innerWidth,
      charts: document.querySelectorAll(`#result-body-${experiment} .chart-host canvas`).length,
      activeSample: document.querySelector(
        `#lab-${experiment} .dataset-switcher__option.is-active`,
      )?.dataset.librarySample || "",
      switcherOptions: document.querySelectorAll(
        `#lab-${experiment} .dataset-switcher__option`,
      ).length,
      status: document.querySelector(
        `#result-body-${experiment} .analysis-status`,
      )?.textContent.trim() || "",
    }), { sampleId, experiment });
    assert(state.hash === `#lab-${experiment}`, `${sampleId}: view hash is ${state.hash}`);
    assert(state.active === experiment, `${sampleId}: active navigation is ${state.active}`);
    assert(state.activeSample === sampleId, `${sampleId}: active sample is ${state.activeSample}`);
    assert(state.switcherOptions === 2, `${sampleId}: expected two experiment samples`);
    assert(
      state.charts === expectedCharts[sampleId],
      `${sampleId}: expected ${expectedCharts[sampleId]} charts, got ${state.charts}`,
    );
    assert(!state.overflow, `${sampleId}: page overflows horizontally`);
    assert(state.status.includes("已完成"), `${sampleId}: analysis did not report success`);

    if (sampleId === "energy") {
      const dtw = await page.evaluate(() => ({
        mode: document.querySelector('input[name="dtw-mode"]:checked')?.value,
        seriesField: document.querySelector("#dtw-series-field")?.value,
        orderField: document.querySelector("#dtw-order-field")?.value,
        valueField: document.querySelector("#dtw-value-field")?.value,
        resultText: document.querySelector("#result-body-dtw")?.innerText || "",
      }));
      assert(dtw.mode === "long", `Energy sample should use long DTW mode, got ${dtw.mode}`);
      assert(dtw.seriesField === "site", `Energy series field mismatch: ${dtw.seriesField}`);
      assert(dtw.orderField === "time_index", `Energy order field mismatch: ${dtw.orderField}`);
      assert(dtw.valueField === "load_mw", `Energy value field mismatch: ${dtw.valueField}`);
      assert(
        dtw.resultText.includes("多序列 DTW 距离对照") &&
          dtw.resultText.includes("四类区域日负荷"),
        "Energy data did not render a multi-series comparison",
      );
    }
    results.push({ sampleId, experiment, ...state });
  }

  await page.route("**/api/ai/ask", route => route.fulfill({
    status: 200,
    contentType: "application/json; charset=utf-8",
    body: JSON.stringify({
      answer: [
        "### 标准化与主成分",
        "行内公式 $z_{ik}=(x_{ik}-\\mu_k)/\\sigma_k$ 应保持完整。",
        "",
        "$$",
        "\\Sigma=\\begin{bmatrix}",
        "\\sigma_1^2 & \\rho\\sigma_1\\sigma_2 & \\rho\\sigma_1\\sigma_3 \\\\",
        "\\rho\\sigma_1\\sigma_2 & \\sigma_2^2 & \\rho\\sigma_2\\sigma_3 \\\\",
        "\\rho\\sigma_1\\sigma_3 & \\rho\\sigma_2\\sigma_3 & \\sigma_3^2",
        "\\end{bmatrix}",
        "$$",
        "",
        "- 方差解释率按 $\\lambda_k/\\sum_j\\lambda_j$ 计算。",
        "- 载荷用于辨认原特征对主成分的贡献。",
        "",
        "| 步骤 | 公式 |",
        "| --- | --- |",
        "| 中心化 | $x-\\mu$ |",
        "| 标准化 | $(x-\\mu)/\\sigma$ |",
        "",
        "\\[\\begin{aligned}\\operatorname{Cov}(Z)&=\\frac{1}{n-1}Z^TZ\\\\",
        "\\Sigma&=V\\Lambda V^T\\end{aligned}\\]",
        "",
        "原始 HTML 应显示为文字：<script>window.__formulaScriptExecuted=true</script>",
        "以及 <img src=x onerror=window.__formulaImageExecuted=true>。",
      ].join("\n"),
    }),
  }));

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${baseUrl}/`, { waitUntil: "domcontentloaded" });
  await page.locator("#open-ai-button").click();
  await page.locator("#ai-drawer.is-open").waitFor();
  await page.locator("#ai-question").fill("请完整解释标准化、协方差矩阵和 PCA 载荷。");
  await page.locator("#ai-submit-button").click();
  await page.locator(".ai-message:not(.is-user) .rich-text").waitFor({ timeout: 10000 });
  await page.evaluate(() => document.fonts.ready);

  const formula = await page.evaluate(() => {
    const answer = document.querySelector(".ai-message:not(.is-user) .ai-message-content");
    const displays = Array.from(answer.querySelectorAll(".rich-math-display"));
    const drawer = document.querySelector("#ai-drawer");
    const box = drawer.getBoundingClientRect();
    return {
      text: answer.textContent,
      katex: answer.querySelectorAll(".katex").length,
      displayCount: displays.length,
      tableCount: answer.querySelectorAll("table").length,
      headingCount: answer.querySelectorAll("h3").length,
      listCount: answer.querySelectorAll("li").length,
      kaTeXErrors: answer.querySelectorAll(".katex-error").length,
      rawImages: answer.querySelectorAll("img, script").length,
      displayFits: displays.every(node => {
        const rect = node.getBoundingClientRect();
        return rect.left >= box.left - 1 && rect.right <= box.right + 1;
      }),
      displaysScrollable: displays.every(node => node.scrollWidth >= node.clientWidth),
      pageOverflow: document.documentElement.scrollWidth > window.innerWidth,
      fontsReady: document.fonts.status === "loaded",
      scriptsExecuted: Boolean(window.__formulaScriptExecuted),
    };
  });
  assert(formula.katex >= 5, `KaTeX did not render enough formulas: ${formula.katex}`);
  assert(formula.displayCount >= 2, `Expected block formulas, got ${formula.displayCount}`);
  assert(formula.tableCount === 1, "Markdown table was not rendered");
  assert(formula.headingCount >= 1, "Markdown heading was not rendered");
  assert(formula.listCount >= 2, "Markdown list was not rendered");
  assert(formula.kaTeXErrors === 0, "KaTeX reported an invalid formula");
  assert(formula.rawImages === 0, "Raw HTML became an executable DOM node");
  assert(formula.displayFits, "A display formula escaped the assistant drawer");
  assert(formula.displaysScrollable, "Formula containers should remain horizontally scrollable");
  assert(!formula.pageOverflow, "Formula response caused page-level horizontal overflow");
  assert(formula.fontsReady, "KaTeX web fonts did not finish loading");
  assert(!formula.scriptsExecuted, "Assistant HTML executed a script");
  assert(
    formula.text.includes("<script>") && formula.text.includes("<img src=x"),
    "Escaped HTML should be rendered as literal text",
  );

  await page.screenshot({ path: "mobile-ai-formulas.png", fullPage: false });
  assert(errors.length === 0, `Browser errors: ${errors.join(" | ")}`);
  return {
    ok: true,
    libraryAndSampleResults: results,
    formula: {
      katex: formula.katex,
      displayCount: formula.displayCount,
      tableCount: formula.tableCount,
      displayFits: formula.displayFits,
      pageOverflow: formula.pageOverflow,
      fontsReady: formula.fontsReady,
    },
    browserErrors: errors,
  };
}
