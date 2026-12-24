import { matrices, bins } from "./reader-data.js";

function table(headers, rows) {
  return `<div class="run-scroll"><table><thead><tr>${headers.map(h => `<th scope="col">${h}</th>`).join("")}</tr></thead>
    <tbody>${rows.map(row => `<tr>${row.map(v => `<td>${v}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
}

function card(title, guide, chart, finding) {
  return `<article><h3>${title}</h3><p>${guide}</p>${chart}<p class="run-note"><b>读出什么</b>　${finding}</p></article>`;
}

function heatmap(el, index, similarity = false) {
  const data = matrices[index];
  const name = similarity ? "相似度" : "距离";
  const rows = data.map((row, i) => [i + 1, ...row.map(d => {
    const value = similarity ? 1 - d : d;
    return `<span style="background:hsl(${similarity ? 168 : 221} 64% ${97 - 67 * value}%);color:${value > .53 ? "white" : "#102345"}">${value.toFixed(index ? 4 : 1)}</span>`;
  })]);
  el.innerHTML = `<div class="run-switch"><button type="button" aria-pressed="${!similarity}">距离</button>
    <button type="button" aria-pressed="${similarity}">相似度</button>
    <small>颜色越深，${name}越大 · ${similarity ? "越像" : "差别越大"}</small></div>
    ${table(["行号", ...data.map((_, i) => i + 1)], rows)}`;
  el.querySelectorAll("button").forEach((button, i) => {
    button.onclick = () => {
      heatmap(el, index, Boolean(i));
      el.querySelectorAll("button")[i].focus({ preventScroll: true });
    };
  });
}

function gower() {
  const bars = bins.map((n, i) => `<div><span>${(i / 10).toFixed(1)} – ${((i + 1) / 10).toFixed(1)}</span>
    <i><i style="width:${100 * n / Math.max(...bins)}%"></i></i>${n.toLocaleString("en-US")}</div>`).join("");
  return card("01　课堂表里，哪两行最像？",
    "沿左边找第 1 行，沿上边找第 2 列，交点就是两行的距离。对角线是自己和自己比，距离为 0。切换到相似度后，每格都变成 1 减去原来的距离。",
    '<div class="run-map"></div>',
    "第 1 行和第 2 行只有信用评级不同，5 项中有 1 项不同，所以距离是 0.2，相似度是 0.8。第 1 行和第 8 行也一样接近。找最相似的记录时，要跳过对角线，还要留意并列。") +
    card("02　换成 13 个特征，还能直接数不同项吗？",
      "这里取 UCI 前 10 行，行号从 1 开始。类别不同记 1，数值差要除以该列的最大值与最小值之差，再把可比较的项目取平均。遇到缺失就跳过该项，标签 num 不参与计算。",
      '<div class="run-map"></div>',
      "第 3 行和第 9 行最接近，距离 0.2444，相似度 0.7556。第 1、2 行在这张表的距离是 0.5890，用全表重算则是 0.5227。因为取值范围变了，同样的数值差占整个范围的比例也变了。") +
    card("03　全部 303 条记录中，多大的距离最常见？",
      "程序算出 303 × 303 的矩阵。去掉自己和自己，以及顺序颠倒的重复组合，剩下 45,753 对。每根横条表示落入该区间的配对数，包含左端点，最后一组也包含 1。",
      `<div class="run-bars">${bars}</div>`,
      "0.3 到 0.4 这一档最多，有 13,273 对。全部配对的平均距离为 0.3780，平均相似度为 0.6220。可以用这个分布判断一对记录有多特别，例如距离小于 0.1 的只有 331 对，约占 0.72%。") +
    card("04　两端的记录差多少？",
      "这张表沿用 Python 输出的编号，从 0 开始。比如编号 197 对应数据第 198 行。标签只在算完后拿来对照。",
      table(["配对", "程序编号", "距离", "相似度", "原标签"], [
        ["最近", "197 和 217", "0.0053", "0.9947", "0 / 0"],
        ["最远", "126 和 295", "0.7989", "0.2011", "3 / 0"]]),
      "最近的一对特征几乎一样，可以优先拿来做相似案例对照。最远的一对差异很大。只凭这两对，不能推断所有相似记录的标签都相同。");
}

function figure(file, alt, width = 1440, height = 960) {
  const url = "/examples/pca_" + file + ".png";
  return `<a class="run-image" href="${url}" target="_blank" rel="noopener"><img src="${url}" alt="${alt}" width="${width}" height="${height}">查看原图 ↗</a>`;
}

function pca() {
  return card("01　五种颜色能分成五团吗？",
    "原始 303 条记录中有 6 条含缺失值，脚本保留了 297 条完整记录。每个点是一条记录，横轴 PC1 和纵轴 PC2 是把 13 项标准化特征按不同权重合成的两个新坐标。颜色来自原标签，图例 n 表示条数。",
    figure("multiclass", "五类散点图，蓝点多在左侧，其他颜色在中部和右侧交叠") +
    table(["原标签", 0, 1, 2, 3, 4], [["条数", 160, 54, 35, 35, 13]]),
    "蓝点多在左边，其他四种颜色有不少混在一起。标签 4 只有 13 条，紫点少也和样本量有关。仅看这两个坐标，很难把五类清楚分开。") +
    card("02　合并成两组，趋势更清楚了吗？",
      "把原标签 1 到 4 合并为橙色，标签 0 保留蓝色。所有点的位置都没动。试着沿横轴的 0 画一条竖线，再数数两侧各有多少个点。",
      figure("binary", "二分类散点图，蓝点偏左、橙点偏右，中间重叠") +
      table(["分组", "PC1 ≤ 0", "PC1 > 0", "合计"], [["蓝色 · 0", 130, 30, 160], ["橙色 · 1 至 4", 31, 106, 137]]),
      "左侧含零的 161 个点里有 130 个蓝点，右侧的 136 个点里有 106 个橙点。两组整体有偏向，但按这条线硬分，会有 61 个点落在另一侧。颜色只是数据集标签，不能据此诊断。") +
    card("03　压缩到二维，保留了多少差异？",
      "横轴是保留几个主成分，纵轴是它们合计解释的方差，可以理解为保留了原数据多少变化。曲线越陡，多加一维带来的提升就越大。",
      figure("variance", "累计方差曲线，前两维约 36%，前八维约 81%", 1120, 720) +
      table(["保留维数", 1, 2, 8, 10, 13], [["累计解释方差", "23.70%", "36.04%", "81.01%", "90.65%", "100%"]]),
      "PC1 解释约 23.70%，PC2 另解释约 12.35%，按未舍入值合计为 36.04%。二维图方便观察，但还有约 64% 的变化没画出来。若目标是保留至少 80% 的方差，需要 8 维，至少 90% 则需要 10 维。这些百分比不能当成预测准确率。") +
    card("04　哪些字段决定点的位置？",
      "表里是脚本打印的方向系数。先看绝对值，数值越大，同样增加一个标准差对坐标的影响越大。再看正负号，正号让坐标增大，负号让坐标减小。",
      table(["字段", "含义", "PC1", "PC2"], [
        ["oldpeak","运动引起的 ST 段压低","0.397","0.062"],["thalach","最高心率","−0.393","−0.054"],
        ["slope","ST 段斜率类别","0.352","0.074"],["thal","检查结果类别","0.346","0.263"],
        ["exang","运动诱发心绞痛","0.333","0.208"],["ca","主要血管数","0.306","−0.158"],
        ["age","年龄","0.286","−0.419"],["cp","胸痛类型","0.286","0.153"],
        ["trestbps","静息血压","0.168","−0.392"],["restecg","静息心电图类别","0.146","−0.267"],
        ["sex","性别编码","0.117","0.432"],["chol","胆固醇","0.084","−0.428"],["fbs","空腹血糖分组","0.076","−0.240"]]),
      "其他条件相同时，oldpeak 越大，点越靠右，thalach 越大，点越靠左。PC2 中性别编码和胆固醇的系数绝对值较大。脚本把类别编号也当数值处理，结果会受编码影响。系数说明坐标怎么算，不能用来给致病因素排名。") +
    card("05　结果文件里的一行代表什么？",
      "运行结束后，脚本把 297 个点保存到 heart_pca_result.csv。每条完整记录占一行。",
      table(["列名", "读法"], [["PC1、PC2","散点图中的横坐标和纵坐标"],["num","第一张图的原始标签，取值 0 到 4"],["target","第二张图的分组，num 为 0 时取 0，否则取 1"]]),
      "用同两列坐标画图，分别按 num 和 target 着色，就能复现前两张图。两张图看起来不同，原因是分组方式变了。");
}

export function renderResults(el, index) {
  el.innerHTML = `<div class="reader-bar"><h2>运行结果 · task${index + 1}.py</h2><button type="button">返回代码 ↑</button></div>
    <p>${index ? "本次运行生成了 3 张原图和 1 份 CSV。下方分组统计来自这份 CSV。" : "脚本输出矩阵和统计值，下方热力图和分布图由网页根据实际输出绘制。"} 这里展示的是一次已完成的运行。</p>
    ${index ? pca() : gower()}
    <p>数据来源　Janosi 等，<a href="https://doi.org/10.24432/C52P4X" target="_blank" rel="noopener">UCI Heart Disease · Cleveland</a>（1988，<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>）</p>`;
  el.querySelector("button").onclick = () => {
    const tabs = document.querySelector(".reader-tabs");
    tabs.querySelector('[aria-pressed="true"]').focus({ preventScroll: true });
    tabs.scrollIntoView({ block: "center" });
  };
  el.querySelectorAll(".run-map").forEach((map, i) => heatmap(map, i));
}
