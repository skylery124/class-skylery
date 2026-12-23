import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import {
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import {
  codeExportMetadata,
  generatePythonCode,
  toCsv,
} from "../public/assets/js/code-export.js";

const EXPECTED_DEPENDENCIES = {
  gower: ["numpy", "matplotlib"],
  pca: ["pandas", "numpy", "scikit-learn", "matplotlib"],
  dtw: ["numpy", "matplotlib"],
  trees: ["numpy", "matplotlib"],
  cluster: ["pandas", "numpy", "scipy", "scikit-learn", "matplotlib"],
};

const EXPECTED_TITLES = {
  gower: "Gower 混合属性距离",
  pca: "PCA 主成分分析",
  dtw: "DTW 动态时间规整",
  trees: "ID3 / C4.5 / CART 决策树对比",
  cluster: "K-medoids / 层次聚类 / DBSCAN",
};

function datasets() {
  return {
    gower: {
      name: "Mixed Data 2026",
      columns: [
        { name: "id", type: "text" },
        { name: "age", type: "numeric" },
        { name: "city", type: "categorical" },
        { name: "member", type: "boolean" },
      ],
      rows: [
        { id: "甲", age: 22, city: "上海", member: true },
        { id: "乙", age: 35, city: "北京", member: false },
        { id: "丙", age: 48, city: "上海", member: true },
        { id: "丁", age: 29, city: "广州", member: true },
      ],
    },
    pca: {
      name: "Iris Samples",
      columns: [
        { name: "x", type: "numeric" },
        { name: "y", type: "numeric" },
        { name: "z", type: "numeric" },
        { name: "group", type: "categorical" },
      ],
      rows: [
        { x: 1.2, y: 2.1, z: 3.5, group: "A" },
        { x: 1.8, y: 2.8, z: 3.1, group: "A" },
        { x: 4.2, y: 3.1, z: 5.6, group: "B" },
        { x: 4.9, y: 3.8, z: 6.2, group: "B" },
      ],
    },
    dtwWide: {
      name: "City Temperature",
      columns: [
        { name: "day", type: "numeric" },
        { name: "north", type: "numeric" },
        { name: "south", type: "numeric" },
      ],
      rows: [
        { day: 1, north: 10, south: 22 },
        { day: 2, north: 12, south: 24 },
        { day: 3, north: 11, south: 23 },
        { day: 4, north: 15, south: 27 },
        { day: 5, north: 16, south: 26 },
      ],
    },
    dtwLong: {
      name: "Long Series",
      columns: [
        { name: "city", type: "categorical" },
        { name: "day", type: "numeric" },
        { name: "temperature", type: "numeric" },
      ],
      rows: [
        { city: "广州", day: 2, temperature: 24.1 },
        { city: "广州", day: 1, temperature: 23.2 },
        { city: "广州", day: 3, temperature: 25.0 },
        { city: "哈尔滨", day: 3, temperature: 12.2 },
        { city: "哈尔滨", day: 1, temperature: 10.5 },
        { city: "哈尔滨", day: 2, temperature: 11.7 },
      ],
    },
    trees: {
      name: "Weather Lab",
      columns: [
        { name: "weather", type: "categorical" },
        { name: "temperature", type: "numeric" },
        { name: "windy", type: "boolean" },
        { name: "play", type: "categorical" },
      ],
      rows: [
        { weather: "晴", temperature: 28, windy: false, play: "是" },
        { weather: "晴", temperature: 32, windy: true, play: "否" },
        { weather: "阴", temperature: 25, windy: false, play: "是" },
        { weather: "阴", temperature: 21, windy: true, play: "是" },
        { weather: "雨", temperature: 20, windy: false, play: "否" },
        { weather: "雨", temperature: 18, windy: true, play: "否" },
        { weather: "晴", temperature: 24, windy: false, play: "是" },
        { weather: "阴", temperature: 27, windy: false, play: "是" },
      ],
    },
    cluster: {
      name: "Mall Segments",
      columns: [
        { name: "name", type: "text" },
        { name: "income", type: "numeric" },
        { name: "spending", type: "numeric" },
        { name: "age", type: "numeric" },
      ],
      rows: [
        { name: "a", income: 2, spending: 2.3, age: 22 },
        { name: "b", income: 2.2, spending: 2.6, age: 25 },
        { name: "c", income: 2.5, spending: 2.2, age: 24 },
        { name: "d", income: 7, spending: 8.1, age: 45 },
        { name: "e", income: 7.4, spending: 8.5, age: 49 },
        { name: "f", income: 7.8, spending: 7.9, age: 47 },
      ],
    },
  };
}

function experimentCases() {
  const data = datasets();
  return [
    {
      experiment: "gower",
      dataset: data.gower,
      config: {
        features: [
          { name: "age", type: "numeric", weight: 2 },
          { name: "city", type: "categorical", weight: 0.5 },
          { name: "member", type: "boolean", weight: 1.25 },
        ],
        labelField: "id",
        showRaw: true,
      },
      marker: "def gower_analysis",
      filename: "class-skylery-gower-mixed-data-2026.py",
    },
    {
      experiment: "pca",
      dataset: data.pca,
      config: {
        features: ["x", "y", "z"],
        standardize: false,
        colorField: "group",
      },
      marker: 'PCA(svd_solver="full")',
      filename: "class-skylery-pca-iris-samples.py",
    },
    {
      experiment: "dtw",
      dataset: data.dtwWide,
      config: {
        mode: "wide",
        fieldA: "north",
        fieldB: "south",
        orderField: "day",
        normalize: true,
        window: 2,
      },
      marker: "def run_dtw",
      filename: "class-skylery-dtw-city-temperature.py",
    },
    {
      experiment: "trees",
      dataset: data.trees,
      config: {
        target: "play",
        features: ["weather", "temperature", "windy"],
        maxDepth: 3,
        minLeaf: 2,
        loo: false,
      },
      marker: "def build_tree",
      filename: "class-skylery-trees-weather-lab.py",
    },
    {
      experiment: "cluster",
      dataset: data.cluster,
      config: {
        features: ["income", "spending", "age"],
        standardize: true,
        k: 2,
        minPts: 2,
        method: "average",
        eps: 0.85,
      },
      marker: "def k_medoids",
      filename: "class-skylery-cluster-mall-segments.py",
    },
  ];
}

function decodeSettings(code) {
  const match = code.match(
    /^SETTINGS = json\.loads\(base64\.b64decode\("([A-Za-z0-9+/=]+)"\)\.decode\("utf-8"\)\)$/m,
  );
  assert.ok(match, "脚本中应包含 Base64 编码的 SETTINGS");
  return JSON.parse(Buffer.from(match[1], "base64").toString("utf8"));
}

function decodeCsv(code) {
  const match = code.match(/^CSV_B64 = "([A-Za-z0-9+/=]+)"$/m);
  assert.ok(match, "脚本中应包含 Base64 编码的 CSV_B64");
  return Buffer.from(match[1], "base64").toString("utf8");
}

function findPython() {
  const candidates = [process.env.PYTHON, "python", "python3"].filter(Boolean);
  for (const candidate of candidates) {
    const probe = spawnSync(candidate, ["--version"], { encoding: "utf8" });
    if (!probe.error && probe.status === 0) return candidate;
  }
  return null;
}

function pythonSupportsRuntimeTests(python) {
  if (!python) return false;
  return spawnSync(
    python,
    [
      "-c",
      "import matplotlib, numpy, pandas, scipy, sklearn",
    ],
    { encoding: "utf8", timeout: 30000 },
  ).status === 0;
}

function runGeneratedScript(python, item) {
  return new Promise((resolve, reject) => {
    const outputDir = mkdtempSync(join(tmpdir(), "class-skylery-code-runtime-"));
    const scriptPath = join(outputDir, "generated.py");
    writeFileSync(scriptPath, generatePythonCode(item).code, "utf8");
    const cleanup = () => rmSync(outputDir, { recursive: true, force: true });
    let stdout = "";
    let stderr = "";
    let timedOut = false;
    let settled = false;
    const child = spawn(python, [scriptPath], {
      cwd: outputDir,
      env: process.env,
    });
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill();
    }, 120000);
    const finish = (error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      cleanup();
      if (error) reject(error);
    };
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (chunk) => {
      stdout += chunk;
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk;
    });
    child.on("error", (error) => {
      finish(new Error(`生成的 ${item.experiment} 脚本无法启动：${error.message}`));
    });
    child.on("close", (code, signal) => {
      if (settled) return;
      try {
        assert.equal(
          code,
          0,
          timedOut
            ? `生成的 ${item.experiment} 脚本运行超时`
            : `生成的 ${item.experiment} 脚本运行失败（code=${code}, signal=${signal}）：${stderr || stdout}`,
        );
        const files = readdirSync(outputDir).filter((name) => name !== "generated.py");
        const csvFiles = Object.fromEntries(
          files
            .filter((name) => name.endsWith(".csv"))
            .map((name) => [name, readFileSync(join(outputDir, name), "utf8")]),
        );
        clearTimeout(timer);
        cleanup();
        settled = true;
        resolve({ stdout, stderr, files, csvFiles });
      } catch (error) {
        finish(error);
      }
    });
  });
}

test("toCsv 按 RFC 4180 处理逗号、引号、换行、中文、反斜杠和公式文本", () => {
  const dataset = {
    columns: [
      { name: "姓名", type: "text" },
      { name: "备注", type: "text" },
      { name: "公式", type: "text" },
    ],
    rows: [
      {
        姓名: '张三, "工程师"\n第二行\\路径',
        备注: "含\r\n换行",
        公式: "=SUM(A1:A2)",
      },
    ],
  };

  assert.equal(
    toCsv(dataset),
    '姓名,备注,公式\r\n"张三, ""工程师""\n第二行\\路径","含\r\n换行",=SUM(A1:A2)\r\n',
  );
});

test("五类实验均返回完整元数据，并将当前参数和字段定义写入脚本", () => {
  assert.deepEqual(codeExportMetadata.experiments, [
    "gower",
    "pca",
    "dtw",
    "trees",
    "cluster",
  ]);

  for (const item of experimentCases()) {
    const result = generatePythonCode(item);

    assert.equal(result.experiment, item.experiment);
    assert.equal(result.title, EXPECTED_TITLES[item.experiment]);
    assert.deepEqual(result.dependencies, EXPECTED_DEPENDENCIES[item.experiment]);
    assert.equal(result.filename, item.filename);
    assert.equal(result.dataset.name, item.dataset.name);
    assert.equal(result.dataset.rowCount, item.dataset.rows.length);
    assert.equal(result.dataset.columnCount, item.dataset.columns.length);
    assert.match(result.summary, /\S/);
    assert.match(result.code, new RegExp(item.marker.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    assert.match(result.code, /sys\.stdout\.reconfigure\(encoding="utf-8", errors="replace"\)/);

    const settings = decodeSettings(result.code);
    for (const [key, value] of Object.entries(result.config)) {
      assert.deepEqual(settings[key], value, `${item.experiment} 的 ${key} 应写入 SETTINGS`);
    }
    assert.deepEqual(
      settings.fieldTypes,
      Object.fromEntries(item.dataset.columns.map((column) => [column.name, column.type])),
    );
    assert.equal(decodeCsv(result.code), toCsv(item.dataset));
  }
});

test("返回的依赖数组是副本，避免调用方修改导出元数据", () => {
  const item = experimentCases().find((candidate) => candidate.experiment === "pca");
  const first = generatePythonCode(item);
  first.dependencies.push("mutated");
  const second = generatePythonCode(item);

  assert.deepEqual(second.dependencies, EXPECTED_DEPENDENCIES.pca);
  assert.deepEqual(codeExportMetadata.info.pca.dependencies, EXPECTED_DEPENDENCIES.pca);
});

test("DTW 长表模式写入分组、排序、数值字段和窗口参数", () => {
  const data = datasets();
  const result = generatePythonCode({
    experiment: "dtw",
    dataset: data.dtwLong,
    config: {
      mode: "long",
      seriesField: "city",
      orderField: "day",
      valueField: "temperature",
      normalize: false,
      window: 1,
    },
  });

  assert.deepEqual(result.config, {
    mode: "long",
    seriesField: "city",
    orderField: "day",
    valueField: "temperature",
    normalize: false,
    window: 1,
  });
  assert.deepEqual(decodeSettings(result.code).fieldTypes, {
    city: "categorical",
    day: "numeric",
    temperature: "numeric",
  });
  assert.match(result.code, /series_field = SETTINGS\["seriesField"\]/);
  assert.match(result.code, /value_field = SETTINGS\["valueField"\]/);
});

test("CSV 中的特殊字符和中文只以 Base64 内嵌，不破坏 Python 源码", () => {
  const dataset = {
    name: '混合数据 "A"\n中文',
    columns: [
      { name: "年龄,岁", type: "numeric" },
      { name: '备注"列', type: "categorical" },
    ],
    rows: [
      { "年龄,岁": "1,024", '备注"列': '上海, "研发"\n第二行\\路径' },
      { "年龄,岁": 32, '备注"列': "\\n'); import os; # =cmd" },
    ],
  };
  const result = generatePythonCode({
    experiment: "gower",
    dataset,
    config: {
      features: [
        { name: "年龄,岁", type: "categorical", weight: 1 },
        { name: '备注"列', type: "categorical", weight: 2 },
      ],
      showRaw: true,
    },
  });

  assert.equal(decodeCsv(result.code), toCsv(dataset));
  assert.deepEqual(decodeSettings(result.code), {
    features: [
      { name: "年龄,岁", type: "categorical", weight: 1 },
      { name: '备注"列', type: "categorical", weight: 2 },
    ],
    labelField: "",
    showRaw: true,
    fieldTypes: {
      "年龄,岁": "numeric",
      '备注"列': "categorical",
    },
  });
  assert.doesNotMatch(result.code, /上海, "研发"/);
  assert.doesNotMatch(result.code, /上海, \\"研发\\"/);
  assert.doesNotMatch(result.code, /1,024/);
  assert.doesNotMatch(result.code, /import os/);
  assert.match(result.code, /^CSV_B64 = "[A-Za-z0-9+/=]+"$/m);
  assert.match(result.code, /^SETTINGS = json\.loads\(base64\.b64decode\("[A-Za-z0-9+/=]+"\)/m);
});

test("空数据、损坏数据和未知实验会抛出清晰错误", () => {
  assert.throws(() => toCsv(null), /有效的数据集/);
  assert.throws(
    () => toCsv({ columns: [], rows: [] }),
    /缺少字段定义/,
  );
  assert.throws(
    () => toCsv({ columns: [{ name: "x", type: "numeric" }], rows: [] }),
    /没有可导出的行/,
  );
  assert.throws(
    () => toCsv({
      columns: [{ name: "x" }, { name: "x" }],
      rows: [{ x: 1 }],
    }),
    /重复/,
  );
  assert.throws(
    () => toCsv({
      columns: [{ name: "  " }],
      rows: [{ "": 1 }],
    }),
    /缺少名称/,
  );
  assert.throws(
    () => toCsv({
      columns: [{ name: "x" }],
      rows: [null],
    }),
    /不是可导出的记录/,
  );
  assert.throws(
    () => generatePythonCode({
      experiment: "unknown",
      dataset: datasets().pca,
      config: {},
    }),
    /暂不支持导出/,
  );
});

test("字段缺失、类型错误、重复选择和非法布尔参数均被拒绝", () => {
  const data = datasets();
  const generate = (experiment, config, dataset = data.pca) =>
    generatePythonCode({ experiment, dataset, config });

  assert.throws(() => generate("gower", {}, data.gower), /需要选择参与距离计算的字段/);
  assert.throws(
    () => generate("gower", {
      features: [{ name: "missing", type: "numeric", weight: 1 }],
    }, data.gower),
    /字段无效或不在当前数据集中/,
  );
  assert.throws(
    () => generate("gower", {
      features: [
        { name: "age", type: "numeric", weight: 1 },
        { name: "age", type: "numeric", weight: 2 },
      ],
    }, data.gower),
    /不能有重复字段/,
  );
  assert.throws(
    () => generate("gower", {
      features: [{ name: "city", type: "ordinal", weight: 1 }],
    }, data.gower),
    /类型必须是 numeric、categorical 或 boolean/,
  );
  assert.throws(
    () => generate("gower", {
      features: [{ name: "age", type: "numeric", weight: 1 }],
      labelField: "missing",
    }, data.gower),
    /样本标签字段.*不在当前数据集中/,
  );
  assert.throws(
    () => generate("gower", {
      features: [{ name: "age", type: "numeric", weight: 1 }],
      showRaw: "yes",
    }, data.gower),
    /布尔值/,
  );

  assert.throws(() => generate("pca", { features: ["x"] }), /至少需要 2 个字段/);
  assert.throws(() => generate("pca", { features: ["x", "missing"] }), /不在当前数据集中/);
  assert.throws(
    () => generate("pca", { features: ["x", "group"] }),
    /不是数值字段/,
  );
  assert.throws(
    () => generate("pca", { features: ["x", "y"], standardize: "false" }),
    /标准化开关.*布尔值/,
  );
  assert.throws(
    () => generate("pca", {
      features: ["x", "y"],
      colorField: "missing",
    }),
    /散点颜色字段.*不在当前数据集中/,
  );

  assert.throws(
    () => generate("dtw", { mode: "grid", fieldA: "north", fieldB: "south" }, data.dtwWide),
    /wide.*long/,
  );
  assert.throws(
    () => generate("dtw", {
      mode: "wide",
      fieldA: "north",
      fieldB: "north",
    }, data.dtwWide),
    /不能选择同一个字段/,
  );
  assert.throws(
    () => generate("dtw", {
      mode: "wide",
      fieldA: "north",
      fieldB: "missing",
    }, data.dtwWide),
    /不在当前数据集中/,
  );
  assert.throws(
    () => generate("dtw", {
      mode: "wide",
      fieldA: "north",
      fieldB: "south",
      window: 1.5,
    }, data.dtwWide),
    /必须是整数/,
  );
  assert.throws(
    () => generate("dtw", {
      mode: "long",
      seriesField: "city",
      orderField: "missing",
      valueField: "temperature",
    }, data.dtwLong),
    /顺序字段.*不在当前数据集中/,
  );
  assert.throws(
    () => generate("dtw", {
      mode: "long",
      seriesField: "city",
      orderField: "day",
      valueField: "temperature",
      normalize: "yes",
    }, data.dtwLong),
    /标准化开关.*布尔值/,
  );

  assert.throws(
    () => generate("trees", {
      target: "play",
      features: ["play", "temperature"],
      maxDepth: 3,
      minLeaf: 1,
      loo: true,
    }, data.trees),
    /目标字段不能同时作为决策树训练特征/,
  );
  assert.throws(
    () => generate("trees", {
      target: "play",
      features: ["weather", "missing"],
      maxDepth: 3,
      minLeaf: 1,
      loo: true,
    }, data.trees),
    /不在当前数据集中/,
  );
  assert.throws(
    () => generate("trees", {
      target: "play",
      features: ["weather", "temperature"],
      maxDepth: 0,
      minLeaf: 1,
      loo: true,
    }, data.trees),
    /最大深度.*1 到 12/,
  );
  assert.throws(
    () => generate("trees", {
      target: "play",
      features: ["weather", "temperature"],
      maxDepth: 3,
      minLeaf: 1,
      loo: "true",
    }, data.trees),
    /留一法开关.*布尔值/,
  );

  assert.throws(
    () => generate("cluster", { features: ["name", "income"] }, data.cluster),
    /不是数值字段/,
  );
  assert.throws(
    () => generate("cluster", { features: ["income"], k: 1 }, data.cluster),
    /聚类簇数 K.*2 到 1000000/,
  );
  assert.throws(
    () => generate("cluster", {
      features: ["income"],
      k: 2,
      minPts: 1,
    }, data.cluster),
    /DBSCAN minPts.*2 到 1000000/,
  );
  assert.throws(
    () => generate("cluster", {
      features: ["income"],
      k: 2,
      minPts: 2,
      method: "centroid",
    }, data.cluster),
    /ward、average、complete 或 single/,
  );
  assert.throws(
    () => generate("cluster", {
      features: ["income"],
      k: 2,
      minPts: 2,
      eps: -0.5,
    }, data.cluster),
    /eps 必须是大于 0 的数值/,
  );
});

test("Gower 权重和所有整型/数值参数拒绝非数值类型", () => {
  const data = datasets();
  assert.throws(
    () => generatePythonCode({
      experiment: "gower",
      dataset: data.gower,
      config: {
        features: [{ name: "age", type: "numeric", weight: true }],
      },
    }),
    /必须是数值/,
  );
  assert.throws(
    () => generatePythonCode({
      experiment: "gower",
      dataset: data.gower,
      config: {
        features: [{ name: "age", type: "numeric", weight: 0 }],
      },
    }),
    /大于 0/,
  );
  assert.throws(
    () => generatePythonCode({
      experiment: "dtw",
      dataset: data.dtwWide,
      config: {
        mode: "wide",
        fieldA: "north",
        fieldB: "south",
        orderField: "day",
        normalize: false,
        window: true,
      },
    }),
    /必须是数值/,
  );
  assert.throws(
    () => generatePythonCode({
      experiment: "cluster",
      dataset: data.cluster,
      config: {
        features: ["income", "spending"],
        k: 2,
        minPts: 2,
        eps: true,
      },
    }),
    /eps 必须是数值/,
  );
});

test("五类生成脚本以及 DTW 长表脚本均通过 Python py_compile", () => {
  const python = findPython();
  assert.ok(python, "未找到可用于验证语法和导出的 Python 解释器");
  const outputDir = mkdtempSync(join(tmpdir(), "class-skylery-code-export-"));
  const data = datasets();
  const scripts = experimentCases().map((item) => generatePythonCode(item).code);
  scripts.push(generatePythonCode({
    experiment: "dtw",
    dataset: data.dtwLong,
    config: {
      mode: "long",
      seriesField: "city",
      orderField: "day",
      valueField: "temperature",
      normalize: true,
      window: 1,
    },
  }).code);

  try {
    scripts.forEach((code, index) => {
      const scriptPath = join(outputDir, `generated-${index + 1}.py`);
      writeFileSync(scriptPath, code, "utf8");
      const compiled = spawnSync(python, ["-m", "py_compile", scriptPath], {
        encoding: "utf8",
      });
      assert.equal(
        compiled.status,
        0,
        `第 ${index + 1} 个生成脚本语法校验失败：${compiled.stderr || compiled.stdout}`,
      );
    });
  } finally {
    rmSync(outputDir, { recursive: true, force: true });
  }
});

test("五类代表性导出脚本能在本地 Python 环境完整运行并生成图表和结果", {
  skip: pythonSupportsRuntimeTests(findPython())
    ? false
    : "本地 Python 未安装 numpy、pandas、scipy、scikit-learn 或 matplotlib",
}, async () => {
  const python = findPython();
  assert.ok(python, "未找到可用于实际运行导出脚本的 Python 解释器");
  const expectedOutputs = {
    gower: ["gower_distance_heatmap.png"],
    pca: ["pca_projection.png", "pca_scores.csv"],
    dtw: ["dtw_alignment.png"],
    trees: ["decision_tree_comparison.png"],
    cluster: [
      "cluster_assignments.csv",
      "cluster_comparison.png",
      "hierarchical_dendrogram.png",
    ],
  };

  await Promise.all(experimentCases().map(async (item) => {
    const result = await runGeneratedScript(python, item);
    for (const name of expectedOutputs[item.experiment]) {
      assert.ok(
        result.files.includes(name),
        `${item.experiment} 脚本缺少输出文件 ${name}，实际输出：${result.files.join(", ")}`,
      );
    }
    assert.match(result.stdout, /图表已保存：|已保存：/);
  }));
});

test("导出脚本回归：单行 Gower、PCA 两样本、固定 K 层次切树、DBSCAN 噪声轮廓与自动 eps", {
  skip: pythonSupportsRuntimeTests(findPython())
    ? false
    : "本地 Python 未安装 numpy、pandas、scipy、scikit-learn 或 matplotlib",
}, async () => {
  const python = findPython();
  assert.ok(python, "未找到可用于实际运行回归脚本的 Python 解释器");

  const singleGowerPromise = runGeneratedScript(python, {
      experiment: "gower",
      dataset: {
        name: "Single Row",
        columns: [
          { name: "id", type: "text" },
          { name: "age", type: "numeric" },
          { name: "city", type: "categorical" },
        ],
        rows: [{ id: "唯一", age: 18, city: "上海" }],
      },
      config: {
        features: [
          { name: "age", type: "numeric", weight: 1 },
          { name: "city", type: "categorical", weight: 1 },
        ],
        labelField: "id",
        showRaw: true,
      },
    });

  const twoSamplePcaPromise = runGeneratedScript(python, {
      experiment: "pca",
      dataset: {
        name: "Two Rows",
        columns: [
          { name: "x", type: "numeric" },
          { name: "y", type: "numeric" },
        ],
        rows: [{ x: 0, y: 0 }, { x: 2, y: 4 }],
      },
      config: {
        features: ["x", "y"],
        standardize: false,
        colorField: "",
      },
    });

  const clusterEdgePromise = runGeneratedScript(python, {
      experiment: "cluster",
      dataset: {
        name: "Cluster Edge Cases",
        columns: [
          { name: "x", type: "numeric" },
          { name: "y", type: "numeric" },
        ],
        rows: [
          { x: 0, y: 0 },
          { x: 0.1, y: 0 },
          { x: 0.2, y: 0 },
          { x: 10, y: 10 },
          { x: 10.1, y: 10 },
          { x: 10.2, y: 10 },
          { x: 1, y: 0 },
        ],
      },
      config: {
        features: ["x", "y"],
        standardize: false,
        k: 4,
        minPts: 3,
        method: "single",
        eps: 0.5,
      },
    });

  const autoEpsPromise = runGeneratedScript(python, {
      experiment: "cluster",
      dataset: {
        name: "Tiny Distances",
        columns: [
          { name: "x", type: "numeric" },
          { name: "y", type: "numeric" },
        ],
        rows: [
          { x: 0, y: 0 },
          { x: 0.0001, y: 0 },
          { x: 0.0002, y: 0 },
          { x: 0.001, y: 0 },
          { x: 0.0011, y: 0 },
          { x: 0.0012, y: 0 },
        ],
      },
      config: {
        features: ["x", "y"],
        standardize: false,
        k: 2,
        minPts: 3,
        method: "average",
        eps: null,
      },
    });

  const [singleGower, twoSamplePca, clusterEdge, autoEps] = await Promise.all([
    singleGowerPromise,
    twoSamplePcaPromise,
    clusterEdgePromise,
    autoEpsPromise,
  ]);
  assert.match(singleGower.stdout, /仅有 1 个样本/);
  assert.ok(singleGower.files.includes("gower_distance_heatmap.png"));
  assert.match(twoSamplePca.stdout, /有效样本：2 \/ 2/);
  assert.equal(twoSamplePca.csvFiles["pca_scores.csv"].trim().split(/\r?\n/).length, 3);
  assert.match(clusterEdge.stdout, /层次聚类: 4 个非噪声簇/);
  const silhouetteMatch = clusterEdge.stdout.match(
    /DBSCAN: 2 个非噪声簇；噪声 1 个；平均轮廓 ([0-9.]+)/,
  );
  assert.ok(silhouetteMatch, "未在输出中找到 DBSCAN 的噪声计数与轮廓系数");
  assert.ok(
    Number(silhouetteMatch[1]) > 0.98,
    `DBSCAN 轮廓系数不应把噪声 -1 当作簇：${silhouetteMatch[1]}`,
  );
  assert.match(autoEps.stdout, /DBSCAN eps=0\.010000，minPts=3，eps 来源：自动建议/);
});
