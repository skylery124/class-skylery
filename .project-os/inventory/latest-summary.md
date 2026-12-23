# 文件分类摘要 — class-skylery

- 扫描时间：2026-12-23T19:33:18+08:00
- 内容摘要：`fd1e0e1f88c980f4`
- 文件：128；目录/链接记录：3
- 自动可隔离：0 个（0 B）
- 需人工确认：83 个
- 重复内容组：1 组
- 扫描错误：0 个

> `work` 表示中间产物，不等于可删除；只有 `delete_candidate` 才会进入清理评估。
> 自动可隔离项仍需在收尾时显式确认，之后进入隔离区，可撤销。

## 分类统计

| 类别 | 说明 | 数量 |
|---|---|---:|
| source | 原始资料 | 0 |
| code | 有效代码 | 26 |
| result | 结果文件 | 0 |
| docs | 文档/配置 | 16 |
| work | 中间产物 | 78 |
| protected | 受保护文件 | 8 |
| delete_candidate | 可删除候选项 | 3 |

## 自动可隔离候选项

| 路径 | 大小 | 类别 | 原因 |
|---|---:|---|---|
| - | - | - | 当前没有低风险自动隔离项 |

## 需人工确认

| 路径 | 类型 | 类别 | 原因 |
|---|---|---|---|
| `.playwright-cli/console-2026-12-23T10-59-48-773Z.log` | file | work | 日志、临时输出或过程文件；需确认是否保留 |
| `.playwright-cli/page-2026-12-23T11-29-20-479Z.yml` | file | docs | 配置文件；视为有效资料 |
| `.playwright-cli/page-2026-12-23T11-32-11-237Z.yml` | file | docs | 配置文件；视为有效资料；内容与 .playwright-cli/page-2026-12-23T11-29-20-479Z.yml 完全相同 |
| `__pycache__` | directory | delete_candidate | 依赖、缓存或运行目录；本工具不递归扫描，也不自动清理目录 |
| `gower-desktop.png` | file | work | 数据或图像文件；缺少路径语义，需确认它属于输入、中间结果还是最终结果 |
| `home-desktop-v2.png` | file | work | 数据或图像文件；缺少路径语义，需确认它属于输入、中间结果还是最终结果 |
| `home-desktop.png` | file | work | 数据或图像文件；缺少路径语义，需确认它属于输入、中间结果还是最终结果 |
| `mobile-ai-formulas.png` | file | work | 数据或图像文件；缺少路径语义，需确认它属于输入、中间结果还是最终结果 |
| `mobile-cluster.png` | file | work | 数据或图像文件；缺少路径语义，需确认它属于输入、中间结果还是最终结果 |
| `mobile-fixed.png` | file | work | 数据或图像文件；缺少路径语义，需确认它属于输入、中间结果还是最终结果 |
| `node_modules` | directory | delete_candidate | 依赖、缓存或运行目录；本工具不递归扫描，也不自动清理目录 |
| `ops/class-skylery.service` | file | work | 未识别用途；保留并等待人工确认 |
| `pca-charts.png` | file | work | 数据或图像文件；缺少路径语义，需确认它属于输入、中间结果还是最终结果 |
| `public/assets/favicon.svg` | file | work | 数据或图像文件；缺少路径语义，需确认它属于输入、中间结果还是最终结果 |
| `public/assets/vendor/echarts.LICENSE` | file | work | 未识别用途；保留并等待人工确认 |
| `public/assets/vendor/katex/fonts/KaTeX_AMS-Regular.ttf` | file | work | 未识别用途；保留并等待人工确认 |
| `public/assets/vendor/katex/fonts/KaTeX_AMS-Regular.woff` | file | work | 未识别用途；保留并等待人工确认 |
| `public/assets/vendor/katex/fonts/KaTeX_AMS-Regular.woff2` | file | work | 未识别用途；保留并等待人工确认 |
| `public/assets/vendor/katex/fonts/KaTeX_Caligraphic-Bold.ttf` | file | work | 未识别用途；保留并等待人工确认 |
| `public/assets/vendor/katex/fonts/KaTeX_Caligraphic-Bold.woff` | file | work | 未识别用途；保留并等待人工确认 |
| `public/assets/vendor/katex/fonts/KaTeX_Caligraphic-Bold.woff2` | file | work | 未识别用途；保留并等待人工确认 |
| `public/assets/vendor/katex/fonts/KaTeX_Caligraphic-Regular.ttf` | file | work | 未识别用途；保留并等待人工确认 |
| `public/assets/vendor/katex/fonts/KaTeX_Caligraphic-Regular.woff` | file | work | 未识别用途；保留并等待人工确认 |
| `public/assets/vendor/katex/fonts/KaTeX_Caligraphic-Regular.woff2` | file | work | 未识别用途；保留并等待人工确认 |
| `public/assets/vendor/katex/fonts/KaTeX_Fraktur-Bold.ttf` | file | work | 未识别用途；保留并等待人工确认 |
| `public/assets/vendor/katex/fonts/KaTeX_Fraktur-Bold.woff` | file | work | 未识别用途；保留并等待人工确认 |
| `public/assets/vendor/katex/fonts/KaTeX_Fraktur-Bold.woff2` | file | work | 未识别用途；保留并等待人工确认 |
| `public/assets/vendor/katex/fonts/KaTeX_Fraktur-Regular.ttf` | file | work | 未识别用途；保留并等待人工确认 |
| `public/assets/vendor/katex/fonts/KaTeX_Fraktur-Regular.woff` | file | work | 未识别用途；保留并等待人工确认 |
| `public/assets/vendor/katex/fonts/KaTeX_Fraktur-Regular.woff2` | file | work | 未识别用途；保留并等待人工确认 |
| `public/assets/vendor/katex/fonts/KaTeX_Main-Bold.ttf` | file | work | 未识别用途；保留并等待人工确认 |
| `public/assets/vendor/katex/fonts/KaTeX_Main-Bold.woff` | file | work | 未识别用途；保留并等待人工确认 |
| `public/assets/vendor/katex/fonts/KaTeX_Main-Bold.woff2` | file | work | 未识别用途；保留并等待人工确认 |
| `public/assets/vendor/katex/fonts/KaTeX_Main-BoldItalic.ttf` | file | work | 未识别用途；保留并等待人工确认 |
| `public/assets/vendor/katex/fonts/KaTeX_Main-BoldItalic.woff` | file | work | 未识别用途；保留并等待人工确认 |
| `public/assets/vendor/katex/fonts/KaTeX_Main-BoldItalic.woff2` | file | work | 未识别用途；保留并等待人工确认 |
| `public/assets/vendor/katex/fonts/KaTeX_Main-Italic.ttf` | file | work | 未识别用途；保留并等待人工确认 |
| `public/assets/vendor/katex/fonts/KaTeX_Main-Italic.woff` | file | work | 未识别用途；保留并等待人工确认 |
| `public/assets/vendor/katex/fonts/KaTeX_Main-Italic.woff2` | file | work | 未识别用途；保留并等待人工确认 |
| `public/assets/vendor/katex/fonts/KaTeX_Main-Regular.ttf` | file | work | 未识别用途；保留并等待人工确认 |
| `public/assets/vendor/katex/fonts/KaTeX_Main-Regular.woff` | file | work | 未识别用途；保留并等待人工确认 |
| `public/assets/vendor/katex/fonts/KaTeX_Main-Regular.woff2` | file | work | 未识别用途；保留并等待人工确认 |
| `public/assets/vendor/katex/fonts/KaTeX_Math-BoldItalic.ttf` | file | work | 未识别用途；保留并等待人工确认 |
| `public/assets/vendor/katex/fonts/KaTeX_Math-BoldItalic.woff` | file | work | 未识别用途；保留并等待人工确认 |
| `public/assets/vendor/katex/fonts/KaTeX_Math-BoldItalic.woff2` | file | work | 未识别用途；保留并等待人工确认 |
| `public/assets/vendor/katex/fonts/KaTeX_Math-Italic.ttf` | file | work | 未识别用途；保留并等待人工确认 |
| `public/assets/vendor/katex/fonts/KaTeX_Math-Italic.woff` | file | work | 未识别用途；保留并等待人工确认 |
| `public/assets/vendor/katex/fonts/KaTeX_Math-Italic.woff2` | file | work | 未识别用途；保留并等待人工确认 |
| `public/assets/vendor/katex/fonts/KaTeX_SansSerif-Bold.ttf` | file | work | 未识别用途；保留并等待人工确认 |
| `public/assets/vendor/katex/fonts/KaTeX_SansSerif-Bold.woff` | file | work | 未识别用途；保留并等待人工确认 |
| `public/assets/vendor/katex/fonts/KaTeX_SansSerif-Bold.woff2` | file | work | 未识别用途；保留并等待人工确认 |
| `public/assets/vendor/katex/fonts/KaTeX_SansSerif-Italic.ttf` | file | work | 未识别用途；保留并等待人工确认 |
| `public/assets/vendor/katex/fonts/KaTeX_SansSerif-Italic.woff` | file | work | 未识别用途；保留并等待人工确认 |
| `public/assets/vendor/katex/fonts/KaTeX_SansSerif-Italic.woff2` | file | work | 未识别用途；保留并等待人工确认 |
| `public/assets/vendor/katex/fonts/KaTeX_SansSerif-Regular.ttf` | file | work | 未识别用途；保留并等待人工确认 |
| `public/assets/vendor/katex/fonts/KaTeX_SansSerif-Regular.woff` | file | work | 未识别用途；保留并等待人工确认 |
| `public/assets/vendor/katex/fonts/KaTeX_SansSerif-Regular.woff2` | file | work | 未识别用途；保留并等待人工确认 |
| `public/assets/vendor/katex/fonts/KaTeX_Script-Regular.ttf` | file | work | 未识别用途；保留并等待人工确认 |
| `public/assets/vendor/katex/fonts/KaTeX_Script-Regular.woff` | file | work | 未识别用途；保留并等待人工确认 |
| `public/assets/vendor/katex/fonts/KaTeX_Script-Regular.woff2` | file | work | 未识别用途；保留并等待人工确认 |
| `public/assets/vendor/katex/fonts/KaTeX_Size1-Regular.ttf` | file | work | 未识别用途；保留并等待人工确认 |
| `public/assets/vendor/katex/fonts/KaTeX_Size1-Regular.woff` | file | work | 未识别用途；保留并等待人工确认 |
| `public/assets/vendor/katex/fonts/KaTeX_Size1-Regular.woff2` | file | work | 未识别用途；保留并等待人工确认 |
| `public/assets/vendor/katex/fonts/KaTeX_Size2-Regular.ttf` | file | work | 未识别用途；保留并等待人工确认 |
| `public/assets/vendor/katex/fonts/KaTeX_Size2-Regular.woff` | file | work | 未识别用途；保留并等待人工确认 |
| `public/assets/vendor/katex/fonts/KaTeX_Size2-Regular.woff2` | file | work | 未识别用途；保留并等待人工确认 |
| `public/assets/vendor/katex/fonts/KaTeX_Size3-Regular.ttf` | file | work | 未识别用途；保留并等待人工确认 |
| `public/assets/vendor/katex/fonts/KaTeX_Size3-Regular.woff` | file | work | 未识别用途；保留并等待人工确认 |
| `public/assets/vendor/katex/fonts/KaTeX_Size3-Regular.woff2` | file | work | 未识别用途；保留并等待人工确认 |
| `public/assets/vendor/katex/fonts/KaTeX_Size4-Regular.ttf` | file | work | 未识别用途；保留并等待人工确认 |
| `public/assets/vendor/katex/fonts/KaTeX_Size4-Regular.woff` | file | work | 未识别用途；保留并等待人工确认 |
| `public/assets/vendor/katex/fonts/KaTeX_Size4-Regular.woff2` | file | work | 未识别用途；保留并等待人工确认 |
| `public/assets/vendor/katex/fonts/KaTeX_Typewriter-Regular.ttf` | file | work | 未识别用途；保留并等待人工确认 |
| `public/assets/vendor/katex/fonts/KaTeX_Typewriter-Regular.woff` | file | work | 未识别用途；保留并等待人工确认 |
| `public/assets/vendor/katex/fonts/KaTeX_Typewriter-Regular.woff2` | file | work | 未识别用途；保留并等待人工确认 |
| `public/assets/vendor/katex/katex.mjs` | file | work | 未识别用途；保留并等待人工确认 |
| `public/assets/vendor/xlsx.LICENSE` | file | work | 未识别用途；保留并等待人工确认 |
| `tests/__pycache__` | directory | delete_candidate | 依赖、缓存或运行目录；本工具不递归扫描，也不自动清理目录 |
| `tests/algorithms.test.mjs` | file | work | 未识别用途；保留并等待人工确认 |
| `tests/dataset-library.test.mjs` | file | work | 未识别用途；保留并等待人工确认 |
| `tests/dtw-config.test.mjs` | file | work | 未识别用途；保留并等待人工确认 |
| `tests/rich-text.test.mjs` | file | work | 未识别用途；保留并等待人工确认 |
| `tests/samples.test.mjs` | file | work | 未识别用途；保留并等待人工确认 |

## 重复内容

重复项不会被自动隔离。先确认哪个副本是权威版本。

- 保留候选 `.playwright-cli/page-2026-12-23T11-29-20-479Z.yml`；同哈希：`.playwright-cli/page-2026-12-23T11-29-20-479Z.yml`、`.playwright-cli/page-2026-12-23T11-32-11-237Z.yml`
