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
  const setSwitch = async (id, checked) => {
    const input = page.locator(`#${id}`);
    if ((await input.isChecked()) !== checked) {
      await page.locator(`#${id} + .switch-track`).click();
    }
    await page.waitForFunction(
      ({ controlId, expected }) => document.getElementById(controlId)?.checked === expected,
      { controlId: id, expected: checked },
    );
  };
  const readDownload = async download => {
    const stream = await download.createReadStream();
    assert(stream, "Download did not provide a readable stream");
    const chunks = [];
    for await (const chunk of stream) chunks.push(chunk);
    return Buffer.concat(chunks);
  };
  const errors = [];
  page.on("pageerror", error => errors.push(`pageerror: ${error.message}`));
  page.on("console", message => {
    if (message.type() === "error") errors.push(`console: ${message.text()}`);
  });

  const decodeSettings = code => {
    const match = code.match(
      /^SETTINGS = json\.loads\(base64\.b64decode\("([A-Za-z0-9+/=]+)"\)\.decode\("utf-8"\)\)$/m,
    );
    assert(match, "Exported Python script does not contain encoded SETTINGS");
    return JSON.parse(Buffer.from(match[1], "base64").toString("utf8"));
  };

  const closeModalWithEscape = async expectedFocusSelector => {
    await page.keyboard.press("Escape");
    await page.locator("#code-export-modal").waitFor({ state: "hidden" });
    const focusState = await page.evaluate(() => ({
      modalOpen: document.body.classList.contains("modal-open"),
      overflow: getComputedStyle(document.body).overflow,
      exportFocused: Boolean(document.activeElement?.matches("[data-export-code]")),
    }));
    assert(!focusState.modalOpen, "Closing the export dialog did not remove modal-open");
    assert(focusState.overflow !== "hidden", "Closing the export dialog kept page scrolling locked");
    assert(
      await page.locator(expectedFocusSelector).evaluate(node => node === document.activeElement),
      `Escape did not return focus to ${expectedFocusSelector}`,
    );
  };

  const loadSample = async (sampleId, experiment) => {
    await page.goto(`${baseUrl}/`, { waitUntil: "domcontentloaded" });
    await page.locator(`button[data-sample="${sampleId}"]`).click();
    await page.locator(`#lab-${experiment}:not([hidden])`).waitFor();
    await page.locator(
      `#result-body-${experiment} .analysis-status.is-success`,
    ).waitFor({ timeout: 20000 });
  };

  const assertExportEntries = async experiment => {
    const entries = await page.evaluate(focusExperiment => ({
      config: document.querySelectorAll(
        `#lab-${focusExperiment} .config-actions [data-export-code="${focusExperiment}"]`,
      ).length,
      result: document.querySelectorAll(
        `#result-actions-${focusExperiment} [data-export-code="${focusExperiment}"]`,
      ).length,
    }), experiment);
    assert(entries.config === 1, `${experiment}: parameter-area export button count is ${entries.config}`);
    assert(entries.result === 1, `${experiment}: result-area export button count is ${entries.result}`);
  };

  await page.goto(`${baseUrl}/`, { waitUntil: "domcontentloaded" });
  await page.locator("#hero-title").waitFor();

  const initial = await page.evaluate(() => ({
    modernCss: Array.from(document.styleSheets).some(sheet =>
      String(sheet.href || "").includes("/assets/css/modern.css")
    ),
    accent: getComputedStyle(document.documentElement).getPropertyValue("--blue").trim(),
    topbarBackdrop: getComputedStyle(document.querySelector(".topbar")).backdropFilter,
    exportButtons: document.querySelectorAll("[data-export-code]").length,
    exportHidden: document.querySelector("#code-export-modal").hidden,
  }));
  assert(initial.modernCss, "Modern interface stylesheet was not loaded");
  assert(initial.accent === "#4f46e5", `Unexpected modern theme accent: ${initial.accent}`);
  assert(initial.topbarBackdrop !== "none", "Modern glass topbar style was not applied");
  assert(initial.exportButtons === 0, "Export buttons should not appear before data is loaded");
  assert(initial.exportHidden, "Code export dialog should be hidden on initial load");

  // Gower: verify DOM-to-code parameter capture, copy, downloads, focus trap, and close paths.
  await loadSample("computer", "gower");
  await assertExportEntries("gower");
  await page.locator("#gower-label").selectOption("buys_computer");
  await page.locator('input[name="gower-feature"][value="credit_rating"]').uncheck();
  await setSwitch("gower-show-raw", false);

  const gowerConfigTrigger = page.locator(
    '.config-actions [data-export-code="gower"]',
  );
  await gowerConfigTrigger.click();
  await page.locator("#code-export-modal").waitFor({ state: "visible" });
  await page.waitForTimeout(0);

  const gowerModal = await page.evaluate(() => ({
    code: document.querySelector("#code-export-preview")?.textContent || "",
    experiment: document.querySelector("#code-export-experiment")?.textContent || "",
    dataset: document.querySelector("#code-export-dataset")?.textContent || "",
    dependencies: document.querySelector("#code-export-dependencies")?.textContent || "",
    summary: document.querySelector("#code-export-parameter-summary")?.textContent || "",
    modalOpen: document.body.classList.contains("modal-open"),
    overflow: getComputedStyle(document.body).overflow,
    activeId: document.activeElement?.id || "",
  }));
  assert(gowerModal.code.includes("def gower_analysis"), "Gower script preview is missing its algorithm");
  assert(gowerModal.experiment.includes("Gower"), `Gower experiment label mismatch: ${gowerModal.experiment}`);
  assert(gowerModal.dataset.includes("购买电脑决策表"), `Dataset label mismatch: ${gowerModal.dataset}`);
  assert(gowerModal.dependencies.includes("numpy"), `Dependency summary mismatch: ${gowerModal.dependencies}`);
  assert(
    ["age", "income", "student", "buys_computer"].every(field =>
      gowerModal.summary.includes(field)
    ),
    `Parameter summary is missing checked fields: ${gowerModal.summary}`,
  );
  assert(
    !gowerModal.summary.includes("credit_rating"),
    `Parameter summary kept unchecked credit_rating: ${gowerModal.summary}`,
  );
  assert(
    gowerModal.summary.includes("不输出最相似样本对的局部贡献"),
    `Parameter summary did not reflect showRaw=false: ${gowerModal.summary}`,
  );
  assert(gowerModal.modalOpen && gowerModal.overflow === "hidden", "Export dialog did not lock page scrolling");
  assert(gowerModal.activeId === "close-code-export", `Initial modal focus is ${gowerModal.activeId}`);

  const gowerSettings = decodeSettings(gowerModal.code);
  assert(gowerSettings.features.length === 4, "Gower export did not use the four checked fields");
  assert(
    gowerSettings.features.every(feature => feature.name !== "credit_rating"),
    "Gower export kept an unchecked field",
  );
  assert(gowerSettings.labelField === "buys_computer", `Gower label field mismatch: ${gowerSettings.labelField}`);
  assert(gowerSettings.showRaw === false, "Gower showRaw parameter was not exported");

  await page.keyboard.press("Shift+Tab");
  assert(
    await page.locator(".code-export-preview").evaluate(node => node === document.activeElement),
    "Shift+Tab from the close button did not wrap to the final focusable item",
  );
  await page.keyboard.press("Tab");
  assert(
    await page.locator("#close-code-export").evaluate(node => node === document.activeElement),
    "Tab from the final item did not wrap to the close button",
  );

  await page.evaluate(() => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: async text => {
          window.__codeExportCopied = text;
        },
      },
    });
  });
  await page.locator("#code-export-copy").click();
  await page.waitForFunction(() =>
    document.querySelector("#code-export-copy")?.textContent === "已复制"
  );
  assert(
    await page.evaluate(() => window.__codeExportCopied) === gowerModal.code,
    "Copy button did not copy the complete previewed Python script",
  );

  const [pythonDownload] = await Promise.all([
    page.waitForEvent("download"),
    page.locator("#code-export-download").click(),
  ]);
  const pythonFilename = pythonDownload.suggestedFilename();
  assert(pythonFilename.endsWith(".py"), `Python download filename is invalid: ${pythonFilename}`);
  assert(
    pythonFilename.startsWith("class-skylery-gower"),
    `Python download filename does not include experiment: ${pythonFilename}`,
  );
  const pythonBytes = await readDownload(pythonDownload);
  assert(pythonBytes.length > 0, "Python download was empty");
  assert(pythonBytes.toString("utf8") === gowerModal.code, "Downloaded Python differs from preview");

  const [csvDownload] = await Promise.all([
    page.waitForEvent("download"),
    page.locator("#code-export-csv").click(),
  ]);
  const csvFilename = csvDownload.suggestedFilename();
  assert(csvFilename.endsWith(".csv"), `CSV download filename is invalid: ${csvFilename}`);
  assert(csvFilename.includes("购买电脑决策表"), `CSV filename lost dataset snapshot: ${csvFilename}`);
  const csvBytes = await readDownload(csvDownload);
  assert(csvBytes.length > 0, "CSV download was empty");
  assert(
    csvBytes[0] === 0xef && csvBytes[1] === 0xbb && csvBytes[2] === 0xbf,
    "CSV download is missing the UTF-8 BOM",
  );
  const csvText = csvBytes.subarray(3).toString("utf8");
  assert(
    csvText.startsWith("age,income,student,credit_rating,buys_computer\r\n"),
    "Downloaded CSV header does not match the active dataset",
  );
  assert(csvText.includes("middle_aged,high,no,fair,yes"), "Downloaded CSV is missing data rows");

  await closeModalWithEscape(".config-actions [data-export-code=\"gower\"]");

  // Result-area entry and backdrop close should also restore focus to their own trigger.
  const gowerResultTrigger = page.locator(
    '#result-actions-gower [data-export-code="gower"]',
  );
  await gowerResultTrigger.click();
  await page.locator("#code-export-modal").waitFor({ state: "visible" });
  await page.locator("#code-export-modal").click({ position: { x: 5, y: 5 } });
  await page.locator("#code-export-modal").waitFor({ state: "hidden" });
  assert(
    await gowerResultTrigger.evaluate(node => node === document.activeElement),
    "Backdrop close did not restore focus to the result-area trigger",
  );

  // The two dialogs should close each other. The dataset-preview trigger lives in the
  // overview upload panel, so dispatch it programmatically while the experiment is open.
  await gowerResultTrigger.click();
  await page.locator("#code-export-modal").waitFor({ state: "visible" });
  await page.evaluate(() => document.querySelector("#preview-dataset-button").click());
  await page.locator("#data-modal").waitFor({ state: "visible" });
  assert(await page.locator("#code-export-modal").isHidden(), "Opening data preview did not close code export");
  assert(
    !(await page.evaluate(() => document.body.classList.contains("modal-open"))),
    "modal-open remained after switching to the data preview dialog",
  );
  await page.evaluate(() => document.querySelector(
    '.config-actions [data-export-code="gower"]',
  ).click());
  await page.locator("#code-export-modal").waitFor({ state: "visible" });
  assert(await page.locator("#data-modal").isHidden(), "Opening code export did not close data preview");
  assert(
    await page.evaluate(() => document.body.classList.contains("modal-open")),
    "Opening code export after data preview did not restore modal-open",
  );
  await closeModalWithEscape('.config-actions [data-export-code="gower"]');

  // PCA: modified current controls must be exported even before rerunning the analysis.
  await loadSample("iris", "pca");
  await assertExportEntries("pca");
  await page.locator('input[name="pca-feature"][value="petal_width"]').uncheck();
  await setSwitch("pca-standardize", false);
  await page.locator("#pca-color").selectOption("");
  await page.locator('#result-actions-pca [data-export-code="pca"]').click();
  await page.locator("#code-export-modal").waitFor({ state: "visible" });
  const pcaCode = await page.locator("#code-export-preview").textContent();
  const pcaSettings = decodeSettings(pcaCode);
  assert(
    JSON.stringify(pcaSettings.features) === JSON.stringify([
      "sepal_length",
      "sepal_width",
      "petal_length",
    ]),
    `PCA features were not exported from current DOM: ${JSON.stringify(pcaSettings.features)}`,
  );
  assert(pcaSettings.standardize === false, "PCA standardization change was not exported");
  assert(pcaSettings.colorField === "", "PCA empty color field was not exported");
  await closeModalWithEscape('#result-actions-pca [data-export-code="pca"]');

  // DTW: field order, normalization, window, and inferred order field must match the UI.
  await loadSample("metrics", "dtw");
  await assertExportEntries("dtw");
  await page.locator("#dtw-field-a").selectOption("harbin");
  await page.locator("#dtw-field-b").selectOption("guangzhou");
  await setSwitch("dtw-normalize", true);
  await page.locator("#dtw-window").fill("2");
  await page.locator('.config-actions [data-export-code="dtw"]').click();
  await page.locator("#code-export-modal").waitFor({ state: "visible" });
  const dtwCode = await page.locator("#code-export-preview").textContent();
  const dtwSettings = decodeSettings(dtwCode);
  assert(dtwSettings.mode === "wide", `DTW mode mismatch: ${dtwSettings.mode}`);
  assert(dtwSettings.fieldA === "harbin" && dtwSettings.fieldB === "guangzhou", "DTW field order was not exported");
  assert(dtwSettings.orderField === "day", `DTW orderField mismatch: ${dtwSettings.orderField}`);
  assert(dtwSettings.normalize === true && dtwSettings.window === 2, "DTW toggles were not exported");
  await closeModalWithEscape('.config-actions [data-export-code="dtw"]');

  // Decision tree: depth, minimum leaf, LOO, and feature selection must be current.
  await loadSample("weather", "trees");
  await assertExportEntries("trees");
  await page.locator("#tree-depth").fill("3");
  await page.locator("#tree-min-leaf").fill("2");
  await setSwitch("tree-loo", false);
  await page.locator('input[name="tree-feature"][value="humidity"]').uncheck();
  await page.locator('#result-actions-trees [data-export-code="trees"]').click();
  await page.locator("#code-export-modal").waitFor({ state: "visible" });
  const treeCode = await page.locator("#code-export-preview").textContent();
  const treeSettings = decodeSettings(treeCode);
  assert(treeSettings.target === "play", `Decision-tree target mismatch: ${treeSettings.target}`);
  assert(
    JSON.stringify(treeSettings.features) === JSON.stringify([
      "outlook",
      "temperature",
      "wind",
    ]),
    `Decision-tree features were not exported from DOM: ${JSON.stringify(treeSettings.features)}`,
  );
  assert(treeSettings.maxDepth === 3 && treeSettings.minLeaf === 2, "Decision-tree numeric parameters mismatch");
  assert(treeSettings.loo === false, "Decision-tree LOO setting was not exported");
  await closeModalWithEscape('#result-actions-trees [data-export-code="trees"]');

  // Clustering: feature selection, standardization, K, minPts, linkage, and explicit eps.
  await loadSample("mall", "cluster");
  await assertExportEntries("cluster");
  const suggestedEpsInput = await page.locator("#cluster-eps").inputValue();
  const suggestedEps = Number(suggestedEpsInput);
  assert(
    suggestedEpsInput.trim() !== "" && Number.isFinite(suggestedEps) && suggestedEps >= 0.01,
    `Clustering run did not populate a valid suggested eps: ${suggestedEpsInput}`,
  );
  await page.locator("#cluster-eps").fill("");
  assert(
    (await page.locator("#cluster-eps").inputValue()) === "",
    "Suggested eps was not cleared before exporting",
  );
  await page.locator('.config-actions [data-export-code="cluster"]').click();
  await page.locator("#code-export-modal").waitFor({ state: "visible" });
  const automaticClusterCode = await page.locator("#code-export-preview").textContent();
  const automaticClusterSettings = decodeSettings(automaticClusterCode);
  assert(
    automaticClusterSettings.eps === suggestedEps,
    `Empty eps export used ${automaticClusterSettings.eps} instead of the suggested ${suggestedEps}`,
  );
  assert(
    (await page.locator("#cluster-eps").inputValue()) === "",
    "Opening code export unexpectedly reran clustering and refilled eps",
  );
  await closeModalWithEscape('.config-actions [data-export-code="cluster"]');

  await page.locator('input[name="cluster-feature"][value="visit_frequency"]').uncheck();
  await page.locator("#cluster-k").fill("4");
  await page.locator("#cluster-minpts").fill("5");
  await page.locator("#cluster-method").selectOption("average");
  await page.locator("#cluster-eps").fill("0.85");
  await page.locator('.config-actions [data-export-code="cluster"]').click();
  await page.locator("#code-export-modal").waitFor({ state: "visible" });
  const clusterCode = await page.locator("#code-export-preview").textContent();
  const clusterSettings = decodeSettings(clusterCode);
  assert(
    JSON.stringify(clusterSettings.features) === JSON.stringify([
      "annual_spend",
      "avg_order_value",
    ]),
    `Cluster features were not exported from DOM: ${JSON.stringify(clusterSettings.features)}`,
  );
  assert(clusterSettings.k === 4 && clusterSettings.minPts === 5, "Cluster K/minPts mismatch");
  assert(clusterSettings.method === "average", `Cluster linkage mismatch: ${clusterSettings.method}`);
  assert(clusterSettings.eps === 0.85, `Cluster eps mismatch: ${clusterSettings.eps}`);
  assert(clusterSettings.standardize === true, "Cluster standardization default was lost");
  await closeModalWithEscape('.config-actions [data-export-code="cluster"]');

  // Mobile verification: the interface and code preview stay within the viewport while code scrolls internally.
  await page.setViewportSize({ width: 390, height: 844 });
  await loadSample("mall", "cluster");
  await page.locator('.config-actions [data-export-code="cluster"]').click();
  await page.locator("#code-export-modal").waitFor({ state: "visible" });
  const mobile = await page.evaluate(() => {
    const card = document.querySelector("#code-export-modal .code-export-card").getBoundingClientRect();
    const preview = document.querySelector(".code-export-preview");
    const previewRect = preview.getBoundingClientRect();
    const buttons = Array.from(document.querySelectorAll("#code-export-modal button")).map(button => {
      const rect = button.getBoundingClientRect();
      return { left: rect.left, right: rect.right, width: rect.width };
    });
    return {
      pageOverflow: document.documentElement.scrollWidth > window.innerWidth,
      cardFits: card.left >= -1 && card.right <= window.innerWidth + 1,
      previewFits: previewRect.left >= card.left - 1 && previewRect.right <= card.right + 1,
      previewScrollable: preview.scrollWidth > preview.clientWidth,
      buttonsFit: buttons.every(rect => rect.left >= card.left - 1 && rect.right <= card.right + 1 && rect.width > 0),
      viewport: window.innerWidth,
    };
  });
  assert(!mobile.pageOverflow, "390px code export view has page-level horizontal overflow");
  assert(mobile.cardFits, "Code export card does not fit within the 390px viewport");
  assert(mobile.previewFits, "Code preview escaped the modal card on mobile");
  assert(mobile.previewScrollable, "Mobile code preview should scroll long lines internally");
  assert(mobile.buttonsFit, "A code export action button overflowed the mobile card");
  await page.screenshot({ path: "mobile-code-export.png", fullPage: false });

  assert(errors.length === 0, `Browser errors: ${errors.join(" | ")}`);
  return {
    ok: true,
    modern: initial,
    exported: {
      gower: gowerSettings,
      pca: pcaSettings,
      dtw: dtwSettings,
      trees: treeSettings,
      cluster: clusterSettings,
    },
    downloads: {
      python: pythonFilename,
      csv: csvFilename,
      csvBom: true,
    },
    mobile,
    browserErrors: errors,
  };
}
