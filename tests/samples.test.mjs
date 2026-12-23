import test from "node:test";
import assert from "node:assert/strict";

import {
  EXPERIMENT_SAMPLE_GROUPS,
  QUICK_SAMPLES,
  SAMPLE_LIBRARY,
  SAMPLES,
  getSample,
} from "../public/assets/js/samples.js";
import {
  analyzeStructure,
  detectExperiment,
  extractDTWSeries,
  inferDTWConfig,
} from "../public/assets/js/dtw-config.js";
import {
  compareDecisionTrees,
  computeGower,
  explainGowerPair,
  runDBSCAN,
  runDTW,
  runKMedoids,
  runPCA,
  suggestDBSCANEps,
} from "../public/assets/js/algorithms.js";

const expectedShapes = {
  computer: [14, 5],
  iris: [45, 6],
  metrics: [6, 3],
  weather: [14, 5],
  mall: [42, 4],
  candidates: [39, 7],
  wine: [48, 7],
  energy: [48, 3],
  loans: [36, 7],
  campus: [54, 7],
};

test("样本库保留五个原始示例，并为每个实验提供一组进阶数据", () => {
  assert.deepEqual(
    Object.fromEntries(
      Object.entries(SAMPLES).map(([id, sample]) => [id, [sample.rows.length, sample.columns.length]]),
    ),
    expectedShapes,
  );
  assert.deepEqual(QUICK_SAMPLES.map((sample) => sample.id), ["computer", "iris", "metrics", "weather", "mall"]);
  assert.equal(EXPERIMENT_SAMPLE_GROUPS.length, 5);
  assert.equal(SAMPLE_LIBRARY.length, 10);
  assert.equal(new Set(SAMPLE_LIBRARY.map((sample) => sample.id)).size, 10);
  for (const group of EXPERIMENT_SAMPLE_GROUPS) {
    assert.equal(group.samples.length, 2, `${group.experiment} 应包含基础与进阶两份数据`);
    for (const item of group.samples) {
      assert.equal(SAMPLES[item.id].experiment, group.experiment);
    }
  }
});

test("每个样本的字段声明、类型、主键与数据行保持一致", () => {
  const validTypes = new Set(["numeric", "categorical", "boolean", "text"]);
  for (const [id, sample] of Object.entries(SAMPLES)) {
    assert.equal(sample.id, id, `${id} 的 id 与索引应一致`);
    const expectedColumns = sample.columns.map((column) => column.name);
    for (const column of sample.columns) {
      assert.ok(validTypes.has(column.type), `${id}.${column.name} 类型无效`);
      assert.ok(column.label, `${id}.${column.name} 应提供中文标签`);
    }
    for (const row of sample.rows) {
      assert.deepEqual(Object.keys(row).sort(), [...expectedColumns].sort(), `${id} 的字段顺序或键集合不一致`);
      const missingFields = expectedColumns.filter((name) => row[name] === "" || row[name] == null);
      if (id === "candidates") {
        assert.deepEqual(
          missingFields.filter((name) => !["technical_score", "city", "internship"].includes(name)),
          [],
          "招聘候选人样例只应包含技术得分、城市与实习三类缺失值",
        );
      } else {
        assert.deepEqual(missingFields, [], `${id} 存在空值`);
      }
    }
    const idColumn = sample.columns.find((column) => /(^id$|_id$)/.test(column.name));
    if (idColumn) {
      assert.equal(new Set(sample.rows.map((row) => row[idColumn.name])).size, sample.rows.length, `${id} 的编号重复`);
    }
  }
});

test("进阶混合属性数据覆盖三类字段与三类缺失值，并按样本对等权跳过", () => {
  const candidates = getSample("candidates");
  const structure = analyzeStructure(candidates);
  assert.equal(structure.counts.numeric, 2);
  assert.equal(structure.counts.categorical, 3);
  assert.equal(structure.counts.boolean, 1);
  assert.equal(structure.counts.text, 1);
  assert.equal(new Set(candidates.rows.map((row) => row.hired)).size, 2);
  assert.equal(candidates.rows.length, 39);

  const missingByField = Object.fromEntries(
    candidates.columns.map((column) => [
      column.name,
      candidates.rows.filter((row) => row[column.name] == null || row[column.name] === "").length,
    ]),
  );
  assert.deepEqual(
    Object.fromEntries(Object.entries(missingByField).filter(([, count]) => count > 0)),
    { technical_score: 1, internship: 1, city: 1 },
  );
  const missingRows = {
    technical_score: candidates.rows.find((row) => row.technical_score == null),
    city: candidates.rows.find((row) => row.city == null),
    internship: candidates.rows.find((row) => row.internship == null),
  };
  assert.equal(missingRows.technical_score.candidate_id, "CAND-37");
  assert.equal(missingRows.city.candidate_id, "CAND-38");
  assert.equal(missingRows.internship.candidate_id, "CAND-39");

  const features = candidates.columns
    .filter((column) => column.type !== "text")
    .map((column) => ({ name: column.name, type: column.type, weight: 1 }));
  const gower = computeGower(candidates.rows, features);
  assert.equal(gower.n, 39);
  assert.ok(gower.matrix.flat().every(Number.isFinite));
  for (const feature of features) {
    const expectedMissing = ["technical_score", "city", "internship"].includes(feature.name) ? 1 : 0;
    assert.equal(gower.missingByFeature[feature.name], expectedMissing);
  }

  const missingTechnicalIndex = candidates.rows.findIndex((row) => row.technical_score == null);
  const comparison = explainGowerPair(candidates.rows, features, missingTechnicalIndex, 0);
  const technicalTerm = comparison.terms.find((term) => term.feature === "technical_score");
  assert.equal(technicalTerm.participated, false);
  assert.equal(comparison.totalWeight, 5);
  const contributionSum = comparison.terms.reduce((sum, term) => sum + term.contribution, 0);
  assert.ok(Math.abs(comparison.distance - contributionSum) < 1e-12);
});

test("基础样本在各自实验算法中保持可运行并符合对照定位", () => {
  const computer = getSample("computer");
  const gower = computeGower(
    computer.rows,
    computer.columns.map((column) => ({ name: column.name, type: column.type, weight: 1 })),
  );
  assert.equal(gower.n, 14);
  assert.ok(gower.matrix.flat().every(Number.isFinite));

  const iris = getSample("iris");
  const pca = runPCA(
    iris.rows,
    iris.columns.filter((column) => column.type === "numeric").map((column) => ({ ...column })),
  );
  assert.equal(pca.n, 45);
  assert.ok(pca.cumulative[0] > 0.7);
  assert.ok(pca.scores.flat().every(Number.isFinite));

  const metrics = { ...getSample("metrics"), source: "sample" };
  assert.equal(detectExperiment(metrics).experiment, "dtw");
  const extracted = extractDTWSeries(metrics);
  assert.equal(extracted.mode, "wide");
  assert.deepEqual(extracted.allSeries.map((series) => series.name), ["广州", "哈尔滨"]);
  const aligned = runDTW(extracted.allSeries[0].values, extracted.allSeries[1].values);
  assert.ok(aligned.path.every((point) => point.i === point.j), "同节奏对照的最优路径应沿对角线");

  const weather = getSample("weather");
  const weatherTrees = compareDecisionTrees(
    weather.rows,
    weather.columns.filter((column) => column.name !== "play"),
    "play",
    { maxDepth: 3 },
  );
  assert.equal(weatherTrees.length, 3);
  assert.ok(weatherTrees.every((tree) => tree.accuracy >= 0.85));

  const mall = getSample("mall");
  const mallClusters = runKMedoids(
    mall.rows,
    mall.columns.filter((column) => column.type === "numeric").map((column) => ({ ...column })),
    { k: 3 },
  );
  assert.equal(mallClusters.assignments.length, 42);
  assert.equal(new Set(mallClusters.assignments).size, 3);
  assert.ok(mallClusters.silhouette > 0.5);
});

test("进阶 DTW 长表按时间字段排序，并正确拆分为四条区域序列", () => {
  const dataset = { ...getSample("energy"), source: "sample" };
  assert.equal(detectExperiment(dataset).experiment, "dtw");
  const config = inferDTWConfig(dataset);
  assert.equal(config.mode, "long");
  assert.equal(config.seriesField, "site");
  assert.equal(config.orderField, "time_index");
  assert.equal(config.valueField, "load_mw");
  const extracted = extractDTWSeries(dataset);
  assert.equal(extracted.mode, "long");
  assert.deepEqual(extracted.allSeries.map((series) => series.name), ["居民区", "商务区", "工业园", "大学城"]);
  assert.deepEqual(extracted.allSeries[0].values, [42, 38, 40, 55, 76, 88, 82, 71, 64, 78, 91, 68]);
  const comparison = runDTW(extracted.seriesA, extracted.seriesB, { window: 12 });
  assert.ok(Number.isFinite(comparison.distance));
  assert.ok(comparison.path.length >= 12);
});

test("贷款合成数据让三种决策树形成非退化且不同的树结构", () => {
  const loans = getSample("loans");
  const features = loans.columns
    .filter((column) => column.name !== "applicant_id" && column.name !== "approved")
    .map((column) => ({ ...column }));
  const trees = compareDecisionTrees(loans.rows, features, "approved", {
    maxDepth: 4,
    minLeaf: 1,
    loo: true,
    maxLooRows: 200,
  });

  assert.deepEqual(trees.map((tree) => tree.label), ["ID3", "C4.5", "CART"]);
  assert.deepEqual(
    trees.map((tree) => tree.tree.feature),
    ["employer_type", "prior_default", "debt_ratio"],
  );
  assert.equal(new Set(trees.map((tree) => JSON.stringify(tree.tree))).size, 3);
  for (const tree of trees) {
    assert.ok(tree.depth > 1, `${tree.label} 不应退化为单层树`);
    assert.ok(tree.nodeCount > 3, `${tree.label} 应有多个分支节点`);
    assert.equal(tree.accuracy, 1);
    assert.ok(tree.loo.accuracy >= 0.8, `${tree.label} 的留一准确率应达到教学阈值`);
    const income = tree.featureImportance.find((item) => item.feature === "monthly_income");
    assert.ok(income && income.importance < 0.2, `${tree.label} 不应由月收入单独主导`);
  }

  const outcomesByIncome = new Map();
  for (const row of loans.rows) {
    if (!outcomesByIncome.has(row.monthly_income)) {
      outcomesByIncome.set(row.monthly_income, new Set());
    }
    outcomesByIncome.get(row.monthly_income).add(row.approved);
  }
  assert.ok(
    [...outcomesByIncome.values()].some((outcomes) => outcomes.size > 1),
    "应存在相同月收入却得到不同审批结果的记录",
  );

  const values = [...outcomesByIncome.keys()].sort((left, right) => left - right);
  let bestSingleIncomeAccuracy = 0;
  for (let index = 0; index < values.length - 1; index += 1) {
    const threshold = (values[index] + values[index + 1]) / 2;
    for (const reversed of [false, true]) {
      const correct = loans.rows.filter((row) => {
        const prediction = (row.monthly_income > threshold) !== reversed ? "yes" : "no";
        return prediction === row.approved;
      }).length;
      bestSingleIncomeAccuracy = Math.max(bestSingleIncomeAccuracy, correct / loans.rows.length);
    }
  }
  assert.ok(bestSingleIncomeAccuracy < 0.75);
  assert.ok(bestSingleIncomeAccuracy < Math.min(...trees.map((tree) => tree.accuracy)));
});

test("各进阶数据都能进入对应算法并得到有限结果", () => {
  const gower = getSample("candidates");
  const gowerResult = computeGower(
    gower.rows,
    gower.columns
      .filter((column) => column.type !== "text")
      .map((column) => ({ name: column.name, type: column.type, weight: 1 })),
  );
  assert.equal(gowerResult.n, 39);
  assert.ok(gowerResult.matrix.flat().every(Number.isFinite));

  const wine = getSample("wine");
  const pcaResult = runPCA(
    wine.rows,
    wine.columns.filter((column) => column.type === "numeric").map((column) => ({ ...column })),
  );
  assert.equal(pcaResult.n, 48);
  assert.ok(pcaResult.cumulative[0] > 0.4);

  const loans = getSample("loans");
  const loanTrees = compareDecisionTrees(
    loans.rows,
    loans.columns.filter((column) => column.name !== "applicant_id" && column.name !== "approved"),
    "approved",
    { maxDepth: 4 },
  );
  assert.equal(loanTrees.length, 3);
  for (const tree of loanTrees) {
    assert.ok(tree.accuracy >= 0.7, `${tree.label} 在贷款样本上的准确率过低`);
  }

  const campus = getSample("campus");
  const clusterResult = runKMedoids(
    campus.rows,
    campus.columns.filter((column) => column.type === "numeric").map((column) => ({ ...column })),
    { k: 3 },
  );
  assert.equal(new Set(clusterResult.assignments).size, 3);
  assert.ok(clusterResult.silhouette > 0.5);
  const clustersByGroup = new Map();
  campus.rows.forEach((row, index) => {
    if (!clustersByGroup.has(row.campus_life_type)) clustersByGroup.set(row.campus_life_type, new Set());
    clustersByGroup.get(row.campus_life_type).add(clusterResult.assignments[index]);
  });
  assert.ok([...clustersByGroup.values()].every((groups) => groups.size === 1), "三类生活模式应各自落在单一簇中");
});

test("校园合成样本的默认 DBSCAN 输出与教学说明一致", () => {
  const campus = getSample("campus");
  const features = campus.columns
    .filter((column) => column.type === "numeric")
    .map((column) => ({ name: column.name, type: "numeric" }));
  const minPts = Math.max(3, Math.ceil(campus.rows.length / 12));
  assert.equal(minPts, 5);
  const suggestion = suggestDBSCANEps(campus.rows, features, { minPts, standardize: true });
  assert.equal(Number(suggestion.eps.toFixed(3)), 0.913);
  const dbscan = runDBSCAN(campus.rows, features, {
    eps: suggestion.eps,
    minPts,
    standardize: true,
  });
  assert.equal(dbscan.clusters.length, 6);
  assert.equal(dbscan.noiseIndices.length, 21);
  assert.ok(Math.abs(dbscan.noiseRatio - 21 / 54) < 1e-12);
});

test("示例描述准确区分教材经典、公开子集、合成数据与参数敏感说明", () => {
  const byId = (id) => SAMPLES[id];
  const groupNote = (experiment, id) =>
    EXPERIMENT_SAMPLE_GROUPS.find((group) => group.experiment === experiment)
      .samples.find((sample) => sample.id === id).note;

  assert.match(byId("computer").description, /教材经典.*全类别/);
  assert.doesNotMatch(byId("computer").description, /混合属性|数值与类别混合/);
  assert.match(groupNote("gower", "computer"), /全类别属性/);
  assert.doesNotMatch(
    QUICK_SAMPLES.find((sample) => sample.id === "computer").name,
    /混合属性/,
  );

  assert.match(byId("iris").description, /公开数据的 45 行分层教学子集/);
  assert.match(groupNote("pca", "iris"), /公开数据子集/);
  assert.match(byId("metrics").description, /合成.*同.*节奏/);
  assert.match(byId("metrics").description, /对角线/);
  assert.match(groupNote("dtw", "metrics"), /同节奏对照/);
  assert.match(byId("weather").description, /教材经典.*全类别/);
  assert.match(groupNote("trees", "weather"), /教材经典.*全类别/);

  assert.match(byId("mall").description, /人工合成/);
  assert.match(byId("candidates").description, /人工合成/);
  assert.match(byId("candidates").description, /不代表真实招聘规律/);
  assert.equal(SAMPLES.candidates.rows.length, 39);
  assert.match(byId("candidates").description, /三类缺失值/);
  assert.match(byId("candidates").description, /当前页面等权/);
  assert.match(groupNote("gower", "candidates"), /39 行.*三类缺失值/);
  assert.doesNotMatch(`${byId("candidates").description}\n${groupNote("gower", "candidates")}`, /可调权重|支持调权|调整权重/);
  assert.match(byId("wine").description, /人工模拟/);
  assert.match(byId("wine").description, /不是 UCI Wine 原始数据/);
  assert.match(byId("energy").description, /人工构造/);
  assert.match(byId("loans").description, /人工合成/);
  assert.match(byId("loans").description, /不代表真实授信规律/);
  assert.match(byId("campus").description, /三个人工生成.*各 18 条/);
  assert.match(byId("campus").description, /参数较敏感/);
  assert.match(byId("campus").description, /minPts=5/);
  assert.match(byId("campus").description, /6 个簇.*21 个噪声点.*38\.9%/);
});

test("示例导出保持原数据不变，并可由前端安全修改副本", () => {
  const first = getSample("wine");
  first.rows[0].alcohol = -999;
  first.columns[1].label = "被修改";
  first.meta.difficulty = "被修改";
  const second = getSample("wine");
  assert.notEqual(second.rows[0].alcohol, -999);
  assert.equal(second.columns[1].label, "酒精度");
  assert.equal(second.meta.difficulty, "进阶");
  assert.equal(getSample("missing"), null);
});
