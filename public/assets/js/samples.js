const computerRows = [
  { age: "youth", income: "high", student: "no", credit_rating: "fair", buys_computer: "no" },
  { age: "youth", income: "high", student: "no", credit_rating: "excellent", buys_computer: "no" },
  { age: "middle_aged", income: "high", student: "no", credit_rating: "fair", buys_computer: "yes" },
  { age: "senior", income: "medium", student: "no", credit_rating: "fair", buys_computer: "yes" },
  { age: "senior", income: "low", student: "yes", credit_rating: "fair", buys_computer: "yes" },
  { age: "senior", income: "low", student: "yes", credit_rating: "excellent", buys_computer: "no" },
  { age: "middle_aged", income: "low", student: "yes", credit_rating: "excellent", buys_computer: "yes" },
  { age: "youth", income: "medium", student: "no", credit_rating: "fair", buys_computer: "no" },
  { age: "youth", income: "low", student: "yes", credit_rating: "fair", buys_computer: "yes" },
  { age: "senior", income: "medium", student: "yes", credit_rating: "fair", buys_computer: "yes" },
  { age: "youth", income: "medium", student: "yes", credit_rating: "excellent", buys_computer: "yes" },
  { age: "middle_aged", income: "medium", student: "no", credit_rating: "excellent", buys_computer: "yes" },
  { age: "middle_aged", income: "high", student: "yes", credit_rating: "fair", buys_computer: "yes" },
  { age: "senior", income: "medium", student: "no", credit_rating: "excellent", buys_computer: "no" },
];

const irisRaw = [
  [5.1, 3.5, 1.4, 0.2, "setosa"], [4.9, 3.0, 1.4, 0.2, "setosa"],
  [4.7, 3.2, 1.3, 0.2, "setosa"], [4.6, 3.1, 1.5, 0.2, "setosa"],
  [5.0, 3.6, 1.4, 0.2, "setosa"], [5.4, 3.9, 1.7, 0.4, "setosa"],
  [4.6, 3.4, 1.4, 0.3, "setosa"], [5.0, 3.4, 1.5, 0.2, "setosa"],
  [4.4, 2.9, 1.4, 0.2, "setosa"], [4.9, 3.1, 1.5, 0.1, "setosa"],
  [5.4, 3.7, 1.5, 0.2, "setosa"], [4.8, 3.4, 1.6, 0.2, "setosa"],
  [4.8, 3.0, 1.4, 0.1, "setosa"], [4.3, 3.0, 1.1, 0.1, "setosa"],
  [5.8, 4.0, 1.2, 0.2, "setosa"],
  [7.0, 3.2, 4.7, 1.4, "versicolor"], [6.4, 3.2, 4.5, 1.5, "versicolor"],
  [6.9, 3.1, 4.9, 1.5, "versicolor"], [5.5, 2.3, 4.0, 1.3, "versicolor"],
  [6.5, 2.8, 4.6, 1.5, "versicolor"], [5.7, 2.8, 4.5, 1.3, "versicolor"],
  [6.3, 3.3, 4.7, 1.6, "versicolor"], [4.9, 2.4, 3.3, 1.0, "versicolor"],
  [6.6, 2.9, 4.6, 1.3, "versicolor"], [5.2, 2.7, 3.9, 1.4, "versicolor"],
  [5.0, 2.0, 3.5, 1.0, "versicolor"], [5.9, 3.0, 4.2, 1.5, "versicolor"],
  [6.0, 2.2, 4.0, 1.0, "versicolor"], [6.1, 2.9, 4.7, 1.4, "versicolor"],
  [5.6, 2.9, 3.6, 1.3, "versicolor"],
  [6.3, 3.3, 6.0, 2.5, "virginica"], [5.8, 2.7, 5.1, 1.9, "virginica"],
  [7.1, 3.0, 5.9, 2.1, "virginica"], [6.3, 2.9, 5.6, 1.8, "virginica"],
  [6.5, 3.0, 5.8, 2.2, "virginica"], [7.6, 3.0, 6.6, 2.1, "virginica"],
  [4.9, 2.5, 4.5, 1.7, "virginica"], [7.3, 2.9, 6.3, 1.8, "virginica"],
  [6.7, 2.5, 5.8, 1.8, "virginica"], [7.2, 3.6, 6.1, 2.5, "virginica"],
  [6.5, 3.2, 5.1, 2.0, "virginica"], [6.4, 2.7, 5.3, 1.9, "virginica"],
  [6.8, 3.0, 5.5, 2.1, "virginica"], [5.7, 2.5, 5.0, 2.0, "virginica"],
  [5.8, 2.8, 5.1, 2.4, "virginica"],
];

const irisRows = irisRaw.map(([sepal_length, sepal_width, petal_length, petal_width, species], index) => ({
  sample_id: `IRIS-${String(index + 1).padStart(2, "0")}`,
  sepal_length,
  sepal_width,
  petal_length,
  petal_width,
  species,
}));

const metricsRows = [
  { day: "第 1 天", guangzhou: 24.8, harbin: 12.1 },
  { day: "第 2 天", guangzhou: 26.1, harbin: 11.6 },
  { day: "第 3 天", guangzhou: 25.4, harbin: 14.0 },
  { day: "第 4 天", guangzhou: 27.2, harbin: 13.2 },
  { day: "第 5 天", guangzhou: 26.8, harbin: 15.4 },
  { day: "第 6 天", guangzhou: 28.1, harbin: 14.7 },
];

const weatherRows = [
  { outlook: "sunny", temperature: "hot", humidity: "high", wind: "weak", play: "no" },
  { outlook: "sunny", temperature: "hot", humidity: "high", wind: "strong", play: "no" },
  { outlook: "overcast", temperature: "hot", humidity: "high", wind: "weak", play: "yes" },
  { outlook: "rain", temperature: "mild", humidity: "high", wind: "weak", play: "yes" },
  { outlook: "rain", temperature: "cool", humidity: "normal", wind: "weak", play: "yes" },
  { outlook: "rain", temperature: "cool", humidity: "normal", wind: "strong", play: "no" },
  { outlook: "overcast", temperature: "cool", humidity: "normal", wind: "strong", play: "yes" },
  { outlook: "sunny", temperature: "mild", humidity: "high", wind: "weak", play: "no" },
  { outlook: "sunny", temperature: "cool", humidity: "normal", wind: "weak", play: "yes" },
  { outlook: "rain", temperature: "mild", humidity: "normal", wind: "weak", play: "yes" },
  { outlook: "sunny", temperature: "mild", humidity: "normal", wind: "strong", play: "yes" },
  { outlook: "overcast", temperature: "mild", humidity: "high", wind: "strong", play: "yes" },
  { outlook: "overcast", temperature: "hot", humidity: "normal", wind: "weak", play: "yes" },
  { outlook: "rain", temperature: "mild", humidity: "high", wind: "strong", play: "no" },
];

const customerSeedRows = [
  [16, 23, 42], [19, 21, 48], [14, 25, 39], [22, 19, 51], [18, 27, 45],
  [25, 20, 55], [13, 24, 37], [21, 18, 49], [17, 26, 43], [24, 22, 53],
  [15, 29, 40], [20, 17, 47], [23, 21, 52], [12, 28, 35], [26, 19, 57],
  [82, 12, 198], [91, 10, 218], [76, 14, 181], [104, 9, 252], [97, 11, 232],
  [88, 15, 210], [109, 8, 264], [73, 13, 175], [101, 10, 243], [94, 12, 224],
  [79, 16, 188], [107, 9, 258], [85, 14, 202], [99, 11, 237], [78, 15, 184],
  [38, 5, 92], [46, 7, 108], [34, 4, 86], [51, 6, 124], [43, 8, 101],
  [49, 3, 116], [36, 6, 89], [54, 5, 132], [41, 9, 97], [47, 4, 112],
  [58, 25, 210], [20, 2, 78],
];

const customerRows = customerSeedRows.map(([annual_spend, visit_frequency, avg_order_value], index) => ({
  customer_id: `C-${String(index + 1).padStart(2, "0")}`,
  annual_spend,
  visit_frequency,
  avg_order_value,
}));

export const SAMPLES = {
  computer: {
    id: "computer",
    name: "购买电脑决策表",
    eyebrow: "混合属性 · 14 个样本",
    description: "年龄、收入、学生身份与信用评级共同决定是否购买电脑，适合观察 Gower 距离如何处理数值与类别混合。",
    tags: ["Gower", "混合属性", "14 × 5"],
    experiment: "gower",
    columns: [
      { name: "age", type: "categorical", label: "年龄" },
      { name: "income", type: "categorical", label: "收入" },
      { name: "student", type: "categorical", label: "是否学生" },
      { name: "credit_rating", type: "categorical", label: "信用评级" },
      { name: "buys_computer", type: "categorical", label: "是否购买" },
    ],
    rows: computerRows,
  },
  iris: {
    id: "iris",
    name: "Iris 鸢尾花",
    eyebrow: "经典多变量数据 · 45 个样本",
    description: "四维花萼与花瓣测量值，三组鸢尾花各取 15 个样本，可用于主成分降维与聚类比较。",
    tags: ["PCA", "聚类", "45 × 5"],
    experiment: "pca",
    columns: [
      { name: "sample_id", type: "text", label: "样本编号" },
      { name: "sepal_length", type: "numeric", label: "花萼长度" },
      { name: "sepal_width", type: "numeric", label: "花萼宽度" },
      { name: "petal_length", type: "numeric", label: "花瓣长度" },
      { name: "petal_width", type: "numeric", label: "花瓣宽度" },
      { name: "species", type: "categorical", label: "品种" },
    ],
    rows: irisRows,
  },
  metrics: {
    id: "metrics",
    name: "双城气温序列",
    eyebrow: "时间序列宽表 · 6 个时点",
    description: "广州与哈尔滨各一条六日温度序列，按“一行一个时点、一列一条序列”的宽表组织，适合观察 DTW 如何匹配相似形状。",
    tags: ["DTW", "宽表", "6 天 × 2 城"],
    experiment: "dtw",
    columns: [
      { name: "day", type: "categorical", label: "日期" },
      { name: "guangzhou", type: "numeric", label: "广州" },
      { name: "harbin", type: "numeric", label: "哈尔滨" },
    ],
    rows: metricsRows,
    meta: {
      dtwMode: "wide",
      dtwOrderField: "day",
      dtwFields: ["guangzhou", "harbin"],
    },
  },
  weather: {
    id: "weather",
    name: "周末活动决策树",
    eyebrow: "类别特征 · 14 条记录",
    description: "根据天气、温度、湿度和风力判断是否外出活动，适合对比 ID3、C4.5 与 CART 的分裂准则。",
    tags: ["决策树", "分类", "14 × 5"],
    experiment: "trees",
    columns: [
      { name: "outlook", type: "categorical", label: "天气" },
      { name: "temperature", type: "categorical", label: "温度" },
      { name: "humidity", type: "categorical", label: "湿度" },
      { name: "wind", type: "categorical", label: "风力" },
      { name: "play", type: "categorical", label: "是否活动" },
    ],
    rows: weatherRows,
  },
  mall: {
    id: "mall",
    name: "会员消费画像",
    eyebrow: "三维数值数据 · 42 个样本",
    description: "年消费、到店频次与客单价形成三种鲜明模式，并保留两个边缘样本，便于比较聚类与密度方法。",
    tags: ["聚类", "3 个群体", "42 × 4"],
    experiment: "clustering",
    columns: [
      { name: "customer_id", type: "text", label: "会员编号" },
      { name: "annual_spend", type: "numeric", label: "年消费" },
      { name: "visit_frequency", type: "numeric", label: "年到店次数" },
      { name: "avg_order_value", type: "numeric", label: "平均客单价" },
    ],
    rows: customerRows,
  },
};

export const QUICK_SAMPLES = [
  {
    id: "computer",
    experiment: "gower",
    name: "混合属性买电脑",
    detail: "14 条 · Gower",
  },
  {
    id: "iris",
    experiment: "pca",
    name: "Iris 四维测量",
    detail: "45 条 · PCA / 聚类",
  },
  {
    id: "metrics",
    experiment: "dtw",
    name: "双城温度序列",
    detail: "6 天 × 2 城 · DTW",
  },
  {
    id: "weather",
    experiment: "trees",
    name: "周末活动记录",
    detail: "14 条 · 三树对比",
  },
  {
    id: "mall",
    experiment: "clustering",
    name: "会员消费画像",
    detail: "42 条 · 三类聚类",
  },
];

export function getSample(sampleId) {
  const sample = SAMPLES[sampleId];
  if (!sample) {
    return null;
  }
  return {
    ...sample,
    columns: sample.columns.map((column) => ({ ...column })),
    rows: sample.rows.map((row) => ({ ...row })),
    meta: sample.meta ? { ...sample.meta } : undefined,
  };
}

export default SAMPLES;
