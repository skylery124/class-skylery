# 项目收尾报告 — class-skylery

- 生成时间：2026-12-24T02:12:41+08:00
- 状态：**仅评估（未移动文件）**
- 文件扫描摘要：`bb55d76edd1fffd0`
- 项目记录：`.project-os/`
- Git：`main` @ `cc35cb792531`，有未提交修改，变更 7 项

## 1. 交付与验收

> 由项目负责人补充。不要把未完成事项写成已完成。

- 已完成交付物：五类算法教学增强、十套基础与进阶样例、逐图作用与动态解读、五类动态结果表和完整教学边界；五类实验均支持上传数据后自动生成图表与解释，并支持 Markdown 报告、当前数据 CSV 与独立 Python 代码导出。线上站点已部署到 `https://class.skylery.cn`。
- 验收证据（相对路径/DOI/提交）：`public/assets/js/samples.js`、`public/assets/js/teaching.js`、`public/assets/js/report-format.js`、`tests/samples.test.mjs`、`tests/teaching.test.mjs`；Node 测试 99/99、Python 测试 18/18、本地与线上浏览器回归通过；线上健康检查确认 AI 与 ASR 已配置；教学增强提交 `67234a5`、回归来源修正提交 `286938f`、发布记录提交 `cc35cb7`；线上发布版本 `20261224T021111`。
- 尚未完成：无。
- 收尾备注：交付十套基础/进阶教学数据、逐图解释、动态表格、报告和线上发布；未完成事项无；仅生成只读收尾报告。

## 2. 文件分类

| 类别 | 说明 | 数量 |
|---|---|---:|
| source | 原始资料 | 0 |
| code | 有效代码 | 56 |
| result | 结果文件 | 0 |
| docs | 文档/配置 | 59 |
| work | 中间产物 | 114 |
| protected | 受保护文件 | 9 |
| delete_candidate | 可删除候选项 | 3 |

- 自动可隔离：0 个（0 B）
- 需人工确认：168 个
- 重复内容组：10 组

## 3. 自动隔离候选项

| 路径 | 大小 | 原因 |
|---|---:|---|
| - | - | 没有候选项 |

## 4. 已隔离文件

| 路径 | 大小 | SHA-256 |
|---|---:|---|
| - | - | 本次未移动任何文件 |

## 5. 仍需人工确认

| 路径 | 类别 | 原因 |
|---|---|---|
| `.playwright-cli/.gitignore` | protected | 命中受保护文件名或敏感配置规则 |
| `.playwright-cli/.playwright-cli/.gitignore` | protected | 命中受保护文件名或敏感配置规则；内容与 .playwright-cli/.gitignore 完全相同 |
| `.playwright-cli/.playwright-cli/page-2026-12-23T17-31-03-441Z.yml` | docs | 配置文件；视为有效资料；内容与 .playwright-cli/page-2026-12-23T17-13-40-977Z.yml 完全相同 |
| `.playwright-cli/.playwright-cli/page-2026-12-23T17-32-08-077Z.yml` | docs | 配置文件；视为有效资料；内容与 .playwright-cli/page-2026-12-23T17-13-40-977Z.yml 完全相同 |
| `.playwright-cli/.playwright-cli/page-2026-12-23T17-53-44-673Z.yml` | docs | 配置文件；视为有效资料；内容与 .playwright-cli/page-2026-12-23T17-13-40-977Z.yml 完全相同 |
| `.playwright-cli/.playwright-cli/page-2026-12-23T17-55-25-889Z.yml` | docs | 配置文件；视为有效资料；内容与 .playwright-cli/page-2026-12-23T17-13-40-977Z.yml 完全相同 |
| `.playwright-cli/class-skylery-gower-dataset-1.py` | code | 代码或分析脚本；默认不作为可删除项；内容与 .playwright-cli/class-skylery-gower-dataset.py 完全相同 |
| `.playwright-cli/class-skylery-gower-dataset-10.py` | code | 代码或分析脚本；默认不作为可删除项；内容与 .playwright-cli/class-skylery-gower-dataset-5.py 完全相同 |
| `.playwright-cli/class-skylery-gower-dataset-11.py` | code | 代码或分析脚本；默认不作为可删除项；内容与 .playwright-cli/class-skylery-gower-dataset-5.py 完全相同 |
| `.playwright-cli/class-skylery-gower-dataset-12.py` | code | 代码或分析脚本；默认不作为可删除项；内容与 .playwright-cli/class-skylery-gower-dataset-5.py 完全相同 |
| `.playwright-cli/class-skylery-gower-dataset-13.py` | code | 代码或分析脚本；默认不作为可删除项；内容与 .playwright-cli/class-skylery-gower-dataset-5.py 完全相同 |
| `.playwright-cli/class-skylery-gower-dataset-14.py` | code | 代码或分析脚本；默认不作为可删除项；内容与 .playwright-cli/class-skylery-gower-dataset-5.py 完全相同 |
| `.playwright-cli/class-skylery-gower-dataset-15.py` | code | 代码或分析脚本；默认不作为可删除项；内容与 .playwright-cli/class-skylery-gower-dataset-5.py 完全相同 |
| `.playwright-cli/class-skylery-gower-dataset-16.py` | code | 代码或分析脚本；默认不作为可删除项；内容与 .playwright-cli/class-skylery-gower-dataset-5.py 完全相同 |
| `.playwright-cli/class-skylery-gower-dataset-2.py` | code | 代码或分析脚本；默认不作为可删除项；内容与 .playwright-cli/class-skylery-gower-dataset.py 完全相同 |
| `.playwright-cli/class-skylery-gower-dataset-3.py` | code | 代码或分析脚本；默认不作为可删除项；内容与 .playwright-cli/class-skylery-gower-dataset.py 完全相同 |
| `.playwright-cli/class-skylery-gower-dataset-4.py` | code | 代码或分析脚本；默认不作为可删除项；内容与 .playwright-cli/class-skylery-gower-dataset.py 完全相同 |
| `.playwright-cli/class-skylery-gower-dataset-5.py` | code | 代码或分析脚本；默认不作为可删除项 |
| `.playwright-cli/class-skylery-gower-dataset-6.py` | code | 代码或分析脚本；默认不作为可删除项；内容与 .playwright-cli/class-skylery-gower-dataset-5.py 完全相同 |
| `.playwright-cli/class-skylery-gower-dataset-7.py` | code | 代码或分析脚本；默认不作为可删除项；内容与 .playwright-cli/class-skylery-gower-dataset-5.py 完全相同 |
| `.playwright-cli/class-skylery-gower-dataset-8.py` | code | 代码或分析脚本；默认不作为可删除项；内容与 .playwright-cli/class-skylery-gower-dataset-5.py 完全相同 |
| `.playwright-cli/class-skylery-gower-dataset-9.py` | code | 代码或分析脚本；默认不作为可删除项；内容与 .playwright-cli/class-skylery-gower-dataset-5.py 完全相同 |
| `.playwright-cli/class-skylery-gower-dataset.py` | code | 代码或分析脚本；默认不作为可删除项 |
| `.playwright-cli/console-2026-12-23T10-59-48-773Z.log` | work | 日志、临时输出或过程文件；需确认是否保留 |
| `.playwright-cli/console-2026-12-23T15-32-15-396Z.log` | work | 日志、临时输出或过程文件；需确认是否保留 |
| `.playwright-cli/console-2026-12-23T15-33-20-682Z.log` | work | 日志、临时输出或过程文件；需确认是否保留 |
| `.playwright-cli/console-2026-12-23T16-03-50-542Z.log` | work | 日志、临时输出或过程文件；需确认是否保留 |
| `.playwright-cli/console-2026-12-23T17-20-40-380Z.log` | work | 日志、临时输出或过程文件；需确认是否保留 |
| `.playwright-cli/console-2026-12-23T17-33-31-964Z.log` | work | 日志、临时输出或过程文件；需确认是否保留 |
| `.playwright-cli/mobile-ai-formulas.png` | work | 数据或图像文件；缺少路径语义，需确认它属于输入、中间结果还是最终结果 |
| `.playwright-cli/modern-home.png` | work | 数据或图像文件；缺少路径语义，需确认它属于输入、中间结果还是最终结果 |
| `.playwright-cli/page-2026-12-23T11-29-20-479Z.yml` | docs | 配置文件；视为有效资料 |
| `.playwright-cli/page-2026-12-23T11-32-11-237Z.yml` | docs | 配置文件；视为有效资料；内容与 .playwright-cli/page-2026-12-23T11-29-20-479Z.yml 完全相同 |
| `.playwright-cli/page-2026-12-23T12-11-32-769Z.yml` | docs | 配置文件；视为有效资料 |
| `.playwright-cli/page-2026-12-23T12-18-47-586Z.yml` | docs | 配置文件；视为有效资料 |
| `.playwright-cli/page-2026-12-23T12-24-27-474Z.yml` | docs | 配置文件；视为有效资料；内容与 .playwright-cli/page-2026-12-23T12-18-47-586Z.yml 完全相同 |
| `.playwright-cli/page-2026-12-23T12-26-14-228Z.yml` | docs | 配置文件；视为有效资料；内容与 .playwright-cli/page-2026-12-23T12-18-47-586Z.yml 完全相同 |
| `.playwright-cli/page-2026-12-23T12-28-22-128Z.yml` | docs | 配置文件；视为有效资料；内容与 .playwright-cli/page-2026-12-23T12-18-47-586Z.yml 完全相同 |
| `.playwright-cli/page-2026-12-23T12-48-34-382Z.yml` | docs | 配置文件；视为有效资料；内容与 .playwright-cli/page-2026-12-23T12-18-47-586Z.yml 完全相同 |
| `.playwright-cli/page-2026-12-23T12-49-22-081Z.yml` | docs | 配置文件；视为有效资料；内容与 .playwright-cli/page-2026-12-23T12-18-47-586Z.yml 完全相同 |
| `.playwright-cli/page-2026-12-23T12-51-25-709Z.yml` | docs | 配置文件；视为有效资料；内容与 .playwright-cli/page-2026-12-23T12-18-47-586Z.yml 完全相同 |
| `.playwright-cli/page-2026-12-23T12-53-02-749Z.yml` | docs | 配置文件；视为有效资料；内容与 .playwright-cli/page-2026-12-23T12-18-47-586Z.yml 完全相同 |
| `.playwright-cli/page-2026-12-23T13-02-51-173Z.yml` | docs | 配置文件；视为有效资料；内容与 .playwright-cli/page-2026-12-23T11-29-20-479Z.yml 完全相同 |
| `.playwright-cli/page-2026-12-23T13-05-45-645Z.yml` | docs | 配置文件；视为有效资料；内容与 .playwright-cli/page-2026-12-23T11-29-20-479Z.yml 完全相同 |
| `.playwright-cli/page-2026-12-23T15-32-15-565Z.yml` | docs | 配置文件；视为有效资料；内容与 .playwright-cli/page-2026-12-23T12-11-32-769Z.yml 完全相同 |
| `.playwright-cli/page-2026-12-23T15-33-20-912Z.yml` | docs | 配置文件；视为有效资料；内容与 .playwright-cli/page-2026-12-23T12-11-32-769Z.yml 完全相同 |
| `.playwright-cli/page-2026-12-23T15-45-58-565Z.yml` | docs | 配置文件；视为有效资料；内容与 .playwright-cli/page-2026-12-23T12-11-32-769Z.yml 完全相同 |
| `.playwright-cli/page-2026-12-23T16-03-53-080Z.yml` | docs | 配置文件；视为有效资料 |
| `.playwright-cli/page-2026-12-23T16-05-29-818Z.yml` | docs | 配置文件；视为有效资料；内容与 .playwright-cli/page-2026-12-23T16-03-53-080Z.yml 完全相同 |
| `.playwright-cli/page-2026-12-23T17-13-40-977Z.yml` | docs | 配置文件；视为有效资料 |
| `.playwright-cli/page-2026-12-23T17-18-08-979Z.yml` | docs | 配置文件；视为有效资料；内容与 .playwright-cli/page-2026-12-23T17-13-40-977Z.yml 完全相同 |
| `.playwright-cli/page-2026-12-23T17-19-25-793Z.yml` | docs | 配置文件；视为有效资料；内容与 .playwright-cli/page-2026-12-23T17-13-40-977Z.yml 完全相同 |
| `.playwright-cli/page-2026-12-23T17-20-42-295Z.yml` | docs | 配置文件；视为有效资料；内容与 .playwright-cli/page-2026-12-23T17-13-40-977Z.yml 完全相同 |
| `.playwright-cli/page-2026-12-23T17-23-24-074Z.yml` | docs | 配置文件；视为有效资料；内容与 .playwright-cli/page-2026-12-23T17-13-40-977Z.yml 完全相同 |
| `.playwright-cli/page-2026-12-23T17-25-05-631Z.yml` | docs | 配置文件；视为有效资料；内容与 .playwright-cli/page-2026-12-23T17-13-40-977Z.yml 完全相同 |
| `.playwright-cli/page-2026-12-23T17-25-54-214Z.yml` | docs | 配置文件；视为有效资料；内容与 .playwright-cli/page-2026-12-23T17-13-40-977Z.yml 完全相同 |
| `.playwright-cli/page-2026-12-23T17-28-06-627Z.yml` | docs | 配置文件；视为有效资料；内容与 .playwright-cli/page-2026-12-23T17-13-40-977Z.yml 完全相同 |
| `.playwright-cli/page-2026-12-23T17-28-48-490Z.yml` | docs | 配置文件；视为有效资料；内容与 .playwright-cli/page-2026-12-23T17-13-40-977Z.yml 完全相同 |
| `.playwright-cli/page-2026-12-23T17-33-33-927Z.yml` | docs | 配置文件；视为有效资料；内容与 .playwright-cli/page-2026-12-23T17-13-40-977Z.yml 完全相同 |
| `.playwright-cli/page-2026-12-23T17-36-50-994Z.png` | work | 数据或图像文件；缺少路径语义，需确认它属于输入、中间结果还是最终结果 |
| `.playwright-cli/page-2026-12-23T17-37-34-369Z.png` | work | 数据或图像文件；缺少路径语义，需确认它属于输入、中间结果还是最终结果 |
| `.playwright-cli/page-2026-12-23T17-38-07-121Z.png` | work | 数据或图像文件；缺少路径语义，需确认它属于输入、中间结果还是最终结果；内容与 .playwright-cli/page-2026-12-23T17-37-34-369Z.png 完全相同 |
| `.playwright-cli/page-2026-12-23T17-39-42-770Z.png` | work | 数据或图像文件；缺少路径语义，需确认它属于输入、中间结果还是最终结果 |
| `.playwright-cli/page-2026-12-23T17-40-13-512Z.png` | work | 数据或图像文件；缺少路径语义，需确认它属于输入、中间结果还是最终结果 |
| `.playwright-cli/page-2026-12-23T17-41-17-502Z.png` | work | 数据或图像文件；缺少路径语义，需确认它属于输入、中间结果还是最终结果 |
| `.playwright-cli/购买电脑决策表-1.csv` | work | 数据或图像文件；缺少路径语义，需确认它属于输入、中间结果还是最终结果；内容与 .playwright-cli/购买电脑决策表.csv 完全相同 |
| `.playwright-cli/购买电脑决策表-10.csv` | work | 数据或图像文件；缺少路径语义，需确认它属于输入、中间结果还是最终结果；内容与 .playwright-cli/购买电脑决策表.csv 完全相同 |
| `.playwright-cli/购买电脑决策表-11.csv` | work | 数据或图像文件；缺少路径语义，需确认它属于输入、中间结果还是最终结果；内容与 .playwright-cli/购买电脑决策表.csv 完全相同 |
| `.playwright-cli/购买电脑决策表-12.csv` | work | 数据或图像文件；缺少路径语义，需确认它属于输入、中间结果还是最终结果；内容与 .playwright-cli/购买电脑决策表.csv 完全相同 |
| `.playwright-cli/购买电脑决策表-13.csv` | work | 数据或图像文件；缺少路径语义，需确认它属于输入、中间结果还是最终结果；内容与 .playwright-cli/购买电脑决策表.csv 完全相同 |
| `.playwright-cli/购买电脑决策表-14.csv` | work | 数据或图像文件；缺少路径语义，需确认它属于输入、中间结果还是最终结果；内容与 .playwright-cli/购买电脑决策表.csv 完全相同 |
| `.playwright-cli/购买电脑决策表-15.csv` | work | 数据或图像文件；缺少路径语义，需确认它属于输入、中间结果还是最终结果；内容与 .playwright-cli/购买电脑决策表.csv 完全相同 |
| `.playwright-cli/购买电脑决策表-16.csv` | work | 数据或图像文件；缺少路径语义，需确认它属于输入、中间结果还是最终结果；内容与 .playwright-cli/购买电脑决策表.csv 完全相同 |
| `.playwright-cli/购买电脑决策表-2.csv` | work | 数据或图像文件；缺少路径语义，需确认它属于输入、中间结果还是最终结果；内容与 .playwright-cli/购买电脑决策表.csv 完全相同 |
| `.playwright-cli/购买电脑决策表-3.csv` | work | 数据或图像文件；缺少路径语义，需确认它属于输入、中间结果还是最终结果；内容与 .playwright-cli/购买电脑决策表.csv 完全相同 |
| `.playwright-cli/购买电脑决策表-4.csv` | work | 数据或图像文件；缺少路径语义，需确认它属于输入、中间结果还是最终结果；内容与 .playwright-cli/购买电脑决策表.csv 完全相同 |
| `.playwright-cli/购买电脑决策表-5.csv` | work | 数据或图像文件；缺少路径语义，需确认它属于输入、中间结果还是最终结果；内容与 .playwright-cli/购买电脑决策表.csv 完全相同 |
| `.playwright-cli/购买电脑决策表-6.csv` | work | 数据或图像文件；缺少路径语义，需确认它属于输入、中间结果还是最终结果；内容与 .playwright-cli/购买电脑决策表.csv 完全相同 |
| `.playwright-cli/购买电脑决策表-7.csv` | work | 数据或图像文件；缺少路径语义，需确认它属于输入、中间结果还是最终结果；内容与 .playwright-cli/购买电脑决策表.csv 完全相同 |
| `.playwright-cli/购买电脑决策表-8.csv` | work | 数据或图像文件；缺少路径语义，需确认它属于输入、中间结果还是最终结果；内容与 .playwright-cli/购买电脑决策表.csv 完全相同 |
| `.playwright-cli/购买电脑决策表-9.csv` | work | 数据或图像文件；缺少路径语义，需确认它属于输入、中间结果还是最终结果；内容与 .playwright-cli/购买电脑决策表.csv 完全相同 |
| `.playwright-cli/购买电脑决策表.csv` | work | 数据或图像文件；缺少路径语义，需确认它属于输入、中间结果还是最终结果 |
| `__pycache__` | delete_candidate | 依赖、缓存或运行目录；本工具不递归扫描，也不自动清理目录 |
| `gower-desktop.png` | work | 数据或图像文件；缺少路径语义，需确认它属于输入、中间结果还是最终结果 |
| `home-desktop-v2.png` | work | 数据或图像文件；缺少路径语义，需确认它属于输入、中间结果还是最终结果 |
| `home-desktop.png` | work | 数据或图像文件；缺少路径语义，需确认它属于输入、中间结果还是最终结果 |
| `mobile-ai-formulas.png` | work | 数据或图像文件；缺少路径语义，需确认它属于输入、中间结果还是最终结果 |
| `mobile-cluster.png` | work | 数据或图像文件；缺少路径语义，需确认它属于输入、中间结果还是最终结果 |
| `mobile-code-export.png` | work | 数据或图像文件；缺少路径语义，需确认它属于输入、中间结果还是最终结果 |
| `mobile-fixed.png` | work | 数据或图像文件；缺少路径语义，需确认它属于输入、中间结果还是最终结果 |
| `node_modules` | delete_candidate | 依赖、缓存或运行目录；本工具不递归扫描，也不自动清理目录 |
| `ops/class-skylery.service` | work | 未识别用途；保留并等待人工确认 |
| `pca-charts.png` | work | 数据或图像文件；缺少路径语义，需确认它属于输入、中间结果还是最终结果 |
| `public/assets/favicon.svg` | work | 数据或图像文件；缺少路径语义，需确认它属于输入、中间结果还是最终结果 |
| `public/assets/vendor/echarts.LICENSE` | work | 未识别用途；保留并等待人工确认 |
| `public/assets/vendor/katex/fonts/KaTeX_AMS-Regular.ttf` | work | 未识别用途；保留并等待人工确认 |
| `public/assets/vendor/katex/fonts/KaTeX_AMS-Regular.woff` | work | 未识别用途；保留并等待人工确认 |
| `public/assets/vendor/katex/fonts/KaTeX_AMS-Regular.woff2` | work | 未识别用途；保留并等待人工确认 |
| `public/assets/vendor/katex/fonts/KaTeX_Caligraphic-Bold.ttf` | work | 未识别用途；保留并等待人工确认 |
| `public/assets/vendor/katex/fonts/KaTeX_Caligraphic-Bold.woff` | work | 未识别用途；保留并等待人工确认 |

仅显示前 100 个；完整清单见 `inventory/latest.json`。

## 6. 复现记录

- 环境：Windows-11-10.0.26300-SP0 / Python 3.12.10
- Git 状态：`main` @ `cc35cb792531`，有未提交修改，变更 7 项
- 扫描摘要：`bb55d76edd1fffd0`
- 最新快照：`inventory/latest.json`
- 会话记录：`session-log.md`
- 机器日志：`run-log.jsonl`
- 复现顺序：核对输入哈希，切换到记录中的 Git 提交，执行 `node --test tests/*.test.mjs`、`python -m unittest discover -s tests -p "test_server.py"`、`tests/ui-smoke.js`、`tests/library-ai-smoke.js`、`tests/code-export-smoke.js` 和 `tests/voice-input-smoke.js`，最后对照线上版本 `20261224T021111` 与验收证据。

## 7. 收尾检查

- [ ] 权威输入、结果和有效代码均保留
- [ ] 结果可由记录中的命令重新生成，或有完整原始证据
- [ ] 无令牌、密钥、个人信息或受限原始数据进入 Git
- [ ] 最终交付物路径与验收证据已写清
- [ ] 隔离清单已复核；恢复方式已告知
- [ ] 重要经验已回流到私人知识库
