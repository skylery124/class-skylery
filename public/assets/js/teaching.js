export const EXPERIMENT_IDS = Object.freeze([
  "gower",
  "pca",
  "dtw",
  "trees",
  "cluster",
]);

const TEACHING_EXPERIMENTS_SOURCE = {
  gower: {
    id: "gower",
    name: "Gower 混合属性距离",
    definition:
      "Gower 距离分别计算数值差、类别异同与布尔异同。当前页面对所有纳入字段等权，缺失值按样本对跳过，其余参与字段重新等权平均，用 0 到 1 之间的数表示两个对象有多不相似。",
    whyUse:
      "当一张表同时含有数值、类别和布尔字段时，直接套用欧氏距离容易忽略字段类型，Gower 距离能保留各类属性的原始含义。",
    typicalUses: [
      "在用户、候选人、商品或机构画像中做相似对象检索。",
      "在聚类前检查混合属性样本之间的相似结构，并定位近似重复记录。",
      "为缺失字段按样本对单独处理的比较任务提供统一距离。",
    ],
    suitableProblems: [
      "对象之间需要计算成对相似度，且字段可明确区分为数值、类别或布尔类型。",
      "类别没有可靠的大小顺序，不能用普通数值编码表达。",
      "允许不同样本对因缺失情况不同而由略有差异的字段集合参与计算。",
    ],
    unsuitableProblems: [
      "需要预测结果、估计因果效应或计算发生概率的问题。",
      "字段之间存在必须保持的复杂几何关系或明确的有向顺序。",
      "希望仅凭距离解释业务价值或长期行为变化时。",
    ],
    charts: [
      {
        id: "distance-matrix",
        name: "Gower 相异度热力图",
        axes: {
          horizontal: "横轴：样本名称。",
          vertical: "纵轴：样本名称。",
        },
        encodings: [
          "颜色：每个格子是对应样本对的平均相异度，0 表示当前字段下没有差异，1 表示达到当前定义下的最大差异。",
          "对角线：样本与自身的距离为 0。",
        ],
        readingSteps: [
          "先确认样本名称和当前纳入距离的字段。",
          "沿对角线检查 0 值，再寻找颜色最浅和最深的非对角格子。",
          "把异常相似或异常不同的样本对与最相似样本对的字段贡献表、缺失情况一起核对。",
        ],
      },
      {
        id: "similarity-matrix",
        name: "Gower 相似矩阵",
        axes: {
          horizontal: "横轴：样本名称。",
          vertical: "纵轴：样本名称。",
        },
        encodings: [
          "颜色：相似度等于 1 减相异度，颜色越深表示两个样本在当前字段下越相似。",
          "对角线：样本与自身的相似度为 1。",
        ],
        readingSteps: [
          "先按上方字段设置选定比较范围。",
          "颜色方向应与相异度矩阵相反，可用来核对 1 减距离的转换是否一致。",
          "不要把较高的相似度解释为两个对象在现实中必然相同。",
        ],
      },
      {
        id: "nearest-neighbor",
        name: "样本到最近邻的距离",
        axes: {
          horizontal: "横轴：样本到最近邻的 Gower 距离，越短表示越容易找到相近对象。",
          vertical: "纵轴：样本名称，按最近邻距离排列。",
        },
        encodings: [
          "条形长度：样本与最相似邻居的距离。",
          "条形颜色：随距离值变化的连续色带。",
        ],
        readingSteps: [
          "先看最短的条形，返回热力图核对对应样本对是否近似重复。",
          "再看较长的条形，它们表示当前字段下较难找到相似对象。",
          "结合字段选择判断长条形来自真实差异还是字段设置变化。",
        ],
      },
      {
        id: "distance-distribution",
        name: "样本对距离分布",
        axes: {
          horizontal: "横轴：Gower 距离区间。",
          vertical: "纵轴：落入该区间的无序样本对数量。",
        },
        encodings: ["柱高：该距离区间内共有多少组样本对。"],
        readingSteps: [
          "观察柱形主要集中在小距离、大距离还是中间范围。",
          "若一端出现少量远端样本对，再回热力图定位具体对象。",
          "分布形状用于描述这批记录，不代表总体人群的距离分布。",
        ],
      },
    ],
    commonMisreadings: [
      "把 Gower 距离当作概率、预测误差或因果效应。",
      "把类别编码当成有大小顺序的数值，进而比较学历、城市或收入标签的高低。",
      "忽略字段类型或成对缺失规则，把当前页面的等权距离误当成单独调权后的结果。",
      "把相似度最高的一对直接视为同一对象，或据此推断未来行为相同。",
    ],
    sampleFit: {
      basic: {
        sampleId: "computer",
        reason:
          "购买电脑决策表的五个字段均为类别属性，适合先观察类别相同与不同如何进入 Gower 距离；它不演示数值缩放。",
      },
      advanced: {
        sampleId: "candidates",
        reason:
          "招聘候选人画像同时包含数值、类别和布尔字段，并各有一个缺失值，可以观察三类缺失如何按样本对跳过，以及等权字段共同参与时形成的最相似对象与距离分布。",
      },
    },
  },
  pca: {
    id: "pca",
    name: "PCA 主成分分析",
    definition:
      "PCA 默认先对数值特征做 Z-score 标准化，也可关闭标准化后仅做中心化，再寻找彼此正交的新方向，并按解释方差从大到小排列，用较少维度概括样本的主要差异。",
    whyUse:
      "多个数值特征往往彼此相关，PCA 可以把重叠的变化压缩到少数主成分中，便于观察结构、检查共线性并减少后续分析维度。",
    typicalUses: [
      "多指标数据的探索性可视化与二维概览。",
      "聚类、分类或回归前的降维和共线性检查。",
      "识别主导样本差异的原始特征组合，并提出后续验证方向。",
    ],
    suitableProblems: [
      "需要分析的输入变量均为有意义的数值测量值。",
      "特征量纲不同但都值得参与比较，能够先做标准化。",
      "目标是用尽可能少的维度保留较多方差，而不是直接预测标签。",
    ],
    unsuitableProblems: [
      "希望直接解释因果作用或得到具名的原始业务指标。",
      "输入主要为无序类别字段，且无法合理构造数值表示。",
      "把主成分数量或解释率直接当作分类准确率。",
    ],
    charts: [
      {
        id: "scree",
        name: "碎石图与累计方差解释率",
        axes: {
          horizontal: "横轴：按方差解释率从高到低排列的主成分。",
          vertical:
            "纵轴：单个主成分解释的方差比例，以及保留到该维时的累计比例。",
        },
        encodings: [
          "橙色柱：单个主成分解释率。",
          "青色折线与圆点：从左到右的累计解释率。",
        ],
        readingSteps: [
          "先看前几个主成分各解释多少方差。",
          "再顺着折线看保留两维或更多维度时的累计比例。",
          "把柱形下降幅度和任务需要结合判断，不要把某个固定百分比当成唯一标准。",
        ],
      },
      {
        id: "scores",
        name: "主成分得分散点图",
        axes: {
          horizontal: "横轴：样本在第一主成分 PC1 上的得分。",
          vertical: "纵轴：样本在第二主成分 PC2 上的得分。",
        },
        encodings: [
          "点：每条样本在 PC1、PC2 上的位置，点越近表示在这两个主成分上越接近。",
          "颜色：可由类别字段着色，只用于对照，不参与主成分计算。",
        ],
        readingSteps: [
          "先看点的整体分布、离群点与是否形成松散分组。",
          "若启用了类别着色，只把颜色重叠或分离当作探索线索。",
          "查看载荷图确认两个主成分分别由哪些原始特征推动。",
        ],
      },
      {
        id: "loadings",
        name: "原始特征载荷图",
        axes: {
          horizontal: "横轴：载荷值，表示原特征与主成分的相关方向与相对强弱。",
          vertical: "纵轴：原始数值特征。",
        },
        encodings: [
          "橙色条：特征在 PC1 上的载荷。",
          "青色条：特征在 PC2 上的载荷。",
          "横条正负方向：与原特征和主成分的相对正负方向有关。",
        ],
        readingSteps: [
          "比较同一主成分中绝对值较大的特征，找出主要参与者。",
          "对比 PC1 与 PC2 的条形方向，理解两个正交轴的差异。",
          "主成分方向符号可以整体翻转，不要依赖正号或负号命名主成分。",
        ],
      },
      {
        id: "correlation",
        name: "原始特征线性相关矩阵",
        axes: {
          horizontal: "横轴：原始数值特征。",
          vertical: "纵轴：原始数值特征。",
        },
        encodings: [
          "颜色：格子的颜色表示两个特征之间线性相关系数的正负与强弱，对角线为 1。",
          "数值：提示框中给出对应特征对的相关系数。",
        ],
        readingSteps: [
          "先找接近正相关和负相关的特征对。",
          "结合载荷图判断这些相关特征是否共同推动了同一主成分。",
          "记住相关矩阵只检查线性关系，接近 0 不代表任何形式的无关联。",
        ],
      },
    ],
    commonMisreadings: [
      "把 PC1、PC2 当成可直接命名的真实指标，或把正负方向当作好坏。",
      "把方差解释率当作分类准确率、信息价值或因果解释力。",
      "看到类别着色后分离，就认定这些类别已经被 PCA 证明可分。",
      "只凭 PC1、PC2 散点图断言高维空间中的所有关系。",
    ],
    sampleFit: {
      basic: {
        sampleId: "iris",
        reason:
          "Iris 鸢尾花教学数据包含四个数值测量字段，适合在标准化后观察主成分、载荷以及类别着色的二维结构。",
      },
      advanced: {
        sampleId: "wine",
        reason:
          "葡萄酒化学特征提供五个量纲不同的数值字段，适合比较标准化后的碎石图、载荷方向与多变量相关结构。",
      },
    },
  },
  dtw: {
    id: "dtw",
    name: "DTW 动态时间规整",
    definition:
      "DTW 用动态规划寻找一条累计局部差值最小的单调对齐路径，允许一条序列的一个时点与另一条序列的多个时点匹配。",
    whyUse:
      "当两条序列的峰谷顺序或整体形状相近，但持续长度、相位或变化速度不同时，逐时刻比较会把同一形状的错位误算成很大差异，DTW 可以显式展示这种时间伸缩。",
    typicalUses: [
      "传感器、用电负荷、交通流量或行为序列的形状匹配。",
      "语音、手势或动作轨迹等长度不一致序列的对齐。",
      "在固定预处理和参数下检索节奏不同但形状相似的历史片段。",
    ],
    suitableProblems: [
      "两条序列的观测顺序有意义，且需要比较形状而不要求同一时钟逐点对应。",
      "序列长度不同，或同类峰谷存在可观察的先后偏移。",
      "标准化的方式、局部代价函数和窗口约束能够统一并明确报告。",
    ],
    unsuitableProblems: [
      "必须严格比较同一时刻绝对数值时。",
      "用对齐结果证明两个系统存在真实同步、因果关系或业务联系时。",
      "直接把不同标准化方式、窗口或局部代价得到的距离混在一起比较。",
    ],
    charts: [
      {
        id: "series",
        name: "两条原始序列曲线",
        axes: {
          horizontal: "横轴：各序列自身的观测位置序号。",
          vertical: "纵轴：观测值，可能是原始值或分别标准化后的值。",
        },
        encodings: [
          "橙色实线圆点：序列 A 的观测。",
          "青色虚线菱形：序列 B 的观测。",
          "提示框：对应观测位置的数值。",
        ],
        readingSteps: [
          "先确认当前是否分别做了标准化，避免把幅值差和形状差混为一谈。",
          "比较两条曲线的峰谷数量、先后次序和持续长度。",
          "把曲线中观察到的错位与弯曲路径中的重复匹配对应起来。",
        ],
      },
      {
        id: "warping-path",
        name: "最优弯曲路径",
        axes: {
          horizontal: "横轴：序列 A 的位置序号。",
          vertical: "纵轴：序列 B 的位置序号。",
        },
        encodings: [
          "折线与圆点：回溯得到的最优匹配顺序，从起点走到终点。",
          "橙色起点、青色终点：分别标出对齐的开始与结束。",
        ],
        readingSteps: [
          "先找到起点和终点，确认路径单调前进。",
          "斜向步表示两侧同时前进，水平或竖直步表示一侧连续匹配另一侧的多个时点。",
          "把重复匹配段回到原始曲线，判断它对应的是一段拉伸、压缩还是局部峰谷对齐。",
        ],
      },
      {
        id: "cost-matrix",
        name: "累计代价矩阵",
        axes: {
          horizontal: "横轴：序列 B 的位置序号。",
          vertical: "纵轴：序列 A 的位置序号。",
        },
        encodings: [
          "颜色：从起点到该格子的最小累计局部代价，颜色越深通常表示累计代价越大。",
          "叠加线与标记：位于累计代价表上的最优弯曲路径。",
        ],
        readingSteps: [
          "先将叠加路径与上方路径图核对。",
          "查看路径经过区域的累计代价变化，区分局部差异与全程累计结果。",
          "读取终点数值作为当前设置下的 DTW 距离，并同时报告窗口和标准化方式。",
        ],
      },
    ],
    commonMisreadings: [
      "把水平或竖直路径当作现实中某一系统暂停或时间倒流。",
      "把路径匹配点当作两个城市、区域或设备在同一时刻真实对应。",
      "仅凭很短序列的对齐结果宣称存在稳定周期、必然联系或因果关系。",
      "在不说明标准化、窗口和局部代价的情况下直接横向比较 DTW 距离。",
    ],
    sampleFit: {
      basic: {
        sampleId: "metrics",
        reason:
          "双城气温序列只有两条等长、结构简单的序列，适合先理解位置坐标、局部差值与路径方向，再观察标准化前后的距离变化。",
      },
      advanced: {
        sampleId: "energy",
        reason:
          "四类区域日负荷采用长表组织，能同时练习从分组数据提取多条序列、设置顺序字段并比较不同峰谷节奏下的弯曲路径。",
      },
    },
  },
  trees: {
    id: "trees",
    name: "ID3、C4.5 与 CART 决策树",
    definition:
      "决策树按特征条件递归划分样本，使子节点类别逐步更纯；ID3、教学版 C4.5 和 CART 分别采用信息增益、增益率和基尼指数选择分裂。",
    whyUse:
      "决策树能把分类过程写成可追踪的条件路径，适合在简单基线上比较不同不纯度准则如何改变根节点、阈值和树的规模。",
    typicalUses: [
      "表格分类任务的可解释基线与规则梳理。",
      "比较信息增益、增益率和基尼指数在小中型样本上的分裂偏好。",
      "定位类别混淆、候选分裂阈值和后续特征工程方向。",
    ],
    suitableProblems: [
      "存在明确的有限类别目标列，其余字段可作为分类特征。",
      "希望先建立一个容易追踪分裂过程的可解释基线。",
      "能够单独划分评估方案，并同时报告树规模与参数限制。",
    ],
    unsuitableProblems: [
      "把单个小样本树直接当作现实政策、授信或公平性规则。",
      "用训练准确率代替外部泛化评估，或用一次留一结果断言算法普遍更优。",
      "需要连续目标回归或复杂感知任务时，单靠当前三树教学对比不足以解决。",
    ],
    charts: [
      {
        id: "model-comparison",
        name: "三种准则的评估与规模对比",
        axes: {
          horizontal: "横轴：ID3、C4.5、CART 三个模型。",
          vertical:
            "左纵轴：留一准确率或训练准确率与宏 F1 的百分比；右纵轴：树节点数。",
        },
        encodings: [
          "橙色柱：当前评估方式下的准确率。",
          "青色柱：宏 F1。",
          "蓝色菱形折线：树节点数，对应右侧纵轴。",
        ],
        readingSteps: [
          "先看提示框确认指标来自留一法还是训练集预测。",
          "在同一数据和超参数下比较指标，不要混用左右纵轴的大小。",
          "同时观察节点数，把性能差异与树的复杂度放在一起解释。",
        ],
      },
      {
        id: "tree-structure",
        name: "决策树结构图",
        axes: {
          horizontal: "横轴：从根节点向叶节点展开的分裂层级。",
          vertical: "纵轴：用于分开不同分支，不表示数值大小。",
        },
        encodings: [
          "内部圆角框：分裂特征、阈值或类别条件以及节点样本数。",
          "叶节点：继承条件和最终预测类别。",
          "节点大小与连线：提示样本规模和父子分支关系。",
        ],
        readingSteps: [
          "从根节点开始，沿一条路径读条件是否被满足。",
          "检查每次分裂后叶节点中的样本数与预测类别是否值得解释。",
          "把树结构用于追踪模型规则，不要把路径当成因果机制。",
        ],
      },
      {
        id: "feature-importance",
        name: "树特征重要性",
        axes: {
          horizontal: "横轴：按树分裂准则下降加权得到的特征重要性。",
          vertical: "纵轴：参与训练的特征名称。",
        },
        encodings: ["横条长度与数值标签：该特征对当前树分裂的加权贡献。"],
        readingSteps: [
          "先看排名靠前的特征是否与树结构中靠上的分裂一致。",
          "检查高度相关或可替代的特征是否分摊了重要性。",
          "把重要性理解为当前树的依赖程度，不解释为特征的因果作用。",
        ],
      },
      {
        id: "confusion-matrix",
        name: "分类混淆矩阵",
        axes: {
          horizontal: "横轴：模型预测类别。",
          vertical: "纵轴：真实类别。",
        },
        encodings: [
          "格子内数字：真实类别与预测类别组合的样本数。",
          "颜色：样本数越多通常颜色越深。",
          "对角线：预测正确的样本。",
        ],
        readingSteps: [
          "先看对角线是否正确判断，再检查非对角线落在哪两个类别之间。",
          "根据标题确认矩阵来自留一预测还是训练集预测。",
          "样本很少时逐个格子的数量波动很大，要避免过度解释单一误判。",
        ],
      },
    ],
    commonMisreadings: [
      "把根节点特征或重要性最高字段直接解释为业务上的决定性原因。",
      "把一次小样本留一准确率当成算法总体排名或长期收益。",
      "把训练集指标与留一指标混用，或忽略超参数和树的节点数。",
      "把教学版 C4.5 的增益率实现等同于带完整悲观剪枝的工业 C4.5。",
    ],
    sampleFit: {
      basic: {
        sampleId: "weather",
        reason:
          "周末活动样本字段少、类别清晰，适合从较小的树读取条件分支，并对比信息增益、增益率和基尼准则的根节点选择。",
      },
      advanced: {
        sampleId: "loans",
        reason:
          "贷款申请样本同时包含连续数值阈值和类别字段，适合观察不同准则对阈值位置、根节点分裂与特征重要性的影响。",
      },
    },
  },
  cluster: {
    id: "cluster",
    name: "K-medoids、层次聚类与 DBSCAN",
    definition:
      "聚类在没有目标标签时按距离寻找分组，K-medoids 用真实样本作中心，层次聚类记录逐级合并，DBSCAN 按局部密度扩展并单独标记噪声。",
    whyUse:
      "三类方法对簇数量和形状的基本假设不同，并排观察结果可以判断结构是否稳定，同时理解参数选择对分组和边界点的影响。",
    typicalUses: [
      "无监督探索用户、行为或对象画像中的候选分组。",
      "用树状图观察多层级结构，用轮廓系数检查给定划分的分离程度。",
      "寻找密度边界和异常候选，为后续人工调查提出假设。",
    ],
    suitableProblems: [
      "没有可靠目标标签，希望用数值距离提出分组假设。",
      "能够说明标准化、距离尺度、簇数 K、连接方式或密度参数的选择。",
      "允许把聚类结果当作探索线索，并通过其他证据继续验证。",
    ],
    unsuitableProblems: [
      "把簇编号直接当作真实身份、价值等级、人格类型或业务结论。",
      "只看二维投影就判断高维聚类的质量，或强行把 DBSCAN 噪声归入某个簇。",
      "在量纲未处理、参数未报告的多元数据上直接认定唯一正确分组。",
    ],
    charts: [
      {
        id: "cluster-scatter",
        name: "聚类结果散点图",
        axes: {
          horizontal:
            "横轴：仅有两个聚类特征时对应第一特征；高维时对应用于展示的主成分维度 1。",
          vertical:
            "纵轴：仅有两个聚类特征时对应第二特征；高维时对应用于展示的主成分维度 2。",
        },
        encodings: [
          "颜色与点形：共同区分算法分配的簇。",
          "灰色菱形：DBSCAN 标出的噪声点，簇编号为 −1。",
          "实际聚类使用全部所选特征，二维坐标不参与重新定义簇。",
        ],
        readingSteps: [
          "先确认图标题和说明，判断二维坐标是原始两列还是主成分投影。",
          "观察同色点是否聚集、不同颜色是否重叠以及噪声点位于何处。",
          "回到算法对照表和轮廓系数，避免只凭投影形状评价全部高维结果。",
        ],
      },
      {
        id: "silhouette",
        name: "样本轮廓系数图",
        axes: {
          horizontal: "横轴：样本序号；没有逐样本曲线时显示平均轮廓系数。",
          vertical: "纵轴：轮廓系数，范围从 −1 到 1。",
        },
        encodings: [
          "折线或柱：每个样本在指定聚类划分下的轮廓系数。",
          "颜色：负值、中间值和较高值采用不同提示色。",
          "虚线：当前划分的平均轮廓系数。",
        ],
        readingSteps: [
          "先看平均线，再看是否存在较多负值或贴近 0 的边界样本。",
          "把负值样本点回散点图和原始记录，检查分配与实际距离是否冲突。",
          "轮廓系数只在至少两个有效簇、且距离定义一致时比较。",
        ],
      },
      {
        id: "cluster-sizes",
        name: "各簇样本规模",
        axes: {
          horizontal: "横轴：簇编号与噪声类别。",
          vertical: "纵轴：每个簇包含的样本数。",
        },
        encodings: [
          "不同颜色柱：各非噪声簇的规模。",
          "灰色柱：噪声点数量。",
          "柱顶数字：精确样本数。",
        ],
        readingSteps: [
          "观察是否存在极小簇、异常大簇或大量噪声。",
          "结合平均轮廓系数判断规模是否均衡，但不要把均衡本身当作分组正确。",
          "若小簇或噪声很多，先检查标准化与参数设置，再决定是否重新分析。",
        ],
      },
      {
        id: "dendrogram",
        name: "层次聚类树状图",
        axes: {
          horizontal: "横向布局：从右侧合并根节点通向左侧叶节点，表示合并层级。",
          vertical: "纵向布局：用于分开各分支，不代表数值尺度。",
        },
        encodings: [
          "圆形节点：内部合并或叶样本。",
          "节点标签：样本名称、合并高度与详细信息。",
          "连线长度由树图布局决定，合并不相似度应以标签中的高度为准。",
        ],
        readingSteps: [
          "先确认当前使用的连接方式，再从叶节点向根节点阅读合并关系。",
          "比较较晚合并分支标签中的高度，判断哪些团体差异较大。",
          "若按指定 K 切分，结合其他图表核对得到的簇成员，不把某一种切法视为唯一答案。",
        ],
      },
      {
        id: "k-distance",
        name: "DBSCAN k-距离曲线",
        axes: {
          horizontal: "横轴：按第 k 近邻距离从大到小排列的样本名次。",
          vertical:
            "纵轴：每个样本到第 k 个近邻的距离；当前“建议 eps”按 k = minPts − 1 计算。",
        },
        encodings: [
          "蓝色折线：降序排列的第 k 近邻距离。",
          "橙色虚线：当前使用的 eps。",
          "青色点线：自动给出的候选 eps。",
        ],
        readingSteps: [
          "先看曲线从平坦区突然转为陡升区的位置，即候选拐点。",
          "比较当前 eps 与候选线，判断哪些样本距离超过阈值。",
          "调整 eps 或 minPts 后重新运行，并同时查看簇数与噪声比例。",
        ],
      },
      {
        id: "k-comparison",
        name: "候选 K 的簇内总距离与轮廓系数",
        axes: {
          horizontal: "横轴：预设的 K 值。",
          vertical: "左纵轴：簇内总距离；右纵轴：平均轮廓系数，范围为 −1 到 1。",
        },
        encodings: [
          "橙色柱：对应 K 的簇内总距离。",
          "青色折线：对应 K 的平均轮廓系数。",
        ],
        readingSteps: [
          "先按 K 从小到大看轮廓系数是否形成局部高点。",
          "不要因为总距离随 K 变化就只追一个极端值。",
          "结合簇规模、二维投影和分组是否便于解释，选择候选 K 后再验证。",
        ],
      },
    ],
    commonMisreadings: [
      "把不同算法的簇编号一一对应，或认为结果不一致时必有一种算法错误。",
      "把 DBSCAN 噪声点直接当作错误、脏数据或没有研究价值的对象。",
      "把二维投影上看似分离的簇当成全部高维特征的完整质量证明。",
      "把构造数据中的参考类别或聚类标签当作真实身份、商业价值或自然类别。",
    ],
    sampleFit: {
      basic: {
        sampleId: "mall",
        reason:
          "会员消费画像有三个数值字段，适合直接对比 K-medoids、Ward 层次聚类与密度聚类，并检查规模不均衡或边缘样本。",
      },
      advanced: {
        sampleId: "campus",
        reason:
          "大学生校园行为有五个数值特征，适合观察标准化后的高维距离、主成分投影展示以及 K 与 eps 参数变化带来的差异。",
      },
    },
  },
};

const TEACHING_DATASETS_SOURCE = {
  computer: {
    experimentId: "gower",
    sampleId: "computer",
    level: "basic",
    name: "购买电脑决策表",
    fitReason:
      "五个字段均为类别属性，适合学习类别相同与不同如何构成 Gower 距离，以及如何阅读纯类别字段的距离矩阵。",
    focusCharts: ["distance-matrix", "similarity-matrix", "nearest-neighbor"],
    interpretationBoundary:
      "它不演示数值字段缩放。当前页面不提供单独调权，所有纳入字段均按等权参与。购买结论只是教学记录中的类别，不能据此推断现实中消费行为的原因。",
  },
  candidates: {
    experimentId: "gower",
    sampleId: "candidates",
    level: "advanced",
    name: "招聘候选人画像",
    fitReason:
      "同时包含经验年数、技术得分、学历、实习、城市和录用结果，并分别保留一个数值、类别与布尔缺失值，适合观察等权距离、成对跳过与最近邻变化。",
    focusCharts: ["distance-matrix", "nearest-neighbor", "distance-distribution"],
    interpretationBoundary:
      "当前页面不提供单独调权，所有纳入字段按等权参与，缺失字段只在对应样本对中跳过，并对剩余字段重新等权平均。相似候选人只表示所选字段下距离较近，不表示录用概率相同，也不能证明性别、学历、城市等与录用之间的因果关系。",
  },
  iris: {
    experimentId: "pca",
    sampleId: "iris",
    level: "basic",
    name: "Iris 鸢尾花",
    fitReason:
      "四个数值测量字段便于标准化，品种字段可作为散点着色对照，适合理解主成分得分、载荷和方差解释率。",
    focusCharts: ["scree", "scores", "loadings"],
    interpretationBoundary:
      "品种不参与 PCA 计算；二维平面上的颜色分布只描述这批教学记录在当前特征下的表现，不能当作分类准确率或所有鸢尾花的规律。",
  },
  wine: {
    experimentId: "pca",
    sampleId: "wine",
    level: "advanced",
    name: "葡萄酒化学特征",
    fitReason:
      "五个化学指标的量纲和变化范围不同，适合比较标准化后的方差分配、特征相关性与载荷方向。",
    focusCharts: ["scree", "loadings", "correlation"],
    interpretationBoundary:
      "品种类别只用于着色。主成分是这些数值特征的线性组合，不能直接解释成某一种化学属性、品质高低或品种成因。",
  },
  metrics: {
    experimentId: "dtw",
    sampleId: "metrics",
    level: "basic",
    name: "双城气温序列",
    fitReason:
      "两列数值按宽表组织为两条等长序列，适合先学习序列位置、局部代价、路径坐标与标准化对距离的影响。",
    focusCharts: ["series", "warping-path", "cost-matrix"],
    interpretationBoundary:
      "六个时点不足以判断长期气候规律，路径也没有指代真实同步事件。该样本可能呈现较少弯曲，不能据此宣称两城变化存在因果联系。",
  },
  energy: {
    experimentId: "dtw",
    sampleId: "energy",
    level: "advanced",
    name: "四类区域日负荷",
    fitReason:
      "长表按区域名称分组并按时间序号排序，可提取多条长度一致的负荷序列，适合比较不同峰谷错位下的弯曲路径。",
    focusCharts: ["series", "warping-path", "cost-matrix"],
    interpretationBoundary:
      "负荷序列为课程教学数据。路径只说明所选区域在当前标准化和窗口下更容易对齐，不能证明真实电力调度关系、稳定周期或区域发展规律。",
  },
  weather: {
    experimentId: "trees",
    sampleId: "weather",
    level: "basic",
    name: "周末活动决策树",
    fitReason:
      "字段少、类别清晰，适合逐层阅读条件分支，并比较三类分裂准则产生的根节点、叶节点和深度差异。",
    focusCharts: ["model-comparison", "tree-structure", "confusion-matrix"],
    interpretationBoundary:
      "小样本结果不足以概括所有周末活动决策。特征重要性和树路径只描述当前模型依赖，不代表天气或湿度对活动意愿的因果效应。",
  },
  loans: {
    experimentId: "trees",
    sampleId: "loans",
    level: "advanced",
    name: "贷款申请审核",
    fitReason:
      "连续数值字段可产生阈值分裂，历史违约与雇主类型可形成类别分支，适合对比不同准则如何选择首个分裂条件。",
    focusCharts: ["model-comparison", "tree-structure", "feature-importance"],
    interpretationBoundary:
      "样本是用于教学分类流程的记录，不能外推为真实授信政策或公平性结论。模型高分不等于可自动拒绝申请，也不说明收入、负债率或雇主类型具有因果决定作用。",
  },
  mall: {
    experimentId: "cluster",
    sampleId: "mall",
    level: "basic",
    name: "会员消费画像",
    fitReason:
      "三个消费数值维度便于直接展示聚类结果，适合比较预指定 K 的划分、层次合并以及密度参数对分组与噪声的影响。",
    focusCharts: ["cluster-scatter", "silhouette", "cluster-sizes"],
    interpretationBoundary:
      "三种消费模式是构造教学数据中的相对结构，不代表真实会员身份、商业价值或消费动机。簇数和噪声数量会随特征、标准化和参数改变。",
  },
  campus: {
    experimentId: "cluster",
    sampleId: "campus",
    level: "advanced",
    name: "大学生校园行为",
    fitReason:
      "五个行为数值字段适合观察高维标准化距离，散点图用主成分投影展示，同时比较 K-medoids、层次聚类和 DBSCAN。",
    focusCharts: ["cluster-scatter", "dendrogram", "k-distance", "k-comparison"],
    interpretationBoundary:
      "校园生活类型只是构造样本的参考描述，不参与聚类计算，也不能当作真实学生分类或人格标签。DBSCAN 噪声表示当前密度条件下未并入簇，不等于异常学生。",
  },
};

function deepFreeze(value) {
  if (!value || typeof value !== "object" || Object.isFrozen(value)) return value;
  Object.values(value).forEach(deepFreeze);
  return Object.freeze(value);
}

function assertExperimentId(experimentId) {
  return typeof experimentId === "string" && EXPERIMENT_IDS.includes(experimentId)
    ? experimentId
    : null;
}

export const TEACHING_EXPERIMENTS = deepFreeze(TEACHING_EXPERIMENTS_SOURCE);
export const TEACHING_DATASETS = deepFreeze(TEACHING_DATASETS_SOURCE);

export function getExperimentTeaching(experimentId) {
  const id = assertExperimentId(experimentId);
  return id ? TEACHING_EXPERIMENTS[id] : null;
}

export function getExperimentDatasets(experimentId) {
  const id = assertExperimentId(experimentId);
  if (!id) return Object.freeze([]);
  return Object.freeze(
    Object.values(TEACHING_DATASETS).filter((dataset) => dataset.experimentId === id),
  );
}

export function getDatasetTeaching(experimentId, sampleId) {
  const id = assertExperimentId(experimentId);
  if (!id || typeof sampleId !== "string") return null;
  const dataset = TEACHING_DATASETS[sampleId];
  return dataset?.experimentId === id ? dataset : null;
}
