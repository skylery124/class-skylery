import assert from "node:assert/strict";
import test from "node:test";

import {
  clusterScatterOption,
  clusterSilhouetteOption,
  gowerDistributionOption,
  gowerHeatmapOption,
  gowerNearestOption,
  treeCompareOption,
} from "../public/assets/js/charts.js";

test("Gower charts keep incomparable null cells instead of converting them to zero", () => {
  const result = {
    labels: ["A", "B"],
    matrix: [[0, null], [null, 0]],
    similarity: [[1, null], [null, 1]],
    nearest: [
      { nearestIndex: null, distance: null, similarity: null },
      { nearestIndex: null, distance: null, similarity: null },
    ],
    n: 2,
  };

  const heatmap = gowerHeatmapOption(result);
  const missingCell = heatmap.series[0].data.find((item) => item.value[0] === 1 && item.value[1] === 0);
  assert.equal(missingCell.value[2], null);
  assert.equal(missingCell.itemStyle.color, "#ddd8ce");
  assert.match(heatmap.title.subtext, /灰色表示没有共同有效字段/);

  const nearest = gowerNearestOption(result);
  assert.equal(nearest.series[0].data.length, 0);
  assert.match(nearest.title.subtext, /没有可比较的样本对/);
  assert.equal(nearest.graphic[0].type, "text");

  const distribution = gowerDistributionOption(result);
  assert.equal(distribution.series[0].data.length, 0);
  assert.match(distribution.title.subtext, /没有可计算的有效样本对距离/);
  assert.equal(distribution.graphic[0].type, "text");
});

test("Gower nearest ranking skips an incomparable row and retains valid distances", () => {
  const result = {
    labels: ["A", "B", "C"],
    nearest: [
      null,
      { nearestIndex: 2, distance: 0.25, similarity: 0.75 },
      { nearestIndex: 0, distance: null, similarity: null },
    ],
    n: 3,
  };

  const nearest = gowerNearestOption(result);
  assert.equal(nearest.series[0].data.length, 1);
  assert.equal(nearest.series[0].data[0].name, "B");
  assert.equal(nearest.series[0].data[0].target, "C");
  assert.equal(nearest.series[0].data[0].value, 0.25);
  assert.equal(nearest.graphic, undefined);
});

test("Gower distance distribution ignores null pairs instead of counting them as zero", () => {
  const result = {
    matrix: [
      [0, 0.2, null],
      [0.2, 0, 0.8],
      [null, 0.8, 0],
    ],
  };

  const chart = gowerDistributionOption(result);
  const total = chart.series[0].data.reduce((sum, item) => sum + item.value, 0);
  assert.equal(total, 2);
  assert.match(chart.title.subtext, /观察大多数样本对/);
});

test("tree comparison switches legend and data source with leave-one-out availability", () => {
  const trainingOnly = treeCompareOption([
    { label: "ID3", accuracy: 0.8, macroF1: 0.75, nodeCount: 5, loo: { skipped: true } },
    { label: "CART", accuracy: 0.9, macroF1: 0.85, nodeCount: 4, loo: { skipped: true } },
  ]);
  assert.equal(trainingOnly.series[0].name, "训练准确率");
  assert.equal(trainingOnly.series[1].name, "训练宏 F1");
  assert.deepEqual(trainingOnly.series[0].data, [80, 90]);
  assert.match(trainingOnly.title.subtext, /训练表现/);

  const partialLoo = treeCompareOption([
    {
      label: "ID3",
      accuracy: 1,
      macroF1: 1,
      nodeCount: 5,
      loo: { accuracy: 0.7, macroF1: 0.65 },
    },
    { label: "CART", accuracy: 0.9, macroF1: 0.85, nodeCount: 4, loo: { skipped: true } },
  ]);
  assert.equal(partialLoo.series[0].name, "留一准确率");
  assert.equal(partialLoo.series[1].name, "留一宏 F1");
  assert.deepEqual(partialLoo.series[0].data, [70, null]);
  assert.deepEqual(partialLoo.series[1].data, [65, null]);
});

test("silhouette charts show not-applicable for one effective cluster and keep valid profiles", () => {
  const invalid = clusterSilhouetteOption({
    assignments: [0, 0, 0, 0],
    silhouette: null,
    silhouetteProfile: [0, 0, 0, 0],
  });
  assert.equal(invalid.graphic[0].type, "text");
  assert.match(invalid.graphic[0].style.text, /轮廓系数不适用/);
  assert.match(invalid.title.subtext, /不足两个有效簇/);
  assert.deepEqual(invalid.series[0].data, []);
  assert.equal(invalid.series[0].markLine, undefined);

  const valid = clusterSilhouetteOption({
    assignments: [0, 0, 1, 1],
    silhouette: 0.5,
    silhouetteProfile: [0.6, 0.4, 0.7, 0.3],
  });
  assert.equal(valid.graphic, undefined);
  assert.deepEqual(valid.series[0].data, [0.6, 0.4, 0.7, 0.3]);
  assert.equal(valid.series[0].markLine.data[0].yAxis, 0.5);
  assert.match(valid.title.subtext, /平均轮廓系数 0\.5/);
});

test("cluster scatter uses distinct symbols for clusters and does not imply Medoids are marked", () => {
  const option = clusterScatterOption({
    assignments: [0, 0, 1, 1, 2, 2],
    medoids: [0, 2, 4],
    projectionPoints: [[0, 0], [1, 1], [10, 10], [11, 11], [20, 20], [21, 21]],
    labels: ["A", "B", "C", "D", "E", "F"],
  });

  assert.deepEqual(option.series.map((series) => series.name), ["簇 1", "簇 2", "簇 3"]);
  assert.deepEqual(option.series.map((series) => series.symbol), ["circle", "roundRect", "triangle"]);
  assert.match(option.title.subtext, /二维位置只用于观察/);
  assert.match(option.title.subtext, /高维聚类仍按全部所选特征计算/);
  for (const series of option.series) {
    for (const point of series.data) {
      assert.deepEqual(Object.keys(point).sort(), ["cluster", "name", "value"]);
    }
  }

  const withNoise = clusterScatterOption({
    assignments: [-1, 0, 1],
    projectionPoints: [[-5, -5], [0, 0], [5, 5]],
  });
  assert.equal(withNoise.series[0].name, "噪声（−1）");
  assert.equal(withNoise.series[0].symbol, "diamond");
  assert.equal(withNoise.series[0].itemStyle.color, "#9aa19e");
});
