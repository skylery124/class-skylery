# -*- coding: utf-8 -*-
"""
信息挖掘 task1 —— 手写 Gower 距离（混合属性邻近度）

数据集：UCI Heart Disease
        https://archive.ics.uci.edu/dataset/45/heart+disease

该数据集正好是"数值 + 标称"混合型（13 个特征 + 1 个标签），
用它来演示 Gower 距离比纯数值的 iris 更合适：
    - 数值型 num    ：age, trestbps, chol, thalach, oldpeak
    - 标称型 nominal：sex, cp, fbs, restecg, exang, slope, ca, thal
原始文件用 "?" 表示缺失，本脚本保留缺失值（Fn 内部会跳过），
正好演示 Gower 距离对缺失值的容错处理。
"""

import os
import time
# 读懂这一步：np 和 pd 是两个库的简称。NumPy 管数字矩阵，pandas 管带行列名的表格。
import numpy as np
import pandas as pd


# 读懂这一步：定义函数只是写好计算步骤。往下找 Fn(data_class, L_class)，那里才传入第一张表。
def Fn(D, L):
    """
    手写Gower距离，混合属性邻近度计算
    :param D: DataFrame，数据集
    :param L: list，属性类型标记，"num"数值型 / "nominal"标称型
              顺序必须和D的列严格一一对应
    :return: dist_matrix: Gower距离矩阵, sim_matrix: Gower相似矩阵
    """
    # 读懂这一步：shape 给出（行数，列数）。课堂表有 8 行、5 列，所以 n=8、p=5。
    n = D.shape[0]
    p = D.shape[1]
    # 读懂这一步：先画一张空的 8×8 方格表。第 i 行、第 k 列用来记这两条记录的距离。
    dist_matrix = np.zeros((n, n))

    # 预计算每个数值属性的极差range
    range_dict = {}
    for j in range(p):
        if L[j] == "num":
            # 读懂这一步：iloc 按位置取数据，冒号表示所有行，j 表示第 j 列（从 0 开始）。
            col = D.iloc[:, j]
            r = col.max() - col.min()
            range_dict[j] = r if r != 0 else 1e-9  # 防止除以0

    # 双重循环遍历样本对 i, k
    # 读懂这一步：i 选第一条记录，k 选第二条，最里面的 j 逐列比较。缩进表示哪些语句要重复。
    for i in range(n):
        for k in range(n):
            # 读懂这一步：每换一对记录，差异总分和可比较的列数都要清零。
            sum_d = 0.0
            valid_cnt = 0
            for j in range(p):
                xi = D.iloc[i, j]
                xk = D.iloc[k, j]
                # 跳过缺失值（简单处理）
                if pd.isna(xi) or pd.isna(xk):
                    # 读懂这一步：直接去看下一列。这一列既不加分，也不计入分母。
                    continue
                valid_cnt += 1
                if L[j] == "num":
                    r = range_dict[j]
                    # 读懂这一步：例如两人年龄相差 10 岁，整列最大与最小年龄相差 50 岁，这一项就记 10/50=0.2。
                    d_j = abs(xi - xk) / r
                else:  # nominal 标称属性，相同为0，不同为1
                    d_j = 0.0 if xi == xk else 1.0
                sum_d += d_j
            # 读懂这一步：注意：全都缺失时原程序用 0 占位，后面会得到相似度 1。此时没有证据说明两人相同。
            if valid_cnt == 0:
                gower_d = 0.0
            else:
                # 读懂这一步：把差异总分除以实际比较的列数。分数越小，两条记录越相似。
                gower_d = sum_d / valid_cnt
            dist_matrix[i, k] = gower_d
    sim_matrix = 1 - dist_matrix
    return dist_matrix, sim_matrix


# ============ Heart Disease 数据读取（本地缓存优先，避免每次联网） ============
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
CSV_PATH = os.path.join(BASE_DIR, "heart_disease_cleveland.csv")
RAW_URL = ("https://archive.ics.uci.edu/ml/machine-learning-databases"
           "/heart-disease/processed.cleveland.data")

# 原始文件无表头，按 UCI 官方说明补 14 个字段
COLUMNS = ["age", "sex", "cp", "trestbps", "chol", "fbs", "restecg",
           "thalach", "exang", "oldpeak", "slope", "ca", "thal", "num"]

# 13 个特征的属性类型（顺序必须与 FEATURES 严格一致）
# 读懂这一步：[:-1] 去掉最后的标签列 num。下面列表中的 "num" 是数值类型标记，两者含义不同。
FEATURES = COLUMNS[:-1]
L_HD = ["num", "nominal", "nominal", "num", "num", "nominal", "nominal",
        "num", "nominal", "num", "nominal", "nominal", "nominal"]


def load_heart():
    """读取 heart disease 数据，'?' 转成 NaN；返回原始 DataFrame"""
    for path in (CSV_PATH, os.path.join(os.path.dirname(BASE_DIR),
                                       "heart_disease_cleveland.csv")):
        if os.path.exists(path):
            print(f"[数据] 读取本地文件：{path}")
            return pd.read_csv(path)
    print("[数据] 本地无缓存，正在从 UCI 官网下载…")
    df = pd.read_csv(RAW_URL, header=None, names=COLUMNS, na_values="?")
    df.to_csv(CSV_PATH, index=False)
    print(f"[数据] 已保存为：{CSV_PATH}")
    return df


# 读懂这一步：从这里开始读运行流程。直接运行文件会执行下面的示例，导入函数时会跳过它们。
if __name__ == "__main__":
    # ========== 样例1：课堂小数据集（优先跑这个，用来和手算核对） ==========
    print("===== 【课堂测试样例】 =====")
    # 读懂这一步：每个键是一列，同一位置的值拼成一行。这里连 buy 也参与比较，因为目标是比较整条记录。
    data_class = pd.DataFrame({
        "age": ["youth", "youth", "middle", "senior", "senior", "senior", "middle", "youth"],
        "income": ["high", "high", "high", "medium", "low", "low", "low", "medium"],
        "student": ["no", "no", "no", "no", "yes", "yes", "yes", "no"],
        "credit": ["fair", "excellent", "fair", "fair", "fair", "excellent", "excellent", "fair"],
        "buy": ["no", "no", "yes", "yes", "yes", "no", "yes", "no"]
    })
    # 全部是标称属性
    L_class = ["nominal", "nominal", "nominal", "nominal", "nominal"]
    # 读懂这一步：前两行只有 credit 不同。对照输出的第 1 行第 2 列，距离为 1/5=0.2，相似度为 0.8。
    dist1, sim1 = Fn(data_class, L_class)
    print("距离矩阵：")
    print(np.round(dist1, 4))
    print("相似矩阵：")
    print(np.round(sim1, 4))

    # ========== 样例2：UCI Heart Disease（混合属性，取前10条演示） ==========
    print("\n===== 【UCI数据集演示：Heart Disease，取前10条】 =====")
    df_hd = load_heart()
    print(f"[数据] 共 {len(df_hd)} 条样本，{len(FEATURES)} 个特征"
          f"（缺失值 '?' 共 {int(df_hd[FEATURES].isna().sum().sum())} 个，"
          f"Fn 中按缺失处理自动跳过）")

    # 读懂这一步：只用前 10 行计算时，极差也来自这 10 行。同一对记录在全表中的距离可能改变。
    df_show = df_hd[FEATURES].head(10).reset_index(drop=True)
    print("\n前 10 条样本（特征部分）：")
    print(df_show.to_string())

    # 前 13 列按 num/nominal 标记，标签 num 列不参与距离计算
    dist2, sim2 = Fn(df_show, L_HD)
    print("\nGower 距离矩阵（10×10）：")
    print(np.round(dist2, 4))
    print("\nGower 相似矩阵（10×10）：")
    print(np.round(sim2, 4))

    # ========== 样例3：全量 303 条，看看 Gower 距离在实际数据上的表现 ==========
    print("\n===== 【全量数据：Gower 距离统计】 =====")
    X_full = df_hd[FEATURES].reset_index(drop=True)
    t0 = time.time()
    dist_full, sim_full = Fn(X_full, L_HD)
    dt = time.time() - t0
    print(f"样本数：{X_full.shape[0]}，矩阵规模：{dist_full.shape}，"
          f"计算耗时：{dt:.2f} 秒")

    # 只统计上三角，排除自身（对角线为 0）
    # 读懂这一步：A 对 B 和 B 对 A 的距离相等，只留一份。303 行共有 303×302÷2=45753 对。
    iu = np.triu_indices(dist_full.shape[0], k=1)
    pair_d = dist_full[iu]
    print(f"平均 Gower 距离：{pair_d.mean():.4f}（平均相似度 {1 - pair_d.mean():.4f}）")
    print(f"最小距离：{pair_d.min():.4f}　最大距离：{pair_d.max():.4f}")

    # 最相似 / 最不相似的两对样本
    # 读懂这一步：argmin 找最小值的位置。iu 把位置换回矩阵的行号和列号，输出编号从 0 开始。
    k_min = int(np.argmin(pair_d))
    k_max = int(np.argmax(pair_d))
    y_full = df_hd["num"].values
    print(f"\n最相似的一对：第 {iu[0][k_min]} 条 与 第 {iu[1][k_min]} 条，"
          f"距离 {pair_d[k_min]:.4f}（标签 {y_full[iu[0][k_min]]} / {y_full[iu[1][k_min]]}）")
    print(f"最不相似的一对：第 {iu[0][k_max]} 条 与 第 {iu[1][k_max]} 条，"
          f"距离 {pair_d[k_max]:.4f}（标签 {y_full[iu[0][k_max]]} / {y_full[iu[1][k_max]]}）")

    # 如果你想用别的UCI数据集，只需要：
    # 1. pd.read_csv读取
    # 2. 自己写L列表标记每一列是num还是nominal，顺序对齐！
