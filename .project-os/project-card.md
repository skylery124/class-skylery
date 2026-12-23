# 项目卡片 — class-skylery

> 这是人与 Agent 共用的项目入口。开始实质性工作前补全，不要只写“待定”。
> 本文件位于 `.project-os/`，描述的是项目边界与方法，不是结果仓库。

## 基本信息

- 项目名称：class-skylery
- 创建时间：2026-12-17T15:46:03+08:00
- 项目状态：active
- 当前阶段：五类算法教学增强、边界修复与发布
- 隐私级别：公开站点；密钥与服务器配置仅存服务端
- Git 仓库：`https://github.com/skylery124/class-skylery`（私有）

## 1. 目标与成功标准

- 核心问题：把《数据挖掘与分析》五次实验做成可交互教学站，让学习者理解算法的用途与边界，从基础和进阶样例中看到关键图表、表格与数据结论，上传数据后得到合适图表和逐图解释，并能针对页面内容向 AI 追问。
- 期望交付物：部署于 `https://class.skylery.cn` 的响应式网站；五个实验工作区、每类算法两套教学数据、浏览器本地数据分析与图表、随结果变化的解释和表格、报告/代码/数据导出、划词 AI 问答、语音输入、服务端代理与可回滚部署脚本。
- 完成标准：五个实验均有算法定位、适用问题、典型用途和误读提示；每类算法的基础与进阶样例都能进入对应实现并生成预期图表、动态表格及教学结论；CSV/TSV/XLSX 上传可识别字段并生成图表和解释；Markdown 报告包含图表说明与动态表格；AI 划词提问走服务端代理且密钥不进入静态资源；桌面和移动端无严重交互或布局问题；HTTPS 站点在线验证通过。
- 明确不做什么：不在服务端保存用户上传文件；不把课程网站做成账号系统；不让 AI 代替确定性的算法计算；不提交任何 API 密钥。

## 2. 关键输入

| 输入 | 相对路径/来源 | 版本或日期 | 是否可公开 | 备注 |
|---|---|---|---|---|
| 用户提供的实验任务总结 | 附件《数据挖掘与分析_实验课实验内容总结.md》 | 2026-12-17 | 可整理为课程内容 | 五类实验范围与核心交付 |
| DeepSeek API | 用户提供的服务密钥 | 2026-12-17 | 密钥不可公开 | 仅经服务器环境变量读取 |

## 3. 方法与工具

- 主要方法：无框架原生 HTML/CSS/ES Modules；ECharts 本地静态资源；SheetJS 本地解析 XLSX；浏览器内实现 Gower、Jacobi PCA、DTW、ID3/C4.5/CART、K-medoids/层次聚类/DBSCAN；Web Audio API 与 AudioWorklet 采集 16 kHz 单声道 PCM WAV；Python 标准库提供文字问答与 DeepSeek ASR 代理。界面以 `modern.css` 主题层现代化，导出器将当前数据与配置封装为独立 Python 教学脚本。
- 主要代码入口：`public/index.html`、`public/assets/css/modern.css`、`public/assets/js/app.js`、`public/assets/js/teaching.js`、`public/assets/js/report-format.js`、`public/assets/js/code-export.js`、`public/assets/js/algorithms.js`、`public/assets/js/charts.js`、`public/assets/js/samples.js`、`public/assets/js/dtw-config.js`、`server.py`。
- 运行环境：本地 Windows + Node.js 24 + Python 3.12；服务器 Alibaba Cloud Linux 3 + Python 3.6 + Nginx + systemd。
- 依赖与版本锁定方式：前端第三方资源使用固定版本并随站点本地发布；业务代码无构建依赖。

## 4. 输出与验收

| 输出 | 目标路径 | 验收方式 | 负责人 |
|---|---|---|---|
| 静态网站 | `public/` | 本地算法单测、浏览器交互回归、线上冒烟 | Agent |
| AI 代理 | `server.py`、`ops/` | 接口校验、安全头、密钥泄漏扫描、线上请求 | Agent |
| 部署与回滚 | `ops/` | Nginx/systemd 配置校验、原子发布演练、备份恢复 | Agent |
| 教学说明与动态报告 | `public/assets/js/teaching.js`、`public/assets/js/report-format.js`、`public/assets/js/app.js` | 五类算法说明、十套样例、逐图动态解读、动态表格、Markdown 报告内容核验 | Agent |
| 代码与数据导出 | `public/assets/js/code-export.js`、导出弹窗 | 五类脚本生成、Python 语法与示例运行、浏览器下载/复制回归 | Agent |

## 5. 数据、权限与隐私

- 可处理的数据：用户主动选择的 CSV、TSV、XLSX 教学数据，以及主动点击麦克风采集的短语音。数据文件只在浏览器内解析和计算，音频仅用于一次 ASR 转写。
- 禁止外传的数据：原始上传数据集、完整数据行、密钥、服务器凭据。AI 文字请求只发送用户所选文字、提问、实验名和脱敏参数摘要。语音请求只发送用户主动录制的 WAV，服务端在内存中转发，不落盘、不记录请求正文。
- 第三方许可限制：ECharts 与 SheetJS 保留各自许可证与版本说明。
- 敏感信息存放位置（不得写入 Git）：服务器 `/etc/class-skylery/ai.env`，权限 `root:root 600`，由 systemd 在启动服务时读取。

## 6. 复现基线

- 数据版本/校验：实验范围来自用户附件；内置十套基础/进阶教学数据随代码维护，由 `tests/samples.test.mjs` 校验数据结构、算法可运行性、预期结论与合成数据标注。
- 代码版本：Git 仓库 `main` 分支，最新交付以提交记录为准。
- 环境版本：Node.js v24.15.0、Python 3.12.10；服务器服务代码兼容 Python 3.6。
- 关键命令：`node --test tests/*.test.mjs`、`python -m unittest discover -s tests -p "test_server.py"`、`tests/ui-smoke.js`、`tests/library-ai-smoke.js`、`tests/code-export-smoke.js`、`tests/voice-input-smoke.js`、部署脚本 `ops/deploy.ps1`。
- 已知随机性或非确定性：ID3/C4.5 有同等增益时按稳定字段顺序决定；k-means 风格初始化不用于最终算法，K-medoids 使用确定性最远点初始化和 PAM 替换。

## 7. 风险与升级路径

- 主要风险：浏览器大数据量计算耗时；决策树与 DTW 在教学数据规模和实际海量数据之间存在边界；域名证书和 DNS 与现有服务器配置冲突；DeepSeek 额度、限流或不可用。
- 出现什么情况必须停下来询问用户：需要修改或覆盖现有 `skylery.cn` 及其他站点配置；证书申请会中断其他服务；用户要求把密钥写入仓库或浏览器；需要永久删除现有文件。

## 8. 变更记录

| 日期 | 变更 | 影响 |
|---|---|---|
| 2026-12-17 | 完成五类实验、上传解析、图表解释、划词 AI 与服务端代理 | 形成可部署网站 |
| 2026-12-17 | 修复 systemd 单元安装路径并增强部署失败传播、重试与回滚 | 发布可在健康检查失败时明确失败 |
| 2026-12-17 | 签发 `class.skylery.cn` 独立证书并启用到 47.118.55.141 | HTTPS 站点可供公网访问 |
| 2026-12-17 | 修复 DTW 宽表示例与长表上传的结构识别、字段映射和排序 | 默认结果使用正确的 6 点双城序列 |
| 2026-12-17 | 保留示例预设实验并校验五个示例的推荐条 | 推荐方法与实际打开的课程实验一致 |
| 2026-12-17 | 将课堂 NAT 场景的 AI 限流调整为每 IP 每分钟 120 次、突发 40 次 | 避免小规模实验课共享出口时过早触发 429 |
| 2026-12-17 | 初始化 Git 仓库并上传至 `skylery124/class-skylery` 私有仓库 | 源码、测试、部署与项目记录形成可追踪版本 |
| 2026-12-23 | 增加现代浅色界面与现代导出弹窗，支持五类实验的 Python 脚本、当前数据 CSV、复制与下载 | 改善课堂展示与实验复现流程，不改变数据本地计算边界 |
| 2026-12-23 | 为 AI 助教接入浏览器录音、DeepSeek ASR 代理、转写确认、独立限流与隐私说明 | 支持语音提问，原始数据集仍不离开浏览器，录音不落盘且密钥仅存服务端 |
| 2026-12-24 | 为五类算法补充定位与边界说明、基础/进阶十套教学数据、逐图动态解读、五类动态表格与完整 Markdown 报告 | 学习者可从算法用途、样例选择、图表作用过渡到数据结论与使用限制 |
| 2026-12-24 | 修复 Gower 无可比字段、PCA 零方差、决策树纯叶与留一评估、聚类单有效簇等退化路径 | 不适用结果保持为空并明确展示，避免将占位值解释为有效结论 |
