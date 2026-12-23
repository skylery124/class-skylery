import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { EXPERIMENT_SAMPLE_GROUPS, SAMPLES } from "../public/assets/js/samples.js";
import {
  EXPERIMENT_IDS,
  TEACHING_DATASETS,
  TEACHING_EXPERIMENTS,
  getDatasetTeaching,
  getExperimentDatasets,
  getExperimentTeaching,
} from "../public/assets/js/teaching.js";

const EXPECTED_IDS = ["gower", "pca", "dtw", "trees", "cluster"];
const EXPERIMENT_ALIASES = { clustering: "cluster" };
const PROJECT_ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

function readProjectFile(relativePath) {
  return readFileSync(join(PROJECT_ROOT, relativePath), "utf8");
}

function canonicalExperimentId(experimentId) {
  return EXPERIMENT_ALIASES[experimentId] || experimentId;
}

test("exports matching experiment ids and complete teaching metadata", () => {
  assert.deepEqual(EXPERIMENT_IDS, EXPECTED_IDS);
  assert.deepEqual(Object.keys(TEACHING_EXPERIMENTS), EXPECTED_IDS);

  for (const id of EXPECTED_IDS) {
    const meta = getExperimentTeaching(id);
    assert.ok(meta, `missing teaching metadata for ${id}`);
    assert.equal(meta.id, id);

    for (const field of [
      "name",
      "definition",
      "whyUse",
    ]) {
      assert.equal(typeof meta[field], "string", `${id}.${field} should be text`);
      assert.ok(meta[field].trim().length > 0, `${id}.${field} should not be empty`);
    }

    for (const field of [
      "typicalUses",
      "suitableProblems",
      "unsuitableProblems",
      "commonMisreadings",
    ]) {
      assert.ok(Array.isArray(meta[field]), `${id}.${field} should be an array`);
      assert.ok(meta[field].length >= 2, `${id}.${field} should be substantive`);
      meta[field].forEach((item) => {
        assert.equal(typeof item, "string");
        assert.ok(item.trim().length > 0);
      });
    }
  }
});

test("every experiment documents readable charts with axes, encodings and steps", () => {
  for (const id of EXPECTED_IDS) {
    const meta = getExperimentTeaching(id);
    assert.ok(Array.isArray(meta.charts) && meta.charts.length >= 3);
    const chartIds = new Set();

    for (const chart of meta.charts) {
      assert.ok(chart.id && !chartIds.has(chart.id), `${id} chart id must be unique`);
      chartIds.add(chart.id);
      assert.equal(typeof chart.name, "string");
      assert.equal(typeof chart.axes.horizontal, "string");
      assert.equal(typeof chart.axes.vertical, "string");
      assert.ok(chart.axes.horizontal.trim().length > 0);
      assert.ok(chart.axes.vertical.trim().length > 0);
      assert.ok(Array.isArray(chart.encodings) && chart.encodings.length > 0);
      assert.ok(Array.isArray(chart.readingSteps) && chart.readingSteps.length >= 2);
    }
  }
});

test("basic and advanced dataset explanations align with samples.js", () => {
  assert.equal(EXPERIMENT_SAMPLE_GROUPS.length, EXPERIMENT_IDS.length);

  for (const group of EXPERIMENT_SAMPLE_GROUPS) {
    const experimentId = canonicalExperimentId(group.experiment);
    const meta = getExperimentTeaching(experimentId);
    assert.ok(meta, `no metadata for sample group ${experimentId}`);
    assert.equal(group.samples.length, 2);

    const expectedLevels = ["basic", "advanced"];
    group.samples.forEach((entry, index) => {
      const sample = SAMPLES[entry.id];
      assert.ok(sample, `samples.js is missing ${entry.id}`);
      assert.equal(sample.experiment, group.experiment);

      const dataset = getDatasetTeaching(experimentId, entry.id);
      assert.ok(dataset, `missing dataset teaching for ${experimentId}/${entry.id}`);
      assert.equal(dataset.experimentId, experimentId);
      assert.equal(dataset.sampleId, entry.id);
      assert.equal(dataset.name, sample.name);
      assert.equal(dataset.level, expectedLevels[index]);
      assert.equal(meta.sampleFit[dataset.level].sampleId, entry.id);
      assert.ok(meta.sampleFit[dataset.level].reason.length > 10);
      assert.ok(dataset.fitReason.length > 10);
      assert.ok(dataset.interpretationBoundary.length > 10);

      for (const chartId of dataset.focusCharts) {
        assert.ok(
          meta.charts.some((chart) => chart.id === chartId),
          `${dataset.sampleId} refers to unknown chart ${chartId}`,
        );
      }
    });
  }
});

test("dataset lookup helpers validate experiment and sample ids", () => {
  assert.equal(getDatasetTeaching("gower", "computer")?.name, "购买电脑决策表");
  assert.equal(getDatasetTeaching("pca", "wine")?.level, "advanced");
  assert.equal(getDatasetTeaching("gower", "iris"), null);
  assert.equal(getDatasetTeaching("cluster", "missing"), null);
  assert.equal(getDatasetTeaching("unknown", "computer"), null);
  assert.equal(getExperimentTeaching("unknown"), null);
  assert.deepEqual(getExperimentDatasets("unknown"), []);

  for (const id of EXPECTED_IDS) {
    assert.equal(getExperimentDatasets(id).length, 2);
  }
  assert.equal(Object.keys(TEACHING_DATASETS).length, 10);
});

test("teaching data is deeply frozen and safe to share", () => {
  const meta = getExperimentTeaching("gower");
  assert.equal(Object.isFrozen(TEACHING_EXPERIMENTS), true);
  assert.equal(Object.isFrozen(meta), true);
  assert.equal(Object.isFrozen(meta.charts), true);
  assert.equal(Object.isFrozen(meta.charts[0].readingSteps), true);
  assert.equal(Object.isFrozen(getExperimentDatasets("gower")), true);
});

test("public explanations match implemented controls, visual encoding and dataset boundaries", () => {
  const readme = readProjectFile("README.md");
  const index = readProjectFile("public/index.html");
  const app = readProjectFile("public/assets/js/app.js");
  const teaching = readProjectFile("public/assets/js/teaching.js");
  const samples = readProjectFile("public/assets/js/samples.js");
  const publicCopy = [readme, index, app, teaching, samples].join("\n");

  assert.match(index, /<dt>100%<\/dt><dd>算法与上传数据在浏览器内计算<\/dd>/);
  assert.match(readme, /当前页面所有纳入字段等权/);
  assert.match(readme, /不提供单独调权/);
  assert.match(readme, /39 行.*三类缺失值/);
  assert.match(readme, /常见误读.*实验级/);
  assert.match(readme, /最相似样本对的.*字段贡献/);
  assert.match(readme, /默认使用 Z-score 标准化.*关闭标准化后仅做中心化/);

  assert.match(app, /当前页面所有纳入字段权重固定为 1/);
  assert.match(app, /界面不支持单独调权/);
  assert.match(app, /最相似样本对的逐字段贡献/);
  assert.match(app, /图中未单独标记 Medoid/);
  assert.match(app, /二维坐标仅用于观察投影后的簇间关系/);
  assert.match(app, /默认先对原始指标做 Z-score 标准化.*仅做中心化/);

  const gowerTeaching = getExperimentTeaching("gower");
  assert.match(gowerTeaching.definition, /当前页面对所有纳入字段等权/);
  assert.match(gowerTeaching.definition, /缺失值按样本对跳过/);
  assert.match(gowerTeaching.commonMisreadings.join(" "), /不提供单独调权|当前页面的等权距离误当成单独调权/);
  assert.match(
    getDatasetTeaching("gower", "candidates").fitReason,
    /数值、类别与布尔.*缺失值/,
  );
  assert.match(
    getDatasetTeaching("gower", "candidates").interpretationBoundary,
    /不提供单独调权.*等权/,
  );

  assert.match(publicCopy, /累计代价矩阵.*颜色越深通常表示累计代价越大|颜色越深通常表示累计代价越大/);
  assert.doesNotMatch(publicCopy, /越亮/);
  assert.doesNotMatch(publicCopy, /逐字段距离贡献/);
});
