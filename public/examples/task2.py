# -*- coding: utf-8 -*-
"""
信息挖掘 task2 —— PCA 降维与二维可视化
数据：UCI Heart Disease 数据集
      https://archive.ics.uci.edu/dataset/45/heart+disease

数据说明：
    数据集共 76 个属性，常用其中 14 个（本脚本使用的就是这 14 列）：
    age, sex, cp, trestbps, chol, fbs, restecg, thalach,
    exang, oldpeak, slope, ca, thal, num(标签：0 无病，1~4 患病程度)

数据来源策略（三级降级，保证离线也能跑）：
    1. 本地已有 heart_disease_cleveland.csv  -> 直接读取
    2. 本地没有 -> 从 UCI 官网下载原始文件，清洗后落地成 CSV
    3. 下载失败 -> 退回 ucimlrepo 官方接口 fetch_ucirepo(id=45)
"""

import os
import numpy as np
import pandas as pd
# 读懂这一步：plt 负责画图。下面从 scikit-learn 导入标准化工具和现成的 PCA 算法。
import matplotlib.pyplot as plt
from sklearn.preprocessing import StandardScaler
from sklearn.decomposition import PCA

# ============ 0. 基础配置 ============
# 读懂这一步：以脚本所在文件夹为起点，数据缓存、三张图片和结果表都会放在这里。
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
CSV_PATH = os.path.join(BASE_DIR, "heart_disease_cleveland.csv")
RAW_URL = ("https://archive.ics.uci.edu/ml/machine-learning-databases"
           "/heart-disease/processed.cleveland.data")

# 原始文件没有表头，按 UCI 官方说明补齐 14 个字段名
COLUMNS = ["age", "sex", "cp", "trestbps", "chol", "fbs", "restecg",
           "thalach", "exang", "oldpeak", "slope", "ca", "thal", "num"]

# 中文字体，避免标题显示成方块
plt.rcParams["font.sans-serif"] = ["Microsoft YaHei", "SimHei", "DejaVu Sans"]
plt.rcParams["axes.unicode_minus"] = False


def load_raw() -> pd.DataFrame:
    """返回原始 DataFrame（含 '?' 缺失标记，未清洗）"""

    # 读懂这一步：本地已有 CSV 时才能离线读取。首次下载和备用接口都需要网络。
    if os.path.exists(CSV_PATH):
        print(f"[数据] 读取本地缓存：{CSV_PATH}")
        return pd.read_csv(CSV_PATH)

    try:
        print(f"[数据] 本地无缓存，正在从 UCI 下载…")
        df = pd.read_csv(RAW_URL, header=None, names=COLUMNS,
                         na_values="?")
        df.to_csv(CSV_PATH, index=False)
        print(f"[数据] 已下载并保存为：{CSV_PATH}")
        return df
    except Exception as e:
        print(f"[数据] 官网下载失败（{e}），改用 ucimlrepo 接口…")

    # 3) ucimlrepo 兜底
    from ucimlrepo import fetch_ucirepo
    hd = fetch_ucirepo(id=45)
    # 读懂这一步：axis=1 表示把特征和标签左右拼起来，每行仍对应同一条记录。
    df = pd.concat([hd.data.features, hd.data.targets], axis=1)
    return df


# 读懂这一步：主流程从这里开始。运行这一行时，程序会回到上面的函数读取表格。
raw = load_raw()

# 统一转成数值（'?'、空串等一律变 NaN），再删除含缺失的样本
# 读懂这一步：无法转换成数字的值会变为 NaN。dropna() 会删掉含缺失值的整行，留意删掉了多少行。
df = raw.apply(pd.to_numeric, errors="coerce").dropna()
df.columns = COLUMNS

# PCA 只用特征列，标签列 num 单独拿出来
# 读懂这一步：冒号选所有行，:-1 取最后一列之前的列。X 用来降维，最后一列 y 只用来分组着色。
X = df.iloc[:, :-1]
y = df.iloc[:, -1].astype(int).values

print(f"[数据] 字段数：{X.shape[1]}，有效样本数：{df.shape[0]}"
      f"（原始 {raw.shape[0]} 条，删除缺失 {raw.shape[0] - df.shape[0]} 条）")
# 读懂这一步：unique 找到不同的标签并统计次数，zip 将每个标签与对应次数配成一对。
print("[数据] 标签分布：", {int(k): int(v) for k, v in zip(*np.unique(y, return_counts=True))})

# ============ 2. 标签二值化（0=无病，1~4 归为患病）============
# 读懂这一步：逐行判断，例如 [0, 2, 4] 变为 [0, 1, 1]。原来的 y 仍保留。
y_bin = np.where(y > 0, 1, 0)

# ============ 3. PCA：标准化 -> 降维到 2 维 ============
scaler = StandardScaler()
# 读懂这一步：每列减去自己的平均值，再除以标准差，让量纲不同的列可以一起分析。类别编码也被当成数字，会引入大小关系。
X_scaled = scaler.fit_transform(X)

# 读懂这一步：把每行的 13 个数压缩成两个新坐标。PC1 沿变化最大的方向，PC2 在与它垂直的方向中保留最多变化。
pca = PCA(n_components=2)
# 读懂这一步：fit 学习两个方向，transform 把每行投影到这两个方向。这里没有传入标签 y。
X_pca = pca.fit_transform(X_scaled)

# 读懂这一步：例如比例为 0.3 和 0.2，累计就是 0.5，表示保留了 50% 的方差。它不能衡量分类准确率。
print("\n各主成分解释方差比例：", np.round(pca.explained_variance_ratio_, 4))
print("累计解释方差：", np.round(np.cumsum(pca.explained_variance_ratio_), 4))

# 读懂这一步：这里的“载荷”具体是主成分方向的系数。.T 将表转置，方便逐行查看各特征的权重。
loadings = pd.DataFrame(pca.components_.T, index=X.columns, columns=["PC1", "PC2"])
print("\n各特征在两个主成分上的载荷：")
print(loadings.round(3).sort_values("PC1", key=abs, ascending=False))


# ============ 4. 可视化 ============
# 读懂这一步：把画图步骤写成函数，后面调用两次。两张图中点的位置一样，改变的是颜色分组。
def scatter(labels, label_names, title, out_name):
    plt.figure(figsize=(9, 6))
    for lb in np.unique(labels):
        # 读懂这一步：例如标签为 [0, 1, 0]，当 lb=0 时，mask 为 [真, 假, 真]，只画第一和第三个点。
        mask = labels == lb
        # 读懂这一步：下标 0 取第一列作横坐标，1 取第二列作纵坐标。alpha 控制透明度，s 控制点的大小。
        plt.scatter(X_pca[mask, 0], X_pca[mask, 1],
                    label=f"{label_names[int(lb)]} (n={mask.sum()})",
                    alpha=0.75, s=28)
    plt.xlabel(f"PC1 ({pca.explained_variance_ratio_[0]:.1%})")
    plt.ylabel(f"PC2 ({pca.explained_variance_ratio_[1]:.1%})")
    plt.title(title)
    plt.legend()
    plt.grid(alpha=0.3)
    plt.tight_layout()
    path = os.path.join(BASE_DIR, out_name)
    plt.savefig(path, dpi=160)
    print(f"[图] 已保存：{path}")
    # 读懂这一步：如果运行后停在图窗，关闭当前图窗即可继续执行后面的代码。
    plt.show()


# 图1：原始多类别标签（0/1/2/3/4）
scatter(y, [f"class {i}" for i in range(5)],
        "PCA —— Heart Disease UCI（多分类 0~4）", "pca_multiclass.png")

# 图2：二分类（0 健康 / 1 患病，实际建模更常用）
scatter(y_bin, ["健康 (0)", "患病 (1)"],
        "PCA —— Heart Disease UCI（二分类 0/1）", "pca_binary.png")

# 图3：累计解释方差曲线（辅助说明为什么只取 2 维）
# 读懂这一步：这次保留全部主成分，才能看出多留一个维度能多解释多少方差。
pca_full = PCA().fit(X_scaled)
cum_var = np.cumsum(pca_full.explained_variance_ratio_)

plt.figure(figsize=(7, 4.5))
plt.plot(np.arange(1, len(cum_var) + 1), cum_var, "o-")
# 读懂这一步：下标从 0 开始，所以 cum_var[1] 是前两个主成分的累计解释率，对应图中的水平虚线。
plt.axhline(cum_var[1], color="tomato", ls="--", lw=1,
            label=f"取 2 维：{cum_var[1]:.1%}")
plt.xlabel("主成分个数")
plt.ylabel("累计解释方差")
plt.title("累计解释方差曲线（碎石图）")
plt.legend()
plt.grid(alpha=0.3)
plt.tight_layout()
var_path = os.path.join(BASE_DIR, "pca_variance.png")
plt.savefig(var_path, dpi=160)
print(f"[图] 已保存：{var_path}")
plt.show()

# 降维结果存一份，方便后续分类任务直接用
res_path = os.path.join(BASE_DIR, "heart_pca_result.csv")
# 读懂这一步：把每行的两个坐标、原标签和二分类标签并排保存。index=False 省去额外的行号列。
pd.DataFrame({"PC1": X_pca[:, 0], "PC2": X_pca[:, 1],
              "num": y, "target": y_bin}).to_csv(res_path, index=False)
print(f"[结果] 降维后数据已保存：{res_path}")
