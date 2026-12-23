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

const candidateSeedRows = [
  [2, 78, "bachelor", true, "杭州", "yes"],
  [5, 88, "master", true, "上海", "yes"],
  [0, 64, "bachelor", false, "成都", "no"],
  [8, 93, "master", true, "北京", "yes"],
  [3, 71, "junior", true, "武汉", "no"],
  [10, 94, "phd", true, "深圳", "yes"],
  [1, 60, "bachelor", false, "西安", "no"],
  [6, 85, "bachelor", true, "杭州", "yes"],
  [4, 82, "master", false, "南京", "yes"],
  [0, 55, "junior", false, "郑州", "no"],
  [7, 90, "master", true, "北京", "yes"],
  [2, 69, "bachelor", true, "成都", "no"],
  [9, 87, "phd", false, "上海", "yes"],
  [3, 76, "bachelor", true, "武汉", "yes"],
  [1, 66, "junior", true, "苏州", "no"],
  [11, 96, "master", true, "深圳", "yes"],
  [4, 73, "bachelor", false, "南京", "no"],
  [6, 89, "master", true, "杭州", "yes"],
  [2, 81, "bachelor", true, "上海", "yes"],
  [7, 84, "bachelor", false, "北京", "yes"],
  [0, 62, "junior", true, "成都", "no"],
  [5, 79, "master", true, "武汉", "yes"],
  [8, 91, "phd", true, "深圳", "yes"],
  [3, 68, "bachelor", false, "西安", "no"],
  [10, 92, "master", true, "上海", "yes"],
  [1, 59, "bachelor", false, "郑州", "no"],
  [6, 86, "master", true, "南京", "yes"],
  [4, 75, "bachelor", true, "成都", "no"],
  [9, 89, "phd", false, "杭州", "yes"],
  [2, 72, "bachelor", false, "苏州", "no"],
  [7, 95, "master", true, "北京", "yes"],
  [5, 80, "bachelor", true, "深圳", "yes"],
  [0, 57, "junior", false, "武汉", "no"],
  [8, 88, "master", true, "上海", "yes"],
  [3, 77, "bachelor", true, "南京", "yes"],
  [12, 97, "phd", true, "北京", "yes"],
  [6, null, "master", true, "杭州", "yes"],
  [4, 83, "bachelor", true, null, "yes"],
  [6, 76, "master", null, "上海", "no"],
];

const candidateRows = candidateSeedRows.map(([experience_years, technical_score, degree, internship, city, hired], index) => ({
  candidate_id: `CAND-${String(index + 1).padStart(2, "0")}`,
  experience_years,
  technical_score,
  degree,
  internship,
  city,
  hired,
}));

const wineSeedRows = [
  [13.2, 1.8, 2.8, 5.6, 1180, "品种 A"],
  [12.8, 2.1, 2.5, 6.2, 1090, "品种 A"],
  [13.5, 1.6, 3.0, 4.9, 1240, "品种 A"],
  [13.0, 2.4, 2.7, 5.8, 1150, "品种 A"],
  [13.8, 1.5, 3.2, 4.5, 1310, "品种 A"],
  [12.6, 2.7, 2.4, 6.5, 1040, "品种 A"],
  [13.4, 1.9, 2.9, 5.1, 1210, "品种 A"],
  [13.1, 2.2, 2.6, 6.0, 1120, "品种 A"],
  [13.7, 1.7, 3.1, 4.7, 1280, "品种 A"],
  [12.9, 2.5, 2.3, 6.4, 1070, "品种 A"],
  [13.6, 1.8, 2.9, 5.3, 1250, "品种 A"],
  [13.3, 2.0, 2.8, 5.7, 1160, "品种 A"],
  [13.9, 1.4, 3.3, 4.3, 1340, "品种 A"],
  [12.5, 2.9, 2.2, 6.7, 1010, "品种 A"],
  [13.2, 2.2, 2.7, 5.9, 1140, "品种 A"],
  [13.5, 1.7, 3.0, 4.9, 1255, "品种 A"],
  [12.2, 4.8, 1.3, 9.4, 560, "品种 B"],
  [12.6, 4.1, 1.6, 8.8, 630, "品种 B"],
  [11.8, 5.2, 1.1, 10.2, 510, "品种 B"],
  [12.4, 4.4, 1.5, 9.0, 610, "品种 B"],
  [12.0, 4.9, 1.2, 9.8, 540, "品种 B"],
  [12.8, 3.8, 1.8, 8.3, 670, "品种 B"],
  [11.6, 5.5, 0.9, 10.8, 480, "品种 B"],
  [12.3, 4.6, 1.4, 9.1, 590, "品种 B"],
  [12.7, 3.9, 1.7, 8.5, 650, "品种 B"],
  [11.9, 5.0, 1.0, 10.0, 520, "品种 B"],
  [12.5, 4.2, 1.6, 8.7, 620, "品种 B"],
  [12.1, 4.7, 1.3, 9.6, 550, "品种 B"],
  [12.9, 3.6, 1.9, 8.1, 700, "品种 B"],
  [11.7, 5.7, 0.8, 11.0, 460, "品种 B"],
  [12.6, 3.7, 1.8, 8.0, 680, "品种 B"],
  [12.0, 5.1, 1.1, 10.3, 530, "品种 B"],
  [12.5, 2.0, 3.6, 2.4, 1480, "品种 C"],
  [12.1, 2.4, 3.3, 2.8, 1390, "品种 C"],
  [12.8, 1.8, 3.8, 2.1, 1550, "品种 C"],
  [12.3, 2.2, 3.5, 2.6, 1430, "品种 C"],
  [11.9, 2.7, 3.1, 3.1, 1320, "品种 C"],
  [13.0, 1.6, 3.9, 1.9, 1600, "品种 C"],
  [12.6, 2.0, 3.7, 2.3, 1510, "品种 C"],
  [12.2, 2.3, 3.4, 2.7, 1410, "品种 C"],
  [12.9, 1.7, 3.8, 2.0, 1570, "品种 C"],
  [12.4, 2.1, 3.6, 2.5, 1460, "品种 C"],
  [11.8, 2.6, 3.2, 3.0, 1350, "品种 C"],
  [12.7, 1.9, 3.9, 2.2, 1530, "品种 C"],
  [12.6, 1.8, 3.7, 2.1, 1590, "品种 C"],
  [12.0, 2.5, 3.2, 2.9, 1365, "品种 C"],
  [12.8, 1.7, 3.8, 2.0, 1580, "品种 C"],
  [12.3, 2.2, 3.5, 2.6, 1440, "品种 C"],
];

const wineRows = wineSeedRows.map(([alcohol, malic_acid, flavanoids, color_intensity, proline, wine_class], index) => ({
  sample_id: `WINE-${String(index + 1).padStart(2, "0")}`,
  alcohol,
  malic_acid,
  flavanoids,
  color_intensity,
  proline,
  wine_class,
}));

const energyProfiles = {
  "居民区": [42, 38, 40, 55, 76, 88, 82, 71, 64, 78, 91, 68],
  "商务区": [28, 25, 29, 50, 72, 86, 90, 84, 76, 58, 39, 31],
  "工业园": [64, 66, 68, 70, 73, 76, 78, 80, 77, 74, 70, 67],
  "大学城": [31, 28, 26, 35, 52, 72, 80, 83, 77, 65, 52, 40],
};

const energyRows = Object.entries(energyProfiles).flatMap(([site, values]) =>
  values.map((load_mw, index) => ({
    site,
    time_index: index + 1,
    load_mw,
  })),
);

const loanSeedRows = [
  [5.9, 26, 0, "yes", "private", "no"],
  [15.3, 20, 1, "no", "private", "yes"],
  [12.7, 45, 5, "no", "private", "no"],
  [4.9, 49, 10, "no", "public", "yes"],
  [10.4, 21, 3, "no", "private", "yes"],
  [7.5, 49, 10, "no", "private", "no"],
  [12.5, 21, 9, "yes", "freelance", "no"],
  [5.0, 52, 4, "no", "freelance", "no"],
  [13.9, 57, 2, "no", "freelance", "no"],
  [9.2, 10, 5, "no", "freelance", "yes"],
  [11.2, 32, 0, "no", "private", "yes"],
  [12.4, 11, 1, "no", "public", "yes"],
  [12.2, 19, 6, "no", "freelance", "yes"],
  [6.5, 37, 3, "yes", "private", "no"],
  [12.9, 41, 9, "no", "freelance", "no"],
  [13.5, 55, 10, "no", "public", "yes"],
  [16.8, 55, 0, "yes", "freelance", "no"],
  [11.5, 13, 10, "no", "private", "yes"],
  [14.5, 20, 0, "no", "freelance", "yes"],
  [10.2, 19, 11, "no", "private", "yes"],
  [5.0, 13, 9, "no", "private", "yes"],
  [13.5, 26, 2, "no", "public", "yes"],
  [10.1, 21, 2, "no", "public", "yes"],
  [5.3, 30, 9, "no", "private", "no"],
  [9.0, 24, 7, "no", "private", "no"],
  [4.1, 30, 12, "no", "private", "no"],
  [6.6, 15, 5, "no", "public", "yes"],
  [11.5, 24, 10, "no", "freelance", "no"],
  [16.3, 50, 3, "yes", "private", "no"],
  [6.0, 30, 9, "yes", "freelance", "no"],
  [9.8, 21, 9, "no", "public", "yes"],
  [17.7, 13, 12, "yes", "freelance", "no"],
  [14.1, 21, 6, "no", "freelance", "yes"],
  [8.3, 12, 8, "no", "private", "no"],
  [14.0, 37, 6, "no", "public", "yes"],
  [10.0, 14, 0, "no", "private", "yes"],
];

const loanRows = loanSeedRows.map(([monthly_income, debt_ratio, employment_years, prior_default, employer_type, approved], index) => ({
  applicant_id: `APPLY-${String(index + 1).padStart(2, "0")}`,
  monthly_income,
  debt_ratio,
  employment_years,
  prior_default,
  employer_type,
  approved,
}));

const campusOffsets = [
  [0, 0, 0, 0, 0], [0.8, 1, 20, 0, 1], [-0.6, 0, -20, 1, -1],
  [1.4, 1, 40, 0, 2], [-1.1, -1, -30, 1, -2], [0.5, 0, 10, 0, 1],
  [-0.3, 1, -10, 0, 0], [1.0, 0, 30, 1, 1], [-0.9, -1, -20, 0, -1],
  [0.6, 1, 20, 0, 2], [-1.3, 0, -40, 1, -2], [0.2, 0, 0, 0, 0],
  [1.2, 1, 30, 0, 1], [-0.7, -1, -10, 1, -1], [0.4, 0, 10, 0, 1],
  [-0.2, 1, 20, 0, 0], [0.9, 0, 30, 1, 2], [-1.0, -1, -20, 1, -2],
];

const campusProfiles = [
  { label: "学术沉浸型", values: [22.5, 4, 310, 1, 18] },
  { label: "社交活跃型", values: [13.0, 2, 620, 3, 31] },
  { label: "平衡兼职型", values: [17.2, 3, 430, 2, 24] },
];

const campusRows = campusProfiles.flatMap((profile, profileIndex) =>
  campusOffsets.map((offset, index) => ({
    student_id: `CAMPUS-${String(profileIndex * campusOffsets.length + index + 1).padStart(2, "0")}`,
    weekly_study_hours: Number((profile.values[0] + offset[0]).toFixed(1)),
    library_visits: Math.max(0, profile.values[1] + offset[1]),
    campus_spend: Math.max(80, profile.values[2] + offset[2]),
    late_nights: Math.max(0, profile.values[3] + offset[3]),
    activity_score: Math.max(1, profile.values[4] + offset[4]),
    campus_life_type: profile.label,
  })),
);

export const SAMPLES = {
  computer: {
    id: "computer",
    name: "购买电脑决策表",
    eyebrow: "全类别属性 · 教材经典 · 14 个样本",
    description: "教材经典的全类别购买电脑决策表，年龄、收入、学生身份与信用评级均为类别值。它适合作为 Gower 距离的纯类别基线，观察字段匹配或不匹配如何构成距离。",
    tags: ["Gower", "全类别属性", "14 × 5"],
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
    eyebrow: "经典公开数据子集 · 45 个样本",
    description: "经典 Iris 鸢尾花公开数据的 45 行分层教学子集，三类各取 15 条。四维花萼与花瓣测量值可复现 PCA 主成分与投影，也能对照品种标签观察聚类。",
    tags: ["PCA", "公开数据子集", "45 × 5"],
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
    eyebrow: "合成教学宽表 · 6 个时点",
    description: "人工合成的广州与哈尔滨六日气温宽表，两条序列保持相同的峰谷节奏，只存在整体水平差异。DTW 最优路径基本沿对角线，适合作为宽表识别与同节奏对照基线。",
    tags: ["DTW", "合成教学", "同节奏对照"],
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
      teachingPrompt: "观察两条曲线的峰谷是否同步，以及最优对齐路径为何基本沿对角线。",
    },
  },
  weather: {
    id: "weather",
    name: "周末活动决策树",
    eyebrow: "全类别属性 · 教材经典 · 14 条记录",
    description: "教材经典的周末活动全类别决策表示例。天气、温度、湿度、风力与活动结果均为类别值，适合直接对比 ID3、C4.5 与 CART 的分裂准则。",
    tags: ["决策树", "全类别属性", "14 × 5"],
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
    eyebrow: "合成教学数据 · 42 个样本",
    description: "人工合成的会员消费画像，年消费、到店频次与客单价构成三种消费模式，并安排两个边缘样本，便于比较聚类与密度方法对边界点的反应。",
    tags: ["聚类", "合成教学", "42 × 4"],
    experiment: "clustering",
    columns: [
      { name: "customer_id", type: "text", label: "会员编号" },
      { name: "annual_spend", type: "numeric", label: "年消费" },
      { name: "visit_frequency", type: "numeric", label: "年到店次数" },
      { name: "avg_order_value", type: "numeric", label: "平均客单价" },
    ],
    rows: customerRows,
  },
  candidates: {
    id: "candidates",
    name: "招聘候选人画像",
    eyebrow: "合成教学数据 · 39 个样本",
    description: "人工合成的招聘候选人画像，把数值、类别、布尔与结果字段放在同一张表中，并各加入 1 个数值、类别与布尔缺失值，共覆盖三类缺失值。它用于演示当前页面等权 Gower 距离及最相似样本对的字段贡献，不代表真实招聘规律。",
    tags: ["Gower", "合成教学", "三类属性", "三类缺失值"],
    experiment: "gower",
    columns: [
      { name: "candidate_id", type: "text", label: "候选人编号" },
      { name: "experience_years", type: "numeric", label: "工作经验（年）" },
      { name: "technical_score", type: "numeric", label: "技术得分" },
      { name: "degree", type: "categorical", label: "学历" },
      { name: "internship", type: "boolean", label: "是否有实习" },
      { name: "city", type: "categorical", label: "所在城市" },
      { name: "hired", type: "categorical", label: "是否录用" },
    ],
    rows: candidateRows,
    meta: {
      difficulty: "进阶",
      focus: "混合属性、成对缺失与最近邻",
      teachingPrompt: "先核对三类缺失值在各自样本对中如何被跳过，再观察等权 Gower 距离下的最近邻。",
    },
  },
  wine: {
    id: "wine",
    name: "葡萄酒化学特征",
    eyebrow: "合成化学教学数据 · 48 个样本",
    description: "人工模拟的三组葡萄酒化学教学数据，包含酒精度、苹果酸、类黄酮、色泽强度和脯氨酸五个数值特征，适合演示 PCA 的降维、解释率与载荷，不是 UCI Wine 原始数据。",
    tags: ["PCA", "合成教学", "48 × 7"],
    experiment: "pca",
    columns: [
      { name: "sample_id", type: "text", label: "样本编号" },
      { name: "alcohol", type: "numeric", label: "酒精度" },
      { name: "malic_acid", type: "numeric", label: "苹果酸" },
      { name: "flavanoids", type: "numeric", label: "类黄酮" },
      { name: "color_intensity", type: "numeric", label: "色泽强度" },
      { name: "proline", type: "numeric", label: "脯氨酸" },
      { name: "wine_class", type: "categorical", label: "品种" },
    ],
    rows: wineRows,
    meta: {
      difficulty: "进阶",
      focus: "主成分解释率与特征载荷",
      teachingPrompt: "追踪前两个主成分的累计解释率，再比较哪些化学特征的载荷方向相反。",
    },
  },
  energy: {
    id: "energy",
    name: "四类区域日负荷",
    eyebrow: "合成教学长表 · 4 × 12 时点",
    description: "人工构造的居民区、商务区、工业园和大学城日负荷长表。12 个时点的峰谷形态各不相同，可用于观察长表拆分、峰值错位与 DTW 路径弯曲。",
    tags: ["DTW", "合成教学长表", "48 × 3"],
    experiment: "dtw",
    columns: [
      { name: "site", type: "categorical", label: "区域类型" },
      { name: "time_index", type: "numeric", label: "时点序号" },
      { name: "load_mw", type: "numeric", label: "用电负荷 MW" },
    ],
    rows: energyRows,
    meta: {
      dtwMode: "long",
      dtwSeriesField: "site",
      dtwOrderField: "time_index",
      dtwValueField: "load_mw",
      difficulty: "进阶",
      focus: "峰谷错位与多序列对齐",
      teachingPrompt: "比较居民区与商务区的路径弯曲，判断峰值错位发生在哪些时点。",
    },
  },
  loans: {
    id: "loans",
    name: "贷款申请审核",
    eyebrow: "合成教学数据 · 混合属性 · 36 条记录",
    description: "人工合成的授信申请教学数据，包括月收入、负债率、工作年限、历史违约、雇主类型与审批结果。多种因素共同决定审批，用于比较 ID3、C4.5 与 CART 的连续阈值和类别分裂，不代表真实授信规律。",
    tags: ["决策树", "合成教学", "混合属性", "36 × 7"],
    experiment: "trees",
    columns: [
      { name: "applicant_id", type: "text", label: "申请编号" },
      { name: "monthly_income", type: "numeric", label: "月收入（千元）" },
      { name: "debt_ratio", type: "numeric", label: "负债率（%）" },
      { name: "employment_years", type: "numeric", label: "工作年限" },
      { name: "prior_default", type: "categorical", label: "历史违约" },
      { name: "employer_type", type: "categorical", label: "雇主类型" },
      { name: "approved", type: "categorical", label: "审批结果" },
    ],
    rows: loanRows,
    meta: {
      difficulty: "进阶",
      focus: "连续阈值与类别分裂",
      teachingPrompt: "对比三棵树各自的首个分裂特征，再观察仅用月收入为何不足以完成审批。",
    },
  },
  campus: {
    id: "campus",
    name: "大学生校园行为",
    eyebrow: "合成教学数据 · 54 个样本",
    description: "由三个人工生成的生活画像各 18 条组成的合成校园行为数据。自动 DBSCAN 参数较敏感，默认 minPts=5 时自动建议 eps≈0.913，会得到 6 个簇和 21 个噪声点（38.9%），应结合参考类型检查这种划分。",
    tags: ["聚类", "合成教学", "54 × 7"],
    experiment: "clustering",
    columns: [
      { name: "student_id", type: "text", label: "学生编号" },
      { name: "weekly_study_hours", type: "numeric", label: "周学习时长" },
      { name: "library_visits", type: "numeric", label: "周入馆次数" },
      { name: "campus_spend", type: "numeric", label: "月校园消费" },
      { name: "late_nights", type: "numeric", label: "周熬夜次数" },
      { name: "activity_score", type: "numeric", label: "活动参与得分" },
      { name: "campus_life_type", type: "categorical", label: "参考生活类型" },
    ],
    rows: campusRows,
    meta: {
      difficulty: "进阶",
      focus: "轮廓系数与密度参数",
      teachingPrompt: "先用参考生活类型核对 K-medoids 簇成员，再看默认 DBSCAN 在 minPts=5 时产生 6 簇、21 个噪声点的参数敏感性。",
    },
  },
};

export const QUICK_SAMPLES = [
  {
    id: "computer",
    experiment: "gower",
    name: "全类别购买电脑决策",
    detail: "14 条 · 全类别属性",
  },
  {
    id: "iris",
    experiment: "pca",
    name: "Iris 鸢尾花子集",
    detail: "45 条 · 公开数据子集",
  },
  {
    id: "metrics",
    experiment: "dtw",
    name: "双城同节奏温度",
    detail: "6 天 × 2 城 · 合成宽表",
  },
  {
    id: "weather",
    experiment: "trees",
    name: "周末活动经典决策表",
    detail: "14 条 · 全类别属性",
  },
  {
    id: "mall",
    experiment: "clustering",
    name: "会员消费画像",
    detail: "42 条 · 合成教学数据",
  },
];

export const EXPERIMENT_SAMPLE_GROUPS = [
  {
    experiment: "gower",
    title: "Gower 混合属性距离",
    samples: [
      { id: "computer", label: "购买电脑决策", level: "基础", note: "14 行 · 全类别属性" },
      { id: "candidates", label: "招聘候选人画像", level: "进阶", note: "合成 · 39 行 · 数值 / 类别 / 布尔 · 三类缺失值" },
    ],
  },
  {
    experiment: "pca",
    title: "PCA 主成分分析",
    samples: [
      { id: "iris", label: "Iris 鸢尾花", level: "基础", note: "公开数据子集 · 45 行 · 4 个测量特征" },
      { id: "wine", label: "葡萄酒化学特征", level: "进阶", note: "合成 · 48 行 · 5 个化学特征" },
    ],
  },
  {
    experiment: "dtw",
    title: "DTW 动态时间规整",
    samples: [
      { id: "metrics", label: "双城六日气温", level: "基础", note: "合成 · 宽表 · 同节奏对照" },
      { id: "energy", label: "四类区域日负荷", level: "进阶", note: "合成 · 长表 · 4 条序列" },
    ],
  },
  {
    experiment: "trees",
    title: "ID3 / C4.5 / CART 决策树",
    samples: [
      { id: "weather", label: "周末活动决策", level: "基础", note: "教材经典 · 14 行 · 全类别属性" },
      { id: "loans", label: "贷款申请审核", level: "进阶", note: "合成 · 36 行 · 混合阈值分裂" },
    ],
  },
  {
    experiment: "clustering",
    title: "K-medoids / 层次 / DBSCAN",
    samples: [
      { id: "mall", label: "会员消费画像", level: "基础", note: "合成 · 42 行 · 3 个维度" },
      { id: "campus", label: "大学生校园行为", level: "进阶", note: "合成 · 54 行 · 5 个维度" },
    ],
  },
];

export const SAMPLE_LIBRARY = EXPERIMENT_SAMPLE_GROUPS.flatMap((group) =>
  group.samples.map((item) => {
    const sample = SAMPLES[item.id];
    return {
      ...item,
      experiment: group.experiment,
      name: sample.name,
      description: sample.description,
      rows: sample.rows.length,
      columns: sample.columns.length,
      tags: [...sample.tags],
      teachingPrompt: sample.meta?.teachingPrompt || "",
    };
  }),
);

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
