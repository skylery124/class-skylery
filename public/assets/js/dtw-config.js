const EXPERIMENT_ORDER = ["gower", "pca", "dtw", "trees", "cluster"];

const ORDER_FIELD_PATTERN = /(^|[_ .-])(time|date|datetime|timestamp|day|week|month|quarter|year|period|step|seq|sequence|order|index|d\d+|t\d+)([_ .-]|$)|日期|时间|天数|第.{0,2}天|序号|顺序|周期/i;
const SERIES_FIELD_PATTERN = /(^|[_ .-])(series|group|group_id|cluster|label|city|station|site|region|area|entity|sensor|object|id)([_ .-]|$)|系列|序列|分组|组别|城市|站点|地区|对象|传感器/i;
const VALUE_FIELD_PATTERN = /(^|[_ .-])(temperature|temp|value|measure|metric|observation|obs|score|sales|load|amount|price)([_ .-]|$)|温度|气温|观测值|数值|指标|销量|数值列/i;

function normalized(value) {
  return value == null ? "" : String(value).trim();
}

export function numericValue(raw) {
  if (raw == null || raw === "") return null;
  if (typeof raw === "number") return Number.isFinite(raw) ? raw : null;
  const cleaned = String(raw).trim().replaceAll(",", "");
  if (!cleaned) return null;
  const result = Number(cleaned);
  return Number.isFinite(result) ? result : null;
}

function distinctValues(rows, field) {
  return [...new Set(
    rows
      .map((row) => normalized(row?.[field]))
      .filter(Boolean),
  )];
}

function columnType(column, rows) {
  if (column?.type) return column.type;
  const values = rows.map((row) => normalized(row?.[column.name])).filter(Boolean);
  if (!values.length) return "categorical";
  const numericShare = values.filter((value) => numericValue(value) != null).length / values.length;
  if (numericShare >= 0.86) return "numeric";
  if (values.every((value) => /^(true|false|yes|no|是|否|有|无)$/i.test(value))) return "boolean";
  return "categorical";
}

export function analyzeStructure(dataset) {
  const rows = dataset?.rows || [];
  const columns = dataset?.columns || [];
  const counts = { numeric: 0, categorical: 0, boolean: 0, text: 0 };
  columns.forEach((column) => {
    const type = columnType(column, rows);
    counts[type] = (counts[type] || 0) + 1;
  });
  const missingCells = rows.reduce(
    (total, row) => total + columns.filter((column) =>
      row[column.name] == null || row[column.name] === ""
    ).length,
    0,
  );
  return {
    counts,
    missingRate: missingCells / Math.max(1, rows.length * columns.length),
    numericColumns: columns
      .filter((column) => columnType(column, rows) === "numeric")
      .map((column) => column.name),
    categoricalColumns: columns
      .filter((column) => ["categorical", "boolean"].includes(columnType(column, rows)))
      .map((column) => column.name),
  };
}

function columnMap(dataset) {
  return new Map((dataset?.columns || []).map((column) => [column.name, column]));
}

function columnLabel(dataset, name) {
  const column = columnMap(dataset).get(name);
  return normalized(column?.label) || name;
}

function groupCandidates(dataset) {
  const rows = dataset.rows || [];
  const columns = dataset.columns || [];
  return columns
    .filter((column) => !ORDER_FIELD_PATTERN.test(column.name) || SERIES_FIELD_PATTERN.test(column.name))
    .map((column) => {
      const values = rows.map((row) => normalized(row?.[column.name])).filter(Boolean);
      const counts = new Map();
      values.forEach((value) => counts.set(value, (counts.get(value) || 0) + 1));
      const frequencies = [...counts.values()];
      const cardinality = counts.size;
      const repeatedGroups = frequencies.filter((count) => count >= 2).length;
      const type = columnType(column, rows);
      const nameMatch = SERIES_FIELD_PATTERN.test(column.name);
      const eligible = (
        cardinality >= 2
        && cardinality <= Math.max(20, Math.floor(rows.length * 0.6))
        && repeatedGroups >= 2
        && repeatedGroups === cardinality
        && (nameMatch || type !== "numeric")
      );
      let score = 0;
      if (nameMatch) score += 14;
      if (type === "categorical" || type === "boolean") score += 8;
      if (type === "numeric") score -= 3;
      const repeatShare = 1 - cardinality / Math.max(1, values.length);
      if (repeatShare >= 0.4) score += 3;
      if (frequencies.every((count) => count >= 2)) score += 2;
      return {
        name: column.name,
        type,
        cardinality,
        eligible,
        score,
        repeatShare,
      };
    })
    .filter((candidate) => candidate.eligible)
    .sort((left, right) => right.score - left.score || right.repeatShare - left.repeatShare);
}

function orderCandidates(dataset) {
  const rows = dataset.rows || [];
  const columns = dataset.columns || [];
  return columns
    .map((column, index) => {
      const values = rows.map((row) => row?.[column.name]).filter((value) => normalized(value));
      const distinct = distinctValues(rows, column.name);
      const numericShare = values.length
        ? values.filter((value) => numericValue(value) != null).length / values.length
        : 0;
      const nameMatch = ORDER_FIELD_PATTERN.test(column.name);
      let score = 0;
      if (nameMatch) score += 24;
      if (numericShare >= 0.86 && distinct.length >= 2) score += 3;
      return {
        name: column.name,
        index,
        numericShare,
        distinctCount: distinct.length,
        nameMatch,
        score,
      };
    })
    .filter((candidate) => candidate.nameMatch || candidate.numericShare >= 0.86)
    .sort((left, right) => right.score - left.score || left.index - right.index);
}

function valueCandidates(dataset, excluded = []) {
  const structure = analyzeStructure(dataset);
  const excludedSet = new Set(excluded);
  return structure.numericColumns
    .filter((name) => !excludedSet.has(name))
    .map((name) => {
      const values = dataset.rows
        .map((row) => numericValue(row?.[name]))
        .filter((value) => value != null);
      const mean = values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;
      const variance = values.length
        ? values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length
        : 0;
      const nameMatch = VALUE_FIELD_PATTERN.test(name);
      let score = nameMatch ? 18 : 0;
      if (variance > 0) score += 3;
      return { name, score, variance, nameMatch };
    })
    .filter((candidate) => candidate.variance > 0 || candidate.nameMatch)
    .sort((left, right) => right.score - left.score);
}

function validColumns(dataset, fields) {
  const available = new Set((dataset.columns || []).map((column) => column.name));
  return (fields || []).filter((field, index, all) =>
    available.has(field) && all.indexOf(field) === index
  );
}

function explicitConfig(dataset) {
  const meta = dataset.meta || {};
  const requestedMode = ["wide", "long"].includes(meta.dtwMode) ? meta.dtwMode : null;
  const wideFields = validColumns(
    dataset,
    meta.dtwFields || meta.sequenceFields || (requestedMode === "wide" ? meta.sequenceValueFields : []),
  );
  return {
    requestedMode,
    wideFieldA: meta.dtwFieldA || wideFields[0] || "",
    wideFieldB: meta.dtwFieldB || wideFields[1] || "",
    seriesField: meta.dtwSeriesField || meta.seriesField || "",
    orderField: meta.dtwOrderField || meta.orderField || meta.sequenceOrderField || "",
    valueField: meta.dtwValueField || meta.valueField || meta.sequenceValueField || "",
  };
}

function inferWide(dataset, explicit, orderCandidate) {
  const numeric = analyzeStructure(dataset).numericColumns;
  const excluded = new Set();
  const explicitOrder = validColumns(dataset, [explicit.orderField])[0] || "";
  const orderField = explicitOrder || orderCandidate?.name || "";
  if (orderField) excluded.add(orderField);
  const explicitFields = validColumns(dataset, [explicit.wideFieldA, explicit.wideFieldB]);
  const candidates = (explicitFields.length === 2 ? explicitFields : numeric)
    .filter((name) => !excluded.has(name) || explicitFields.includes(name));
  const fieldA = validColumns(dataset, [explicit.wideFieldA])[0] || candidates[0] || numeric[0] || "";
  const fieldB = validColumns(dataset, [explicit.wideFieldB])[0]
    || candidates.find((name) => name !== fieldA)
    || numeric.find((name) => name !== fieldA)
    || "";
  return {
    eligible: Boolean(fieldA && fieldB && fieldA !== fieldB),
    fieldA,
    fieldB,
    orderField,
  };
}

function inferLong(dataset, explicit, groupCandidate, orderCandidate) {
  const excluded = new Set();
  if (groupCandidate?.name) excluded.add(groupCandidate.name);
  if (orderCandidate?.name) excluded.add(orderCandidate.name);
  const valueOptions = valueCandidates(dataset, [...excluded]);
  const explicitSeries = validColumns(dataset, [explicit.seriesField])[0] || "";
  const explicitOrder = validColumns(dataset, [explicit.orderField])[0] || "";
  const explicitValue = validColumns(dataset, [explicit.valueField])[0] || "";
  const seriesField = explicitSeries || groupCandidate?.name || "";
  const orderField = explicitOrder || orderCandidate?.name || "";
  const valueField = explicitValue
    || valueOptions[0]?.name
    || analyzeStructure(dataset).numericColumns.find((name) =>
      name !== seriesField && name !== orderField
    )
    || "";
  const hasFields = Boolean(seriesField && valueField && seriesField !== valueField);
  return {
    eligible: hasFields && Boolean(groupCandidate || explicitSeries),
    seriesField,
    orderField,
    valueField,
    score: (groupCandidate?.score || 0) + (explicitSeries ? 8 : 0) + (orderField ? 2 : 0),
  };
}

export function inferDTWConfig(dataset) {
  if (!dataset || !Array.isArray(dataset.columns) || !Array.isArray(dataset.rows)) {
    throw new Error("DTW 配置需要包含 columns 与 rows 的数据集。");
  }
  const explicit = explicitConfig(dataset);
  const groups = groupCandidates(dataset);
  const orders = orderCandidates(dataset);
  const explicitOrder = validColumns(dataset, [explicit.orderField])[0];
  const orderCandidate = explicitOrder
    ? orders.find((item) => item.name === explicitOrder) || { name: explicitOrder, score: 30 }
    : orders[0];
  const explicitGroup = validColumns(dataset, [explicit.seriesField])[0];
  const groupCandidate = explicitGroup
    ? groups.find((item) => item.name === explicitGroup) || {
      name: explicitGroup,
      score: 12,
      eligible: true,
    }
    : groups[0];
  const long = inferLong(dataset, explicit, groupCandidate, orderCandidate);
  const wide = inferWide(dataset, explicit, orderCandidate);

  let mode = "wide";
  let reason = "每行是一个时点、至少两列是数值序列，按宽表读取最直接。";
  if (explicit.requestedMode === "long" && long.eligible) {
    mode = "long";
    reason = "数据元信息指定长表，按序列名称分组并按顺序字段排列。";
  } else if (explicit.requestedMode === "wide" && wide.eligible) {
    mode = "wide";
    reason = "数据元信息指定宽表，按两个数值字段分别读取序列。";
  } else if (long.eligible && long.score >= 8 && !wide.eligible) {
    mode = "long";
    reason = `检测到分组字段「${long.seriesField}」每类多行，并按「${long.orderField || "原始顺序"}」读取数值字段「${long.valueField}」。`;
  } else if (long.eligible && long.score >= 12 && groupCandidate?.name) {
    mode = "long";
    reason = `检测到重复分组字段「${long.seriesField}」、顺序字段「${long.orderField || "原始顺序"}」与数值字段「${long.valueField}」，按长表分组读取。`;
  } else if (wide.eligible) {
    mode = "wide";
    const orderNote = wide.orderField ? `，并按「${wide.orderField}」排序` : "";
    reason = `检测到两个可比较的数值字段「${wide.fieldA}」与「${wide.fieldB}」${orderNote}，按宽表读取。`;
  } else if (long.eligible) {
    mode = "long";
    reason = `检测到分组字段「${long.seriesField}」，按长表读取。`;
  }

  const fallbackNumeric = analyzeStructure(dataset).numericColumns;
  const fallbackCategorical = analyzeStructure(dataset).categoricalColumns;
  return {
    mode,
    eligible: mode === "long" ? long.eligible : wide.eligible,
    reason,
    fieldA: wide.fieldA || fallbackNumeric[0] || "",
    fieldB: wide.fieldB || fallbackNumeric.find((name) => name !== (wide.fieldA || fallbackNumeric[0])) || "",
    orderField: mode === "long"
      ? long.orderField
      : (wide.orderField || long.orderField || ""),
    seriesField: long.seriesField || fallbackCategorical[0] || dataset.columns[0]?.name || "",
    valueField: long.valueField || fallbackNumeric.find((name) => name !== long.orderField) || fallbackNumeric[0] || "",
  };
}

function sortRowsByField(rows, field) {
  if (!field) return rows.map((row, index) => ({ row, index }));
  return rows
    .map((row, index) => ({ row, index }))
    .sort((left, right) => {
      const leftRaw = left.row?.[field];
      const rightRaw = right.row?.[field];
      const leftNumber = numericValue(leftRaw);
      const rightNumber = numericValue(rightRaw);
      if (leftNumber != null && rightNumber != null && leftNumber !== rightNumber) {
        return leftNumber - rightNumber;
      }
      const compared = normalized(leftRaw).localeCompare(normalized(rightRaw), "zh-CN", { numeric: true });
      return compared || left.index - right.index;
    });
}

export function extractDTWSeries(dataset, requestedConfig = {}) {
  const inferred = inferDTWConfig(dataset);
  const mode = requestedConfig.mode || inferred.mode;
  const available = new Set(dataset.columns.map((column) => column.name));
  if (mode === "long") {
    const seriesField = requestedConfig.seriesField || inferred.seriesField;
    const valueField = requestedConfig.valueField || inferred.valueField;
    const orderField = requestedConfig.orderField ?? inferred.orderField;
    if (!available.has(seriesField) || !available.has(valueField)) {
      throw new Error("长表模式需要选择序列名称字段与数值字段。");
    }
    if (orderField && !available.has(orderField)) {
      throw new Error("所选顺序 / 时间字段不存在，请重新选择。");
    }
    const grouped = new Map();
    dataset.rows.forEach((row, index) => {
      const name = normalized(row?.[seriesField]);
      const value = numericValue(row?.[valueField]);
      if (!name || value == null) return;
      if (!grouped.has(name)) grouped.set(name, []);
      grouped.get(name).push({ value, index, raw: row });
    });
    const groups = [...grouped.entries()].map(([name, items]) => {
      const ordered = sortRowsByField(items.map((item) => item.raw), orderField)
        .map(({ row }) => {
          const original = items.find((item) => item.raw === row);
          return original || { value: numericValue(row?.[valueField]), index: 0 };
        })
        .filter((item) => item.value != null);
      return { name, values: ordered.map((item) => item.value) };
    });
    if (groups.length < 2) throw new Error("长表至少需要包含两个不同序列。");
    if (groups.some((item) => item.values.length < 2)) {
      throw new Error("每条序列至少需要两个有效观测点。");
    }
    return {
      mode,
      allSeries: groups,
      seriesA: [...groups[0].values],
      seriesB: [...groups[1].values],
      nameA: groups[0].name,
      nameB: groups[1].name,
    };
  }

  const fieldA = requestedConfig.fieldA || inferred.fieldA;
  const fieldB = requestedConfig.fieldB || inferred.fieldB;
  const orderField = requestedConfig.orderField ?? inferred.orderField;
  if (!available.has(fieldA) || !available.has(fieldB)) {
    throw new Error("宽表模式需要选择两个有效的序列字段。");
  }
  if (fieldA === fieldB) throw new Error("序列 A 与序列 B 不能选择同一个字段。");
  const kept = [];
  sortRowsByField(dataset.rows, orderField && orderField !== fieldA && orderField !== fieldB ? orderField : "")
    .forEach(({ row, index }) => {
      const a = numericValue(row?.[fieldA]);
      const b = numericValue(row?.[fieldB]);
      if (a != null && b != null) kept.push({ a, b, index });
    });
  if (kept.length < 2) throw new Error("两个字段中至少需要两行成对的数值观测。");
  const nameA = requestedConfig.nameA || columnLabel(dataset, fieldA);
  const nameB = requestedConfig.nameB || columnLabel(dataset, fieldB);
  const allSeries = [
    { name: nameA, values: kept.map((item) => item.a) },
    { name: nameB, values: kept.map((item) => item.b) },
  ];
  return {
    mode,
    allSeries,
    seriesA: [...allSeries[0].values],
    seriesB: [...allSeries[1].values],
    nameA,
    nameB,
  };
}

export function detectExperiment(dataset) {
  const structure = analyzeStructure(dataset);
  const columnNames = (dataset.columns || []).map((column) => `${column.name} ${column.label || ""}`);
  const searchable = `${dataset.name || ""} ${columnNames.join(" ")}`.toLowerCase();
  const numericCount = structure.numericColumns.length;
  const categoricalCount = structure.categoricalColumns.length;
  const lowCardTargets = structure.categoricalColumns.filter((name) => {
    const cardinality = distinctValues(dataset.rows || [], name).length;
    return cardinality >= 2
      && cardinality <= Math.min(20, Math.max(3, Math.floor((dataset.rows || []).length * 0.7)));
  });
  const hasTimeHint = /(dtw|time|date|day|d\d|month|sequence|series|temperature|温度|日期|时间|第.{0,2}天)/i.test(searchable);
  const hasTreeHint = /(tree|decision|class|target|label|play|buys|购买|决策|分类|预测)/i.test(searchable);
  const hasClusterHint = /(cluster|segment|customer|mall|member|聚类|客户|会员|画像)/i.test(searchable);
  const hasPcaHint = /(pca|iris|principal|主成分|鸢尾)/i.test(searchable);
  const dtwConfig = inferDTWConfig(dataset);
  const sampleExperiment = dataset.source === "sample"
    ? (dataset.experiment === "clustering" ? "cluster" : dataset.experiment)
    : "";
  const fixedSample = EXPERIMENT_ORDER.includes(sampleExperiment) ? sampleExperiment : "";

  let experiment = "gower";
  let reason = "数据同时包含数值与类别属性，Gower 能直接处理混合类型。";
  let confidence = "匹配";

  if (fixedSample) {
    experiment = fixedSample;
    reason = "这是与该实验配套的课程示例，字段和规模已按教学目标整理。";
    confidence = "示例预设";
  } else if (dtwConfig.eligible && dtwConfig.mode === "long" && hasTimeHint) {
    experiment = "dtw";
    reason = "字段包含重复的序列分组、时间顺序和数值观测，应按长表进行 DTW 对齐。";
    confidence = "高度匹配";
  } else if (dtwConfig.eligible && dtwConfig.mode === "wide" && dtwConfig.orderField && hasTimeHint) {
    experiment = "dtw";
    reason = "字段结构是“顺序列 + 多条数值序列”，适合按宽表比较形状。";
    confidence = "高度匹配";
  } else if (hasTimeHint && numericCount >= 1 && dataset.rows.length >= 4) {
    experiment = "dtw";
    reason = "名称与字段包含时间或序列线索，且存在可比较的数值观测。";
    confidence = "高度匹配";
  } else if ((hasTreeHint || categoricalCount > numericCount) && lowCardTargets.length && dataset.rows.length >= 6) {
    experiment = "trees";
    reason = `存在低基数的类别字段「${lowCardTargets[lowCardTargets.length - 1]}」，可作为分类目标比较三种树。`;
    confidence = hasTreeHint ? "高度匹配" : "匹配";
  } else if ((hasPcaHint || hasClusterHint) && numericCount >= 2) {
    experiment = hasClusterHint && !hasPcaHint ? "cluster" : "pca";
    reason = experiment === "cluster"
      ? "包含多个数值特征且样本量适合分组，可同时比较中心点、层次和密度聚类。"
      : "包含多个数值特征，PCA 能展示标准化后的主要方差方向。";
    confidence = "高度匹配";
  } else if (numericCount >= 2 && categoricalCount === 0 && dataset.rows.length >= 6) {
    experiment = "pca";
    reason = "全部字段（或用于分析的主要字段）为数值型，适合先从主成分观察整体结构。";
    confidence = "匹配";
  } else if (numericCount >= 2 && dataset.rows.length >= 10) {
    experiment = "gower";
    reason = "数值与类别字段并存，Gower 可以直接把两类信息组合成距离。";
    confidence = "匹配";
  }

  const alternatives = EXPERIMENT_ORDER
    .filter((item) => item !== experiment)
    .filter((item) => {
      if (item === "dtw") {
        return (numericCount >= 2 && dataset.rows.length >= 4)
          || (dtwConfig.mode === "long" && dtwConfig.eligible)
          || (dtwConfig.mode === "wide" && dtwConfig.eligible);
      }
      if (item === "trees") return lowCardTargets.length > 0;
      if (item === "pca" || item === "cluster") return numericCount >= 2 && dataset.rows.length >= 5;
      return dataset.rows.length >= 3;
    })
    .slice(0, 2);
  return { experiment, reason, confidence, alternatives, structure };
}
