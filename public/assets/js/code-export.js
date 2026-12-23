const EXPERIMENT_INFO = {
  gower: {
    title: "Gower 混合属性距离",
    dependencies: ["numpy", "matplotlib"],
  },
  pca: {
    title: "PCA 主成分分析",
    dependencies: ["pandas", "numpy", "scikit-learn", "matplotlib"],
  },
  dtw: {
    title: "DTW 动态时间规整",
    dependencies: ["numpy", "matplotlib"],
  },
  trees: {
    title: "ID3 / C4.5 / CART 决策树对比",
    dependencies: ["numpy", "matplotlib"],
  },
  cluster: {
    title: "K-medoids / 层次聚类 / DBSCAN",
    dependencies: ["pandas", "numpy", "scipy", "scikit-learn", "matplotlib"],
  },
};

const COLUMN_TYPES = new Set(["numeric", "categorical", "boolean", "text"]);
const GOWER_TYPES = new Set(["numeric", "categorical", "boolean"]);
const CLUSTER_METHODS = new Set(["ward", "average", "complete", "single"]);

function scalarText(value) {
  if (typeof value === "string") return value;
  if (typeof value === "boolean") return value ? "true" : "false";
  if (value == null) return "";
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "";
  if (typeof value === "bigint") return String(value);
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? "" : value.toISOString();
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

function normalizeDataset(dataset, options = {}) {
  if (!dataset || typeof dataset !== "object") {
    throw new Error("导出代码需要有效的数据集。");
  }
  if (!Array.isArray(dataset.columns) || dataset.columns.length === 0) {
    throw new Error("数据集缺少字段定义，无法导出代码。");
  }
  if (!Array.isArray(dataset.rows) || dataset.rows.length === 0) {
    throw new Error("数据集没有可导出的行，请先载入或上传数据。");
  }
  const names = new Set();
  const columns = dataset.columns.map((column, index) => {
    const normalized = typeof column === "string"
      ? { name: column.trim(), type: "categorical" }
      : { ...column, name: String(column?.name ?? "").trim() };
    if (!normalized.name) {
      throw new Error(`第 ${index + 1} 个字段缺少名称，无法导出代码。`);
    }
    if (names.has(normalized.name)) {
      throw new Error(`字段「${normalized.name}」重复，请先修正表头。`);
    }
    names.add(normalized.name);
    const type = String(normalized.type ?? "").toLowerCase();
    normalized.type = COLUMN_TYPES.has(type)
      ? type
      : (normalized.type == null ? "categorical" : "text");
    return normalized;
  });
  if (!options.allowUnknownColumns) {
    dataset.rows.forEach((row, index) => {
      if (!row || typeof row !== "object" || Array.isArray(row)) {
        throw new Error(`第 ${index + 1} 行不是可导出的记录。`);
      }
    });
  }
  return {
    name: String(dataset.name ?? "dataset").trim() || "dataset",
    columns,
    rows: dataset.rows,
  };
}

/**
 * Serialize a class-skylery dataset as RFC 4180-style UTF-8 CSV.
 */
export function toCsv(dataset) {
  const normalized = normalizeDataset(dataset);
  const header = normalized.columns.map((column) => csvCell(column.name)).join(",");
  const lines = normalized.rows.map((row) =>
    normalized.columns.map((column) => csvCell(scalarText(row[column.name]))).join(",")
  );
  return `${[header, ...lines].join("\r\n")}\r\n`;
}

function csvCell(value) {
  const text = String(value ?? "");
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

function asBoolean(value, fallback, label) {
  if (value === undefined) return fallback;
  if (typeof value !== "boolean") throw new Error(`${label} 必须是布尔值。`);
  return value;
}

function numericSetting(value, label) {
  if (typeof value === "boolean" || typeof value === "object" || typeof value === "symbol") {
    throw new Error(`${label} 必须是数值。`);
  }
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) throw new Error(`${label} 必须是数值。`);
  return parsed;
}

function asInteger(value, fallback, label, { min = -Infinity, max = Infinity } = {}) {
  if (value === undefined || value === null ||
      (typeof value === "string" && value.trim() === "")) return fallback;
  const parsed = numericSetting(value, label);
  if (!Number.isInteger(parsed)) throw new Error(`${label} 必须是整数。`);
  if (parsed < min || parsed > max) {
    throw new Error(`${label} 必须在 ${min} 到 ${max} 之间。`);
  }
  return parsed;
}

function asPositiveNumber(value, fallback, label) {
  if (value === undefined || value === null ||
      (typeof value === "string" && value.trim() === "")) return fallback;
  const parsed = numericSetting(value, label);
  if (parsed <= 0) {
    throw new Error(`${label} 必须是大于 0 的数值。`);
  }
  return parsed;
}

function columnMap(dataset) {
  return new Map(dataset.columns.map((column) => [column.name, column]));
}

function assertField(dataset, name, label) {
  if (typeof name !== "string" || !name) throw new Error(`请选择${label}。`);
  if (!columnMap(dataset).has(name)) {
    throw new Error(`${label}「${name}」不在当前数据集中。`);
  }
  return name;
}

function normalizeFieldNames(value, label, options = {}) {
  if (!Array.isArray(value)) throw new Error(`${label}必须是字段数组。`);
  const names = value.map((item) => {
    if (typeof item === "string") return item.trim();
    if (item && typeof item === "object") return String(item.name ?? "").trim();
    return "";
  });
  const unique = [...new Set(names.filter(Boolean))];
  if (unique.length !== names.length) {
    throw new Error(`${label}中存在空字段或重复字段。`);
  }
  const minimum = options.minimum ?? 1;
  if (unique.length < minimum) throw new Error(`${label}至少需要 ${minimum} 个字段。`);
  return unique;
}

function assertNumericFields(dataset, names, label) {
  const map = columnMap(dataset);
  names.forEach((name) => {
    const column = map.get(name);
    if (!column) throw new Error(`${label}「${name}」不在当前数据集中。`);
    if (column.type && column.type !== "numeric") {
      throw new Error(`${label}「${name}」不是数值字段。`);
    }
  });
}

function normalizedConfig(experiment, dataset, raw) {
  const config = raw && typeof raw === "object" ? raw : {};
  if (!EXPERIMENT_INFO[experiment]) throw new Error(`暂不支持导出「${experiment}」实验代码。`);

  if (experiment === "gower") {
    if (!Array.isArray(config.features)) throw new Error("Gower 需要选择参与距离计算的字段。");
    const map = columnMap(dataset);
    const features = config.features.map((item, index) => {
      const name = typeof item === "string" ? item.trim() : String(item?.name ?? "").trim();
      if (!name || !map.has(name)) {
        throw new Error(`Gower 第 ${index + 1} 个字段无效或不在当前数据集中。`);
      }
      const defaultValue = map.get(name).type === "text" ? "categorical" : map.get(name).type;
      const rawType = typeof item === "object" && item?.type ? String(item.type).toLowerCase() : defaultValue;
      const type = rawType === "text" ? "categorical" : rawType;
      if (!GOWER_TYPES.has(type)) {
        throw new Error(`Gower 字段「${name}」的类型必须是 numeric、categorical 或 boolean。`);
      }
      return {
        name,
        type,
        weight: asPositiveNumber(item && typeof item === "object" ? item.weight : undefined, 1, `字段「${name}」的权重`),
      };
    });
    if (features.length < 1) throw new Error("Gower 至少需要选择一个参与距离计算的字段。");
    const names = features.map((item) => item.name);
    if (new Set(names).size !== names.length) throw new Error("Gower 字段列表中不能有重复字段。");
    const labelField = config.labelField
      ? assertField(dataset, config.labelField, "Gower 样本标签字段")
      : "";
    return {
      features,
      labelField,
      showRaw: asBoolean(config.showRaw, false, "Gower 局部贡献开关"),
    };
  }

  if (experiment === "pca") {
    const features = normalizeFieldNames(config.features, "PCA 输入特征", { minimum: 2 });
    assertNumericFields(dataset, features, "PCA 输入特征");
    const colorField = config.colorField
      ? assertField(dataset, config.colorField, "PCA 散点颜色字段")
      : "";
    return {
      features,
      standardize: asBoolean(config.standardize, true, "PCA 标准化开关"),
      colorField,
    };
  }

  if (experiment === "dtw") {
    const mode = String(config.mode ?? "");
    if (!["wide", "long"].includes(mode)) {
      throw new Error("DTW 数据结构必须选择 wide（宽表）或 long（长表）。");
    }
    const normalize = asBoolean(config.normalize, false, "DTW 标准化开关");
    const window = asInteger(config.window, 0, "DTW 窗口", { min: 0, max: 1000000 });
    const orderField = config.orderField
      ? assertField(dataset, config.orderField, "DTW 顺序字段")
      : "";
    if (mode === "wide") {
      const fieldA = assertField(dataset, config.fieldA, "DTW 序列 A 字段");
      const fieldB = assertField(dataset, config.fieldB, "DTW 序列 B 字段");
      if (fieldA === fieldB) throw new Error("DTW 序列 A 与序列 B 不能选择同一个字段。");
      assertNumericFields(dataset, [fieldA, fieldB], "DTW 序列字段");
      return { mode, fieldA, fieldB, orderField, normalize, window };
    }
    const seriesField = assertField(dataset, config.seriesField, "DTW 序列名称字段");
    const valueField = assertField(dataset, config.valueField, "DTW 数值字段");
    if (seriesField === valueField) {
      throw new Error("DTW 序列名称字段与数值字段不能相同。");
    }
    assertNumericFields(dataset, [valueField], "DTW 数值字段");
    return { mode, seriesField, orderField, valueField, normalize, window };
  }

  if (experiment === "trees") {
    const target = assertField(dataset, config.target, "决策树分类目标");
    const features = normalizeFieldNames(config.features, "决策树训练特征", { minimum: 1 });
    features.forEach((name) => assertField(dataset, name, "决策树训练特征"));
    if (features.includes(target)) throw new Error("目标字段不能同时作为决策树训练特征。");
    return {
      target,
      features,
      maxDepth: asInteger(config.maxDepth, 5, "决策树最大深度", { min: 1, max: 12 }),
      minLeaf: asInteger(config.minLeaf, 1, "决策树最少叶节点样本", { min: 1, max: 1000000 }),
      loo: asBoolean(config.loo, true, "决策树留一法开关"),
    };
  }

  const features = normalizeFieldNames(config.features, "聚类特征", { minimum: 1 });
  assertNumericFields(dataset, features, "聚类特征");
  const method = String(config.method ?? "ward").toLowerCase();
  if (!CLUSTER_METHODS.has(method)) {
    throw new Error("层次聚类方法必须是 ward、average、complete 或 single。");
  }
  let eps = null;
  if (config.eps !== undefined && config.eps !== null && String(config.eps).trim() !== "") {
    eps = asPositiveNumber(config.eps, null, "DBSCAN 的 eps");
  }
  return {
    features,
    standardize: asBoolean(config.standardize, true, "聚类标准化开关"),
    k: asInteger(config.k, 3, "聚类簇数 K", { min: 2, max: 1000000 }),
    minPts: asInteger(config.minPts, 4, "DBSCAN minPts", { min: 2, max: 1000000 }),
    method,
    eps,
  };
}

function safeComment(value) {
  return String(value ?? "")
    .replace(/[\r\n\t]+/g, " ")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .slice(0, 180);
}

function configurationSummary(experiment, config) {
  if (experiment === "gower") {
    const fields = config.features.map((item) => `${item.name}(${item.type}×${item.weight})`).join("、");
    return `字段 ${fields}；标签字段 ${config.labelField || "行号"}；${config.showRaw ? "输出" : "不输出"}最相似样本对的局部贡献。`;
  }
  if (experiment === "pca") {
    return `输入特征 ${config.features.join("、")}；${config.standardize ? "执行" : "不执行"} Z-score 标准化；颜色字段 ${config.colorField || "无"}。`;
  }
  if (experiment === "dtw") {
    const fields = config.mode === "wide"
      ? `${config.fieldA} ↔ ${config.fieldB}`
      : `按 ${config.seriesField} 分组，数值列 ${config.valueField}`;
    return `${config.mode === "wide" ? "宽表" : "长表"}；${fields}；顺序字段 ${config.orderField || "原始行序"}；${config.normalize ? "执行" : "不执行"} Z-score；窗口 ${config.window || "不限"}。`;
  }
  if (experiment === "trees") {
    return `目标 ${config.target}；特征 ${config.features.join("、")}；最大深度 ${config.maxDepth}；最少叶节点 ${config.minLeaf}；${config.loo ? "启用" : "不启用"}留一法。`;
  }
  return `特征 ${config.features.join("、")}；${config.standardize ? "执行" : "不执行"} Z-score；K=${config.k}；层次连接 ${config.method}；DBSCAN eps=${config.eps ?? "自动建议"}、minPts=${config.minPts}。`;
}

function sanitizeStem(value) {
  return String(value ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase()
    .slice(0, 36) || "dataset";
}

function utf8ToBase64(text) {
  const bytes = new TextEncoder().encode(String(text));
  if (globalThis.Buffer) return globalThis.Buffer.from(bytes).toString("base64");
  let binary = "";
  const chunk = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunk) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunk));
  }
  if (typeof globalThis.btoa !== "function") throw new Error("当前环境不支持 Base64 编码。");
  return globalThis.btoa(binary);
}

function pythonLiteral(value) {
  return JSON.stringify(value);
}

function scriptHeader({ experiment, dataset, config, summary, body }) {
  const info = EXPERIMENT_INFO[experiment];
  const csvBase64 = utf8ToBase64(toCsv(dataset));
  const settings = {
    ...config,
    fieldTypes: Object.fromEntries(dataset.columns.map((column) => [column.name, column.type])),
  };
  const settingsBase64 = utf8ToBase64(JSON.stringify(settings));
  const dependencyNote = info.dependencies.length
    ? `pip install ${info.dependencies.join(" ")}`
    : "仅使用 Python 标准库";
  return `#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
${info.title} · class.skylery.cn 实验代码导出

本脚本由用户在浏览器中主动导出，数据以内嵌 Base64 CSV 保存，脚本运行时不联网。
建议环境：Python 3.9+
依赖安装：${dependencyNote}
输出位置：脚本所在目录
"""

# 数据：${safeComment(dataset.name)}（${dataset.rows.length} 行 × ${dataset.columns.length} 列）
# 当前参数：${safeComment(summary)}
# 隐私提示：请妥善保管包含真实数据的内嵌 CSV，不要把含敏感数据的脚本提交到公开仓库。

from __future__ import annotations

import base64
import csv
import io
import json
import math
import sys
from pathlib import Path

import numpy as np
import matplotlib

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

matplotlib.use("Agg")
import matplotlib.pyplot as plt

OUTPUT_DIR = Path(__file__).resolve().parent
CSV_B64 = ${pythonLiteral(csvBase64)}
SETTINGS = json.loads(base64.b64decode(${pythonLiteral(settingsBase64)}).decode("utf-8"))


def read_csv_text() -> str:
    return base64.b64decode(CSV_B64).decode("utf-8-sig")


def configure_matplotlib() -> None:
    candidates = ["Microsoft YaHei", "SimHei", "Noto Sans CJK SC", "Arial Unicode MS", "DejaVu Sans"]
    plt.rcParams["font.sans-serif"] = candidates
    plt.rcParams["axes.unicode_minus"] = False


configure_matplotlib()
${body(settings)}
`;
}

function gowerBody(config) {
  return `

# ---------------------------------------------------------------------------
# Gower 混合属性距离（与网站教学实现保持同一计算口径）
# 数值属性按全表极差归一化；类别/布尔比较是否相同；缺失值按样本对跳过并
# 重新归一化权重。
# ---------------------------------------------------------------------------
def parse_number(value):
    if value is None or str(value).strip() == "":
        return None
    try:
        parsed = float(value)
    except (TypeError, ValueError):
        return None
    return parsed if math.isfinite(parsed) else None


def categorical_value(value):
    if value is None:
        return None
    text = str(value).strip()
    return text if text != "" else None


def boolean_value(value):
    text = categorical_value(value)
    if text is None:
        return None
    normalized = text.lower()
    if normalized in {"true", "1", "yes", "y", "是", "有"}:
        return True
    if normalized in {"false", "0", "no", "n", "否", "无"}:
        return False
    return None


def gower_analysis(rows, features, label_field=""):
    n = len(rows)
    ranges = {}
    for feature in features:
        if feature["type"] != "numeric":
            continue
        values = [parse_number(row.get(feature["name"])) for row in rows]
        present = [value for value in values if value is not None]
        minimum = min(present) if present else None
        maximum = max(present) if present else None
        ranges[feature["name"]] = None if minimum is None else maximum - minimum

    def pair_detail(left, right, feature):
        name = feature["name"]
        if feature["type"] == "numeric":
            value_left = parse_number(left.get(name))
            value_right = parse_number(right.get(name))
            if value_left is None or value_right is None:
                return None
            span = ranges.get(name)
            difference = abs(value_left - value_right) / span if span and span > 1e-12 else 0.0
            return {"participated": True, "difference": difference, "value_a": value_left, "value_b": value_right}
        if feature["type"] == "boolean":
            value_left = boolean_value(left.get(name))
            value_right = boolean_value(right.get(name))
            if value_left is None or value_right is None:
                return None
            difference = 0.0 if value_left == value_right else 1.0
            return {"participated": True, "difference": difference, "value_a": value_left, "value_b": value_right}
        value_left = categorical_value(left.get(name))
        value_right = categorical_value(right.get(name))
        if value_left is None or value_right is None:
            return None
        difference = 0.0 if value_left == value_right else 1.0
        return {"participated": True, "difference": difference, "value_a": value_left, "value_b": value_right}

    def distance(left, right):
        weighted = 0.0
        denominator = 0.0
        for feature in features:
            detail = pair_detail(left, right, feature)
            if detail is None:
                continue
            weight = float(feature.get("weight", 1.0))
            weighted += weight * detail["difference"]
            denominator += weight
        return weighted / denominator if denominator > 0 else 0.0

    matrix = np.zeros((n, n), dtype=float)
    for row in range(n):
        for column in range(row + 1, n):
            value = distance(rows[row], rows[column])
            matrix[row, column] = value
            matrix[column, row] = value
    return matrix


rows = list(csv.DictReader(io.StringIO(read_csv_text())))
if not rows:
    raise ValueError("内嵌数据为空。")
features = SETTINGS["features"]
matrix = gower_analysis(rows, features, SETTINGS.get("labelField", ""))


def gower_row_label(row, index):
    requested = SETTINGS.get("labelField", "")
    if requested:
        value = categorical_value(row.get(requested))
        if value is not None:
            return value
    for candidate in ("id", "sample", "编号", "名称", "name"):
        value = categorical_value(row.get(candidate))
        if value is not None:
            return value
    return f"样本 {index + 1}"


labels = [gower_row_label(row, index) for index, row in enumerate(rows)]

print("Gower 距离矩阵：")
print(np.round(matrix, 4))
if len(rows) < 2:
    print("仅有 1 个样本，无法比较样本对；已跳过最近/最远样本对与局部贡献。")
else:
    pairs = [
        (matrix[left, right], left, right)
        for left in range(len(rows))
        for right in range(left + 1, len(rows))
    ]
    closest = min(pairs, key=lambda item: item[0])
    farthest = max(pairs, key=lambda item: item[0])
    print(f"最相似样本对：{labels[closest[1]]} ↔ {labels[closest[2]]}，距离 {closest[0]:.6f}")
    print(f"差异最大样本对：{labels[farthest[1]]} ↔ {labels[farthest[2]]}，距离 {farthest[0]:.6f}")
    print(f"所有样本对距离范围：{min(item[0] for item in pairs):.6f} — {max(item[0] for item in pairs):.6f}")

    if SETTINGS.get("showRaw"):
        print("\\n最相似样本对的逐字段贡献：")
        left_row, right_row = rows[closest[1]], rows[closest[2]]
        denominator = 0.0
        details = []
        for feature in features:
            name = feature["name"]
            if feature["type"] == "numeric":
                value_left = parse_number(left_row.get(name))
                value_right = parse_number(right_row.get(name))
            elif feature["type"] == "boolean":
                value_left = boolean_value(left_row.get(name))
                value_right = boolean_value(right_row.get(name))
            else:
                value_left = categorical_value(left_row.get(name))
                value_right = categorical_value(right_row.get(name))
            if value_left is None or value_right is None:
                details.append((name, None, "缺失，不参与"))
                continue
            if feature["type"] == "numeric":
                present = [parse_number(row.get(name)) for row in rows]
                present = [value for value in present if value is not None]
                span = max(present) - min(present) if present else 0.0
                difference = abs(value_left - value_right) / span if span > 1e-12 else 0.0
            else:
                difference = 0.0 if value_left == value_right else 1.0
            weight = float(feature.get("weight", 1.0))
            denominator += weight
            details.append((name, weight * difference, f"{value_left} / {value_right}, 归一化差 {difference:.4f}"))
        for name, contribution, text in details:
            normalized = contribution / denominator if contribution is not None and denominator else 0.0
            print(f"  - {name}: {normalized:.4f}（{text}）")

figure, axis = plt.subplots(figsize=(8, 6))
image = axis.imshow(matrix, cmap="YlGnBu", vmin=0, vmax=max(1e-9, float(matrix.max())))
figure.colorbar(image, ax=axis, fraction=0.046, pad=0.04, label="Gower 距离")
if len(rows) <= 18:
    ticks = np.arange(len(rows))
    axis.set_xticks(ticks, labels, rotation=45, ha="right")
    axis.set_yticks(ticks, labels)
axis.set_title("Gower 相异度矩阵")
figure.tight_layout()
output_path = OUTPUT_DIR / "gower_distance_heatmap.png"
figure.savefig(output_path, dpi=160, bbox_inches="tight")
plt.close(figure)
print(f"\\n图表已保存：{output_path}")
`;
}

function pcaBody(config) {
  return `

# ---------------------------------------------------------------------------
# PCA 主成分分析
# 使用 scikit-learn PCA(svd_solver="full")。特征向量方向可能整体变号，
# 这不影响方差解释率、样本间距离或主成分含义。
# ---------------------------------------------------------------------------
import pandas as pd
from sklearn.decomposition import PCA
from sklearn.preprocessing import StandardScaler

frame = pd.read_csv(io.StringIO(read_csv_text()))
features = SETTINGS["features"]
if any(name not in frame.columns for name in features):
    raise ValueError("所选 PCA 特征不在内嵌 CSV 中。")

work = frame.copy()
for name in features:
    work[name] = pd.to_numeric(work[name], errors="coerce")
retained_mask = work[features].notna().all(axis=1)
work = work.loc[retained_mask].reset_index(drop=True)
if len(work) < 2:
    raise ValueError("删除缺失行后不足 2 个样本，无法计算 PCA。")

raw = work[features].to_numpy(dtype=float)
if SETTINGS.get("standardize", True):
    scaler = StandardScaler()
    prepared = scaler.fit_transform(raw)
else:
    scaler = None
    prepared = raw

pca = PCA(svd_solver="full")
scores = pca.fit_transform(prepared)
explained = pca.explained_variance_ratio_
cumulative = np.cumsum(explained)
loadings = pca.components_.T * np.sqrt(pca.explained_variance_)

print(f"有效样本：{len(work)} / {len(frame)}，剔除缺失行：{len(frame) - len(work)}")
print(f"输入特征：{len(features)}；输出主成分：{len(explained)}")
print("方差解释率：", np.round(explained, 6))
print("累计解释率：", np.round(cumulative, 6))
for component in range(min(2, len(explained))):
    ranking = np.argsort(np.abs(loadings[:, component]))[::-1]
    top = ", ".join(f"{features[index]}={loadings[index, component]:.4f}" for index in ranking[: min(5, len(features))])
    print(f"PC{component + 1} 主要载荷：{top}")

score_table = pd.DataFrame(
    scores,
    columns=[f"PC{index + 1}" for index in range(scores.shape[1])],
)
color_field = SETTINGS.get("colorField", "")
if color_field and color_field in work.columns:
    score_table[color_field] = work[color_field].astype(str).to_numpy()
score_path = OUTPUT_DIR / "pca_scores.csv"
score_table.to_csv(score_path, index=False, encoding="utf-8-sig")

figure, axes = plt.subplots(1, 2, figsize=(12, 4.8))
component_labels = [f"PC{index + 1}" for index in range(len(explained))]
axes[0].bar(component_labels, explained, color="#4f6ef7")
axes[0].plot(component_labels, cumulative, color="#12a594", marker="o", linewidth=2)
axes[0].axhline(0.8, color="#f9735b", linestyle="--", linewidth=1, label="80%")
axes[0].set_ylim(0, 1.05)
axes[0].set_ylabel("解释率")
axes[0].set_title("碎石图与累计方差解释率")
axes[0].legend()

if scores.shape[1] >= 2:
    if color_field and color_field in work.columns:
        codes, uniques = pd.factorize(work[color_field].astype(str), sort=True)
        scatter = axes[1].scatter(scores[:, 0], scores[:, 1], c=codes, cmap="tab10", alpha=0.82)
        if len(uniques) <= 12:
            handles = [
                plt.Line2D([], [], marker="o", linestyle="", label=str(label), color=plt.get_cmap("tab10")(index % 10))
                for index, label in enumerate(uniques)
            ]
            axes[1].legend(handles=handles, title=color_field, fontsize=8, title_fontsize=9)
    else:
        axes[1].scatter(scores[:, 0], scores[:, 1], color="#4f6ef7", alpha=0.82)
    axes[1].set_xlabel(f"PC1 ({explained[0] * 100:.1f}%)")
    axes[1].set_ylabel(f"PC2 ({explained[1] * 100:.1f}%)")
    axes[1].set_title("样本在主成分平面上的投影")
else:
    axes[1].scatter(scores[:, 0], np.zeros(len(scores)), color="#4f6ef7", alpha=0.82)
    axes[1].set_xlabel(f"PC1 ({explained[0] * 100:.1f}%)")
    axes[1].set_title("一维主成分得分")

figure.tight_layout()
plot_path = OUTPUT_DIR / "pca_projection.png"
figure.savefig(plot_path, dpi=160, bbox_inches="tight")
plt.close(figure)
print(f"\\n得分已保存：{score_path}")
print(f"图表已保存：{plot_path}")
`;
}

function dtwBody(config) {
  return `

# ---------------------------------------------------------------------------
# DTW 动态时间规整
# 局部代价 |a_i - b_j|；路径可来自左上/上/左，平局优先级与网站一致：
# 对角 > 上 > 左。window=0 表示不限制；正值按 Sakoe-Chiba 窗口执行，
# 且窗口至少覆盖 n、m 的长度差。
# ---------------------------------------------------------------------------
def parse_number(value):
    if value is None or str(value).strip() == "":
        return None
    try:
        parsed = float(value)
    except (TypeError, ValueError):
        return None
    return parsed if math.isfinite(parsed) else None


def order_key(item):
    original_index, row = item
    field = SETTINGS.get("orderField", "")
    if not field:
        return (1, 0.0, "", original_index)
    raw = row.get(field)
    number = parse_number(raw)
    if number is not None:
        return (0, number, "", original_index)
    return (1, 0.0, "" if raw is None else str(raw).strip(), original_index)


def ordered_rows(rows):
    return [row for _, row in sorted(enumerate(rows), key=order_key)]


def extract_series(rows):
    if SETTINGS["mode"] == "wide":
        field_a = SETTINGS["fieldA"]
        field_b = SETTINGS["fieldB"]
        source = ordered_rows(rows)
        series_a, series_b = [], []
        for row in source:
            value_a = parse_number(row.get(field_a))
            value_b = parse_number(row.get(field_b))
            if value_a is not None and value_b is not None:
                series_a.append(value_a)
                series_b.append(value_b)
        if len(series_a) < 2:
            raise ValueError("两个字段中至少需要两行成对的数值观测。")
        return [{"name": field_a, "values": series_a}, {"name": field_b, "values": series_b}]

    series_field = SETTINGS["seriesField"]
    value_field = SETTINGS["valueField"]
    grouped = {}
    for row in rows:
        name = "" if row.get(series_field) is None else str(row.get(series_field)).strip()
        value = parse_number(row.get(value_field))
        if name and value is not None:
            grouped.setdefault(name, []).append(row)
    series = []
    for name, group_rows in grouped.items():
        values = [parse_number(row.get(value_field)) for row in ordered_rows(group_rows)]
        values = [value for value in values if value is not None]
        if len(values) >= 2:
            series.append({"name": name, "values": values})
    if len(series) < 2:
        raise ValueError("长表至少需要包含两条、每条至少两个观测的序列。")
    return series


def zscore(values):
    array = np.asarray(values, dtype=float)
    std = float(array.std(ddof=0))
    return (array - float(array.mean())) / std if std > 1e-12 else np.zeros_like(array)


def run_dtw(series_a, series_b, window_setting):
    a = np.asarray(series_a, dtype=float)
    b = np.asarray(series_b, dtype=float)
    n, m = len(a), len(b)
    requested = int(max(0, window_setting))
    window = math.inf if requested == 0 else max(requested, abs(n - m))
    matrix = np.full((n, m), math.inf, dtype=float)
    previous = [[None] * m for _ in range(n)]
    for row in range(n):
        for column in range(m):
            if abs(row - column) > window:
                continue
            cost = abs(float(a[row]) - float(b[column]))
            if row == 0 and column == 0:
                matrix[row, column] = cost
                continue
            candidates = [
                ("diagonal", matrix[row - 1, column - 1] if row > 0 and column > 0 else math.inf),
                ("up", matrix[row - 1, column] if row > 0 else math.inf),
                ("left", matrix[row, column - 1] if column > 0 else math.inf),
            ]
            direction, best = candidates[0]
            for candidate_direction, candidate_value in candidates[1:]:
                if candidate_value < best:
                    direction, best = candidate_direction, candidate_value
            if math.isfinite(best):
                matrix[row, column] = cost + best
                previous[row][column] = direction
    if not math.isfinite(matrix[n - 1, m - 1]):
        raise ValueError("当前窗口下不存在有效 DTW 路径。")
    path = []
    row, column = n - 1, m - 1
    while True:
        path.append((row, column, abs(float(a[row]) - float(b[column])), float(matrix[row, column])))
        if row == 0 and column == 0:
            break
        direction = previous[row][column]
        if direction == "diagonal":
            row -= 1
            column -= 1
        elif direction == "up":
            row -= 1
        elif direction == "left":
            column -= 1
        else:
            raise RuntimeError("回溯路径时遇到无效方向。")
    path.reverse()
    return a, b, matrix, path, float(matrix[n - 1, m - 1]), window


rows = list(csv.DictReader(io.StringIO(read_csv_text())))
all_series = extract_series(rows)
if max(len(item["values"]) for item in all_series) > 800:
    raise ValueError("单条序列超过 800 点，请先抽样或分段。")
if SETTINGS.get("normalize"):
    all_series = [{"name": item["name"], "values": zscore(item["values"])} for item in all_series]
a, b, matrix, path, distance, effective_window = run_dtw(
    all_series[0]["values"],
    all_series[1]["values"],
    SETTINGS.get("window", 0),
)
name_a, name_b = all_series[0]["name"], all_series[1]["name"]

print(f"序列 A：{name_a}（{len(a)} 点）；序列 B：{name_b}（{len(b)} 点）")
print(f"标准化：{'是' if SETTINGS.get('normalize') else '否'}；有效窗口：{'不限' if math.isinf(effective_window) else int(effective_window)}")
print(f"DTW 距离：{distance:.6f}；归一化距离（除以 n+m）：{distance / (len(a) + len(b)):.6f}")
print(f"最优路径共 {len(path)} 步。前 12 个匹配（A 位置, B 位置, 局部代价）：")
for item in path[:12]:
    print(f"  ({item[0] + 1}, {item[1] + 1})  cost={item[2]:.4f}  total={item[3]:.4f}")

ranks = []
for candidate in all_series[1:]:
    _, _, _, candidate_path, candidate_distance, _ = run_dtw(
        all_series[0]["values"], candidate["values"], SETTINGS.get("window", 0)
    )
    ranks.append((candidate_distance, candidate["name"], len(candidate_path)))
if len(ranks) > 1:
    print("\\n以第一条序列为基准的 DTW 距离排序：")
    for item in sorted(ranks):
        print(f"  - {item[1]}: {item[0]:.6f}（{item[2]} 步）")

figure, axes = plt.subplots(1, 2, figsize=(12, 4.8))
axes[0].plot(np.arange(1, len(a) + 1), a, marker="o", label=name_a, color="#4f6ef7")
axes[0].plot(np.arange(1, len(b) + 1), b, marker="o", label=name_b, color="#12a594")
axes[0].set_xlabel("观测位置")
axes[0].set_title("原始 / 标准化序列形状")
axes[0].legend()

finite = matrix[np.isfinite(matrix)]
vmax = float(finite.max()) if len(finite) else 1.0
masked = np.ma.masked_where(~np.isfinite(matrix), matrix)
image = axes[1].imshow(masked, origin="upper", aspect="auto", cmap="YlOrRd", vmin=0, vmax=vmax)
axes[1].plot([step[1] for step in path], [step[0] for step in path], color="#1d4ed8", linewidth=2.5, marker=".")
axes[1].set_xlabel(f"{name_b} 位置")
axes[1].set_ylabel(f"{name_a} 位置")
axes[1].set_title("累计代价矩阵与最优弯曲路径")
figure.colorbar(image, ax=axes[1], fraction=0.046, pad=0.04, label="累计代价")
figure.tight_layout()
output_path = OUTPUT_DIR / "dtw_alignment.png"
figure.savefig(output_path, dpi=160, bbox_inches="tight")
plt.close(figure)
print(f"\\n图表已保存：{output_path}")
`;
}

function treesBody(config) {
  return `

# ---------------------------------------------------------------------------
# ID3 / C4.5 / CART 教学实现
# 该段与网站教学口径对应：ID3 最大化信息增益；C4.5 使用增益率；CART
# 使用基尼增益并可对类别字段枚举二元子集分裂。这里的 C4.5 特指增益率，
# 不声称包含工业级 C4.5 的完整连续值离散化和悲观剪枝。
# ---------------------------------------------------------------------------
from collections import Counter

EPSILON = 1e-12


def parse_number(value):
    if value is None or str(value).strip() == "":
        return None
    try:
        parsed = float(value)
    except (TypeError, ValueError):
        return None
    return parsed if math.isfinite(parsed) else None


def unique_sorted(values):
    return sorted({str(value) for value in values})


def counts_of(labels):
    return Counter(labels)


def entropy(counts, total):
    if total <= 0:
        return 0.0
    return -sum((count / total) * math.log2(count / total) for count in counts.values() if count > 0)


def gini(counts, total):
    if total <= 0:
        return 0.0
    return 1.0 - sum((count / total) ** 2 for count in counts.values())


def impurity(labels, algorithm):
    counts = counts_of(labels)
    return gini(counts, len(labels)) if algorithm == "cart" else entropy(counts, len(labels))


def majority(labels):
    counts = counts_of(labels)
    return sorted(counts, key=lambda label: (-counts[label], label))[0]


def candidate_list(rows, feature, algorithm):
    name = feature["name"]
    values = [row["values"][name] for row in rows]
    if feature["type"] == "numeric":
        ordered = sorted(set(values))
        candidates = []
        for index in range(len(ordered) - 1):
            threshold = (ordered[index] + ordered[index + 1]) / 2.0
            if threshold != ordered[index] and threshold != ordered[index + 1]:
                candidates.append({"mode": "threshold", "threshold": threshold})
        return candidates
    categories = unique_sorted(values)
    if len(categories) < 2:
        return []
    if algorithm == "cart":
        if len(categories) <= 7:
            candidates = []
            total_masks = (1 << (len(categories) - 1)) - 1
            for mask in range(total_masks):
                left = []
                right = []
                for index, category in enumerate(categories):
                    if index == 0 or mask & (1 << (index - 1)):
                        left.append(category)
                    else:
                        right.append(category)
                if left and right:
                    candidates.append({"mode": "subset", "left": set(left), "right": set(right)})
            return candidates
        return [
            {
                "mode": "subset",
                "left": {category},
                "right": set(categories) - {category},
            }
            for category in categories
        ]
    return [{"mode": "multiway", "categories": categories}]


def partition_rows(rows, feature, candidate):
    name = feature["name"]
    if candidate["mode"] == "threshold":
        left = [row for row in rows if row["values"][name] <= candidate["threshold"]]
        right = [row for row in rows if row["values"][name] > candidate["threshold"]]
        return [("left", left), ("right", right)]
    if candidate["mode"] == "subset":
        left = [row for row in rows if row["values"][name] in candidate["left"]]
        right = [row for row in rows if row["values"][name] not in candidate["left"]]
        return [("left", left), ("right", right)]
    return [
        (category, [row for row in rows if row["values"][name] == category])
        for category in candidate["categories"]
    ]


def score_partitions(parent_labels, partitions, algorithm):
    parent_impurity = impurity(parent_labels, algorithm)
    total = len(parent_labels)
    weighted = sum(len(partition) * impurity(partition, algorithm) for _, partition in partitions) / total
    gain = parent_impurity - weighted
    split_info = -sum(
        (len(partition) / total) * math.log2(len(partition) / total)
        for _, partition in partitions
        if partition
    )
    ratio = gain / split_info if split_info > EPSILON else 0.0
    return gain, ratio


def choose_split(rows, features, algorithm, min_leaf):
    labels = [row["label"] for row in rows]
    best = None
    for feature_order, feature in enumerate(features):
        for candidate in candidate_list(rows, feature, algorithm):
            partitions = partition_rows(rows, feature, candidate)
            if any(len(partition_rows) < min_leaf for _, partition_rows in partitions):
                continue
            labelled = [(key, [row["label"] for row in group]) for key, group in partitions]
            gain, ratio = score_partitions(labels, labelled, algorithm)
            selection = ratio if algorithm == "c45" else gain
            if selection <= 1e-7:
                continue
            if best is None or selection > best["selection"] + EPSILON or (
                abs(selection - best["selection"]) <= EPSILON and feature_order < best["feature_order"]
            ):
                best = {
                    "feature": feature,
                    "feature_order": feature_order,
                    "candidate": candidate,
                    "partitions": partitions,
                    "selection": selection,
                    "gain": gain,
                    "ratio": ratio,
                }
    return best


def build_tree(rows, features, algorithm, max_depth, min_leaf, depth=0):
    labels = [row["label"] for row in rows]
    counts = dict(counts_of(labels))
    prediction = majority(labels)
    node = {
        "leaf": True,
        "prediction": prediction,
        "fallback": prediction,
        "counts": counts,
        "samples": len(labels),
        "impurity": impurity(labels, algorithm),
        "depth": depth,
    }
    if depth >= max_depth or len(labels) < 2 or len(counts) == 1 or len(labels) < min_leaf * 2:
        return node
    split = choose_split(rows, features, algorithm, min_leaf)
    if split is None:
        return node
    node.update({
        "leaf": False,
        "feature": split["feature"]["name"],
        "feature_type": split["feature"]["type"],
        "criterion": {"id3": "信息增益", "c45": "信息增益率", "cart": "基尼增益"}[algorithm],
        "criterion_value": split["selection"],
        "gain": split["gain"],
    })
    if split["candidate"]["mode"] == "multiway":
        node["branches"] = {
            key: build_tree(group, features, algorithm, max_depth, min_leaf, depth + 1)
            for key, group in split["partitions"]
        }
    elif split["candidate"]["mode"] == "subset":
        node["split"] = "subset"
        node["left_values"] = split["candidate"]["left"]
        node["left"] = build_tree(split["partitions"][0][1], features, algorithm, max_depth, min_leaf, depth + 1)
        node["right"] = build_tree(split["partitions"][1][1], features, algorithm, max_depth, min_leaf, depth + 1)
    else:
        node["split"] = "threshold"
        node["threshold"] = split["candidate"]["threshold"]
        node["left"] = build_tree(split["partitions"][0][1], features, algorithm, max_depth, min_leaf, depth + 1)
        node["right"] = build_tree(split["partitions"][1][1], features, algorithm, max_depth, min_leaf, depth + 1)
    return node


def predict(node, row):
    current = node
    while not current["leaf"]:
        raw = row["values"].get(current["feature"])
        if raw is None:
            return current["fallback"]
        if "branches" in current:
            text = str(raw).strip()
            if text not in current["branches"]:
                return current["fallback"]
            current = current["branches"][text]
        elif current.get("split") == "subset":
            text = str(raw).strip()
            current = current["left"] if text in current["left_values"] else current["right"]
        else:
            number = parse_number(raw)
            if number is None:
                return current["fallback"]
            current = current["left"] if number <= current["threshold"] else current["right"]
    return current["prediction"]


def tree_stats(node):
    if node["leaf"]:
        return 0, 1
    children = list(node["branches"].values()) if "branches" in node else [node["left"], node["right"]]
    stats = [tree_stats(child) for child in children]
    return 1 + max(item[0] for item in stats), sum(item[1] for item in stats)


def metrics(actual, predicted):
    labels = sorted(set(actual))
    correct = sum(left == right for left, right in zip(actual, predicted))
    accuracy = correct / len(actual) if actual else 0.0
    f1_values = []
    for label in labels:
        tp = sum(a == label and p == label for a, p in zip(actual, predicted))
        fp = sum(a != label and p == label for a, p in zip(actual, predicted))
        fn = sum(a == label and p != label for a, p in zip(actual, predicted))
        denominator = 2 * tp + fp + fn
        f1_values.append(2 * tp / denominator if denominator else 0.0)
    return accuracy, sum(f1_values) / len(f1_values) if f1_values else 0.0


def print_tree(node, prefix="", branch=""):
    if node["leaf"]:
        print(f"{prefix}{branch}→ 预测：{node['prediction']}（n={node['samples']}）")
        return
    connector = f"{branch} " if branch else "根节点 "
    print(f"{prefix}{connector}[{node['feature']}] {node['criterion']}={node['criterion_value']:.4f}")
    if "branches" in node:
        for value, child in node["branches"].items():
            print_tree(child, prefix + "  ", f"{value} =>")
    elif node.get("split") == "subset":
        print_tree(node["left"], prefix + "  ", f"{sorted(node['left_values'])} =>")
        print_tree(node["right"], prefix + "  ", "其余 =>")
    else:
        print_tree(node["left"], prefix + "  ", f"<= {node['threshold']:.4f} =>")
        print_tree(node["right"], prefix + "  ", f"> {node['threshold']:.4f} =>")


def importance(node, totals):
    if node["leaf"]:
        return
    totals[node["feature"]] = totals.get(node["feature"], 0.0) + max(0.0, node["gain"]) * node["samples"]
    children = list(node["branches"].values()) if "branches" in node else [node["left"], node["right"]]
    for child in children:
        importance(child, totals)


raw_rows = list(csv.DictReader(io.StringIO(read_csv_text())))
field_types = SETTINGS.get("fieldTypes", {})
features = [{"name": name, "type": field_types.get(name, "categorical")} for name in SETTINGS["features"]]
target = SETTINGS["target"]
prepared = []
for index, row in enumerate(raw_rows):
    target_value = row.get(target)
    if target_value is None or str(target_value).strip() == "":
        continue
    values = {}
    valid = True
    for feature in features:
        raw = row.get(feature["name"])
        if raw is None or str(raw).strip() == "":
            valid = False
            break
        if feature["type"] == "numeric":
            number = parse_number(raw)
            if number is None:
                valid = False
                break
            values[feature["name"]] = number
        else:
            values[feature["name"]] = str(raw).strip()
    if valid:
        prepared.append({"index": index, "raw": row, "values": values, "label": str(target_value).strip()})
if len(prepared) < 2 or len({row["label"] for row in prepared}) < 2:
    raise ValueError("去除缺失值后至少需要两行、两个类别的完整样本。")

max_depth = int(SETTINGS.get("maxDepth", 5))
min_leaf = int(SETTINGS.get("minLeaf", 1))
do_loo = bool(SETTINGS.get("loo", True))
model_specs = [("id3", "ID3", "信息增益"), ("c45", "C4.5", "信息增益率"), ("cart", "CART", "基尼增益")]
results = []
print(f"有效样本：{len(prepared)}；特征：{len(features)}；最大深度：{max_depth}；最少叶节点：{min_leaf}")
for algorithm, display_name, criterion_name in model_specs:
    tree = build_tree(prepared, features, algorithm, max_depth, min_leaf)
    train_predictions = [predict(tree, row) for row in prepared]
    train_accuracy, train_f1 = metrics([row["label"] for row in prepared], train_predictions)
    depth, leaves = tree_stats(tree)
    loo_accuracy = None
    loo_f1 = None
    if do_loo and len(prepared) <= 200:
        predicted = []
        for held_out in range(len(prepared)):
            training = prepared[:held_out] + prepared[held_out + 1:]
            fold_tree = build_tree(training, features, algorithm, max_depth, min_leaf)
            predicted.append(predict(fold_tree, prepared[held_out]))
        loo_accuracy, loo_f1 = metrics([row["label"] for row in prepared], predicted)
    elif do_loo:
        print(f"{display_name}：样本超过 200 行，按网站口径跳过留一法。")

    totals = {}
    importance(tree, totals)
    importance_sum = sum(totals.values()) or 1.0
    top_features = sorted(totals.items(), key=lambda item: (-item[1], item[0]))[:5]
    results.append({
        "name": display_name,
        "criterion": criterion_name,
        "train_accuracy": train_accuracy,
        "loo_accuracy": loo_accuracy,
        "train_f1": train_f1,
        "loo_f1": loo_f1,
        "depth": depth,
        "leaves": leaves,
        "top": [(name, value / importance_sum) for name, value in top_features],
    })
    print(f"\\n{display_name}（{criterion_name}）")
    print(f"  训练集准确率={train_accuracy:.4f}，宏F1={train_f1:.4f}")
    if loo_accuracy is not None:
        print(f"  留一法准确率={loo_accuracy:.4f}，宏F1={loo_f1:.4f}")
    print(f"  深度={depth}，叶节点={leaves}")
    print("  特征重要性：" + ("、".join(f"{name}={value:.4f}" for name, value in results[-1]["top"]) or "无"))
    print_tree(tree)

figure, axes = plt.subplots(1, 2, figsize=(11, 4.6))
names = [item["name"] for item in results]
train_scores = [item["train_accuracy"] for item in results]
loo_scores = [item["loo_accuracy"] if item["loo_accuracy"] is not None else np.nan for item in results]
x_values = np.arange(len(names))
axes[0].bar(x_values - 0.18, train_scores, width=0.36, label="训练集", color="#4f6ef7")
axes[0].bar(x_values + 0.18, loo_scores, width=0.36, label="留一法", color="#12a594")
axes[0].set_xticks(x_values, names)
axes[0].set_ylim(0, 1.05)
axes[0].set_ylabel("准确率")
axes[0].set_title("三种准则的评估对比")
axes[0].legend()
axes[1].bar(x_values, [item["leaves"] for item in results], color="#f9735b")
for index, item in enumerate(results):
    axes[1].text(index, item["leaves"], f"深度 {item['depth']}", ha="center", va="bottom")
axes[1].set_xticks(x_values, names)
axes[1].set_ylabel("叶节点数")
axes[1].set_title("树规模")
axes[1].set_ylim(0, max(item["leaves"] for item in results) * 1.25 + 0.5)
figure.tight_layout()
output_path = OUTPUT_DIR / "decision_tree_comparison.png"
figure.savefig(output_path, dpi=160, bbox_inches="tight")
plt.close(figure)
print(f"\\n图表已保存：{output_path}")
`;
}

function clusterBody(config) {
  return `

# ---------------------------------------------------------------------------
# 三类聚类对照
# K-medoids：按网站一致的“离均值最远点初始化 + PAM 单点替换”过程运行。
# 层次聚类：scipy linkage 按前 n-k 次合并切出固定 K 个簇。DBSCAN：scikit-learn。
# 三维及以上特征用前两个主成分作可视化展示；实际距离始终使用全部特征。
# eps 留空时，用手绘弦膝点法自动建议，与网站逻辑一致。
# ---------------------------------------------------------------------------
import pandas as pd
from scipy.cluster.hierarchy import dendrogram, linkage
from scipy.spatial.distance import cdist
from sklearn.cluster import DBSCAN
from sklearn.decomposition import PCA
from sklearn.metrics import silhouette_score
from sklearn.preprocessing import StandardScaler

frame = pd.read_csv(io.StringIO(read_csv_text()))
features = SETTINGS["features"]
if any(name not in frame.columns for name in features):
    raise ValueError("所选聚类特征不在内嵌 CSV 中。")
work = frame.copy()
for name in features:
    work[name] = pd.to_numeric(work[name], errors="coerce")
retained = work.loc[work[features].notna().all(axis=1)].reset_index(drop=True)
if len(retained) < 4:
    raise ValueError("删除缺失行后不足 4 个样本，无法稳定聚类。")
X = retained[features].to_numpy(dtype=float)
if SETTINGS.get("standardize", True):
    X = StandardScaler().fit_transform(X)
distances = cdist(X, X, metric="euclidean")


def assign_medoids(distance_matrix, medoids):
    assignments = []
    nearest = []
    for row in distance_matrix:
        best_position = 0
        best_distance = row[medoids[0]]
        for position in range(1, len(medoids)):
            if row[medoids[position]] < best_distance - 1e-12:
                best_distance = row[medoids[position]]
                best_position = position
        assignments.append(best_position)
        nearest.append(float(best_distance))
    return np.asarray(assignments, dtype=int), float(sum(nearest))


def k_medoids(distance_matrix, k):
    n = distance_matrix.shape[0]
    k = max(2, min(int(k), n - 1))
    mean_vector = X.mean(axis=0)
    center_distances = np.linalg.norm(X - mean_vector, axis=1)
    medoids = [int(np.argmin(center_distances))]
    while len(medoids) < k:
        best_candidate = None
        best_score = -1.0
        for candidate in range(n):
            if candidate in medoids:
                continue
            score = min(distance_matrix[candidate, medoid] for medoid in medoids)
            if score > best_score + 1e-12:
                best_score = score
                best_candidate = candidate
        medoids.append(best_candidate)
    medoids = sorted(medoids)
    _, total_distance = assign_medoids(distance_matrix, medoids)
    for _ in range(50):
        best_medoids = list(medoids)
        best_total = total_distance
        current_set = set(medoids)
        for position, old_medoid in enumerate(medoids):
            for candidate in range(n):
                if candidate in current_set:
                    continue
                trial = list(medoids)
                trial[position] = candidate
                _, trial_total = assign_medoids(distance_matrix, trial)
                if trial_total < best_total - 1e-12:
                    best_total = trial_total
                    best_medoids = trial
        if best_total < total_distance - 1e-12:
            medoids = sorted(best_medoids)
            total_distance = best_total
        else:
            break
    assignments, total_distance = assign_medoids(distance_matrix, medoids)
    return assignments, medoids, total_distance


def safe_silhouette(labels, distance_matrix):
    valid_indices = [index for index, label in enumerate(labels) if int(label) >= 0]
    valid_labels = np.asarray([int(labels[index]) for index in valid_indices], dtype=int)
    unique = sorted(set(valid_labels.tolist()))
    if len(unique) < 2 or len(unique) >= len(valid_labels):
        return None
    valid_distances = distance_matrix[np.ix_(valid_indices, valid_indices)]
    try:
        return float(silhouette_score(valid_distances, valid_labels, metric="precomputed"))
    except ValueError:
        return None


def suggest_eps(distance_matrix, min_pts):
    n = distance_matrix.shape[0]
    nearest_count = min(max(1, int(min_pts) - 1), n - 1)
    values = np.sort(np.array([
        sorted(row[index] for index in range(n) if index != row_index)[nearest_count - 1]
        for row_index, row in enumerate(distance_matrix)
    ]))
    if len(values) < 3:
        return float(max(round(float(values[-1]), 3), 0.01))
    first, last = float(values[0]), float(values[-1])
    knee_index = len(values) // 2
    best_deviation = -1.0
    for index in range(1, len(values) - 1):
        x = index / (len(values) - 1)
        chord = first + (last - first) * x
        deviation = abs(float(values[index]) - chord)
        if deviation > best_deviation:
            best_deviation = deviation
            knee_index = index
    return float(max(round(float(values[knee_index]), 3), 0.01))


def cut_hierarchy(hierarchy, n, cluster_count):
    nodes = {index: [index] for index in range(n)}
    for merge_index in range(n - cluster_count):
        left_id = int(hierarchy[merge_index, 0])
        right_id = int(hierarchy[merge_index, 1])
        left = nodes.pop(left_id)
        right = nodes.pop(right_id)
        nodes[n + merge_index] = left + right
    result = np.empty(n, dtype=int)
    for cluster_id, members in enumerate(nodes.values()):
        result[members] = cluster_id
    return result


k = max(2, min(int(SETTINGS.get("k", 3)), len(X) - 1))
min_pts = max(2, int(SETTINGS.get("minPts", 4)))
method = SETTINGS.get("method", "ward")
eps_setting = SETTINGS.get("eps")
eps = float(eps_setting) if eps_setting is not None else suggest_eps(distances, min_pts)

kmedoid_labels, medoids, medoid_total = k_medoids(distances, k)
hierarchy = linkage(X, method=method, metric="euclidean")
hierarchical_labels = cut_hierarchy(hierarchy, len(X), k)
dbscan_labels = DBSCAN(eps=eps, min_samples=min_pts, metric="euclidean").fit_predict(X)


def describe(name, labels):
    unique = sorted(set(int(label) for label in labels if int(label) >= 0))
    noise = int(sum(int(label) < 0 for label in labels))
    score = safe_silhouette(labels, distances)
    print(f"{name}: {len(unique)} 个非噪声簇；噪声 {noise} 个；平均轮廓 {score if score is not None else '不适用'}")
    return score


print(f"有效样本：{len(X)} / {len(frame)}，特征：{len(features)}，标准化：{'是' if SETTINGS.get('standardize', True) else '否'}")
print(f"K-medoids K={k}，medoid 行索引（从 1 开始）：{[index + 1 for index in medoids]}，总距离={medoid_total:.6f}")
score_k = describe("K-medoids", kmedoid_labels)
print(f"层次聚类 method={method}，K={k}")
score_h = describe("层次聚类", hierarchical_labels)
print(f"DBSCAN eps={eps:.6f}，minPts={min_pts}，eps 来源：{'用户设置' if eps_setting is not None else '自动建议'}")
score_d = describe("DBSCAN", dbscan_labels)

clusters_path = OUTPUT_DIR / "cluster_assignments.csv"
assignment_table = pd.DataFrame({
    "row_index": np.arange(1, len(X) + 1),
    "kmedoids_cluster": kmedoid_labels,
    "hierarchical_cluster": hierarchical_labels + 1,
    "dbscan_cluster": dbscan_labels,
})
assignment_table.to_csv(clusters_path, index=False, encoding="utf-8-sig")

if X.shape[1] > 2:
    projection = PCA(n_components=2, svd_solver="full").fit_transform(X)
    x_label, y_label = "PC1（仅可视化）", "PC2（仅可视化）"
elif X.shape[1] == 2:
    projection = X.copy()
    x_label, y_label = features[0], features[1]
else:
    projection = np.column_stack([X[:, 0], np.zeros(len(X))])
    x_label, y_label = features[0], "展示用 0 轴"

figure, axes = plt.subplots(1, 3, figsize=(15, 4.6))
for axis, title, labels, extra in [
    (axes[0], "K-medoids", kmedoid_labels, medoids),
    (axes[1], f"层次聚类 · {method}", hierarchical_labels, []),
    (axes[2], "DBSCAN", dbscan_labels, []),
]:
    for cluster in sorted(set(int(label) for label in labels)):
        color = "#9ca3af" if cluster < 0 else plt.get_cmap("tab10")(cluster % 10)
        mask = labels == cluster
        name = "噪声" if cluster < 0 else f"簇 {cluster + 1}"
        axis.scatter(projection[mask, 0], projection[mask, 1], label=name, color=color, alpha=0.84)
    if extra:
        axis.scatter(projection[extra, 0], projection[extra, 1], marker="X", s=120, color="#111827", label="medoid")
    axis.set_xlabel(x_label)
    axis.set_ylabel(y_label)
    axis.set_title(title)
    axis.legend(fontsize=8)
figure.tight_layout()
plot_path = OUTPUT_DIR / "cluster_comparison.png"
figure.savefig(plot_path, dpi=160, bbox_inches="tight")
plt.close(figure)

figure, axis = plt.subplots(figsize=(10, max(4.5, len(X) * 0.16)))
dendrogram(hierarchy, ax=axis, truncate_mode="level", p=min(20, max_depth := max(1, len(X) // 8)), show_contracted=True)
axis.set_title(f"层次聚类树状图（{method}）")
axis.set_xlabel("样本 / 合并后的分支")
axis.set_ylabel("合并高度")
figure.tight_layout()
dendrogram_path = OUTPUT_DIR / "hierarchical_dendrogram.png"
figure.savefig(dendrogram_path, dpi=160, bbox_inches="tight")
plt.close(figure)

print(f"\\n分组结果已保存：{clusters_path}")
print(f"聚类对照图已保存：{plot_path}")
print(f"树状图已保存：{dendrogram_path}")
`;
}

const BODY_BUILDERS = {
  gower: gowerBody,
  pca: pcaBody,
  dtw: dtwBody,
  trees: treesBody,
  cluster: clusterBody,
};

/**
 * Generate a standalone Python reproduction script for the active experiment.
 */
export function generatePythonCode({ experiment, dataset, config } = {}) {
  const normalizedDataset = normalizeDataset(dataset);
  const normalizedExperiment = String(experiment ?? "").toLowerCase();
  const normalized = normalizedConfig(normalizedExperiment, normalizedDataset, config);
  const summary = configurationSummary(normalizedExperiment, normalized);
  const code = scriptHeader({
    experiment: normalizedExperiment,
    dataset: normalizedDataset,
    config: normalized,
    summary,
    body: BODY_BUILDERS[normalizedExperiment],
  });
  const filename = `class-skylery-${normalizedExperiment}-${sanitizeStem(normalizedDataset.name)}.py`;
  return {
    code,
    filename,
    summary,
    experiment: normalizedExperiment,
    title: EXPERIMENT_INFO[normalizedExperiment].title,
    config: normalized,
    dataset: {
      name: normalizedDataset.name,
      rowCount: normalizedDataset.rows.length,
      columnCount: normalizedDataset.columns.length,
    },
    dependencies: [...EXPERIMENT_INFO[normalizedExperiment].dependencies],
  };
}

export const codeExportMetadata = Object.freeze({
  experiments: Object.keys(EXPERIMENT_INFO),
  info: EXPERIMENT_INFO,
});
