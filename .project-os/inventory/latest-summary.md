# 文件分类摘要 — class-skylery

- 扫描时间：2026-12-17T16:59:33+08:00
- 内容摘要：`7aa4e1a249957d5f`
- 文件：48；目录/链接记录：3
- 自动可隔离：0 个（0 B）
- 需人工确认：15 个
- 重复内容组：0 组
- 扫描错误：0 个

> `work` 表示中间产物，不等于可删除；只有 `delete_candidate` 才会进入清理评估。
> 自动可隔离项仍需在收尾时显式确认，之后进入隔离区，可撤销。

## 分类统计

| 类别 | 说明 | 数量 |
|---|---|---:|
| source | 原始资料 | 0 |
| code | 有效代码 | 17 |
| result | 结果文件 | 0 |
| docs | 文档/配置 | 12 |
| work | 中间产物 | 12 |
| protected | 受保护文件 | 7 |
| delete_candidate | 可删除候选项 | 3 |

## 自动可隔离候选项

| 路径 | 大小 | 类别 | 原因 |
|---|---:|---|---|
| - | - | - | 当前没有低风险自动隔离项 |

## 需人工确认

| 路径 | 类型 | 类别 | 原因 |
|---|---|---|---|
| `__pycache__` | directory | delete_candidate | 依赖、缓存或运行目录；本工具不递归扫描，也不自动清理目录 |
| `gower-desktop.png` | file | work | 数据或图像文件；缺少路径语义，需确认它属于输入、中间结果还是最终结果 |
| `home-desktop-v2.png` | file | work | 数据或图像文件；缺少路径语义，需确认它属于输入、中间结果还是最终结果 |
| `home-desktop.png` | file | work | 数据或图像文件；缺少路径语义，需确认它属于输入、中间结果还是最终结果 |
| `mobile-cluster.png` | file | work | 数据或图像文件；缺少路径语义，需确认它属于输入、中间结果还是最终结果 |
| `mobile-fixed.png` | file | work | 数据或图像文件；缺少路径语义，需确认它属于输入、中间结果还是最终结果 |
| `node_modules` | directory | delete_candidate | 依赖、缓存或运行目录；本工具不递归扫描，也不自动清理目录 |
| `ops/class-skylery.service` | file | work | 未识别用途；保留并等待人工确认 |
| `pca-charts.png` | file | work | 数据或图像文件；缺少路径语义，需确认它属于输入、中间结果还是最终结果 |
| `public/assets/favicon.svg` | file | work | 数据或图像文件；缺少路径语义，需确认它属于输入、中间结果还是最终结果 |
| `public/assets/vendor/echarts.LICENSE` | file | work | 未识别用途；保留并等待人工确认 |
| `public/assets/vendor/xlsx.LICENSE` | file | work | 未识别用途；保留并等待人工确认 |
| `tests/__pycache__` | directory | delete_candidate | 依赖、缓存或运行目录；本工具不递归扫描，也不自动清理目录 |
| `tests/algorithms.test.mjs` | file | work | 未识别用途；保留并等待人工确认 |
| `tests/dtw-config.test.mjs` | file | work | 未识别用途；保留并等待人工确认 |
