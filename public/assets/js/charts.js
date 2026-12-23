const THEME = {
  ink: "#1d2c27",
  muted: "#65716b",
  paper: "#fffdf8",
  line: "#d9d3c5",
  orange: "#e7602a",
  teal: "#18786f",
  blue: "#315fc7",
  mustard: "#c49322",
  rose: "#b64d65",
  grid: "#e9e3d7",
};

const PALETTE = [
  THEME.orange,
  THEME.teal,
  THEME.blue,
  THEME.mustard,
  THEME.rose,
  "#6e5aa8",
  "#4b8f4f",
  "#c06c84",
  "#607d8b",
  "#8b6f47",
];

const FONT_FAMILY = '"Noto Sans SC", "Microsoft YaHei", "PingFang SC", sans-serif';

function esc(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function finite(value, fallback = 0) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function numericOrNull(value) {
  if (value == null || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function percent(value) {
  const number = finite(value);
  return number <= 1.000001 && number >= -1.000001 ? number * 100 : number;
}

function round(value, digits = 3) {
  const number = finite(value);
  if (number === 0) return 0;
  const scale = 10 ** digits;
  return Math.round(number * scale) / scale;
}

function safeName(item, index, prefix = "样本") {
  const value = item?.label ?? item?.name ?? item;
  return String(value ?? `${prefix} ${index + 1}`);
}

function tooltipBase(trigger = "item") {
  return {
    trigger,
    confine: true,
    backgroundColor: "rgba(29, 44, 39, 0.96)",
    borderWidth: 0,
    textStyle: { color: "#fffdf8", fontSize: 12, fontFamily: FONT_FAMILY },
    extraCssText: "border-radius:10px;box-shadow:0 12px 30px rgba(29,44,39,.18);max-width:320px;white-space:normal;",
  };
}

function categoryAxis(data, name = "", options = {}) {
  return {
    type: "category",
    data,
    name,
    nameTextStyle: { color: THEME.muted, fontSize: 11 },
    axisLine: { lineStyle: { color: THEME.line } },
    axisTick: { show: false },
    axisLabel: {
      color: THEME.muted,
      fontSize: 11,
      hideOverlap: true,
      interval: options.interval ?? "auto",
      rotate: options.rotate ?? 0,
    },
    splitLine: { show: false },
    ...options,
  };
}

function valueAxis(name = "", options = {}) {
  return {
    type: "value",
    name,
    nameTextStyle: { color: THEME.muted, fontSize: 11 },
    axisLine: { show: false },
    axisTick: { show: false },
    axisLabel: { color: THEME.muted, fontSize: 11 },
    splitLine: { lineStyle: { color: THEME.grid, type: "dashed" } },
    ...options,
  };
}

function baseOption(title, subtitle = "") {
  return {
    animationDuration: 480,
    animationEasing: "cubicOut",
    backgroundColor: "transparent",
    color: PALETTE,
    aria: { enabled: true },
    textStyle: { fontFamily: FONT_FAMILY, color: THEME.ink },
    title: {
      text: title,
      subtext: subtitle,
      left: 4,
      top: 0,
      textStyle: { color: THEME.ink, fontFamily: FONT_FAMILY, fontWeight: 650, fontSize: 15 },
      subtextStyle: { color: THEME.muted, fontFamily: FONT_FAMILY, fontSize: 11 },
    },
  };
}

function emptyStateGraphic(message) {
  return [{
    type: "text",
    left: "center",
    top: "middle",
    silent: true,
    style: {
      text: message,
      fill: THEME.muted,
      fontFamily: FONT_FAMILY,
      fontSize: 13,
      fontWeight: 500,
      textAlign: "center",
      lineHeight: 20,
    },
  }];
}

function formatMatrixValue(mode, value) {
  const label = mode === "similarity" ? "相似度" : "距离";
  const numeric = numericOrNull(value);
  return numeric == null
    ? "不可比较（两个样本没有共同的有效字段）"
    : `${label} ${round(numeric, 4)}`;
}

export function gowerHeatmapOption(result, mode = "distance") {
  const matrix = (mode === "similarity" ? result?.similarity : result?.matrix) || [];
  const names = result?.labels || result?.sampleNames || matrix.map((_, index) => `样本 ${index + 1}`);
  const data = [];
  matrix.forEach((row, y) => {
    row.forEach((value, x) => {
      const numeric = numericOrNull(value);
      data.push({
        value: [x, y, numeric == null ? null : round(numeric, 4)],
        pair: `${names[x]} ↔ ${names[y]}`,
        itemStyle: numeric == null ? { color: "#ddd8ce" } : undefined,
      });
    });
  });
  const isSimilarity = mode === "similarity";
  return {
    ...baseOption(
      isSimilarity ? "Gower 相似矩阵" : "Gower 相异度矩阵",
      isSimilarity
        ? "由 1 − 距离得到，颜色越深越相似；灰色表示没有共同有效字段"
        : "对角线为 0，颜色越深表示差异越大；灰色表示没有共同有效字段",
    ),
    grid: { left: 88, right: 72, top: 62, bottom: 74 },
    tooltip: {
      ...tooltipBase(),
      formatter: (params) => {
        const point = params.data;
        return `<strong>${esc(point.pair)}</strong><br>${esc(formatMatrixValue(mode, point.value[2]))}`;
      },
    },
    xAxis: categoryAxis(names, "样本", { rotate: names.length > 14 ? 45 : 0 }),
    yAxis: categoryAxis(names, "样本", { inverse: true }),
    visualMap: {
      min: 0,
      max: 1,
      calculable: false,
      orient: "vertical",
      right: 4,
      top: "middle",
      text: isSimilarity ? ["更相似", "更相异"] : ["距离大", "距离小"],
      textStyle: { color: THEME.muted, fontSize: 10 },
      inRange: {
        color: isSimilarity
          ? ["#f6f1e7", "#b9d9d2", "#18786f", "#0c4f4b"]
          : ["#f8f4eb", "#f5cfae", "#e7602a", "#7a2d1d"],
      },
    },
    series: [{
      name: isSimilarity ? "相似度" : "Gower 距离",
      type: "heatmap",
      data,
      progressive: 0,
      emphasis: { itemStyle: { borderColor: THEME.ink, borderWidth: 2 } },
      itemStyle: { borderColor: "rgba(255,253,248,.55)", borderWidth: 1, borderRadius: 3 },
    }],
  };
}

export function gowerNearestOption(result, features = []) {
  const names = result?.labels || result?.sampleNames || [];
  const nearest = result?.nearest || [];
  const ordered = nearest
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => item && numericOrNull(item.distance) != null)
    .map(({ item, index }) => {
      const targetIndex = numericOrNull(
        item.nearestIndex ?? item.targetIndex ?? item.sampleIndex ?? item.index,
      );
      const distance = numericOrNull(item.distance);
      const similarity = numericOrNull(item.similarity ?? 1 - distance);
      return {
        source: names[index] || `样本 ${index + 1}`,
        target: names[targetIndex]
          || (targetIndex == null ? "无可用最近邻" : `样本 ${targetIndex + 1}`),
        distance,
        similarity,
      };
    })
    .sort((a, b) => a.distance - b.distance)
    .slice(0, 16);
  const unavailable = ordered.length === 0;
  return {
    ...baseOption(
      "最相似样本排行",
      unavailable
        ? "没有可比较的样本对，可能是样本缺少共同有效字段"
        : `共比较 ${finite(result?.n)} 个样本；最多展示距离最小的 16 组`,
    ),
    graphic: unavailable
      ? emptyStateGraphic("当前没有可计算的最近邻距离")
      : undefined,
    grid: { left: 76, right: 36, top: 68, bottom: 58 },
    tooltip: {
      ...tooltipBase("axis"),
      axisPointer: { type: "shadow" },
      formatter: (items) => {
        const item = items?.[0]?.data;
        if (!item) return "";
        return `<strong>${esc(item.name)}</strong><br>最近邻：${esc(item.target)}<br>距离：${round(item.value, 4)}<br>相似度：${round(item.similarity, 4)}`;
      },
    },
    xAxis: valueAxis("到最近邻的 Gower 距离", { min: 0 }),
    yAxis: categoryAxis(unavailable ? [] : ordered.map((item) => item.source), "", {
      inverse: true,
      axisLabel: { color: THEME.muted, fontSize: 10, width: 68, overflow: "truncate" },
    }),
    series: [{
      type: "bar",
      barWidth: 12,
      data: ordered.map((item) => ({
        value: round(item.distance, 4),
        name: item.source,
        target: item.target,
        similarity: item.similarity,
      })),
      itemStyle: {
        borderRadius: [0, 8, 8, 0],
        color: {
          type: "linear",
          x: 0, y: 0, x2: 1, y2: 0,
          colorStops: [{ offset: 0, color: "#f2b38f" }, { offset: 1, color: THEME.orange }],
        },
      },
      label: {
        show: true,
        position: "right",
        color: THEME.muted,
        fontSize: 10,
        formatter: (params) => round(params.value, 3),
      },
    }],
  };
}

export function gowerDistributionOption(result) {
  let labels = [];
  let counts = [];
  let center = null;
  const distanceDistribution = result?.distanceDistribution;
  if (distanceDistribution && Array.isArray(distanceDistribution.counts)) {
    counts = distanceDistribution.counts;
    labels = Array.isArray(distanceDistribution.bins)
      ? distanceDistribution.bins.map((bin) => (
        typeof bin === "string" ? bin : `${round(bin.from, 2)}–${round(bin.to, 2)}`
      ))
      : counts.map((_, index) => `${index + 1}`);
  }
  const distribution = labels.length && counts.length ? null : result?.distributions;
  if (distribution && !Array.isArray(distribution)) {
    labels = distribution.labels || distribution.bins || [];
    counts = distribution.counts || distribution.values || [];
    center = distribution.center ?? distribution.binCenter ?? null;
  } else if (Array.isArray(distribution)) {
    labels = distribution.map((item, index) => item.label ?? item.bin ?? `${index + 1}`);
    counts = distribution.map((item) => item.count ?? item.value ?? 0);
  } else if (Array.isArray(result?.distributions?.distance)) {
    const distanceDistribution = result.distributions.distance;
    labels = distanceDistribution.map((item, index) => item.label ?? `${index + 1}`);
    counts = distanceDistribution.map((item) => item.count ?? item.value ?? 0);
  }
  if (!counts.length) {
    const values = [];
    const matrix = result?.matrix || [];
    for (let row = 0; row < matrix.length; row += 1) {
      for (let col = row + 1; col < matrix[row].length; col += 1) {
        const distance = numericOrNull(matrix[row][col]);
        if (distance != null) values.push(distance);
      }
    }
    if (values.length) {
      const binCount = Math.min(10, Math.max(4, Math.ceil(Math.sqrt(values.length))));
      const min = Math.min(...values);
      const max = Math.max(...values);
      const width = (max - min || 1) / binCount;
      const bins = Array.from({ length: binCount }, (_, index) => ({
        label: `${round(min + index * width, 2)}–${round(min + (index + 1) * width, 2)}`,
        count: 0,
      }));
      values.forEach((value) => {
        const bin = Math.min(binCount - 1, Math.floor((value - min) / width));
        bins[bin].count += 1;
      });
      labels = bins.map((item) => item.label);
      counts = bins.map((item) => item.count);
    }
  }
  const unavailable = counts.length === 0;
  return {
    ...baseOption(
      "样本对距离分布",
      unavailable
        ? "没有可计算的有效样本对距离"
        : "观察大多数样本对是接近还是远离，以及是否存在异常差异",
    ),
    graphic: unavailable
      ? emptyStateGraphic("当前没有可计算的有效样本对距离")
      : undefined,
    grid: { left: 56, right: 28, top: 68, bottom: 68 },
    tooltip: {
      ...tooltipBase("axis"),
      axisPointer: { type: "shadow" },
      formatter: (items) => {
        const item = items?.[0] || {};
        return `<strong>${esc(item.axisValue || labels[item.dataIndex])}</strong><br>${round(item.value)} 组样本对`;
      },
    },
    xAxis: categoryAxis(labels, "距离区间", { rotate: labels.length > 7 ? 28 : 0 }),
    yAxis: valueAxis("样本对数量", { minInterval: 1 }),
    series: [{
      type: "bar",
      data: counts.map((value) => ({ value, name: center ? "距离频数" : "样本对数" })),
      barMaxWidth: 34,
      itemStyle: {
        color: THEME.teal,
        borderRadius: [7, 7, 0, 0],
      },
      emphasis: { itemStyle: { color: THEME.orange } },
    }],
  };
}

export function pcaScreeOption(result) {
  const features = result?.features || [];
  const names = result?.componentNames || features.map((_, index) => `PC${index + 1}`);
  const explained = (result?.explained || []).map((value) => round(percent(value), 2));
  const cumulative = (result?.cumulative || []).map((value) => round(percent(value), 2));
  return {
    ...baseOption("主成分方差解释率", "柱形表示单个主成分，折线表示累计保留的信息量"),
    grid: { left: 58, right: 58, top: 68, bottom: 48 },
    legend: {
      top: 30,
      right: 12,
      itemWidth: 12,
      itemHeight: 8,
      textStyle: { color: THEME.muted, fontSize: 11 },
    },
    tooltip: {
      ...tooltipBase("axis"),
      axisPointer: { type: "shadow" },
      valueFormatter: (value) => `${value}%`,
    },
    xAxis: categoryAxis(names, "主成分"),
    yAxis: [
      valueAxis("单维解释率", { max: 100, axisLabel: { formatter: "{value}%", color: THEME.muted } }),
      valueAxis("累计解释率", { max: 100, axisLabel: { formatter: "{value}%", color: THEME.muted }, splitLine: { show: false } }),
    ],
    series: [
      {
        name: "单个主成分",
        type: "bar",
        barMaxWidth: 36,
        data: explained,
        itemStyle: { color: THEME.orange, borderRadius: [8, 8, 2, 2] },
        label: { show: explained.length <= 6, position: "top", color: THEME.muted, fontSize: 10, formatter: "{c}%" },
      },
      {
        name: "累计解释率",
        type: "line",
        yAxisIndex: 1,
        data: cumulative,
        smooth: 0.25,
        symbol: "circle",
        symbolSize: 8,
        lineStyle: { color: THEME.teal, width: 3 },
        itemStyle: { color: THEME.teal, borderColor: THEME.paper, borderWidth: 2 },
        areaStyle: {
          color: {
            type: "linear", x: 0, y: 0, x2: 0, y2: 1,
            colorStops: [{ offset: 0, color: "rgba(24,120,111,.25)" }, { offset: 1, color: "rgba(24,120,111,.01)" }],
          },
        },
      },
    ],
  };
}

function resolveColorValues(result, rows, colorField) {
  if (!colorField) return [];
  if (Array.isArray(result?.colorValues)) return result.colorValues;
  const indices = result?.rowIndices || result?.retainedIndices;
  if (Array.isArray(indices)) return indices.map((index) => rows?.[index]?.[colorField]).filter((value) => value != null);
  if (rows?.length === result?.scores?.length) return rows.map((row) => row?.[colorField]);
  return (result?.scores || []).map((_, index) => rows?.[index]?.[colorField]);
}

export function pcaScatterOption(result, rows = [], colorField = "") {
  const scores = result?.scores || [];
  const labels = result?.sampleNames || result?.labels || [];
  const sourceRows = rows?.length ? rows : (result?.rows || []);
  const colors = resolveColorValues(result, sourceRows, colorField);
  const uniqueColors = [...new Set(colors.filter((value) => value != null).map(String))];
  const series = [];
  if (uniqueColors.length > 1) {
    uniqueColors.forEach((color, colorIndex) => {
      const points = [];
      scores.forEach((score, index) => {
        if (String(colors[index] ?? "") !== color) return;
        points.push({
          value: [round(score?.[0], 4), round(score?.[1], 4)],
          name: labels[index] || `样本 ${index + 1}`,
          group: color,
        });
      });
      series.push({
        name: color,
        type: "scatter",
        data: points,
        symbolSize: 10,
        itemStyle: { color: PALETTE[colorIndex % PALETTE.length], opacity: 0.84, borderColor: THEME.paper, borderWidth: 1.5 },
        emphasis: { scale: 1.45, focus: "series" },
      });
    });
  } else {
    series.push({
      name: "样本得分",
      type: "scatter",
      data: scores.map((score, index) => ({
        value: [round(score?.[0], 4), round(score?.[1], 4)],
        name: labels[index] || `样本 ${index + 1}`,
      })),
      symbolSize: 10,
      itemStyle: { color: THEME.blue, opacity: 0.82, borderColor: THEME.paper, borderWidth: 1.5 },
      emphasis: { scale: 1.45 },
    });
  }
  const first = round(percent(result?.explained?.[0] ?? 0), 1);
  const second = round(percent(result?.explained?.[1] ?? 0), 1);
  return {
    ...baseOption("主成分得分平面", `PC1 解释 ${first}% · PC2 解释 ${second}%${colorField ? ` · 按「${colorField}」着色` : ""}`),
    grid: { left: 62, right: 34, top: 76, bottom: 56 },
    legend: uniqueColors.length > 1
      ? { top: 38, left: 8, type: "scroll", itemWidth: 10, itemHeight: 10, textStyle: { color: THEME.muted, fontSize: 11 } }
      : undefined,
    tooltip: {
      ...tooltipBase(),
      formatter: (params) => {
        const point = params.data;
        return `<strong>${esc(point.name)}</strong>${point.group ? `<br>分组：${esc(point.group)}` : ""}<br>PC1：${point.value[0]}<br>PC2：${point.value[1]}`;
      },
    },
    xAxis: valueAxis(`PC1（${first}%）`, { nameLocation: "middle", nameGap: 32 }),
    yAxis: valueAxis(`PC2（${second}%）`, { nameLocation: "middle", nameGap: 42 }),
    series,
  };
}

function loadingPair(result, featureIndex) {
  const row = result?.loadings?.[featureIndex];
  const featureCount = result?.features?.length || 0;
  const componentCount = result?.values?.length || 0;
  const vectors = result?.vectors || [];
  const values = result?.values || [];
  let componentMajor = result?.loadingLayout === "component-major";
  if (!result?.loadingLayout && featureCount > 2 && Array.isArray(row)) {
    let featureError = 0;
    let componentError = 0;
    for (let feature = 0; feature < Math.min(featureCount, 4); feature += 1) {
      for (let component = 0; component < Math.min(componentCount, 2); component += 1) {
        const expected = finite(vectors?.[component]?.[feature]) * Math.sqrt(Math.max(finite(values?.[component], 1), 0));
        featureError += Math.abs(finite(result?.loadings?.[feature]?.[component]) - expected);
        componentError += Math.abs(finite(result?.loadings?.[component]?.[feature]) - expected);
      }
    }
    componentMajor = componentError + 1e-10 < featureError;
  }
  if (componentMajor) {
    return [
      finite(result?.loadings?.[0]?.[featureIndex]),
      finite(result?.loadings?.[1]?.[featureIndex]),
    ];
  }
  if (Array.isArray(row)) return [finite(row[0]), finite(row[1])];
  if (row && typeof row === "object") {
    return [
      finite(row.pc1 ?? row.PC1 ?? row.component0 ?? row[0]),
      finite(row.pc2 ?? row.PC2 ?? row.component1 ?? row[1]),
    ];
  }
  const eigenvalue0 = finite(result?.values?.[0], 1);
  const eigenvalue1 = finite(result?.values?.[1], 1);
  return [
    finite(result?.vectors?.[0]?.[featureIndex]) * Math.sqrt(Math.max(eigenvalue0, 0)),
    finite(result?.vectors?.[1]?.[featureIndex]) * Math.sqrt(Math.max(eigenvalue1, 0)),
  ];
}

export function pcaLoadingsOption(result) {
  const features = result?.features || [];
  const names = features.map((feature, index) => safeName(feature, index, "特征"));
  const pc1 = features.map((_, index) => round(loadingPair(result, index)[0], 4));
  const pc2 = features.map((_, index) => round(loadingPair(result, index)[1], 4));
  return {
    ...baseOption("特征载荷对比", "载荷绝对值越大，该特征对相应主成分的贡献越明显"),
    grid: { left: 96, right: 36, top: 68, bottom: 46 },
    legend: { top: 30, right: 10, itemWidth: 12, itemHeight: 8, textStyle: { color: THEME.muted, fontSize: 11 } },
    tooltip: {
      ...tooltipBase("axis"),
      axisPointer: { type: "shadow" },
      formatter: (items) => {
        const feature = names[items?.[0]?.dataIndex] || "";
        return `<strong>${esc(feature)}</strong>${items.map((item) => `<br>${esc(item.seriesName)}：${round(item.value, 4)}`).join("")}`;
      },
    },
    xAxis: valueAxis("载荷值"),
    yAxis: categoryAxis(names, "", { inverse: true }),
    series: [
      { name: "PC1", type: "bar", data: pc1, barMaxWidth: 15, itemStyle: { color: THEME.orange, borderRadius: [0, 5, 5, 0] } },
      { name: "PC2", type: "bar", data: pc2, barMaxWidth: 15, itemStyle: { color: THEME.teal, borderRadius: [0, 5, 5, 0] } },
    ],
  };
}

export function pcaCorrelationOption(result) {
  const features = result?.features || [];
  const names = features.map((feature, index) => safeName(feature, index, "特征"));
  const matrix = result?.correlationMatrix || [];
  const data = [];
  matrix.forEach((row, y) => row.forEach((value, x) => data.push([x, y, round(value, 3)])));
  return {
    ...baseOption("原始特征相关性", "接近 1 为强正相关，接近 −1 为强负相关"),
    grid: { left: 100, right: 76, top: 68, bottom: 96 },
    tooltip: { ...tooltipBase(), formatter: (params) => `<strong>${esc(names[params.data[0]])} × ${esc(names[params.data[1]])}</strong><br>相关系数：${params.data[2]}` },
    xAxis: categoryAxis(names, "", { rotate: names.length > 5 ? 35 : 0 }),
    yAxis: categoryAxis(names, "", { inverse: true }),
    visualMap: {
      min: -1, max: 1, right: 8, top: "middle", orient: "vertical",
      inRange: { color: ["#315fc7", "#f8f4eb", "#e7602a"] },
      textStyle: { color: THEME.muted, fontSize: 10 },
    },
    series: [{ type: "heatmap", data, itemStyle: { borderColor: THEME.paper, borderWidth: 2, borderRadius: 4 } }],
  };
}

export function dtwSeriesOption(seriesA = [], seriesB = [], nameA = "序列 A", nameB = "序列 B") {
  const length = Math.max(seriesA.length, seriesB.length);
  const positions = Array.from({ length }, (_, index) => index + 1);
  return {
    ...baseOption("原始序列形状", "先观察峰值、谷值与节奏差异，再查看 DTW 允许的时间轴伸缩"),
    grid: { left: 58, right: 28, top: 76, bottom: 48 },
    legend: { top: 36, right: 10, textStyle: { color: THEME.muted, fontSize: 11 } },
    tooltip: { ...tooltipBase("axis") },
    xAxis: categoryAxis(positions, "序列位置"),
    yAxis: valueAxis("观测值"),
    series: [
      {
        name: nameA, type: "line", data: seriesA,
        smooth: false, connectNulls: true, symbol: "circle", symbolSize: 7,
        lineStyle: { width: 3, color: THEME.orange }, itemStyle: { color: THEME.orange },
      },
      {
        name: nameB, type: "line", data: seriesB,
        smooth: false, connectNulls: true, symbol: "diamond", symbolSize: 8,
        lineStyle: { width: 3, color: THEME.teal, type: "dashed" }, itemStyle: { color: THEME.teal },
      },
    ],
  };
}

export function dtwPathOption(result, nameA = "序列 A", nameB = "序列 B") {
  const path = result?.path || [];
  const points = path.map((step, index) => ({
    value: [finite(step.i), finite(step.j)],
    step: index + 1,
    total: finite(step.total ?? step.cost),
  }));
  const maxA = Math.max(0, ...points.map((point) => point.value[0]));
  const maxB = Math.max(0, ...points.map((point) => point.value[1]));
  return {
    ...baseOption("DTW 弯曲路径", `终点距离 ${round(result?.distance, 4)}；路径允许斜向、水平与竖直移动`),
    grid: { left: 60, right: 30, top: 74, bottom: 56 },
    tooltip: {
      ...tooltipBase(),
      formatter: (params) => {
        const point = params.data;
        return `<strong>第 ${point.step} 步</strong><br>${esc(nameA)} 位置 ${point.value[0]} → ${esc(nameB)} 位置 ${point.value[1]}<br>累计代价：${round(point.total, 4)}`;
      },
    },
    xAxis: valueAxis(`${nameA} 的位置`, { min: 0, max: maxA, minInterval: 1 }),
    yAxis: valueAxis(`${nameB} 的位置`, { min: 0, max: maxB, minInterval: 1 }),
    series: [{
      type: "line",
      data: points,
      step: false,
      symbol: path.length <= 24 ? "circle" : "none",
      symbolSize: 7,
      lineStyle: { color: THEME.blue, width: 3 },
      itemStyle: { color: THEME.blue, borderColor: THEME.paper, borderWidth: 1.5 },
      areaStyle: { color: "rgba(49,95,199,.06)" },
      markPoint: {
        symbol: "pin", symbolSize: 42,
        data: [
          { name: "起点", coord: points[0]?.value || [0, 0], itemStyle: { color: THEME.orange } },
          ...(points.length > 1 ? [{ name: "终点", coord: points.at(-1).value, itemStyle: { color: THEME.teal } }] : []),
        ],
        label: { show: false },
      },
    }],
  };
}

export function dtwCostMatrixOption(result) {
  const matrix = result?.matrix || [];
  const rows = matrix.length;
  const cols = matrix[0]?.length || 0;
  const data = [];
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      data.push([col, row, round(matrix[row][col], 4)]);
    }
  }
  const pathPoints = (result?.path || []).map((step) => [finite(step.j), finite(step.i), round(step.total, 4)]);
  return {
    ...baseOption("累计代价矩阵", "每个单元格是从起点到当前位置的最小累计代价，折线标记最终回溯路径"),
    grid: { left: 62, right: 72, top: 70, bottom: 56 },
    tooltip: {
      ...tooltipBase(),
      formatter: (params) => {
        if (params.seriesType === "line") {
          return `<strong>最优路径</strong><br>A 位置 ${params.data[0]} ↔ B 位置 ${params.data[1]}<br>累计代价 ${params.data[2]}`;
        }
        return `<strong>矩阵单元</strong><br>A 位置 ${params.data[0]} · B 位置 ${params.data[1]}<br>累计代价 ${round(params.data[2], 4)}`;
      },
    },
    xAxis: categoryAxis(Array.from({ length: cols }, (_, index) => index + 1), "序列 B 位置"),
    yAxis: categoryAxis(Array.from({ length: rows }, (_, index) => index + 1), "序列 A 位置", { inverse: true }),
    visualMap: {
      min: 0, max: Math.max(0.0001, ...data.map((item) => item[2])), orient: "vertical", right: 4, top: "middle",
      inRange: { color: ["#f8f4eb", "#f2c68f", "#e7602a", "#7a2d1d"] },
      textStyle: { color: THEME.muted, fontSize: 10 },
    },
    series: [
      {
        name: "累计代价", type: "heatmap", data,
        itemStyle: { borderColor: "rgba(255,253,248,.5)", borderWidth: 1, borderRadius: 2 },
      },
      {
        name: "最优路径", type: "line", data: pathPoints,
        coordinateSystem: "cartesian2d", symbol: "circle", symbolSize: 6,
        lineStyle: { color: "#fffdf8", width: 4, shadowBlur: 5, shadowColor: "rgba(0,0,0,.35)" },
        itemStyle: { color: THEME.blue, borderColor: "#fffdf8", borderWidth: 1.5 },
        z: 10,
      },
    ],
  };
}

function treeChildren(node) {
  const entries = [];
  if (Array.isArray(node?.branches)) {
    node.branches.forEach((branch, index) => {
      const child = branch?.child || branch?.node || branch;
      const value = branch?.value ?? branch?.label ?? child?.value;
      entries.push({ condition: value == null ? `分支 ${index + 1}` : `= ${value}`, child });
    });
  } else if (node?.branches && typeof node.branches === "object") {
    Object.entries(node.branches).forEach(([value, child]) => entries.push({ condition: `= ${value}`, child }));
  } else if (node?.left || node?.right) {
    if (node.split === "subset") {
      const values = (node.leftValues || []).join("、");
      if (node.left) entries.push({ condition: `∈ {${values}}`, child: node.left });
      if (node.right) entries.push({ condition: `∉ {${values}}`, child: node.right });
    } else {
      if (node.left) entries.push({ condition: `≤ ${round(node.threshold, 4)}`, child: node.left });
      if (node.right) entries.push({ condition: `> ${round(node.threshold, 4)}`, child: node.right });
    }
  } else if (Array.isArray(node?.children)) {
    node.children.forEach((child, index) => entries.push({ condition: child?.condition || `分支 ${index + 1}`, child }));
  }
  return entries;
}

function treeDisplayNode(node, prefix = "", inheritedCondition = "") {
  if (!node) return { name: "空节点", detail: "无数据" };
  const samples = finite(node.samples ?? node.count ?? 0);
  if (node.leaf || !treeChildren(node).length) {
    const prediction = node.prediction ?? node.label ?? node.value ?? "—";
    const purity = node.impurity == null ? "" : ` · 不纯度 ${round(node.impurity, 3)}`;
    return {
      name: `${inheritedCondition ? `${inheritedCondition}\n` : ""}${prefix}预测：${prediction}`,
      detail: `叶节点 · 样本 ${samples}${purity}`,
      prediction,
      samples,
      symbolSize: Math.min(34, Math.max(19, 16 + Math.sqrt(samples) * 2.5)),
      itemStyle: { color: THEME.teal, borderColor: THEME.paper, borderWidth: 2 },
    };
  }
  const title = node.featureType === "numeric" || node.threshold != null
    ? `${node.feature} ≤ ${round(node.threshold, 3)}`
    : `${node.feature} ?`;
  const criterion = node.criterion || "";
  const gain = node.gainRatio ?? node.gain;
  return {
    name: `${inheritedCondition ? `${inheritedCondition}\n` : ""}${prefix}${title}\n样本 ${samples}`,
    detail: `分裂字段：${node.feature || "—"} · 准则：${criterion || "—"}${gain == null ? "" : ` · 增益 ${round(gain, 4)}`} · 样本 ${samples}`,
    feature: node.feature,
    samples,
    symbolSize: Math.min(40, Math.max(22, 18 + Math.sqrt(samples) * 2.5)),
    itemStyle: { color: THEME.orange, borderColor: THEME.paper, borderWidth: 2 },
    children: treeChildren(node).map((entry) => treeDisplayNode(entry.child, "", entry.condition)),
  };
}

export function treeOption(tree, label = "决策树") {
  const data = tree ? treeDisplayNode(tree) : { name: "暂无树结构" };
  return {
    ...baseOption(`${label} · 树结构`, "节点显示分裂规则、样本量；点击或拖动可查看完整分支"),
    tooltip: {
      ...tooltipBase(),
      formatter: (params) => `<strong>${esc(params.data?.prediction || params.data?.feature || label)}</strong><br>${esc(params.data?.detail || "")}`,
    },
    series: [{
      type: "tree",
      data: [data],
      top: 70,
      left: 72,
      bottom: 28,
      right: 72,
      orient: "LR",
      roam: true,
      expandAndCollapse: true,
      initialTreeDepth: 6,
      edgeShape: "curve",
      edgeForkPosition: "50%",
      symbol: "roundRect",
      edgeSymbol: ["none", "circle"],
      edgeSymbolSize: [0, 5],
      lineStyle: { color: "#b5ab98", width: 1.5, curveness: 0.5 },
      label: {
        position: "right",
        verticalAlign: "middle",
        align: "left",
        distance: 10,
        color: THEME.ink,
        fontSize: 11,
        lineHeight: 17,
        backgroundColor: "rgba(255,253,248,.9)",
        borderRadius: 5,
        padding: [4, 6],
      },
      leaves: { label: { position: "right", verticalAlign: "middle", align: "left", distance: 10 } },
      emphasis: { focus: "descendant" },
      animationDuration: 500,
      animationDurationUpdate: 520,
    }],
  };
}

export function treeCompareOption(compareResults = []) {
  const names = compareResults.map((item) => item.label || item.algorithm?.toUpperCase() || "模型");
  const hasLoo = (item) => (
    item?.loo
    && !item.loo.skipped
    && numericOrNull(item.loo.accuracy) != null
    && numericOrNull(item.loo.macroF1) != null
  );
  const useLoo = compareResults.some(hasLoo);
  const metric = (item, key) => {
    const value = useLoo
      ? (hasLoo(item) ? item.loo[key] : null)
      : item?.[key];
    const numeric = numericOrNull(value);
    return numeric == null ? null : round(percent(numeric), 1);
  };
  const accuracy = compareResults.map((item) => metric(item, "accuracy"));
  const macroF1 = compareResults.map((item) => metric(item, "macroF1"));
  const nodes = compareResults.map((item) => finite(item.nodeCount));
  return {
    ...baseOption(
      "三种决策树准则对比",
      useLoo ? "同一数据与参数下比较留一法准确率与宏 F1，同时展示树节点数" : "同一数据与参数下比较训练表现、宏 F1 与树规模",
    ),
    grid: { left: 58, right: 58, top: 82, bottom: 48 },
    legend: { top: 38, right: 8, itemWidth: 12, itemHeight: 8, textStyle: { color: THEME.muted, fontSize: 11 } },
    tooltip: { ...tooltipBase("axis"), axisPointer: { type: "shadow" } },
    xAxis: categoryAxis(names, ""),
    yAxis: [
      valueAxis("评估指标", { max: 100, axisLabel: { formatter: "{value}%", color: THEME.muted } }),
      valueAxis("节点数", { min: 0, minInterval: 1, splitLine: { show: false } }),
    ],
    series: [
      { name: useLoo ? "留一准确率" : "训练准确率", type: "bar", barMaxWidth: 30, data: accuracy, itemStyle: { color: THEME.orange, borderRadius: [7, 7, 2, 2] } },
      { name: useLoo ? "留一宏 F1" : "训练宏 F1", type: "bar", barMaxWidth: 30, data: macroF1, itemStyle: { color: THEME.teal, borderRadius: [7, 7, 2, 2] } },
      {
        name: "树节点数", type: "line", yAxisIndex: 1, data: nodes,
        smooth: false, symbol: "diamond", symbolSize: 9,
        lineStyle: { color: THEME.blue, width: 2.5 }, itemStyle: { color: THEME.blue },
      },
    ],
  };
}

export function treeImportanceOption(item) {
  let importance = item?.featureImportance || [];
  if (!Array.isArray(importance)) {
    importance = Object.entries(importance).map(([name, value]) => ({ name, value }));
  }
  const ordered = importance
    .map((entry) => ({
      name: entry.name ?? entry.feature ?? "特征",
      value: finite(entry.value ?? entry.importance ?? entry.score),
    }))
    .sort((a, b) => a.value - b.value)
    .slice(-12);
  return {
    ...baseOption(`${item?.label || "模型"} · 特征重要性`, "按准则下降的加权和排序，仅反映当前树使用方式"),
    grid: { left: 88, right: 42, top: 68, bottom: 36 },
    tooltip: { ...tooltipBase("axis"), axisPointer: { type: "shadow" } },
    xAxis: valueAxis("重要性"),
    yAxis: categoryAxis(ordered.map((entry) => entry.name), ""),
    series: [{
      type: "bar", barMaxWidth: 18, data: ordered.map((entry) => round(entry.value, 4)),
      itemStyle: { color: THEME.mustard, borderRadius: [0, 8, 8, 0] },
      label: { show: true, position: "right", color: THEME.muted, fontSize: 10, formatter: (params) => round(params.value, 3) },
    }],
  };
}

export function confusionMatrixOption(item) {
  const labels = item?.labels || [];
  const matrix = item?.confusionMatrix || [];
  const data = [];
  matrix.forEach((row, y) => row.forEach((value, x) => data.push([x, y, finite(value)])));
  const isLoo = item?.loo && !item.loo.skipped;
  return {
    ...baseOption(`${item?.label || "模型"} · ${isLoo ? "留一法混淆矩阵" : "训练集混淆矩阵"}`, "行表示真实类别，列表示模型预测；对角线是正确判断"),
    grid: { left: 92, right: 80, top: 72, bottom: 80 },
    tooltip: {
      ...tooltipBase(),
      formatter: (params) => `<strong>真实：${esc(labels[params.data[1]] ?? "")}</strong><br>预测：${esc(labels[params.data[0]] ?? "")}<br>样本数：${params.data[2]}`,
    },
    xAxis: categoryAxis(labels, "预测类别", { rotate: labels.length > 5 ? 35 : 0 }),
    yAxis: categoryAxis(labels, "真实类别", { inverse: true }),
    visualMap: {
      min: 0, max: Math.max(1, ...data.map((point) => point[2])), right: 8, top: "middle", orient: "vertical",
      inRange: { color: ["#f8f4eb", "#b9d9d2", "#18786f", "#0c4f4b"] },
      textStyle: { color: THEME.muted, fontSize: 10 }, show: false,
    },
    series: [{
      type: "heatmap", data,
      label: { show: true, color: THEME.ink, fontWeight: 700, fontSize: 13 },
      itemStyle: { borderColor: THEME.paper, borderWidth: 3, borderRadius: 8 },
    }],
  };
}

function projectionPoint(point, fallback = [0, 0]) {
  if (Array.isArray(point)) return [finite(point[0]), finite(point[1])];
  return [
    finite(point?.x ?? point?.pc1 ?? point?.PC1 ?? point?.projection?.[0], fallback[0]),
    finite(point?.y ?? point?.pc2 ?? point?.PC2 ?? point?.projection?.[1], fallback[1]),
  ];
}

export function clusterScatterOption(result, projectionPoints = [], colorField = "") {
  const assignments = result?.assignments || [];
  const points = projectionPoints?.length
    ? projectionPoints
    : result?.projectionPoints?.length
      ? result.projectionPoints
      : (result?.standardizedRows || []).map((row) => [row?.[0] ?? 0, row?.[1] ?? 0]);
  const rowIndices = result?.rowIndices || result?.retainedIndices || [];
  const pointNames = points.map((point) => (
    point && !Array.isArray(point) ? point.name ?? point.label ?? point.id ?? null : null
  ));
  const labels = result?.labels || result?.sampleNames
    || (pointNames.some(Boolean) ? pointNames.map((name) => name ?? "样本") : null)
    || rowIndices.map((index) => `样本 ${index + 1}`);
  const clusterValues = [...new Set(assignments.map((value) => finite(value, -1)))].sort((a, b) => a - b);
  let groups = clusterValues.map((value) => ({ value, indices: [] }));
  if (
    colorField
    && projectionPoints?.length
    && projectionPoints.every((point) => point && !Array.isArray(point) && point[colorField] != null)
  ) {
    const map = new Map();
    projectionPoints.forEach((point, index) => {
      const key = String(point[colorField]);
      if (!map.has(key)) map.set(key, { value: key, label: key, indices: [] });
      map.get(key).indices.push(index);
    });
    groups = [...map.values()];
  } else {
    groups.forEach((group) => {
      assignments.forEach((value, index) => {
        if (finite(value, -1) === group.value) group.indices.push(index);
      });
    });
  }
  const series = groups.map((group, groupIndex) => {
    const isNoise = group.value === -1;
    const name = group.label ?? (isNoise ? "噪声（−1）" : `簇 ${group.value + 1}`);
    return {
      name,
      type: "scatter",
      data: group.indices.map((index, order) => {
        const pair = projectionPoint(points[index], [0, 0]);
        return {
          value: [round(pair[0], 4), round(pair[1], 4)],
          name: labels[index] || `样本 ${index + 1}`,
          cluster: assignments[index] ?? group.value,
        };
      }),
      symbol: isNoise ? "diamond" : (groupIndex % 3 === 0 ? "circle" : groupIndex % 3 === 1 ? "roundRect" : "triangle"),
      symbolSize: isNoise ? 9 : 11,
      itemStyle: {
        color: isNoise ? "#9aa19e" : PALETTE[groupIndex % PALETTE.length],
        opacity: isNoise ? 0.68 : 0.84,
        borderColor: THEME.paper,
        borderWidth: isNoise ? 1 : 1.5,
      },
      emphasis: { scale: 1.4, focus: "series" },
    };
  });
  return {
    ...baseOption(
      colorField ? `聚类与「${colorField}」对照` : "聚类结果分布",
      "二维位置只用于观察簇间分离、重叠和噪声点；高维聚类仍按全部所选特征计算",
    ),
    grid: { left: 60, right: 34, top: 78, bottom: 56 },
    legend: { top: 38, left: 8, type: "scroll", itemWidth: 10, itemHeight: 10, textStyle: { color: THEME.muted, fontSize: 11 } },
    tooltip: {
      ...tooltipBase(),
      formatter: (params) => {
        const cluster = finite(params.data?.cluster, -1);
        return `<strong>${esc(params.data?.name || "样本")}</strong><br>簇：${cluster < 0 ? "噪声点" : cluster + 1}<br>平面坐标：(${params.value?.[0]}, ${params.value?.[1]})`;
      },
    },
    xAxis: valueAxis(colorField ? `${colorField} X` : "投影维度 1"),
    yAxis: valueAxis(colorField ? `${colorField} Y` : "投影维度 2"),
    series,
  };
}

function silhouetteValues(result) {
  const assignments = result?.assignments || [];
  const effectiveClusters = new Set(
    assignments
      .map((label) => numericOrNull(label))
      .filter((label) => label != null && label >= 0),
  ).size;
  const hasAggregate = Boolean(result && Object.prototype.hasOwnProperty.call(result, "silhouette"));
  const aggregateValue = result?.silhouette;
  const aggregateNumber = numericOrNull(aggregateValue);
  const aggregateObject = aggregateValue && typeof aggregateValue === "object" && !Array.isArray(aggregateValue)
    ? aggregateValue
    : null;
  const aggregateObjectHasValue = aggregateObject
    && ["average", "mean", "score"].some((key) => Object.prototype.hasOwnProperty.call(aggregateObject, key));
  const aggregateObjectNumber = aggregateObjectHasValue
    ? numericOrNull(aggregateObject.average ?? aggregateObject.mean ?? aggregateObject.score)
    : null;

  if (assignments.length > 0 && effectiveClusters < 2) {
    return { values: [], average: null, unavailable: true };
  }
  if (hasAggregate && !Array.isArray(aggregateValue)) {
    if (aggregateValue == null) {
      return { values: [], average: null, unavailable: true };
    }
    if (typeof aggregateValue !== "object" && aggregateNumber == null) {
      return { values: [], average: null, unavailable: true };
    }
    if (aggregateObject && aggregateObjectHasValue && aggregateObjectNumber == null) {
      return { values: [], average: null, unavailable: true };
    }
  }

  if (Array.isArray(result?.silhouetteProfile)) {
    const values = result.silhouetteProfile.map((value) => numericOrNull(value));
    const valid = values.filter((value) => value != null);
    const aggregateAverage = aggregateObject ? aggregateObjectNumber : aggregateNumber;
    const derivedAverage = valid.length
      ? valid.reduce((sum, value) => sum + value, 0) / valid.length
      : null;
    return {
      values,
      average: aggregateAverage ?? derivedAverage,
      unavailable: false,
    };
  }
  const silhouette = result?.silhouette;
  if (Array.isArray(silhouette)) {
    const values = silhouette.map((value) => numericOrNull(value));
    const valid = values.filter((value) => value != null);
    return {
      values,
      average: valid.length ? valid.reduce((sum, value) => sum + value, 0) / valid.length : null,
      unavailable: valid.length === 0,
    };
  }
  if (silhouette && typeof silhouette === "object") {
    const values = (silhouette.values || silhouette.perSample || silhouette.scores || [])
      .map((value) => numericOrNull(value));
    const valid = values.filter((value) => value != null);
    const explicitAverage = aggregateObjectHasValue ? numericOrNull(aggregateObjectNumber) : null;
    const derivedAverage = valid.length
      ? valid.reduce((sum, value) => sum + value, 0) / valid.length
      : null;
    return {
      values,
      average: explicitAverage ?? derivedAverage,
      unavailable: explicitAverage == null && !valid.length,
    };
  }
  return {
    values: [],
    average: silhouette == null ? null : numericOrNull(silhouette),
    unavailable: silhouette == null,
  };
}

export function clusterSilhouetteOption(result) {
  const parsed = silhouetteValues(result);
  const assignments = result?.assignments || [];
  const average = parsed.unavailable ? null : parsed.average;
  const hasValues = !parsed.unavailable && parsed.values.some((value) => value != null);
  const unavailable = average == null && !hasValues;
  return {
    ...baseOption(
      "轮廓系数检查",
      unavailable
        ? "当前结果不足两个有效簇或未产生可用轮廓，轮廓系数不适用"
        : `平均轮廓系数 ${round(average, 3)}；越接近 1，簇内越紧密且簇间越分离`,
    ),
    graphic: unavailable
      ? emptyStateGraphic("有效簇不足两个或轮廓缺失\n轮廓系数不适用")
      : undefined,
    grid: { left: 58, right: 28, top: 70, bottom: 48 },
    tooltip: {
      ...tooltipBase("axis"),
      formatter: (items) => {
        const item = items?.[0];
        if (!item) return "";
        const cluster = finite(assignments[item.dataIndex], -1);
        const value = numericOrNull(item.value ?? item.data);
        if (value == null) return "";
        return `<strong>样本 ${item.dataIndex + 1}</strong><br>${cluster < 0 ? "噪声点" : `簇 ${cluster + 1}`} · 轮廓系数 ${round(value, 3)}`;
      },
    },
    xAxis: categoryAxis(
      hasValues ? parsed.values.map((_, index) => index + 1) : unavailable ? [] : ["平均轮廓系数"],
      hasValues ? "样本序号" : unavailable ? "" : "",
      hasValues ? { axisLabel: { show: false } } : {},
    ),
    yAxis: valueAxis("轮廓系数", { min: -1, max: 1 }),
    series: [{
      type: hasValues ? "line" : "bar",
      data: hasValues
        ? parsed.values.map((value) => value == null ? null : round(value, 4))
        : unavailable ? [] : [round(average, 4)],
      showSymbol: !hasValues && !unavailable,
      symbol: "circle",
      symbolSize: 5,
      lineStyle: { color: THEME.teal, width: 2 },
      itemStyle: {
        color: (params) => {
          const value = finite(params.value ?? params.data);
          return value < 0 ? THEME.rose : value >= 0.5 ? THEME.teal : THEME.mustard;
        },
        borderRadius: [7, 7, 0, 0],
      },
      markLine: unavailable ? undefined : {
        silent: true,
        symbol: "none",
        lineStyle: { color: THEME.ink, type: "dashed", width: 1.5 },
        label: { color: THEME.muted, formatter: `平均 ${round(average, 3)}` },
        data: [{ yAxis: round(average, 4) }],
      },
    }],
  };
}

function clusterSizes(result) {
  let clusters = result?.clusters || [];
  if (!Array.isArray(clusters)) clusters = Object.values(clusters);
  if (clusters.some((cluster) => typeof cluster === "number")) {
    const counts = new Map();
    (result?.assignments || []).forEach((value) => {
      const key = finite(value, -1);
      counts.set(key, (counts.get(key) || 0) + 1);
    });
    return [...counts.entries()].sort((a, b) => a[0] - b[0]).map(([id, size]) => ({ id, size }));
  }
  if (clusters.length && clusters.every((cluster) => Array.isArray(cluster))) {
    return clusters.map((indices, index) => ({ id: index, size: indices.length }));
  }
  return clusters.map((cluster, index) => ({
    id: finite(cluster?.id ?? cluster?.cluster ?? cluster?.label, index),
    size: finite(cluster?.size ?? cluster?.members?.length ?? cluster?.indices?.length ?? 0),
  }));
}

export function clusterSizeOption(result) {
  const sizes = clusterSizes(result).sort((a, b) => a.id - b.id);
  const names = sizes.map((item) => item.id < 0 ? "噪声（−1）" : `簇 ${item.id + 1}`);
  return {
    ...baseOption("各簇样本规模", "检查是否存在过小簇、异常大簇或较多噪声点"),
    grid: { left: 56, right: 26, top: 68, bottom: 48 },
    tooltip: { ...tooltipBase("axis"), axisPointer: { type: "shadow" } },
    xAxis: categoryAxis(names, ""),
    yAxis: valueAxis("样本数", { min: 0, minInterval: 1 }),
    series: [{
      type: "bar",
      barMaxWidth: 44,
      data: sizes.map((item) => ({
        value: item.size,
        name: item.id < 0 ? "噪声（−1）" : `簇 ${item.id + 1}`,
        itemStyle: { color: item.id < 0 ? "#9aa19e" : PALETTE[item.id % PALETTE.length], borderRadius: [8, 8, 2, 2] },
      })),
      label: { show: true, position: "top", color: THEME.muted, fontSize: 11 },
    }],
  };
}

function dendrogramData(result) {
  const merges = result?.merges || [];
  const totalLeaves = result?.n ?? result?.assignments?.length ?? 0;
  const labels = result?.labels || result?.sampleNames || [];
  const leafNodes = new Map();
  for (let index = 0; index < totalLeaves; index += 1) {
    leafNodes.set(index, {
      name: labels[index] || `样本 ${index + 1}`,
      detail: `叶节点 · 样本 ${labels[index] || index + 1}`,
      symbolSize: 9,
      itemStyle: { color: THEME.teal },
    });
  }
  const keyFor = (value, offset) => {
    if (value == null) return offset;
    if (value < 0) return totalLeaves + Math.abs(value) - 1;
    return value;
  };
  const reverseKey = (key) => {
    if (key < 0) return totalLeaves + Math.abs(key) - 1;
    return key;
  };
  const nodes = new Map(leafNodes);
  const orderedChildren = new Map();
  merges.forEach((merge, index) => {
    const id = merge.id != null ? reverseKey(merge.id) : totalLeaves + index;
    const leftKey = merge.left ?? merge.a ?? merge.clusterA;
    const rightKey = merge.right ?? merge.b ?? merge.clusterB;
    const leftId = leftKey != null && leftKey < 0 ? totalLeaves + Math.abs(leftKey) - 1 : keyFor(leftKey, totalLeaves + index * 2);
    const rightId = rightKey != null && rightKey < 0 ? totalLeaves + Math.abs(rightKey) - 1 : keyFor(rightKey, totalLeaves + index * 2 + 1);
    orderedChildren.set(id, [leftId, rightId]);
    nodes.set(id, {
      id,
      distance: finite(merge.distance ?? merge.height ?? merge.cost),
      size: finite(merge.size ?? merge.count, 0),
    });
  });
  const visited = new Set();
  function build(id, fallbackLabel = "") {
    if (visited.has(id)) return { name: "循环合并" };
    if (leafNodes.has(id)) return leafNodes.get(id);
    visited.add(id);
    const merge = nodes.get(id);
    const children = orderedChildren.get(id) || [];
    const childData = children.map((childId, childIndex) => {
      const child = build(childId, childIndex ? "右分支" : "左分支");
      if (child && !child.name?.startsWith?.("合并")) return child;
      return child;
    });
    const distance = merge?.distance == null ? 0 : merge.distance;
    return {
      name: `${fallbackLabel || `合并 ${nodes.size && !leafNodes.has(id) ? id - totalLeaves + 1 : ""}`}\n高度 ${round(distance, 3)}`,
      detail: `合并高度 ${round(distance, 3)} · 规模 ${merge?.size ?? "—"}`,
      distance,
      symbolSize: 14,
      itemStyle: { color: THEME.orange },
      children: childData.filter(Boolean),
    };
  }
  if (!merges.length) return null;
  const ids = merges.map((merge, index) => merge.id != null ? reverseKey(merge.id) : totalLeaves + index);
  const childIds = new Set();
  orderedChildren.forEach(([left, right]) => {
    childIds.add(left);
    childIds.add(right);
  });
  const rootIds = ids.filter((id) => !childIds.has(id));
  return rootIds.length ? build(rootIds[rootIds.length - 1]) : build(ids[ids.length - 1]);
}

export function dendrogramOption(result) {
  const data = dendrogramData(result);
  return {
    ...baseOption("层次聚类树状图", "节点高度表示两个簇合并时的不相似度；越晚合并，差异越大"),
    tooltip: {
      ...tooltipBase(),
      formatter: (params) => `<strong>${esc(params.data?.name?.replaceAll("\n", " · ") || "")}</strong><br>${esc(params.data?.detail || "")}`,
    },
    series: data ? [{
      type: "tree",
      data: [data],
      orient: "LR",
      top: 74,
      left: 76,
      right: 88,
      bottom: 28,
      roam: true,
      initialTreeDepth: -1,
      edgeShape: "polyline",
      symbol: "circle",
      edgeSymbol: ["none", "none"],
      lineStyle: { color: "#aa9f8e", width: 1.8 },
      label: {
        position: "right",
        verticalAlign: "middle",
        align: "left",
        fontSize: 10,
        color: THEME.ink,
        lineHeight: 15,
        distance: 8,
        backgroundColor: "rgba(255,253,248,.86)",
        borderRadius: 4,
        padding: [2, 4],
      },
      leaves: { label: { position: "right", verticalAlign: "middle", align: "left", fontSize: 10, distance: 8 } },
      emphasis: { focus: "descendant" },
    }] : [],
  };
}

export function dbscanKDistanceOption(eps, suggestion) {
  let distanceValues = [];
  let epsValue = null;
  let suggestionValue = null;
  if (typeof eps === "object" && eps !== null && suggestion === undefined) {
    const result = eps;
    distanceValues = result?.kDistances || result?.sortedKDistances || result?.sortedDistances || result?.values || result?.distances || [];
    epsValue = finite(result?.eps ?? result?.suggestion?.eps ?? result?.suggestedEps, NaN);
    suggestionValue = result?.suggestedEps ?? result?.suggestion?.eps ?? null;
  } else {
    epsValue = finite(eps, NaN);
    if (Array.isArray(suggestion)) {
      distanceValues = suggestion;
    } else if (suggestion && typeof suggestion === "object") {
      distanceValues = suggestion.kDistances || suggestion.sortedKDistances || suggestion.sortedDistances || suggestion.values || [];
      suggestionValue = suggestion.eps ?? suggestion.suggestedEps ?? suggestion.candidate ?? null;
    }
  }
  if (!distanceValues.length && Array.isArray(suggestion?.curve)) {
    distanceValues = suggestion.curve.map((point) => point.distance ?? point.value ?? point);
  }
  distanceValues = distanceValues.map((value) => finite(value)).sort((a, b) => b - a);
  if (!distanceValues.length) {
    distanceValues = [0];
  }
  const lines = [];
  if (Number.isFinite(epsValue)) {
    lines.push({
      yAxis: round(epsValue, 4),
      lineStyle: { color: THEME.orange, type: "dashed", width: 2 },
      label: { formatter: `当前 eps = ${round(epsValue, 3)}`, color: THEME.orange, fontSize: 10 },
    });
  }
  if (suggestionValue != null && finite(suggestionValue) !== epsValue) {
    lines.push({
      yAxis: round(suggestionValue, 4),
      lineStyle: { color: THEME.teal, type: "dotted", width: 1.5 },
      label: { formatter: `候选 eps ≈ ${round(suggestionValue, 3)}`, color: THEME.teal, fontSize: 10 },
    });
  }
  return {
    ...baseOption("DBSCAN 的 k-距离曲线", "曲线由大到小排列；明显拐弯处可作为 eps 的探索起点，并非唯一正确答案"),
    grid: { left: 60, right: 34, top: 70, bottom: 48 },
    tooltip: { ...tooltipBase("axis"), valueFormatter: (value) => round(value, 4) },
    xAxis: categoryAxis(distanceValues.map((_, index) => index + 1), "按距离降序排列的样本", {
      axisLabel: { show: distanceValues.length <= 32, color: THEME.muted, fontSize: 10 },
    }),
    yAxis: valueAxis("第 k 近邻距离"),
    series: [{
      type: "line",
      data: distanceValues.map((value) => round(value, 4)),
      smooth: 0.2,
      showSymbol: distanceValues.length < 30,
      symbolSize: 5,
      lineStyle: { color: THEME.blue, width: 2.5 },
      itemStyle: { color: THEME.blue },
      areaStyle: { color: "rgba(49,95,199,.08)" },
      markLine: lines.length ? {
        silent: true,
        symbol: "none",
        data: lines,
      } : undefined,
    }],
  };
}

export function dbscanSensitivityOption(result) {
  let sweep = result?.sensitivity || result?.sweep || result?.parameterSweep;
  if (!Array.isArray(sweep) && result && Array.isArray(result.results)) sweep = result.results;
  if (!Array.isArray(sweep)) sweep = [];
  if (!sweep.length) {
    const noise = (result?.assignments || []).filter((value) => finite(value, -1) < 0).length;
    const n = result?.assignments?.length || 0;
    const clusters = new Set((result?.assignments || []).filter((value) => finite(value, -1) >= 0)).size;
    return {
      ...baseOption("DBSCAN 参数表现", "展示当前 eps 与 minPts 下的簇数和噪声比例；在不同参数间比较更有意义"),
      grid: { left: 58, right: 58, top: 74, bottom: 44 },
      tooltip: { ...tooltipBase("axis"), axisPointer: { type: "shadow" } },
      xAxis: categoryAxis(["当前参数"], ""),
      yAxis: [
        valueAxis("簇数", { min: 0, minInterval: 1 }),
        valueAxis("噪声比例", { max: 100, axisLabel: { formatter: "{value}%", color: THEME.muted }, splitLine: { show: false } }),
      ],
      series: [
        { name: "簇数", type: "bar", barMaxWidth: 52, data: [clusters], itemStyle: { color: THEME.teal, borderRadius: [8, 8, 2, 2] } },
        { name: "噪声比例", type: "line", yAxisIndex: 1, data: [round(n ? (noise / n) * 100 : 0, 1)], symbolSize: 10, lineStyle: { color: THEME.orange, width: 3 }, itemStyle: { color: THEME.orange } },
      ],
    };
  }
  const eps = sweep.map((item) => finite(item.eps ?? item.epsilon));
  const clusters = sweep.map((item) => finite(item.clusters?.length ?? item.clusterCount ?? item.clusters));
  const noise = sweep.map((item) => {
    if (item.noiseRate != null) return round(percent(item.noiseRate), 1);
    const labels = item.assignments || [];
    const noiseCount = item.noiseCount ?? labels.filter((value) => finite(value, 1) < 0).length;
    const total = labels.length || finite(item.n, 1);
    return round(total ? (noiseCount / total) * 100 : 0, 1);
  });
  return {
    ...baseOption("DBSCAN 参数敏感性", "eps 变化会同时改变发现的簇数与噪声比例；过小会碎片化，过大会合并簇"),
    grid: { left: 58, right: 58, top: 74, bottom: 58 },
    legend: { top: 36, right: 10, itemWidth: 12, itemHeight: 8, textStyle: { color: THEME.muted, fontSize: 11 } },
    tooltip: { ...tooltipBase("axis"), axisPointer: { type: "cross" } },
    xAxis: valueAxis("eps", { type: "value", min: "dataMin", max: "dataMax", scale: true }),
    yAxis: [
      valueAxis("簇数", { min: 0, minInterval: 1 }),
      valueAxis("噪声比例", { min: 0, max: 100, axisLabel: { formatter: "{value}%", color: THEME.muted }, splitLine: { show: false } }),
    ],
    series: [
      { name: "簇数", type: "line", data: eps.map((x, index) => [x, clusters[index]]), smooth: true, symbolSize: 7, lineStyle: { color: THEME.teal, width: 3 }, itemStyle: { color: THEME.teal } },
      { name: "噪声比例", type: "line", yAxisIndex: 1, data: eps.map((x, index) => [x, noise[index]]), smooth: true, symbol: "diamond", symbolSize: 8, lineStyle: { color: THEME.orange, width: 2.5 }, itemStyle: { color: THEME.orange } },
    ],
  };
}

export default {
  gowerHeatmapOption,
  gowerNearestOption,
  gowerDistributionOption,
  pcaScreeOption,
  pcaScatterOption,
  pcaLoadingsOption,
  pcaCorrelationOption,
  dtwSeriesOption,
  dtwPathOption,
  dtwCostMatrixOption,
  treeOption,
  treeCompareOption,
  treeImportanceOption,
  confusionMatrixOption,
  clusterScatterOption,
  clusterSilhouetteOption,
  clusterSizeOption,
  dendrogramOption,
  dbscanKDistanceOption,
  dbscanSensitivityOption,
};
