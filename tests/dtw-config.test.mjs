import test from "node:test";
import assert from "node:assert/strict";

import {
  detectExperiment,
  extractDTWSeries,
  inferDTWConfig,
} from "../public/assets/js/dtw-config.js";
import { getSample } from "../public/assets/js/samples.js";

function buildUploadedLongDataset() {
  const rows = [];
  for (let day = 6; day >= 1; day -= 1) {
    rows.push({ city: "广州", day, temperature: 20 + day * 0.8 });
    rows.push({ city: "哈尔滨", day, temperature: 8 + day * 0.4 });
  }
  return {
    id: "upload-long",
    name: "双城逐日气温.csv",
    source: "upload",
    columns: [
      { name: "city", type: "categorical" },
      { name: "day", type: "numeric" },
      { name: "temperature", type: "numeric" },
    ],
    rows,
  };
}

test("双城示例是清晰的宽表，默认读取广州与哈尔滨各 6 个时点", () => {
  const sample = getSample("metrics");

  assert.deepEqual(sample.columns.map((column) => column.name), ["day", "guangzhou", "harbin"]);
  assert.equal(sample.rows.length, 6);

  const config = inferDTWConfig(sample);
  assert.equal(config.mode, "wide");
  assert.equal(config.fieldA, "guangzhou");
  assert.equal(config.fieldB, "harbin");
  assert.equal(config.orderField, "day");

  const extracted = extractDTWSeries(sample);
  assert.equal(extracted.mode, "wide");
  assert.equal(extracted.nameA, "广州");
  assert.equal(extracted.nameB, "哈尔滨");
  assert.deepEqual(extracted.seriesA, [24.8, 26.1, 25.4, 27.2, 26.8, 28.1]);
  assert.deepEqual(extracted.seriesB, [12.1, 11.6, 14.0, 13.2, 15.4, 14.7]);
});

test("上传 city/day/temperature 长表会自动推荐 DTW、选择长表模式并按 day 排序", () => {
  const dataset = buildUploadedLongDataset();

  const recommendation = detectExperiment(dataset);
  assert.equal(recommendation.experiment, "dtw");

  const config = inferDTWConfig(dataset);
  assert.equal(config.mode, "long");
  assert.equal(config.seriesField, "city");
  assert.equal(config.orderField, "day");
  assert.equal(config.valueField, "temperature");

  const extracted = extractDTWSeries(dataset);
  assert.equal(extracted.mode, "long");
  assert.equal(extracted.nameA, "广州");
  assert.equal(extracted.nameB, "哈尔滨");
  assert.deepEqual(extracted.seriesA, [20.8, 21.6, 22.4, 23.2, 24, 24.8]);
  assert.deepEqual(extracted.seriesB, [8.4, 8.8, 9.2, 9.6, 10, 10.4]);
});

test("宽表和长表都允许手动切换字段与读取模式", () => {
  const sample = getSample("metrics");
  const swapped = extractDTWSeries(sample, {
    mode: "wide",
    fieldA: "harbin",
    fieldB: "guangzhou",
  });
  assert.equal(swapped.nameA, "哈尔滨");
  assert.equal(swapped.nameB, "广州");
  assert.deepEqual(swapped.seriesA, [12.1, 11.6, 14.0, 13.2, 15.4, 14.7]);

  const dataset = buildUploadedLongDataset();
  const manualWide = extractDTWSeries(dataset, {
    mode: "wide",
    fieldA: "day",
    fieldB: "temperature",
  });
  assert.equal(manualWide.mode, "wide");
  assert.equal(manualWide.seriesA.length, 12);
  assert.equal(manualWide.seriesB.length, 12);

  const manualLong = extractDTWSeries(dataset, {
    mode: "long",
    seriesField: "city",
    valueField: "temperature",
    orderField: "day",
  });
  assert.equal(manualLong.mode, "long");
  assert.deepEqual(manualLong.seriesA, [20.8, 21.6, 22.4, 23.2, 24, 24.8]);
});

test("宽表模式拒绝把同一列同时作为两条序列", () => {
  assert.throws(
    () => extractDTWSeries(getSample("metrics"), {
      mode: "wide",
      fieldA: "guangzhou",
      fieldB: "guangzhou",
    }),
    /不能选择同一个字段/,
  );
});

test("其他课程示例不会被宽 DTW 规则误推荐", () => {
  const prepared = (id) => ({ ...getSample(id), source: "sample" });

  assert.equal(detectExperiment(prepared("iris")).experiment, "pca");
  assert.equal(detectExperiment(prepared("mall")).experiment, "cluster");
  assert.equal(detectExperiment(prepared("computer")).experiment, "gower");
  assert.equal(detectExperiment(prepared("weather")).experiment, "trees");
});
