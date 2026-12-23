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

  await page.goto(`${baseUrl}/`, { waitUntil: "domcontentloaded" });
  await page.locator("#hero-title").waitFor();
  const titleLines = await page.locator("#hero-title .hero-line").evaluateAll(nodes =>
    nodes.map(node => ({ text: node.textContent.trim(), width: node.getBoundingClientRect().width }))
  );
  assert(titleLines.length === 2, "Hero title should use two intended lines");

  const overviewView = await page.evaluate(() => ({
    hash: window.location.hash,
    active: document.querySelector(".rail-link.is-active")?.dataset.nav,
    overviewVisible: Array.from(document.querySelectorAll("[data-overview-panel]"))
      .every(node => !node.hidden && node.getClientRects().length > 0),
    labRootHidden: document.querySelector("#lab-root")?.hidden,
    xlsxVersion: window.XLSX?.version,
  }));
  assert(overviewView.hash === "#overview", `Initial hash mismatch: ${overviewView.hash}`);
  assert(overviewView.active === "overview", `Initial active navigation mismatch: ${overviewView.active}`);
  assert(overviewView.overviewVisible, "Course overview is not visible on initial load");
  assert(overviewView.labRootHidden, "Experiment workspace should be hidden on the course overview");
  assert(overviewView.xlsxVersion === "0.20.3", `Unexpected SheetJS version: ${overviewView.xlsxVersion}`);

  await page.locator('.rail-link[data-nav="pca"]').click();
  await page.locator("#lab-pca:not([hidden])").waitFor();
  const pcaView = await page.evaluate(() => ({
    hash: window.location.hash,
    active: document.querySelector(".rail-link.is-active")?.dataset.nav,
    overviewHidden: Array.from(document.querySelectorAll("[data-overview-panel]"))
      .every(node => node.hidden),
    visibleLabs: Array.from(document.querySelectorAll(".lab-section"))
      .filter(node => !node.hidden)
      .map(node => node.dataset.experiment),
    position: document.querySelector("#current-position")?.textContent.trim(),
    scrollY: window.scrollY,
  }));
  assert(pcaView.hash === "#lab-pca", `PCA navigation hash mismatch: ${pcaView.hash}`);
  assert(pcaView.active === "pca", `PCA navigation active mismatch: ${pcaView.active}`);
  assert(pcaView.overviewHidden, "Overview sections remained visible while viewing PCA");
  assert(
    pcaView.visibleLabs.length === 1 && pcaView.visibleLabs[0] === "pca",
    `Expected only the PCA workspace, got ${pcaView.visibleLabs.join(", ")}`,
  );
  assert(pcaView.position.includes("PCA"), `Current position did not update: ${pcaView.position}`);
  assert(pcaView.scrollY < 2, `Switching views should return to the top, got scrollY=${pcaView.scrollY}`);

  await page.locator("#lab-pca .lab-back").click();
  await page.locator("#overview:not([hidden])").waitFor();
  assert(
    await page.evaluate(() => window.location.hash === "#overview" && document.body.dataset.view === "overview"),
    "Return-to-overview control did not restore the overview view",
  );
  await page.goBack();
  await page.locator("#lab-pca:not([hidden])").waitFor();
  assert(
    await page.evaluate(() =>
      window.location.hash === "#lab-pca"
      && document.querySelector(".rail-link.is-active")?.dataset.nav === "pca"
      && document.querySelector("#overview")?.hidden
    ),
    "Browser Back did not restore the PCA workspace",
  );
  await page.goto(`${baseUrl}/#lab-dtw`, { waitUntil: "domcontentloaded" });
  await page.locator("#lab-dtw:not([hidden])").waitFor();
  assert(
    await page.evaluate(() =>
      document.querySelectorAll(".lab-section:not([hidden])").length === 1
      && document.querySelector(".rail-link.is-active")?.dataset.nav === "dtw"
    ),
    "Direct DTW hash link did not open the matching workspace",
  );

  const cases = [
    { id: "computer", experiment: "gower", recommendation: "Gower", chartCount: 4 },
    { id: "iris", experiment: "pca", recommendation: "PCA", chartCount: 4 },
    { id: "metrics", experiment: "dtw", recommendation: "DTW", chartCount: 3 },
    { id: "weather", experiment: "trees", recommendation: "决策树", chartCount: 6 },
    { id: "mall", experiment: "cluster", recommendation: "聚类", chartCount: 6 },
  ];
  const results = [];
  for (const item of cases) {
    await page.goto(`${baseUrl}/`, { waitUntil: "domcontentloaded" });
    await page.locator(`button[data-sample="${item.id}"]`).click();
    await page.locator(`#result-body-${item.experiment} .analysis-status.is-success`).waitFor({ timeout: 20000 });
    await page.waitForTimeout(500);
    const observed = await page.evaluate(experiment => ({
      charts: document.querySelectorAll(`#result-body-${experiment} .chart-host canvas`).length,
      errorHeadings: Array.from(document.querySelectorAll(`#result-body-${experiment} .empty-state h4`)).map(node => node.textContent),
      status: document.querySelector(`#result-body-${experiment} .analysis-status`)?.textContent.trim(),
      recommendation: document.querySelector(".recommendation-strip strong")?.textContent.trim(),
      active: document.querySelector(".rail-link.is-active")?.dataset.nav,
      overflow: document.documentElement.scrollWidth > window.innerWidth,
      metricCount: document.querySelectorAll(`#result-body-${experiment} .metric-card`).length,
    }), item.experiment);
    assert(observed.charts >= item.chartCount, `${item.id}: expected at least ${item.chartCount} charts, got ${observed.charts}`);
    assert(observed.errorHeadings.length === 0, `${item.id}: unexpected error state ${observed.errorHeadings.join(", ")}`);
    assert(observed.active === item.experiment, `${item.id}: active navigation mismatch (${observed.active})`);
    assert(observed.recommendation.includes(item.recommendation), `${item.id}: recommendation mismatch (${observed.recommendation})`);
    assert(!observed.overflow, `${item.id}: horizontal overflow on desktop`);
    assert(observed.metricCount >= 4, `${item.id}: metric cards missing`);
    results.push({ sample: item.id, ...observed });
  }

  await page.goto(`${baseUrl}/`, { waitUntil: "domcontentloaded" });
  await page.locator("button[data-sample='metrics']").click();
  await page.locator("#result-body-dtw .analysis-status.is-success").waitFor({ timeout: 20000 });
  const sampleDtw = await page.evaluate(() => ({
    mode: document.querySelector('input[name="dtw-mode"]:checked')?.value,
    fieldA: document.querySelector("#dtw-field-a")?.value,
    fieldB: document.querySelector("#dtw-field-b")?.value,
    wideHidden: document.querySelector(".dtw-wide-fields")?.hidden,
    longHidden: document.querySelector(".dtw-long-fields")?.hidden,
    resultText: document.querySelector("#result-body-dtw")?.textContent || "",
  }));
  assert(sampleDtw.mode === "wide", `DTW sample should default to wide mode, got ${sampleDtw.mode}`);
  assert(sampleDtw.fieldA === "guangzhou", `DTW sample field A mismatch: ${sampleDtw.fieldA}`);
  assert(sampleDtw.fieldB === "harbin", `DTW sample field B mismatch: ${sampleDtw.fieldB}`);
  assert(!sampleDtw.wideHidden && sampleDtw.longHidden, "DTW sample field panels are not in wide state");
  assert(sampleDtw.resultText.includes("6 / 6"), "DTW sample did not use all six observations per city");
  assert(sampleDtw.resultText.includes("广州") && sampleDtw.resultText.includes("哈尔滨"), "DTW sample series names are missing");

  await page.locator('input[name="dtw-mode"][value="long"]').check();
  assert(await page.locator(".dtw-long-fields").isVisible(), "Manual long-table switch did not reveal long fields");
  assert(!(await page.locator(".dtw-wide-fields").isVisible()), "Manual long-table switch did not hide wide fields");
  await page.locator('input[name="dtw-mode"][value="wide"]').check();
  assert(await page.locator(".dtw-wide-fields").isVisible(), "Manual wide-table switch did not reveal wide fields");
  assert(!(await page.locator(".dtw-long-fields").isVisible()), "Manual wide-table switch did not hide long fields");

  await page.goto(`${baseUrl}/`, { waitUntil: "domcontentloaded" });
  await page.locator("#file-input").setInputFiles({
    name: "双城逐日气温.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(
      [
        "city,day,temperature",
        "广州,1,24.8", "哈尔滨,1,12.1",
        "广州,2,26.1", "哈尔滨,2,11.6",
        "广州,3,25.4", "哈尔滨,3,14.0",
        "广州,4,27.2", "哈尔滨,4,13.2",
        "广州,5,26.8", "哈尔滨,5,15.4",
        "广州,6,28.1", "哈尔滨,6,14.7",
      ].join("\n"),
      "utf8",
    ),
  });
  await page.locator("#dataset-summary:not([hidden])").waitFor({
    state: "attached",
    timeout: 10000,
  });
  await page.locator("#result-body-dtw .analysis-status.is-success").waitFor({ timeout: 20000 });
  const uploadedDtw = await page.evaluate(() => ({
    recommendation: document.querySelector(".recommendation-strip strong")?.textContent || "",
    active: document.querySelector(".rail-link.is-active")?.dataset.nav,
    mode: document.querySelector('input[name="dtw-mode"]:checked')?.value,
    seriesField: document.querySelector("#dtw-series-field")?.value,
    orderField: document.querySelector("#dtw-order-field")?.value,
    valueField: document.querySelector("#dtw-value-field")?.value,
    wideHidden: document.querySelector(".dtw-wide-fields")?.hidden,
    longHidden: document.querySelector(".dtw-long-fields")?.hidden,
    resultText: document.querySelector("#result-body-dtw")?.textContent || "",
  }));
  assert(uploadedDtw.recommendation.includes("DTW"), `Long upload was not recommended for DTW: ${uploadedDtw.recommendation}`);
  assert(uploadedDtw.active === "dtw", `Long upload opened ${uploadedDtw.active} instead of DTW`);
  assert(uploadedDtw.mode === "long", `Long upload defaulted to ${uploadedDtw.mode} mode`);
  assert(uploadedDtw.seriesField === "city", `Long upload series field mismatch: ${uploadedDtw.seriesField}`);
  assert(uploadedDtw.orderField === "day", `Long upload order field mismatch: ${uploadedDtw.orderField}`);
  assert(uploadedDtw.valueField === "temperature", `Long upload value field mismatch: ${uploadedDtw.valueField}`);
  assert(uploadedDtw.wideHidden && !uploadedDtw.longHidden, "Long upload DTW panels are not in long state");
  assert(uploadedDtw.resultText.includes("6 / 6"), "Uploaded long table did not use six points per city");
  assert(uploadedDtw.resultText.includes("广州") && uploadedDtw.resultText.includes("哈尔滨"), "Uploaded long table series names are missing");

  await page.locator('input[name="dtw-mode"][value="wide"]').check();
  assert(await page.locator(".dtw-wide-fields").isVisible(), "Long upload manual wide switch did not reveal wide fields");
  assert(!(await page.locator(".dtw-long-fields").isVisible()), "Long upload manual wide switch did not hide long fields");
  await page.locator('input[name="dtw-mode"][value="long"]').check();
  assert(await page.locator(".dtw-long-fields").isVisible(), "Long upload manual long switch did not restore long fields");
  assert(!(await page.locator(".dtw-wide-fields").isVisible()), "Long upload manual long switch did not hide wide fields");

  await page.goto(`${baseUrl}/`, { waitUntil: "domcontentloaded" });
  await page.locator("button[data-sample='iris']").click();
  await page.locator("#result-body-pca .analysis-status.is-success").waitFor({ timeout: 20000 });

  await page.locator("#result-body-pca .analysis-summary").scrollIntoViewIfNeeded();
  await page.locator("#result-body-pca .analysis-summary").evaluate(node => {
    const range = document.createRange();
    range.selectNodeContents(node.querySelector("p"));
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    document.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
  });
  await page.locator("#selection-popover").waitFor({ state: "visible" });
  await page.locator("#selection-ai-button").click();
  await page.locator("#ai-drawer.is-open").waitFor();
  assert(await page.locator("#ai-selection-preview").isVisible(), "AI drawer did not keep selected passage");

  await page.route("**/api/ai/ask", route => route.fulfill({
    status: 200,
    contentType: "application/json; charset=utf-8",
    body: JSON.stringify({ answer: "这是来自测试服务的教学解释。", model: "deepseek-chat" }),
  }));
  await page.locator("#ai-question").fill("PCA 为什么需要标准化？");
  await page.locator("#ai-submit-button").click();
  await page.locator(".ai-message:not(.is-user) .ai-message-bubble", { hasText: "测试服务" }).waitFor();
  await page.locator("#close-ai-button").click();

  const mixedRows = [
    ["编号", "年龄", "月收入", "城市", "职业"],
    ["A1", 24, 8600, "杭州", "设计师"],
    ["A2", 31, 12400, "上海", "产品经理"],
    ["A3", 38, 15200, "北京", "工程师"],
    ["A4", 46, 18300, "深圳", "教师"],
    ["A5", 29, 9700, "成都", "医生"],
    ["A6", 35, 13600, "南京", "律师"],
  ];
  const uploadResults = [];
  const uploadFormats = [
    { format: "csv", name: "混合属性示例.csv", mimeType: "text/csv" },
    { format: "tsv", name: "混合属性示例.tsv", mimeType: "text/tab-separated-values" },
    { format: "xlsx", name: "混合属性示例.xlsx", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" },
    { format: "xls", name: "混合属性示例.xls", mimeType: "application/vnd.ms-excel" },
  ];
  for (const item of uploadFormats) {
    await page.goto(`${baseUrl}/`, { waitUntil: "domcontentloaded" });
    let buffer;
    if (item.format === "csv" || item.format === "tsv") {
      const delimiter = item.format === "csv" ? "," : "\t";
      buffer = Buffer.from(mixedRows.map(row => row.join(delimiter)).join("\n"), "utf8");
    } else {
      const bookType = item.format === "xlsx" ? "xlsx" : "biff8";
      const encoded = await page.evaluate(({ rows, bookType }) => {
        const workbook = window.XLSX.utils.book_new();
        const worksheet = window.XLSX.utils.aoa_to_sheet(rows);
        window.XLSX.utils.book_append_sheet(workbook, worksheet, "实验数据");
        return window.XLSX.write(workbook, { type: "base64", bookType });
      }, { rows: mixedRows, bookType });
      buffer = Buffer.from(encoded, "base64");
    }
    await page.locator("#file-input").setInputFiles({
      name: item.name,
      mimeType: item.mimeType,
      buffer,
    });
    await page.locator("#dataset-summary:not([hidden])").waitFor({
      state: "attached",
      timeout: 10000,
    });
    await page.locator("#result-body-gower .analysis-status.is-success").waitFor({ timeout: 20000 });
    const state = await page.evaluate(() => ({
      name: document.querySelector("#dataset-summary strong")?.textContent,
      recommendation: document.querySelector(".recommendation-strip strong")?.textContent,
      active: document.querySelector(".rail-link.is-active")?.dataset.nav,
      overflow: document.documentElement.scrollWidth > window.innerWidth,
      charts: document.querySelectorAll("#result-body-gower .chart-host canvas").length,
    }));
    assert(state.name.includes(item.name), `${item.format}: uploaded file name missing`);
    assert(state.recommendation.includes("Gower"), `${item.format}: mixed data was not recommended for Gower`);
    assert(state.active === "gower", `${item.format}: uploaded data opened ${state.active}`);
    assert(state.charts >= 4, `${item.format}: expected four Gower charts, got ${state.charts}`);
    assert(!state.overflow, `${item.format}: uploaded data view overflows horizontally`);
    uploadResults.push({ format: item.format, ...state });
  }
  const uploadState = uploadResults[uploadResults.length - 1];

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${baseUrl}/`, { waitUntil: "domcontentloaded" });
  await page.locator("button[data-sample='mall']").click();
  await page.locator("#result-body-cluster .analysis-status.is-success").waitFor({ timeout: 20000 });
  await page.waitForTimeout(500);
  const mobile = await page.evaluate(() => ({
    overflow: document.documentElement.scrollWidth > window.innerWidth,
    charts: document.querySelectorAll("#result-body-cluster .chart-host canvas").length,
    navScrollable: document.querySelector(".rail-nav").scrollWidth >= window.innerWidth,
    aiButtonVisible: document.querySelector("#open-ai-button").getClientRects().length > 0,
  }));
  assert(!mobile.overflow, `Mobile page overflows horizontally (${await page.evaluate(() => `${document.documentElement.scrollWidth}>${window.innerWidth}`)})`);
  assert(mobile.charts >= 6, "Mobile cluster charts did not render");
  assert(mobile.aiButtonVisible, "Mobile AI button is not visible");
  await page.screenshot({ path: "mobile-cluster.png", fullPage: false });

  assert(errors.length === 0, `Browser errors: ${errors.join(" | ")}`);
  return {
    ok: true,
    results,
    sampleDtw: {
      mode: sampleDtw.mode,
      fieldA: sampleDtw.fieldA,
      fieldB: sampleDtw.fieldB,
    },
    uploadedDtw: {
      mode: uploadedDtw.mode,
      seriesField: uploadedDtw.seriesField,
      orderField: uploadedDtw.orderField,
      valueField: uploadedDtw.valueField,
    },
    uploadResults,
    uploadState,
    mobile,
    titleLines,
    browserErrors: errors,
  };
}
