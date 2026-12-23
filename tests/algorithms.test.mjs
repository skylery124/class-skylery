import test from "node:test";
import assert from "node:assert/strict";
import {
  compareDecisionTrees,
  compareDTWSeries,
  computeGower,
  evaluateLeaveOneOut,
  explainGowerPair,
  predictTree,
  runDBSCAN,
  runDecisionTree,
  runDTW,
  runHierarchical,
  runKMedoids,
  runPCA,
  searchKMedoids,
  silhouetteScore,
  suggestDBSCANEps,
  summarizeDataset
} from "../public/assets/js/algorithms.js";

function approximately(actual, expected, tolerance = 1e-8) {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `期望 ${actual} 接近 ${expected}`
  );
}

test("Gower 距离覆盖数值、类别、布尔、缺失值与逐字段贡献", () => {
  const rows = [
    { price: 0, color: "red", fast: true },
    { price: 10, color: "red", fast: false },
    { price: 20, color: "", fast: true }
  ];
  const features = [
    { name: "price", type: "numeric", weight: 1 },
    { name: "color", type: "categorical", weight: 1 },
    { name: "fast", type: "boolean", weight: 1 }
  ];
  const result = computeGower(rows, features);
  assert.equal(result.n, 3);
  assert.equal(result.matrix[0][0], 0);
  assert.equal(result.similarity[0][0], 1);
  approximately(result.matrix[0][1], 0.5);
  approximately(result.matrix[0][2], 0.5);
  assert.equal(result.matrix[0][1], result.matrix[1][0]);
  assert.equal(result.nearest[1].nearestIndex, 0);
  assert.equal(result.missingByFeature.color, 1);
  const explanation = explainGowerPair(rows, features, 0, 1);
  approximately(explanation.distance, 0.5);
  approximately(explanation.terms.reduce((sum, term) => sum + term.contribution, 0), 0.5);
  assert.equal(explanation.terms.find((term) => term.feature === "color").participated, true);
});

test("Gower 对全缺失字段安全处理并拒绝无效字段", () => {
  const result = computeGower(
    [{ x: "", y: "a" }, { x: "", y: "b" }],
    [{ name: "x", type: "numeric", weight: 1 }, { name: "y", type: "categorical", weight: 1 }]
  );
  approximately(result.matrix[0][1], 1);
  assert.throws(
    () => computeGower([{ x: 1 }], []),
    /至少选择一个/
  );
});

test("Gower 将没有共同有效字段的样本对保留为不可比较", () => {
  const rows = [
    { x: "1", color: "red" },
    { x: "", color: "" },
    { x: "3", color: "blue" },
  ];
  const features = [
    { name: "x", type: "numeric" },
    { name: "color", type: "categorical" },
  ];
  const result = computeGower(rows, features);
  assert.equal(result.matrix[0][1], null);
  assert.equal(result.matrix[1][0], null);
  assert.equal(result.similarity[0][1], null);
  assert.equal(result.nearest[1].nearestIndex, null);
  assert.equal(result.nearest[1].distance, null);
  assert.equal(result.matrix[0][2] > 0, true);
  const explanation = explainGowerPair(rows, features, 0, 1);
  assert.equal(explanation.comparable, false);
  assert.equal(explanation.distance, null);
  assert.equal(explanation.similarity, null);
  const colorTerm = explanation.terms.find((term) => term.feature === "color");
  assert.equal(colorTerm.participated, false);
  assert.equal(colorTerm.valueA, "red");
  assert.equal(colorTerm.valueB, null);
});

test("PCA 标准化后的特征值、方差解释率与载荷保持一致", () => {
  const rows = [
    { x1: 1, x2: 2 },
    { x1: 2, x2: 4 },
    { x1: 3, x2: 6 },
    { x1: 4, x2: 8 }
  ];
  const result = runPCA(rows, [
    { name: "x1", type: "numeric" },
    { name: "x2", type: "numeric" }
  ]);
  assert.equal(result.n, 4);
  approximately(result.values[0], 2, 1e-7);
  approximately(result.values[1], 0, 1e-7);
  approximately(result.explained[0], 1, 1e-7);
  approximately(result.cumulative[1], 1, 1e-7);
  approximately(result.means[0], 2.5);
  approximately(result.stds[0], Math.sqrt(5 / 3), 1e-7);
  const dot = result.vectors[0][0] * result.vectors[1][0] +
    result.vectors[0][1] * result.vectors[1][1];
  approximately(dot, 0, 1e-7);
  approximately(result.loadings[0][0] ** 2 + result.loadings[1][0] ** 2, result.values[0], 1e-7);
  assert.equal(result.scores.length, 4);
});

test("PCA 会剔除含缺失值的样本并报告数量", () => {
  const result = runPCA(
    [{ a: 1, b: 2 }, { a: 2, b: "" }, { a: 3, b: 5 }, { a: 4, b: 8 }],
    [{ name: "a", type: "numeric" }, { name: "b", type: "numeric" }]
  );
  assert.equal(result.n, 3);
  assert.equal(result.dropped, 1);
  assert.deepEqual(result.rowIndices, [0, 2, 3]);
});

test("PCA 对所有常量列报告零总方差而不是有效降维", () => {
  const result = runPCA(
    [{ a: 1, b: 5 }, { a: 1, b: 5 }, { a: 1, b: 5 }],
    [{ name: "a", type: "numeric" }, { name: "b", type: "numeric" }]
  );
  assert.ok(result.totalVariance <= 1e-12);
  assert.deepEqual(result.explained, [0, 0]);
  assert.deepEqual(result.cumulative, [0, 0]);
});

test("DTW 允许序列伸缩并返回连续弯曲路径", () => {
  const result = runDTW([1, 2, 3], [1, 1, 2, 3, 3]);
  approximately(result.distance, 0);
  assert.equal(result.path[0].i, 0);
  assert.equal(result.path[0].j, 0);
  assert.equal(result.path.at(-1).i, 2);
  assert.equal(result.path.at(-1).j, 4);
  for (let index = 1; index < result.path.length; index += 1) {
    const previous = result.path[index - 1];
    const current = result.path[index];
    assert.ok(current.i - previous.i <= 1);
    assert.ok(current.j - previous.j <= 1);
    assert.ok(current.i >= previous.i && current.j >= previous.j);
    assert.ok(current.i !== previous.i || current.j !== previous.j);
  }
  assert.equal(result.alignedA.length, result.path.length);
  assert.equal(result.alignedB.length, result.path.length);
});

test("DTW 支持窗口与多序列比较", () => {
  const result = runDTW([1, 2, 3], [1, 3], { window: 2 });
  assert.ok(Number.isFinite(result.distance));
  const compared = compareDTWSeries(
    [
      { name: "A", values: [1, 2, 3] },
      { name: "B", values: [1, 2, 3] },
      { name: "C", values: [1, 4, 2] }
    ],
    { window: 2 }
  );
  assert.equal(compared.length, 2);
  assert.equal(compared[0].distance, 0);
  assert.ok(compared[1].distance > 0);
});

test("三类决策树在可分数据上生成一致预测与指标", () => {
  const rows = [
    { width: 1, color: "red", label: "A" },
    { width: 2, color: "red", label: "A" },
    { width: 8, color: "blue", label: "B" },
    { width: 9, color: "blue", label: "B" }
  ];
  const features = [
    { name: "width", type: "numeric" },
    { name: "color", type: "categorical" }
  ];
  const compared = compareDecisionTrees(rows, features, "label", { maxDepth: 3 });
  assert.equal(compared.length, 3);
  for (const item of compared) {
    assert.equal(item.accuracy, 1);
    assert.equal(item.loo.skipped, false);
    assert.equal(item.loo.accuracy, 1);
    assert.equal(item.confusionMatrix.length, 2);
    assert.ok(item.nodeCount >= 2);
    assert.ok(item.rootCriterion.value > 0);
    assert.equal(predictTree(item.tree, rows[0]), "A");
  }
  assert.deepEqual(compared.map((item) => item.label), ["ID3", "C4.5", "CART"]);
});

test("交互特征决策树能继续二次切分，并支持留一法跳过策略", () => {
  const rows = [
    { x: "0", y: "0", label: "no" },
    { x: "0", y: "1", label: "no" },
    { x: "1", y: "0", label: "no" },
    { x: "1", y: "1", label: "yes" }
  ];
  const features = [
    { name: "x", type: "categorical" },
    { name: "y", type: "categorical" }
  ];
  const cart = runDecisionTree(rows, features, "label", { algorithm: "cart", maxDepth: 3 });
  assert.equal(cart.accuracy, 1);
  assert.equal(cart.depth, 2);
  assert.equal(cart.leafCount, 3);
  const loo = evaluateLeaveOneOut(rows, features, "label", { algorithm: "cart" });
  assert.equal(loo.skipped, false);
  const skipped = evaluateLeaveOneOut(rows, features, "label", {
    algorithm: "cart",
    maxLooRows: 2
  });
  assert.equal(skipped.skipped, true);
  assert.match(skipped.reason, /超过留一法上限/);
});

test("决策树拒绝单类别目标和缺失目标", () => {
  const rows = [
    { x: 1, label: "A" },
    { x: 2, label: "A" }
  ];
  assert.throws(
    () => runDecisionTree(rows, [{ name: "x", type: "numeric" }], "label"),
    /至少需要两个类别/
  );
});

test("纯叶决策树不把零重要性字段报告为依赖特征", () => {
  const rows = [
    { x: 1, label: "A" },
    { x: 1, label: "B" },
  ];
  for (const algorithm of ["id3", "c45", "cart"]) {
    const result = runDecisionTree(
      rows,
      [{ name: "x", type: "numeric" }],
      "label",
      { algorithm }
    );
    assert.equal(result.tree.leaf, true);
    assert.deepEqual(result.featureImportance, []);
    assert.equal(result.nodeCount, 1);
    assert.equal(result.leafCount, 1);
  }
});

test("K-medoids 在分离簇上确定地识别簇与 medoid", () => {
  const rows = [
    { x: -2.1, y: -2 },
    { x: -2, y: -2.2 },
    { x: -1.8, y: -1.9 },
    { x: 9.8, y: 10 },
    { x: 10, y: 10.2 },
    { x: 10.2, y: 9.9 }
  ];
  const features = [
    { name: "x", type: "numeric" },
    { name: "y", type: "numeric" }
  ];
  const result = runKMedoids(rows, features, { k: 2 });
  assert.equal(new Set(result.assignments).size, 2);
  assert.equal(result.assignments[0], result.assignments[1]);
  assert.equal(result.assignments[3], result.assignments[4]);
  assert.notEqual(result.assignments[0], result.assignments[3]);
  assert.ok(result.silhouette > 0.7);
  assert.equal(result.clusters.length, 2);
  const search = searchKMedoids(rows, features, { maxK: 4 });
  assert.deepEqual(search.map((item) => item.k), [2, 3, 4]);
  const repeat = runKMedoids(rows, features, { k: 2 });
  assert.deepEqual(result.assignments, repeat.assignments);
});

test("只有一个有效簇时轮廓系数和逐样本轮廓均不适用", () => {
  const rows = [
    { x: 1, y: 1 },
    { x: 1, y: 1 },
    { x: 1, y: 1 },
    { x: 1, y: 1 },
  ];
  const features = [
    { name: "x", type: "numeric" },
    { name: "y", type: "numeric" },
  ];
  const kmedoids = runKMedoids(rows, features, { k: 2 });
  assert.equal(new Set(kmedoids.assignments).size, 1);
  assert.equal(kmedoids.silhouette, null);
  assert.deepEqual(kmedoids.silhouetteProfile, [null, null, null, null]);
  const dbscan = runDBSCAN(rows, features, { eps: 0.5, minPts: 2 });
  assert.equal(new Set(dbscan.assignments.filter((label) => label >= 0)).size, 1);
  assert.equal(dbscan.silhouette, null);
  assert.deepEqual(dbscan.silhouetteProfile, [null, null, null, null]);
});

test("层次聚类支持 Ward 与多种连接并生成可渲染树", () => {
  const rows = [
    { x: 0, y: 0 },
    { x: 0.2, y: 0 },
    { x: 0.1, y: 0.1 },
    { x: 5, y: 5 },
    { x: 5.2, y: 5 },
    { x: 5.1, y: 5.1 }
  ];
  const features = [
    { name: "x", type: "numeric" },
    { name: "y", type: "numeric" }
  ];
  const ward = runHierarchical(rows, features, { method: "ward", k: 2 });
  assert.equal(ward.assignments[0], ward.assignments[1]);
  assert.notEqual(ward.assignments[0], ward.assignments[3]);
  assert.equal(ward.merges.length, 5);
  assert.equal(ward.dendrogram.leaf, false);
  assert.equal(ward.dendrogram.size, 6);
  assert.ok(ward.silhouette > 0.7);
  const average = runHierarchical(rows, features, { method: "average", k: 2 });
  assert.equal(average.clusters.length, 2);
  assert.throws(
    () => runHierarchical(rows, features, { method: "ward", metric: "manhattan", k: 2 }),
    /Ward/
  );
});

test("DBSCAN 区分核心点、边界点和噪声，并给出 eps 建议", () => {
  const rows = [
    { x: 0, y: 0 },
    { x: 0.1, y: 0 },
    { x: 0, y: 0.1 },
    { x: 0.1, y: 0.1 },
    { x: 5, y: 5 }
  ];
  const features = [
    { name: "x", type: "numeric" },
    { name: "y", type: "numeric" }
  ];
  const result = runDBSCAN(rows, features, {
    eps: 0.3,
    minPts: 3,
    standardize: false
  });
  assert.equal(result.clusters.length, 1);
  assert.equal(result.assignments[4], -1);
  assert.deepEqual(result.noiseIndices, [4]);
  assert.equal(result.corePointIndices.length, 4);
  approximately(result.noiseRatio, 0.2);
  assert.equal(result.silhouette, null);
  const suggestion = suggestDBSCANEps(rows, features, { minPts: 3, standardize: false });
  assert.ok(suggestion.eps > 0);
  assert.equal(suggestion.sortedKDistances.length, 5);
});

test("轮廓系数符合已知分离簇的上界性质", () => {
  const distances = [
    [0, 0.1, 10, 10],
    [0.1, 0, 10, 10],
    [10, 10, 0, 0.1],
    [10, 10, 0.1, 0]
  ];
  const score = silhouetteScore(distances, [0, 0, 1, 1]);
  assert.ok(score > 0.95);
  assert.equal(silhouetteScore(distances, [0, 0, 0, 0]), null);
});

test("数据集概要可识别数值、类别和布尔字段", () => {
  const summary = summarizeDataset([
    { value: "1.2", group: "A", flag: "true" },
    { value: "2.5", group: "B", flag: "false" },
    { value: "", group: "A", flag: "true" }
  ]);
  assert.equal(summary.find((column) => column.name === "value").type, "numeric");
  assert.equal(summary.find((column) => column.name === "group").type, "categorical");
  assert.equal(summary.find((column) => column.name === "flag").type, "boolean");
  assert.equal(summary.find((column) => column.name === "value").missing, 1);
});

test("所有算法拒绝空数据或明显不合法参数", () => {
  assert.throws(() => computeGower([], [{ name: "x", type: "numeric" }]), /不能为空/);
  assert.throws(
    () => runPCA([{ x: 1 }], [{ name: "x", type: "numeric" }]),
    /至少需要两个/
  );
  assert.throws(() => runDTW([], [1]), /非空数值序列/);
  assert.throws(() => runKMedoids([{ x: 1 }, { x: 2 }], [{ name: "x", type: "numeric" }], { k: 3 }), /聚类数 K/);
  assert.throws(
    () => runDBSCAN([{ x: 1 }, { x: 2 }], [{ name: "x", type: "numeric" }], { eps: 0 }),
    /eps/
  );
});
