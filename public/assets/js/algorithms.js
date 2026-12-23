const EPSILON = 1e-12;

function isEmpty(value) {
  return value === null || value === undefined ||
    (typeof value === "string" && value.trim() === "") ||
    (typeof value === "number" && !Number.isFinite(value));
}

function assertRows(rows) {
  if (!Array.isArray(rows) || rows.length === 0) {
    throw new Error("数据不能为空，请至少提供一行样本。");
  }
}

function assertFeatures(features, allowedTypes = ["numeric", "categorical", "boolean"]) {
  if (!Array.isArray(features) || features.length === 0) {
    throw new Error("请至少选择一个分析字段。");
  }
  const seen = new Set();
  for (const feature of features) {
    if (!feature || typeof feature.name !== "string" || !feature.name) {
      throw new Error("分析字段缺少有效名称。");
    }
    if (seen.has(feature.name)) {
      throw new Error(`字段“${feature.name}”被重复选择。`);
    }
    if (!allowedTypes.includes(feature.type)) {
      throw new Error(`字段“${feature.name}”的类型不受支持。`);
    }
    seen.add(feature.name);
  }
}

function toFiniteNumber(value, label = "数值") {
  if (isEmpty(value)) return null;
  if (typeof value === "string" && !value.trim()) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function toBoolean(value) {
  if (isEmpty(value)) return null;
  if (typeof value === "boolean") return value;
  const normalized = String(value).trim().toLowerCase();
  if (["true", "1", "yes", "y", "是", "有"].includes(normalized)) return true;
  if (["false", "0", "no", "n", "否", "无"].includes(normalized)) return false;
  return null;
}

function normalizedCategory(value) {
  return isEmpty(value) ? null : String(value).trim();
}

function mean(values) {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function sortedUnique(values) {
  return [...new Set(values)].sort((a, b) => {
    if (typeof a === "number" && typeof b === "number") return a - b;
    return String(a).localeCompare(String(b), "zh-CN");
  });
}

function roundValue(value, digits = 10) {
  if (!Number.isFinite(value)) return value;
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function buildHistogram(values, bins = 10) {
  if (values.length === 0) return { bins: [], counts: [], min: null, max: null };
  const min = Math.min(...values);
  const max = Math.max(...values);
  if (min === max) {
    return { bins: [{ from: min, to: max }], counts: [values.length], min, max };
  }
  const count = Math.max(2, Math.min(bins, Math.ceil(Math.sqrt(values.length))));
  const width = (max - min) / count;
  const counts = Array(count).fill(0);
  for (const value of values) {
    const index = Math.min(count - 1, Math.floor((value - min) / width));
    counts[index] += 1;
  }
  return {
    bins: counts.map((_, index) => ({
      from: min + index * width,
      to: min + (index + 1) * width
    })),
    counts,
    min,
    max
  };
}

function computeNumericRanges(rows, features) {
  const ranges = {};
  for (const feature of features) {
    if (feature.type !== "numeric") continue;
    const values = rows
      .map((row) => toFiniteNumber(row[feature.name]))
      .filter((value) => value !== null);
    if (values.length === 0) {
      ranges[feature.name] = null;
      continue;
    }
    const min = Math.min(...values);
    const max = Math.max(...values);
    ranges[feature.name] = { min, max, span: max - min };
  }
  return ranges;
}

function normalizeFeatures(features) {
  return features.map((feature, index) => ({
    ...feature,
    weight: Number.isFinite(Number(feature.weight)) && Number(feature.weight) >= 0
      ? Number(feature.weight)
      : 1,
    order: index
  }));
}

function gowerTerm(rawA, rawB, feature, numericRange) {
  const weight = feature.weight;
  if (feature.type === "numeric") {
    const a = toFiniteNumber(rawA);
    const b = toFiniteNumber(rawB);
    if (a === null || b === null) {
      return { participated: false, weightUsed: 0, difference: 0, valueA: a, valueB: b };
    }
    const span = numericRange?.span ?? 0;
    const difference = span > EPSILON ? Math.abs(a - b) / span : 0;
    return {
      participated: true,
      weightUsed: weight,
      difference,
      valueA: a,
      valueB: b
    };
  }
  if (feature.type === "boolean") {
    const a = toBoolean(rawA);
    const b = toBoolean(rawB);
    if (a === null || b === null) {
      return { participated: false, weightUsed: 0, difference: 0, valueA: a, valueB: b };
    }
    return {
      participated: true,
      weightUsed: weight,
      difference: a === b ? 0 : 1,
      valueA: a,
      valueB: b
    };
  }
  const a = normalizedCategory(rawA);
  const b = normalizedCategory(rawB);
  if (a === null || b === null) {
    return { participated: false, weightUsed: 0, difference: 0, valueA: a, valueB: b };
  }
  return {
    participated: true,
    weightUsed: weight,
    difference: a === b ? 0 : 1,
    valueA: a,
    valueB: b
  };
}

export function explainGowerPair(rows, features, leftIndex, rightIndex) {
  assertRows(rows);
  assertFeatures(features);
  if (!Number.isInteger(leftIndex) || !Number.isInteger(rightIndex) ||
      leftIndex < 0 || rightIndex < 0 || leftIndex >= rows.length || rightIndex >= rows.length) {
    throw new Error("样本索引超出数据范围。");
  }
  const normalizedFeatures = normalizeFeatures(features);
  const ranges = computeNumericRanges(rows, normalizedFeatures);
  const rawTerms = normalizedFeatures.map((feature) => {
    const term = gowerTerm(
      rows[leftIndex][feature.name],
      rows[rightIndex][feature.name],
      feature,
      ranges[feature.name]
    );
    return { feature: feature.name, type: feature.type, ...term };
  });
  const totalWeight = rawTerms.reduce((sum, term) => sum + term.weightUsed, 0);
  const terms = rawTerms.map((term) => ({
    ...term,
    contribution: totalWeight > EPSILON ? term.weightUsed * term.difference / totalWeight : 0
  }));
  const comparable = totalWeight > EPSILON;
  const distance = comparable
    ? terms.reduce((sum, term) => sum + term.contribution, 0)
    : null;
  return {
    leftIndex,
    rightIndex,
    distance,
    similarity: comparable ? 1 - distance : null,
    comparable,
    totalWeight,
    terms
  };
}

export function computeGower(rows, features) {
  assertRows(rows);
  assertFeatures(features);
  const normalizedFeatures = normalizeFeatures(features);
  const ranges = computeNumericRanges(rows, normalizedFeatures);
  const n = rows.length;
  const matrix = Array.from({ length: n }, () => Array(n).fill(0));
  const similarity = Array.from({ length: n }, () => Array(n).fill(0));
  const pairwiseDistances = [];

  for (let i = 0; i < n; i += 1) {
    for (let j = i; j < n; j += 1) {
      if (i === j) {
        similarity[i][j] = 1;
        continue;
      }
      let weightedDifference = 0;
      let usedWeight = 0;
      for (const feature of normalizedFeatures) {
        const term = gowerTerm(
          rows[i][feature.name],
          rows[j][feature.name],
          feature,
          ranges[feature.name]
        );
        if (!term.participated) continue;
        weightedDifference += term.weightUsed * term.difference;
        usedWeight += term.weightUsed;
      }
      const distance = usedWeight > EPSILON ? weightedDifference / usedWeight : 0;
      if (usedWeight <= EPSILON) {
        matrix[i][j] = null;
        matrix[j][i] = null;
        similarity[i][j] = null;
        similarity[j][i] = null;
        continue;
      }
      matrix[i][j] = distance;
      matrix[j][i] = distance;
      similarity[i][j] = 1 - distance;
      similarity[j][i] = 1 - distance;
      pairwiseDistances.push(distance);
    }
  }

  const nearest = matrix.map((row, index) => {
    let bestIndex = null;
    let bestDistance = Infinity;
    for (let j = 0; j < n; j += 1) {
      if (j === index) continue;
      if (row[j] == null || !Number.isFinite(Number(row[j]))) continue;
      if (row[j] < bestDistance - EPSILON) {
        bestDistance = row[j];
        bestIndex = j;
      }
    }
    return {
      index,
      nearestIndex: bestIndex,
      distance: bestIndex === null ? null : bestDistance,
      similarity: bestIndex === null ? null : 1 - bestDistance
    };
  });

  const missingByFeature = {};
  const distributions = {};
  for (const feature of normalizedFeatures) {
    let missing = 0;
    const present = [];
    for (const row of rows) {
      const raw = row[feature.name];
      let value;
      if (feature.type === "numeric") value = toFiniteNumber(raw);
      else if (feature.type === "boolean") value = toBoolean(raw);
      else value = normalizedCategory(raw);
      if (value === null) missing += 1;
      else present.push(value);
    }
    missingByFeature[feature.name] = missing;
    if (feature.type === "numeric") {
      distributions[feature.name] = buildHistogram(present);
    } else {
      const frequencies = Object.create(null);
      for (const value of present) {
        const key = String(value);
        frequencies[key] = (frequencies[key] || 0) + 1;
      }
      distributions[feature.name] = { frequencies };
    }
  }

  return {
    n,
    features: normalizedFeatures,
    matrix,
    similarity,
    nearest,
    ranges,
    distributions,
    missingByFeature,
    distanceDistribution: buildHistogram(pairwiseDistances)
  };
}

function identityMatrix(size) {
  return Array.from({ length: size }, (_, row) =>
    Array.from({ length: size }, (_, column) => (row === column ? 1 : 0))
  );
}

function jacobiEigenDecomposition(symmetricMatrix) {
  const size = symmetricMatrix.length;
  const matrix = symmetricMatrix.map((row) => [...row]);
  const vectors = identityMatrix(size);
  const maxIterations = Math.max(100, size * size * 80);

  for (let iteration = 0; iteration < maxIterations; iteration += 1) {
    let pivotRow = 0;
    let pivotColumn = 1;
    let largest = 0;
    for (let row = 0; row < size; row += 1) {
      for (let column = row + 1; column < size; column += 1) {
        const magnitude = Math.abs(matrix[row][column]);
        if (magnitude > largest) {
          largest = magnitude;
          pivotRow = row;
          pivotColumn = column;
        }
      }
    }
    if (largest < 1e-11) break;

    const p = pivotRow;
    const q = pivotColumn;
    const app = matrix[p][p];
    const aqq = matrix[q][q];
    const apq = matrix[p][q];
    const tau = (aqq - app) / (2 * apq);
    const tangent = (tau >= 0 ? 1 : -1) / (Math.abs(tau) + Math.sqrt(1 + tau * tau));
    const cosine = 1 / Math.sqrt(1 + tangent * tangent);
    const sine = tangent * cosine;

    for (let k = 0; k < size; k += 1) {
      if (k === p || k === q) continue;
      const akp = matrix[k][p];
      const akq = matrix[k][q];
      matrix[k][p] = cosine * akp - sine * akq;
      matrix[p][k] = matrix[k][p];
      matrix[k][q] = sine * akp + cosine * akq;
      matrix[q][k] = matrix[k][q];
    }
    matrix[p][p] = cosine * cosine * app - 2 * sine * cosine * apq + sine * sine * aqq;
    matrix[q][q] = sine * sine * app + 2 * sine * cosine * apq + cosine * cosine * aqq;
    matrix[p][q] = 0;
    matrix[q][p] = 0;

    for (let row = 0; row < size; row += 1) {
      const vrp = vectors[row][p];
      const vrq = vectors[row][q];
      vectors[row][p] = cosine * vrp - sine * vrq;
      vectors[row][q] = sine * vrp + cosine * vrq;
    }
  }

  const eigenPairs = Array.from({ length: size }, (_, index) => ({
    value: matrix[index][index],
    vector: vectors.map((row) => row[index])
  })).sort((a, b) => b.value - a.value);

  return {
    values: eigenPairs.map((pair) => pair.value),
    vectors: eigenPairs.map((pair) => pair.vector)
  };
}

export function runPCA(rows, features, options = {}) {
  assertRows(rows);
  assertFeatures(features, ["numeric"]);
  if (features.length < 2) {
    throw new Error("PCA 至少需要两个数值字段。");
  }
  const standardize = options.standardize !== false;
  const retainedRows = [];
  const rowIndices = [];
  const processedValues = [];
  for (let index = 0; index < rows.length; index += 1) {
    const numbers = features.map((feature) => toFiniteNumber(rows[index][feature.name]));
    if (numbers.some((value) => value === null)) continue;
    retainedRows.push(rows[index]);
    rowIndices.push(index);
    processedValues.push(numbers);
  }
  if (retainedRows.length < 2) {
    throw new Error("去除缺失值后至少需要两行完整数值样本。");
  }

  const n = retainedRows.length;
  const p = features.length;
  const means = Array(p).fill(0);
  const stds = Array(p).fill(1);
  for (let j = 0; j < p; j += 1) {
    means[j] = mean(processedValues.map((row) => row[j]));
    if (standardize) {
      const variance = processedValues.reduce((sum, row) => sum + (row[j] - means[j]) ** 2, 0) / n;
      stds[j] = Math.sqrt(variance * n / Math.max(1, n - 1));
      if (stds[j] < EPSILON) stds[j] = 1;
    }
  }
  const transformed = processedValues.map((row) => row.map((value, j) =>
    standardize ? (value - means[j]) / stds[j] : value - means[j]
  ));
  const covariance = Array.from({ length: p }, () => Array(p).fill(0));
  for (let i = 0; i < p; i += 1) {
    for (let j = i; j < p; j += 1) {
      const covarianceValue = transformed.reduce((sum, row) => sum + row[i] * row[j], 0) / (n - 1);
      covariance[i][j] = covarianceValue;
      covariance[j][i] = covarianceValue;
    }
  }
  const decomposition = jacobiEigenDecomposition(covariance);
  const values = decomposition.values.map((value) => Math.max(0, value));
  const vectors = decomposition.vectors;
  const totalVariance = values.reduce((sum, value) => sum + value, 0);
  const explained = values.map((value) => totalVariance > EPSILON ? value / totalVariance : 0);
  let running = 0;
  const cumulative = explained.map((value) => {
    running += value;
    return running;
  });
  const scores = transformed.map((row) =>
    vectors.map((vector) => vector.reduce((sum, coefficient, index) => sum + coefficient * row[index], 0))
  );
  const loadings = features.map((_, featureIndex) =>
    vectors.map((vector, component) => vector[featureIndex] * Math.sqrt(values[component]))
  );
  const correlationMatrix = Array.from({ length: p }, () => Array(p).fill(0));
  for (let i = 0; i < p; i += 1) {
    correlationMatrix[i][i] = 1;
    for (let j = i + 1; j < p; j += 1) {
      const left = transformed.map((row) => row[i]);
      const right = transformed.map((row) => row[j]);
      const numerator = left.reduce((sum, value, index) => sum + value * right[index], 0);
      const denominator = Math.sqrt(
        left.reduce((sum, value) => sum + value * value, 0) *
        right.reduce((sum, value) => sum + value * value, 0)
      );
      const correlation = denominator > EPSILON ? numerator / denominator : 0;
      correlationMatrix[i][j] = correlation;
      correlationMatrix[j][i] = correlation;
    }
  }
  return {
    n,
    dropped: rows.length - n,
    rowIndices,
    rows: retainedRows,
    features: features.map((feature) => feature.name),
    standardize,
    values,
    vectors,
    scores,
    explained,
    cumulative,
    loadings,
    means,
    stds,
    covariance,
    correlationMatrix,
    totalVariance
  };
}

export function runDTW(a, b, options = {}) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length === 0 || b.length === 0) {
    throw new Error("DTW 需要两条非空数值序列。");
  }
  const seriesA = a.map((value) => toFiniteNumber(value));
  const seriesB = b.map((value) => toFiniteNumber(value));
  if (seriesA.some((value) => value === null) || seriesB.some((value) => value === null)) {
    throw new Error("DTW 序列只能包含有限数值，请先处理缺失值。");
  }
  const n = seriesA.length;
  const m = seriesB.length;
  const requestedWindow = Number(options.window);
  const window = Number.isFinite(requestedWindow) && requestedWindow >= 0
    ? Math.max(Math.floor(requestedWindow), Math.abs(n - m))
    : Infinity;

  const matrix = Array.from({ length: n }, () => Array(m).fill(Infinity));
  const previous = Array.from({ length: n }, () => Array(m).fill(null));
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < m; j += 1) {
      if (Math.abs(i - j) > window) continue;
      const cost = Math.abs(seriesA[i] - seriesB[j]);
      if (i === 0 && j === 0) {
        matrix[i][j] = cost;
        continue;
      }
      const candidates = [
        { value: i > 0 && j > 0 ? matrix[i - 1][j - 1] : Infinity, direction: "diagonal" },
        { value: i > 0 ? matrix[i - 1][j] : Infinity, direction: "up" },
        { value: j > 0 ? matrix[i][j - 1] : Infinity, direction: "left" }
      ];
      let best = candidates[0];
      for (const candidate of candidates.slice(1)) {
        if (candidate.value < best.value) best = candidate;
      }
      if (Number.isFinite(best.value)) {
        matrix[i][j] = cost + best.value;
        previous[i][j] = best.direction;
      }
    }
  }
  if (!Number.isFinite(matrix[n - 1][m - 1])) {
    throw new Error("当前窗口约束下不存在有效 DTW 路径，请增大窗口。");
  }

  const reversedPath = [];
  let i = n - 1;
  let j = m - 1;
  while (i >= 0 && j >= 0) {
    reversedPath.push({
      i,
      j,
      localCost: Math.abs(seriesA[i] - seriesB[j]),
      total: matrix[i][j]
    });
    if (i === 0 && j === 0) break;
    const direction = previous[i][j];
    if (direction === "diagonal") {
      i -= 1;
      j -= 1;
    } else if (direction === "up") {
      i -= 1;
    } else if (direction === "left") {
      j -= 1;
    } else {
      break;
    }
  }
  const path = reversedPath.reverse();
  const distance = matrix[n - 1][m - 1];
  return {
    distance,
    normalizedDistance: distance / (n + m),
    window,
    n,
    m,
    path,
    matrix,
    alignedA: path.map((point) => seriesA[point.i]),
    alignedB: path.map((point) => seriesB[point.j])
  };
}

export function compareDTWSeries(seriesList, options = {}) {
  if (!Array.isArray(seriesList) || seriesList.length < 2) {
    throw new Error("至少需要两条序列才能比较 DTW 距离。");
  }
  for (const series of seriesList) {
    if (!series || !Array.isArray(series.values) || series.values.length === 0) {
      throw new Error("每条序列都需要名称和非空数值数组。");
    }
  }
  const baseline = seriesList[0];
  return seriesList.slice(1).map((series) => {
    const result = runDTW(baseline.values, series.values, options);
    return {
      baseline: baseline.name,
      name: series.name,
      distance: result.distance,
      normalizedDistance: result.normalizedDistance,
      pathLength: result.path.length,
      path: result.path
    };
  });
}

function uniqueValues(values) {
  return [...new Set(values)].sort((a, b) => String(a).localeCompare(String(b), "zh-CN"));
}

function countValues(values) {
  const counts = Object.create(null);
  for (const value of values) {
    counts[value] = (counts[value] || 0) + 1;
  }
  return counts;
}

function entropyFromCounts(counts, total) {
  if (total <= 0) return 0;
  let result = 0;
  for (const count of Object.values(counts)) {
    if (count <= 0) continue;
    const probability = count / total;
    result -= probability * Math.log2(probability);
  }
  return result;
}

function giniFromCounts(counts, total) {
  if (total <= 0) return 0;
  let sumSquares = 0;
  for (const count of Object.values(counts)) {
    sumSquares += (count / total) ** 2;
  }
  return 1 - sumSquares;
}

function majorityLabel(labels) {
  const counts = countValues(labels);
  return uniqueValues(labels).sort((a, b) => {
    const difference = counts[b] - counts[a];
    return difference !== 0 ? difference : String(a).localeCompare(String(b), "zh-CN");
  })[0];
}

function validateDecisionInput(rows, features, target) {
  assertRows(rows);
  assertFeatures(features);
  if (typeof target !== "string" || !target) {
    throw new Error("请选择目标字段。");
  }
  if (features.some((feature) => feature.name === target)) {
    throw new Error("目标字段不能同时作为输入特征。");
  }
}

function prepareDecisionRows(rows, features, target) {
  const prepared = [];
  const dropped = [];
  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index];
    if (isEmpty(row[target])) {
      dropped.push(index);
      continue;
    }
    const values = {};
    let valid = true;
    for (const feature of features) {
      const raw = row[feature.name];
      if (isEmpty(raw)) {
        valid = false;
        break;
      }
      if (feature.type === "numeric") {
        const number = toFiniteNumber(raw);
        if (number === null) {
          valid = false;
          break;
        }
        values[feature.name] = number;
      } else {
        values[feature.name] = String(raw).trim();
      }
    }
    if (!valid) {
      dropped.push(index);
      continue;
    }
    prepared.push({
      index,
      raw: row,
      values,
      label: String(row[target]).trim()
    });
  }
  if (prepared.length < 2) {
    throw new Error("去除缺失值后至少需要两行完整样本才能训练决策树。");
  }
  const labels = uniqueValues(prepared.map((row) => row.label));
  if (labels.length < 2) {
    throw new Error("目标字段至少需要两个类别才能训练分类决策树。");
  }
  return { prepared, labels, dropped };
}

function nodeImpurity(labels, algorithm) {
  const counts = countValues(labels);
  if (algorithm === "cart") return giniFromCounts(counts, labels.length);
  return entropyFromCounts(counts, labels.length);
}

function weightedImpurity(partitions, algorithm) {
  let total = 0;
  let impurity = 0;
  for (const labels of partitions) {
    total += labels.length;
    impurity += labels.length * nodeImpurity(labels, algorithm);
  }
  return total > 0 ? impurity / total : 0;
}

function buildCandidateList(prepared, feature, algorithm) {
  const values = prepared.map((row) => row.values[feature.name]);
  if (feature.type === "numeric") {
    const sorted = sortedUnique(values.filter((value) => typeof value === "number"));
    const candidates = [];
    for (let index = 0; index < sorted.length - 1; index += 1) {
      const threshold = (sorted[index] + sorted[index + 1]) / 2;
      if (threshold === sorted[index] || threshold === sorted[index + 1]) continue;
      candidates.push({ mode: "threshold", threshold });
    }
    return candidates;
  }

  const categories = sortedUnique(values.map((value) => String(value)));
  if (categories.length < 2) return [];
  if (algorithm === "cart") {
    if (categories.length <= 7) {
      const candidates = [];
      const totalMasks = (1 << (categories.length - 1)) - 1;
      for (let mask = 0; mask < totalMasks; mask += 1) {
        const left = [];
        const right = [];
        categories.forEach((category, index) => {
          if (index === 0) {
            left.push(category);
          } else if ((mask & (1 << (index - 1))) !== 0) {
            left.push(category);
          } else {
            right.push(category);
          }
        });
        if (left.length > 0 && right.length > 0) {
          candidates.push({ mode: "subset", leftValues: left, rightValues: right });
        }
      }
      return candidates;
    }
    return categories.map((category) => ({
      mode: "subset",
      leftValues: [category],
      rightValues: categories.filter((value) => value !== category)
    }));
  }
  return [{ mode: "multiway", categories }];
}

function partitionRows(prepared, feature, candidate) {
  if (candidate.mode === "threshold") {
    const left = [];
    const right = [];
    for (const row of prepared) {
      if (row.values[feature.name] <= candidate.threshold) left.push(row);
      else right.push(row);
    }
    return [{ key: "left", rows: left }, { key: "right", rows: right }];
  }
  if (candidate.mode === "subset") {
    const leftSet = new Set(candidate.leftValues);
    const left = [];
    const right = [];
    for (const row of prepared) {
      if (leftSet.has(String(row.values[feature.name]))) left.push(row);
      else right.push(row);
    }
    return [{ key: "left", rows: left }, { key: "right", rows: right }];
  }
  return candidate.categories.map((category) => ({
    key: category,
    rows: prepared.filter((row) => String(row.values[feature.name]) === String(category))
  }));
}

function scoreSplit(parentLabels, partitions, algorithm) {
  const parentImpurity = nodeImpurity(parentLabels, algorithm);
  const childImpurity = weightedImpurity(partitions.map((partition) => partition.labels), algorithm);
  const gain = parentImpurity - childImpurity;
  let splitInfo = 0;
  for (const partition of partitions) {
    const probability = partition.labels.length / parentLabels.length;
    if (probability > 0) splitInfo -= probability * Math.log2(probability);
  }
  const gainRatio = splitInfo > EPSILON ? gain / splitInfo : 0;
  return { gain, gainRatio, splitInfo, parentImpurity };
}

function chooseBestSplit(prepared, features, algorithm, minLeaf, minGain) {
  const labels = prepared.map((row) => row.label);
  let best = null;
  for (const feature of features) {
    for (const candidate of buildCandidateList(prepared, feature, algorithm)) {
      const rawPartitions = partitionRows(prepared, feature, candidate);
      if (rawPartitions.some((partition) => partition.rows.length < minLeaf)) continue;
      const partitions = rawPartitions.map((partition) => ({
        ...partition,
        labels: partition.rows.map((row) => row.label)
      }));
      const score = scoreSplit(labels, partitions, algorithm);
      const selectionValue = algorithm === "c45" ? score.gainRatio : score.gain;
      if (selectionValue <= minGain) continue;
      if (!best ||
          selectionValue > best.selectionValue + EPSILON ||
          (Math.abs(selectionValue - best.selectionValue) <= EPSILON &&
            feature.order < best.feature.order)) {
        best = {
          feature,
          candidate,
          partitions,
          selectionValue,
          score
        };
      }
    }
  }
  return best;
}

function criterionName(algorithm) {
  if (algorithm === "id3") return "信息增益";
  if (algorithm === "c45") return "信息增益率";
  return "基尼增益";
}

function buildDecisionTree(prepared, features, algorithm, options = {}) {
  const maxDepth = Math.max(0, Number.isInteger(options.maxDepth) ? options.maxDepth : 6);
  const minLeaf = Math.max(1, Number.isInteger(options.minLeaf) ? options.minLeaf : 1);
  const minGain = Number.isFinite(Number(options.minGain)) ? Math.max(0, Number(options.minGain)) : 1e-7;
  let nodeCount = 0;

  function buildSubtree(subset, depth) {
    const labels = subset.map((row) => row.label);
    const counts = countValues(labels);
    const prediction = majorityLabel(labels);
    const impurity = nodeImpurity(labels, algorithm);
    nodeCount += 1;
    if (
      depth >= maxDepth ||
      labels.length < 2 ||
      Object.keys(counts).length === 1 ||
      labels.length < minLeaf * 2
    ) {
      return {
        leaf: true,
        prediction,
        counts,
        samples: labels.length,
        impurity
      };
    }
    const split = chooseBestSplit(subset, features, algorithm, minLeaf, minGain);
    if (!split) {
      return {
        leaf: true,
        prediction,
        counts,
        samples: labels.length,
        impurity
      };
    }
    const node = {
      leaf: false,
      feature: split.feature.name,
      featureType: split.feature.type,
      criterion: criterionName(algorithm),
      criterionValue: split.selectionValue,
      gain: split.score.gain,
      gainRatio: split.score.gainRatio,
      samples: labels.length,
      counts,
      impurity,
      fallbackPrediction: prediction
    };
    if (split.candidate.mode === "multiway") {
      node.split = "multiway";
      node.branches = split.partitions.map((partition) => ({
        value: partition.key,
        node: buildSubtree(partition.rows, depth + 1)
      }));
    } else if (split.candidate.mode === "subset") {
      node.split = "subset";
      node.leftValues = split.candidate.leftValues;
      node.rightValues = split.candidate.rightValues;
      node.left = buildSubtree(split.partitions[0].rows, depth + 1);
      node.right = buildSubtree(split.partitions[1].rows, depth + 1);
    } else {
      node.split = "threshold";
      node.threshold = split.candidate.threshold;
      node.left = buildSubtree(split.partitions[0].rows, depth + 1);
      node.right = buildSubtree(split.partitions[1].rows, depth + 1);
    }
    return node;
  }

  return buildSubtree(prepared, 0);
}

function extractTreeLabelCounts(node) {
  if (node.leaf) return node.counts || {};
  const totals = {};
  const children = node.branches
    ? node.branches.map((branch) => branch.node)
    : [node.left, node.right];
  for (const child of children) {
    const counts = extractTreeLabelCounts(child);
    for (const [label, count] of Object.entries(counts)) {
      totals[label] = (totals[label] || 0) + count;
    }
  }
  return totals;
}

export function predictTree(tree, row) {
  if (!tree) throw new Error("决策树为空，无法预测。");
  let node = tree;
  while (!node.leaf) {
    const rawValue = row[node.feature];
    if (isEmpty(rawValue)) return node.fallbackPrediction || "未知";
    if (node.split === "multiway") {
      const value = String(rawValue).trim();
      const branch = node.branches.find((item) => item.value === value);
      if (!branch) return node.fallbackPrediction || "未知";
      node = branch.node;
    } else if (node.split === "subset") {
      const value = String(rawValue).trim();
      node = node.leftValues.includes(value) ? node.left : node.right;
    } else {
      const number = toFiniteNumber(rawValue);
      if (number === null) return node.fallbackPrediction || "未知";
      node = number <= node.threshold ? node.left : node.right;
    }
  }
  return node.prediction;
}

function treeDepth(node) {
  if (node.leaf) return 0;
  const children = node.branches
    ? node.branches.map((branch) => branch.node)
    : [node.left, node.right];
  return 1 + Math.max(...children.map(treeDepth));
}

function treeLeafCount(node) {
  if (node.leaf) return 1;
  const children = node.branches
    ? node.branches.map((branch) => branch.node)
    : [node.left, node.right];
  return children.reduce((sum, child) => sum + treeLeafCount(child), 0);
}

function accumulateFeatureImportance(node, rawImportance) {
  if (node.leaf) return;
  rawImportance[node.feature] = (rawImportance[node.feature] || 0) +
    Math.max(0, node.gain || 0) * node.samples;
  if (node.branches) {
    for (const branch of node.branches) accumulateFeatureImportance(branch.node, rawImportance);
  } else {
    accumulateFeatureImportance(node.left, rawImportance);
    accumulateFeatureImportance(node.right, rawImportance);
  }
}

function evaluatePredictions(actual, predicted, labels) {
  const confusionMatrix = Array.from({ length: labels.length }, () => Array(labels.length).fill(0));
  let correct = 0;
  for (let index = 0; index < actual.length; index += 1) {
    const actualIndex = labels.indexOf(actual[index]);
    const predictedIndex = labels.indexOf(predicted[index]);
    if (actualIndex === predictedIndex) correct += 1;
    confusionMatrix[actualIndex][predictedIndex] += 1;
  }
  let f1Sum = 0;
  for (let classIndex = 0; classIndex < labels.length; classIndex += 1) {
    const truePositive = confusionMatrix[classIndex][classIndex];
    let falsePositive = 0;
    let falseNegative = 0;
    for (let index = 0; index < labels.length; index += 1) {
      if (index !== classIndex) {
        falsePositive += confusionMatrix[index][classIndex];
        falseNegative += confusionMatrix[classIndex][index];
      }
    }
    const denominator = 2 * truePositive + falsePositive + falseNegative;
    const f1 = denominator > 0 ? (2 * truePositive) / denominator : 0;
    f1Sum += f1;
  }
  return {
    accuracy: actual.length > 0 ? correct / actual.length : 0,
    macroF1: labels.length > 0 ? f1Sum / labels.length : 0,
    confusionMatrix,
    labels
  };
}

export function runDecisionTree(rows, features, target, options = {}) {
  validateDecisionInput(rows, features, target);
  const algorithm = options.algorithm || "cart";
  if (!["id3", "c45", "cart"].includes(algorithm)) {
    throw new Error("决策树算法必须是 id3、c45 或 cart。");
  }
  const { prepared, labels, dropped } = prepareDecisionRows(rows, features, target);
  const orderedFeatures = features.map((feature, order) => ({ ...feature, order }));
  const tree = buildDecisionTree(prepared, orderedFeatures, algorithm, options);
  const predictions = prepared.map((row) => predictTree(tree, row.values));
  const evaluation = evaluatePredictions(prepared.map((row) => row.label), predictions, labels);
  const rawImportance = Object.create(null);
  accumulateFeatureImportance(tree, rawImportance);
  const totalImportance = Object.values(rawImportance).reduce((sum, value) => sum + value, 0);
  const featureImportance = totalImportance > EPSILON
    ? orderedFeatures.map((feature) => ({
      feature: feature.name,
      raw: rawImportance[feature.name] || 0,
      importance: (rawImportance[feature.name] || 0) / totalImportance
    })).sort((a, b) => b.importance - a.importance)
    : [];
  return {
    algorithm,
    tree,
    dropped,
    n: prepared.length,
    labels,
    rootCriterion: tree.leaf
      ? { name: criterionName(algorithm), value: 0, impurity: tree.impurity }
      : {
        name: criterionName(algorithm),
        value: tree.criterionValue,
        gain: tree.gain,
        gainRatio: tree.gainRatio,
        impurity: tree.impurity
      },
    nodeCount: countTreeNodes(tree),
    leafCount: treeLeafCount(tree),
    depth: treeDepth(tree),
    featureImportance,
    accuracy: evaluation.accuracy,
    macroF1: evaluation.macroF1,
    confusionMatrix: evaluation.confusionMatrix,
    predictions
  };
}

function countTreeNodes(node) {
  if (node.leaf) return 1;
  const children = node.branches
    ? node.branches.map((branch) => branch.node)
    : [node.left, node.right];
  return 1 + children.reduce((sum, child) => sum + countTreeNodes(child), 0);
}

export function evaluateLeaveOneOut(rows, features, target, options = {}) {
  validateDecisionInput(rows, features, target);
  const algorithm = options.algorithm || "cart";
  if (!["id3", "c45", "cart"].includes(algorithm)) {
    throw new Error("决策树算法必须是 id3、c45 或 cart。");
  }
  const { prepared, labels, dropped } = prepareDecisionRows(rows, features, target);
  const maxLooRows = Number.isInteger(options.maxLooRows) ? options.maxLooRows : 200;
  if (prepared.length > maxLooRows) {
    return {
      skipped: true,
      reason: `样本数为 ${prepared.length}，超过留一法上限 ${maxLooRows}。`
    };
  }
  const orderedFeatures = features.map((feature, order) => ({ ...feature, order }));
  const predictions = [];
  for (let heldOut = 0; heldOut < prepared.length; heldOut += 1) {
    const training = prepared.filter((_, index) => index !== heldOut);
    const trainLabels = new Set(training.map((row) => row.label));
    const prediction = trainLabels.size > 0
      ? predictTree(buildDecisionTree(training, orderedFeatures, algorithm, options), prepared[heldOut].values)
      : prepared[heldOut].label;
    predictions.push({
      rowIndex: prepared[heldOut].index,
      actual: prepared[heldOut].label,
      predicted: prediction
    });
  }
  const evaluation = evaluatePredictions(
    predictions.map((item) => item.actual),
    predictions.map((item) => item.predicted),
    labels
  );
  return {
    skipped: false,
    n: prepared.length,
    dropped,
    predictions,
    accuracy: evaluation.accuracy,
    macroF1: evaluation.macroF1,
    confusionMatrix: evaluation.confusionMatrix,
    labels
  };
}

export function compareDecisionTrees(rows, features, target, options = {}) {
  const algorithms = ["id3", "c45", "cart"];
  const labels = {
    id3: "ID3",
    c45: "C4.5",
    cart: "CART"
  };
  const maxLooRows = Number.isInteger(options.maxLooRows) ? options.maxLooRows : 200;
  return algorithms.map((algorithm) => {
    const result = runDecisionTree(rows, features, target, { ...options, algorithm });
    const loo = options.loo === false
      ? { skipped: true, reason: "未启用留一法评估。" }
      : evaluateLeaveOneOut(rows, features, target, {
        ...options,
        algorithm,
        maxLooRows
      });
    return {
      algorithm,
      label: labels[algorithm],
      ...result,
      loo
    };
  });
}

const DISTANCE_FUNCTIONS = {
  euclidean(left, right) {
    let sum = 0;
    for (let index = 0; index < left.length; index += 1) {
      sum += (left[index] - right[index]) ** 2;
    }
    return Math.sqrt(sum);
  },
  manhattan(left, right) {
    let sum = 0;
    for (let index = 0; index < left.length; index += 1) {
      sum += Math.abs(left[index] - right[index]);
    }
    return sum;
  },
  chebyshev(left, right) {
    let maximum = 0;
    for (let index = 0; index < left.length; index += 1) {
      maximum = Math.max(maximum, Math.abs(left[index] - right[index]));
    }
    return maximum;
  }
};

function getDistanceFunction(metric) {
  const normalized = metric || "euclidean";
  if (!DISTANCE_FUNCTIONS[normalized]) {
    throw new Error("距离度量仅支持 euclidean、manhattan 或 chebyshev。");
  }
  return { name: normalized, fn: DISTANCE_FUNCTIONS[normalized] };
}

function prepareClusteringRows(rows, features, standardize, metric) {
  assertRows(rows);
  assertFeatures(features, ["numeric"]);
  const retained = [];
  const rowIndices = [];
  for (let index = 0; index < rows.length; index += 1) {
    const numbers = features.map((feature) => toFiniteNumber(rows[index][feature.name]));
    if (numbers.some((value) => value === null)) continue;
    retained.push(numbers);
    rowIndices.push(index);
  }
  if (retained.length < 2) {
    throw new Error("去除缺失值后至少需要两行完整数值样本。");
  }
  const p = features.length;
  const means = Array(p).fill(0);
  const stds = Array(p).fill(1);
  for (let column = 0; column < p; column += 1) {
    means[column] = mean(retained.map((row) => row[column]));
    if (standardize) {
      const variance = retained.reduce((sum, row) => sum + (row[column] - means[column]) ** 2, 0) / retained.length;
      stds[column] = Math.sqrt(variance);
      if (stds[column] < EPSILON) stds[column] = 1;
    }
  }
  const standardizedRows = retained.map((row) => row.map((value, column) =>
    standardize ? (value - means[column]) / stds[column] : value
  ));
  const distanceFunction = getDistanceFunction(metric);
  const distanceMatrix = Array.from({ length: retained.length }, () => Array(retained.length).fill(0));
  for (let i = 0; i < retained.length; i += 1) {
    for (let j = i + 1; j < retained.length; j += 1) {
      const distance = distanceFunction.fn(standardizedRows[i], standardizedRows[j]);
      distanceMatrix[i][j] = distance;
      distanceMatrix[j][i] = distance;
    }
  }
  return {
    rowIndices,
    dropped: rows.length - retained.length,
    rows: retained,
    features: features.map((feature) => feature.name),
    standardize,
    standardizedRows,
    distanceMatrix,
    metric: distanceFunction.name,
    distance: distanceFunction.fn,
    means,
    stds
  };
}

function clustersFromAssignments(assignments) {
  const grouped = new Map();
  assignments.forEach((label, index) => {
    if (label < 0) return;
    if (!grouped.has(label)) grouped.set(label, []);
    grouped.get(label).push(index);
  });
  return [...grouped.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([id, indices]) => ({ id, indices, size: indices.length }));
}

function silhouetteProfile(distanceMatrix, assignments) {
  const validIndices = assignments
    .map((label, index) => ({ label, index }))
    .filter((item) => item.label >= 0);
  const distinctClusters = new Set(validIndices.map((item) => item.label));
  if (distinctClusters.size < 2 || validIndices.length < 2) {
    return {
      average: null,
      values: assignments.map(() => null)
    };
  }
  const byCluster = new Map();
  for (const item of validIndices) {
    if (!byCluster.has(item.label)) byCluster.set(item.label, []);
    byCluster.get(item.label).push(item.index);
  }
  const profile = assignments.map((label) => (label >= 0 ? 0 : null));
  let total = 0;
  for (const item of validIndices) {
    const own = byCluster.get(item.label);
    const a = own.length > 1
      ? own.filter((index) => index !== item.index)
        .reduce((sum, index) => sum + distanceMatrix[item.index][index], 0) / (own.length - 1)
      : 0;
    let b = Infinity;
    for (const [label, members] of byCluster.entries()) {
      if (label === item.label) continue;
      const average = members.reduce(
        (sum, index) => sum + distanceMatrix[item.index][index],
        0
      ) / members.length;
      if (average < b) b = average;
    }
    const silhouette = own.length === 1
      ? 0
      : (b - a) / Math.max(a, b, EPSILON);
    profile[item.index] = silhouette;
    total += silhouette;
  }
  return {
    average: total / validIndices.length,
    values: profile
  };
}

export function silhouetteScore(distanceMatrix, assignments) {
  return silhouetteProfile(distanceMatrix, assignments).average;
}

function validateK(k, n) {
  if (!Number.isInteger(k) || k < 1 || k > n) {
    throw new Error(`聚类数 K 必须是 1 到 ${n} 之间的整数。`);
  }
}

function assignToMedoids(distanceMatrix, medoids) {
  return distanceMatrix.map((distances, rowIndex) => {
    let bestMedoid = medoids[0];
    let bestDistance = distances[bestMedoid];
    for (const medoid of medoids.slice(1)) {
      if (distances[medoid] < bestDistance - EPSILON) {
        bestDistance = distances[medoid];
        bestMedoid = medoid;
      }
    }
    return { cluster: bestMedoid, distance: bestDistance, index: rowIndex };
  });
}

function medoidTotal(distanceMatrix, medoids) {
  return assignToMedoids(distanceMatrix, medoids)
    .reduce((sum, assignment) => sum + assignment.distance, 0);
}

export function runKMedoids(rows, features, options = {}) {
  const prepared = prepareClusteringRows(
    rows,
    features,
    options.standardize !== false,
    options.metric
  );
  const n = prepared.standardizedRows.length;
  const k = options.k ?? Math.min(3, n);
  validateK(k, n);
  if (k === 1) {
    const medoids = [0];
    return buildKMedoidsResult(prepared, k, medoids, prepared.distanceMatrix, 0, 0);
  }
  const means = Array(features.length).fill(0);
  for (const row of prepared.standardizedRows) {
    row.forEach((value, index) => {
      means[index] += value / n;
    });
  }
  let first = 0;
  let firstDistance = Infinity;
  for (let index = 0; index < n; index += 1) {
    const distance = prepared.distance(prepared.standardizedRows[index], means);
    if (distance < firstDistance - EPSILON) {
      firstDistance = distance;
      first = index;
    }
  }
  const medoids = [first];
  while (medoids.length < k) {
    let candidate = -1;
    let candidateScore = -1;
    for (let index = 0; index < n; index += 1) {
      if (medoids.includes(index)) continue;
      const nearest = Math.min(...medoids.map((medoid) => prepared.distanceMatrix[index][medoid]));
      if (nearest > candidateScore + EPSILON) {
        candidateScore = nearest;
        candidate = index;
      }
    }
    medoids.push(candidate);
  }

  let currentMedoids = [...medoids].sort((a, b) => a - b);
  let totalDistance = medoidTotal(prepared.distanceMatrix, currentMedoids);
  let iterations = 0;
  while (iterations < 50) {
    let improved = false;
    let bestMedoids = currentMedoids;
    let bestTotal = totalDistance;
    const medoidSet = new Set(currentMedoids);
    for (const medoid of currentMedoids) {
      for (let candidate = 0; candidate < n; candidate += 1) {
        if (medoidSet.has(candidate)) continue;
        const trial = currentMedoids.map((item) => (item === medoid ? candidate : item));
        const trialTotal = medoidTotal(prepared.distanceMatrix, trial);
        if (trialTotal < bestTotal - EPSILON) {
          bestTotal = trialTotal;
          bestMedoids = trial;
        }
      }
    }
    if (bestTotal < totalDistance - EPSILON) {
      currentMedoids = [...bestMedoids].sort((a, b) => a - b);
      totalDistance = bestTotal;
      improved = true;
    }
    iterations += 1;
    if (!improved) break;
  }
  return buildKMedoidsResult(prepared, k, currentMedoids, prepared.distanceMatrix, totalDistance, iterations);
}

function buildKMedoidsResult(prepared, k, medoids, distanceMatrix, totalDistance, iterations) {
  const labels = new Map(medoids.map((medoid, cluster) => [medoid, cluster]));
  const rawAssignments = assignToMedoids(distanceMatrix, medoids);
  const assignments = rawAssignments.map((assignment) => labels.get(assignment.cluster));
  const clusters = clustersFromAssignments(assignments);
  const squaredError = rawAssignments.reduce((sum, assignment) => sum + assignment.distance ** 2, 0);
  const profile = silhouetteProfile(distanceMatrix, assignments);
  return {
    algorithm: "kmedoids",
    k,
    metric: prepared.metric,
    standardize: prepared.standardize,
    rowIndices: prepared.rowIndices,
    dropped: prepared.dropped,
    features: prepared.features,
    standardizedRows: prepared.standardizedRows,
    assignments,
    clusters,
    medoids,
    medoidSamples: medoids.map((index) => prepared.rowIndices[index]),
    totalDistance,
    sse: squaredError,
    iterations,
    silhouette: profile.average,
    silhouetteProfile: profile.values
  };
}

export function searchKMedoids(rows, features, options = {}) {
  const prepared = prepareClusteringRows(
    rows,
    features,
    options.standardize !== false,
    options.metric
  );
  const n = prepared.standardizedRows.length;
  const maxK = Math.max(2, Math.min(Number.isInteger(options.maxK) ? options.maxK : 8, n - 1));
  const minK = Math.max(2, Number.isInteger(options.minK) ? options.minK : 2);
  if (n < 3) throw new Error("K-medoids 参数搜索至少需要三行完整样本。");
  const results = [];
  for (let k = minK; k <= maxK; k += 1) {
    const result = runKMedoids(rows, features, { ...options, k });
    results.push({
      k,
      totalDistance: result.totalDistance,
      sse: result.sse,
      silhouette: result.silhouette,
      iterations: result.iterations,
      assignments: result.assignments,
      medoids: result.medoids
    });
  }
  return results;
}

function clusterMean(rows, members) {
  const dimensions = rows[members[0]].length;
  const sums = Array(dimensions).fill(0);
  for (const member of members) {
    for (let dimension = 0; dimension < dimensions; dimension += 1) {
      sums[dimension] += rows[member][dimension];
    }
  }
  return sums.map((sum) => sum / members.length);
}

function hierarchicalDistance(left, right, method, matrix, rows, distanceFunction) {
  if (method === "single" || method === "complete" || method === "average") {
    let result = method === "single" ? Infinity : (method === "complete" ? -Infinity : 0);
    for (const leftIndex of left.members) {
      for (const rightIndex of right.members) {
        const value = matrix[leftIndex][rightIndex];
        if (method === "single") result = Math.min(result, value);
        else if (method === "complete") result = Math.max(result, value);
        else result += value / (left.members.length * right.members.length);
      }
    }
    return result;
  }
  const leftMean = clusterMean(rows, left.members);
  const rightMean = clusterMean(rows, right.members);
  const meanDistance = distanceFunction(leftMean, rightMean);
  const leftSize = left.members.length;
  const rightSize = right.members.length;
  return Math.sqrt((2 * leftSize * rightSize / (leftSize + rightSize))) * meanDistance;
}

export function runHierarchical(rows, features, options = {}) {
  const method = options.method || "ward";
  if (!["ward", "average", "complete", "single"].includes(method)) {
    throw new Error("层次聚类方法仅支持 ward、average、complete 或 single。");
  }
  if (method === "ward" && options.metric && options.metric !== "euclidean") {
    throw new Error("Ward 连接只适用于欧氏距离。");
  }
  const prepared = prepareClusteringRows(
    rows,
    features,
    options.standardize !== false,
    options.metric || "euclidean"
  );
  const n = prepared.standardizedRows.length;
  const k = options.k ?? Math.min(3, n);
  validateK(k, n);
  let active = prepared.standardizedRows.map((_, index) => ({
    id: index,
    members: [index],
    node: { id: index, leaf: true, name: String(prepared.rowIndices[index]), size: 1 }
  }));
  const merges = [];
  let nextId = n;
  const distanceCache = new Map();

  function pairDistance(left, right) {
    const key = `${left.id}:${right.id}`;
    if (!distanceCache.has(key)) {
      distanceCache.set(key, hierarchicalDistance(
        left,
        right,
        method,
        prepared.distanceMatrix,
        prepared.standardizedRows,
        prepared.distance
      ));
    }
    return distanceCache.get(key);
  }

  while (active.length > 1) {
    let bestLeft = 0;
    let bestRight = 1;
    let bestDistance = Infinity;
    for (let i = 0; i < active.length; i += 1) {
      for (let j = i + 1; j < active.length; j += 1) {
        const distance = pairDistance(active[i], active[j]);
        if (distance < bestDistance - EPSILON ||
            (Math.abs(distance - bestDistance) <= EPSILON &&
              (active[i].id < active[bestLeft].id || active[j].id < active[bestRight].id))) {
          bestDistance = distance;
          bestLeft = i;
          bestRight = j;
        }
      }
    }
    const left = active[bestLeft];
    const right = active[bestRight];
    const merged = {
      id: nextId,
      members: [...left.members, ...right.members],
      node: {
        id: nextId,
        leaf: false,
        left: left.node,
        right: right.node,
        distance: bestDistance,
        size: left.members.length + right.members.length
      }
    };
    merges.push({
      id: nextId,
      left: left.id,
      right: right.id,
      distance: bestDistance,
      size: merged.members.length
    });
    active = active
      .filter((_, index) => index !== bestLeft && index !== bestRight)
      .concat(merged);
    nextId += 1;
  }
  const root = active[0].node;
  const dendrogram = buildDendrogramTree(root);
  const activeAfterTarget = n === k
    ? prepared.standardizedRows.map((_, index) => ({ id: index, members: [index], node: dendrogram }))
    : reconstructCut(merges, n, k, dendrogram);
  const assignments = Array(n).fill(-1);
  activeAfterTarget.forEach((cluster, clusterIndex) => {
    for (const member of cluster.members) assignments[member] = clusterIndex;
  });
  const clusters = clustersFromAssignments(assignments);
  const profile = silhouetteProfile(prepared.distanceMatrix, assignments);
  return {
    algorithm: "hierarchical",
    method,
    metric: prepared.metric,
    standardize: prepared.standardize,
    k,
    rowIndices: prepared.rowIndices,
    dropped: prepared.dropped,
    features: prepared.features,
    standardizedRows: prepared.standardizedRows,
    assignments,
    clusters,
    merges,
    dendrogram,
    silhouette: profile.average,
    silhouetteProfile: profile.values
  };
}

function buildDendrogramTree(root) {
  return root;
}

function reconstructCut(merges, n, k, fallbackRoot) {
  const nodes = new Map();
  for (let index = 0; index < n; index += 1) {
    nodes.set(index, { id: index, members: [index] });
  }
  const targetMergeCount = n - k;
  for (let mergeIndex = 0; mergeIndex < targetMergeCount; mergeIndex += 1) {
    const merge = merges[mergeIndex];
    const left = nodes.get(merge.left);
    const right = nodes.get(merge.right);
    nodes.delete(merge.left);
    nodes.delete(merge.right);
    nodes.set(merge.id, {
      id: merge.id,
      members: [...left.members, ...right.members]
    });
  }
  if (nodes.size === 0 && fallbackRoot) {
    return [{ id: fallbackRoot.id, members: Array.from({ length: n }, (_, index) => index) }];
  }
  return [...nodes.values()];
}

export function suggestDBSCANEps(rows, features, options = {}) {
  const prepared = prepareClusteringRows(
    rows,
    features,
    options.standardize !== false,
    options.metric || "euclidean"
  );
  const n = prepared.standardizedRows.length;
  const minPts = Math.max(2, Number.isInteger(options.minPts) ? options.minPts : 4);
  const nearestCount = Math.min(Math.max(1, minPts - 1), n - 1);
  const sortedKDistances = prepared.distanceMatrix.map((distances, rowIndex) => {
    const others = distances
      .filter((_, index) => index !== rowIndex)
      .sort((a, b) => a - b);
    return others[nearestCount - 1] ?? 0;
  });
  const ordered = [...sortedKDistances].sort((a, b) => a - b);
  let kneeIndex = Math.floor(ordered.length / 2);
  let maxDistanceToChord = -1;
  const firstValue = ordered[0];
  const lastValue = ordered[ordered.length - 1];
  for (let index = 1; index < ordered.length - 1; index += 1) {
    const x = index / (ordered.length - 1);
    const chordValue = firstValue + (lastValue - firstValue) * x;
    const distance = Math.abs(ordered[index] - chordValue);
    if (distance > maxDistanceToChord) {
      maxDistanceToChord = distance;
      kneeIndex = index;
    }
  }
  const eps = Math.max(ordered[kneeIndex], EPSILON);
  return {
    eps,
    minPts,
    k: nearestCount,
    kneeIndex,
    sortedKDistances: ordered
  };
}

function uniqueSortedNumbers(values) {
  return [...new Set(values.map((value) => roundValue(value, 12)))].sort((a, b) => a - b);
}

export function runDBSCAN(rows, features, options = {}) {
  const prepared = prepareClusteringRows(rows, features, options.standardize !== false, "euclidean");
  const n = prepared.standardizedRows.length;
  const minPts = Math.max(2, Number.isInteger(options.minPts) ? options.minPts : 4);
  const eps = Number(options.eps);
  if (!Number.isFinite(eps) || eps <= 0) {
    throw new Error("DBSCAN 的 eps 必须是大于 0 的数值。");
  }
  const neighbors = prepared.distanceMatrix.map((distances, rowIndex) =>
    distances
      .map((distance, columnIndex) => ({ distance, columnIndex }))
      .filter(({ distance, columnIndex }) => columnIndex === rowIndex || distance <= eps + EPSILON)
      .map(({ columnIndex }) => columnIndex)
  );
  const corePointFlags = neighbors.map((list) => list.length >= minPts);
  const assignments = Array(n).fill(null);
  let clusterId = 0;
  for (let point = 0; point < n; point += 1) {
    if (assignments[point] !== null) continue;
    if (!corePointFlags[point]) {
      assignments[point] = -1;
      continue;
    }
    assignments[point] = clusterId;
    const queue = [point];
    while (queue.length > 0) {
      const current = queue.shift();
      for (const neighbor of neighbors[current]) {
        if (assignments[neighbor] === -1) assignments[neighbor] = clusterId;
        if (assignments[neighbor] !== null) continue;
        assignments[neighbor] = clusterId;
        if (corePointFlags[neighbor]) queue.push(neighbor);
      }
    }
    clusterId += 1;
  }
  const finalAssignments = assignments.map((value) => value ?? -1);
  const clusters = clustersFromAssignments(finalAssignments);
  const corePointIndices = corePointFlags
    .map((isCore, index) => (isCore ? index : -1))
    .filter((index) => index >= 0);
  const noiseIndices = finalAssignments
    .map((label, index) => (label === -1 ? index : -1))
    .filter((index) => index >= 0);
  const borderPointIndices = finalAssignments
    .map((label, index) => (label >= 0 && !corePointFlags[index] ? index : -1))
    .filter((index) => index >= 0);
  const kNearest = Math.min(Math.max(1, minPts - 1), n - 1);
  const kDistances = prepared.distanceMatrix.map((distances, rowIndex) => {
    const others = distances
      .filter((_, index) => index !== rowIndex)
      .sort((a, b) => a - b);
    return others[kNearest - 1] ?? 0;
  });
  const profile = silhouetteProfile(prepared.distanceMatrix, finalAssignments);
  return {
    algorithm: "dbscan",
    eps,
    minPts,
    distanceMetric: "euclidean",
    standardize: prepared.standardize,
    rowIndices: prepared.rowIndices,
    dropped: prepared.dropped,
    features: prepared.features,
    standardizedRows: prepared.standardizedRows,
    assignments: finalAssignments,
    clusters,
    corePointFlags,
    corePointIndices,
    borderPointIndices,
    noiseIndices,
    noiseRatio: n > 0 ? noiseIndices.length / n : 0,
    kDistances,
    suggestedEps: suggestDBSCANEps(rows, features, {
      minPts,
      standardize: options.standardize !== false
    }).eps,
    silhouette: profile.average,
    silhouetteProfile: profile.values
  };
}

export function summarizeDataset(rows) {
  assertRows(rows);
  const columns = Object.keys(rows[0]);
  return columns.map((name) => {
    let missing = 0;
    let numeric = 0;
    let present = 0;
    const uniques = new Set();
    for (const row of rows) {
      const value = row[name];
      if (isEmpty(value)) {
        missing += 1;
        continue;
      }
      present += 1;
      if (toFiniteNumber(value) !== null) numeric += 1;
      uniques.add(String(value).trim());
    }
    let type = "categorical";
    const hasOnlyWords = [...uniques].every((value) =>
      ["true", "false", "yes", "no", "y", "n", "是", "否", "有", "无"].includes(value.toLowerCase())
    );
    if (present > 0 && hasOnlyWords) {
      type = "boolean";
    } else if (present > 0 && numeric / present >= 0.85) type = "numeric";
    return {
      name,
      type,
      present,
      missing,
      missingRatio: present + missing > 0 ? missing / (present + missing) : 1,
      uniqueCount: uniques.size,
      examples: [...uniques].slice(0, 5)
    };
  });
}

export const algorithmUtilities = {
  isEmpty,
  toFiniteNumber,
  toBoolean,
  uniqueSortedNumbers
};
