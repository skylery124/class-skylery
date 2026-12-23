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
  runDTW,
  runKMedoids,
  runPCA,
} from "../public/assets/js/algorithms.js";

const expectedShapes = {
  computer: [14, 5],
  iris: [45, 6],
  metrics: [6, 3],
  weather: [14, 5],
  mall: [42, 4],
  candidates: [36, 7],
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
      assert.ok(expectedColumns.every((name) => row[name] !== "" && row[name] != null), `${id} 存在空值`);
    }
    const idColumn = sample.columns.find((column) => /(^id$|_id$)/.test(column.name));
    if (idColumn) {
      assert.equal(new Set(sample.rows.map((row) => row[idColumn.name])).size, sample.rows.length, `${id} 的编号重复`);
    }
  }
});

test("进阶混合属性数据覆盖数值、类别、布尔三类字段", () => {
  const structure = analyzeStructure(getSample("candidates"));
  assert.equal(structure.counts.numeric, 2);
  assert.equal(structure.counts.categorical, 3);
  assert.equal(structure.counts.boolean, 1);
  assert.equal(structure.counts.text, 1);
  assert.equal(new Set(getSample("candidates").rows.map((row) => row.hired)).size, 2);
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

test("各进阶数据都能进入对应算法并得到有限结果", () => {
  const gower = getSample("candidates");
  const gowerResult = computeGower(
    gower.rows,
    gower.columns
      .filter((column) => column.type !== "text")
      .map((column) => ({ name: column.name, type: column.type, weight: 1 })),
  );
  assert.equal(gowerResult.n, 36);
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
