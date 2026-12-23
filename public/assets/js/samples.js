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
  [8.5, 18, 6, "no", "public", "yes"],
  [12.0, 12, 4, "no", "private", "yes"],
  [6.2, 42, 2, "yes", "freelance", "no"],
  [9.8, 25, 5, "no", "private", "yes"],
  [7.1, 36, 3, "no", "public", "no"],
  [15.5, 15, 8, "no", "public", "yes"],
  [5.4, 48, 1, "yes", "freelance", "no"],
  [13.2, 20, 7, "no", "private", "yes"],
  [8.9, 28, 4, "no", "public", "yes"],
  [6.8, 39, 2, "yes", "private", "no"],
  [11.4, 22, 5, "no", "private", "yes"],
  [4.9, 51, 1, "yes", "freelance", "no"],
  [16.0, 18, 10, "no", "public", "yes"],
  [7.6, 31, 3, "no", "private", "no"],
  [10.6, 26, 6, "no", "public", "yes"],
  [5.8, 45, 2, "yes", "freelance", "no"],
  [18.4, 14, 9, "no", "private", "yes"],
  [9.1, 24, 4, "no", "private", "yes"],
  [6.5, 38, 3, "no", "public", "no"],
  [14.1, 19, 8, "no", "public", "yes"],
  [8.0, 33, 5, "no", "private", "yes"],
  [5.2, 47, 2, "yes", "freelance", "no"],
  [12.8, 21, 6, "no", "private", "yes"],
  [7.3, 35, 3, "no", "public", "no"],
  [17.0, 16, 9, "no", "public", "yes"],
  [6.1, 41, 2, "yes", "private", "no"],
  [10.2, 27, 5, "no", "private", "yes"],
  [8.7, 30, 4, "no", "public", "yes"],
  [5.6, 44, 1, "yes", "freelance", "no"],
  [13.7, 17, 7, "no", "private", "yes"],
  [7.8, 34, 3, "no", "public", "no"],
  [15.8, 13, 10, "no", "public", "yes"],
  [9.3, 29, 5, "no", "private", "yes"],
  [6.6, 37, 2, "yes", "public", "no"],
  [11.9, 23, 6, "no", "private", "yes"],
  [4.7, 55, 1, "yes", "freelance", "no"],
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
  candidates: {
    id: "candidates",
    name: "招聘候选人画像",
    eyebrow: "混合属性进阶 · 36 个样本",
    description: "把经验、技术得分、学历、实习、城市和录用结果放在同一张表中，用数值、类别与布尔三类属性观察 Gower 距离的加权行为。",
    tags: ["Gower", "三类属性", "36 × 7"],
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
      focus: "混合属性与子群差异",
      teachingPrompt: "先调整技术得分与城市权重，比较最近邻是否变化。",
    },
  },
  wine: {
    id: "wine",
    name: "葡萄酒化学特征",
    eyebrow: "五维数值特征 · 48 个样本",
    description: "三组葡萄酒在酒精度、苹果酸、类黄酮、色泽强度和脯氨酸上各具模式，更适合观察 PCA 主成分如何压缩并区分多维数据。",
    tags: ["PCA", "五维数值", "48 × 7"],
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
      teachingPrompt: "比较前两个主成分的累计解释率，并找出载荷方向相反的字段。",
    },
  },
  energy: {
    id: "energy",
    name: "四类区域日负荷",
    eyebrow: "长表多序列 · 4 × 12 时点",
    description: "居民区、商务区、工业园和大学城的 12 个时点负荷各不相同，以长表组织，可观察 DTW 如何处理峰值错位和近似周期。",
    tags: ["DTW", "长表", "48 × 3"],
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
    eyebrow: "数值阈值 + 类别分支 · 36 条记录",
    description: "收入、负债率和工作年限形成连续阈值，历史违约与雇主类型提供类别分支，适合比较 ID3、C4.5 与 CART 的树结构。",
    tags: ["决策树", "阈值分裂", "36 × 7"],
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
      teachingPrompt: "对比三棵树的根节点：哪种准则更偏好收入阈值，哪种更偏好违约记录？",
    },
  },
  campus: {
    id: "campus",
    name: "大学生校园行为",
    eyebrow: "五维行为画像 · 54 个样本",
    description: "学习时长、到馆次数、校园消费、熬夜频率和活动得分呈现三类生活模式，适合综合比较 K-medoids、层次聚类与 DBSCAN。",
    tags: ["聚类", "三维以上", "54 × 7"],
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
      teachingPrompt: "用参考生活类型核对簇成员，再改变 K 与 eps 比较轮廓系数。",
    },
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

export const EXPERIMENT_SAMPLE_GROUPS = [
  {
    experiment: "gower",
    title: "Gower 混合属性距离",
    samples: [
      { id: "computer", label: "购买电脑决策", level: "基础", note: "14 行 · 全类别属性" },
      { id: "candidates", label: "招聘候选人画像", level: "进阶", note: "36 行 · 数值 / 类别 / 布尔" },
    ],
  },
  {
    experiment: "pca",
    title: "PCA 主成分分析",
    samples: [
      { id: "iris", label: "Iris 鸢尾花", level: "基础", note: "45 行 · 4 个测量特征" },
      { id: "wine", label: "葡萄酒化学特征", level: "进阶", note: "48 行 · 5 个化学特征" },
    ],
  },
  {
    experiment: "dtw",
    title: "DTW 动态时间规整",
    samples: [
      { id: "metrics", label: "双城六日气温", level: "基础", note: "宽表 · 2 条序列" },
      { id: "energy", label: "四类区域日负荷", level: "进阶", note: "长表 · 4 条序列" },
    ],
  },
  {
    experiment: "trees",
    title: "ID3 / C4.5 / CART 决策树",
    samples: [
      { id: "weather", label: "周末活动决策", level: "基础", note: "14 行 · 全类别属性" },
      { id: "loans", label: "贷款申请审核", level: "进阶", note: "36 行 · 混合阈值分裂" },
    ],
  },
  {
    experiment: "clustering",
    title: "K-medoids / 层次 / DBSCAN",
    samples: [
      { id: "mall", label: "会员消费画像", level: "基础", note: "42 行 · 3 个维度" },
      { id: "campus", label: "大学生校园行为", level: "进阶", note: "54 行 · 5 个维度" },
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
