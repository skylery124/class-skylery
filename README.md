# 观测台 · 数据挖掘与分析实验

面向《数据挖掘与分析》五次实验的交互教学站，线上地址为 [class.skylery.cn](https://class.skylery.cn)。

## 已实现

- **Gower 相似性**：混合数值、类别与布尔属性，输出距离矩阵、相似矩阵、最近邻、样本对距离分布及逐字段贡献。
- **PCA 主成分**：Z-score 标准化、Jacobi 特征值分解、方差解释率、得分散点、载荷与相关性图。
- **DTW 序列对齐**：支持宽表与长表、窗口约束、标准化、弯曲路径、累计代价矩阵与多序列距离。
- **ID3 / C4.5 / CART**：统一数据集和深度设置下比较信息增益、增益率、Gini、树结构、特征重要性与留一法评估。
- **K-medoids / 层次聚类 / DBSCAN**：K 值搜索、Ward 等四种连接、k-距离曲线、核心点与噪声识别。
- **自动上传分析**：支持 CSV、TSV、XLSX、XLS；识别字段类型与实验结构，推荐方法并自动生成图表和解释。
- **逐图教学解读**：每张图提供图的作用、阅读方式，以及根据当前结果动态生成的结论。
- **划词 AI 助教**：选中课程解释后可带入选区追问；DeepSeek 密钥仅保存在服务端环境变量。
- **实验代码导出**：按当前实验、字段与参数生成独立 Python 教学脚本，内嵌当前数据副本，并同时导出带 UTF-8 BOM 的 CSV。脚本包含依赖说明、结果输出与 PNG 图表。
- **导出与响应式**：可导出单图 PNG、Markdown 实验报告、Python 脚本与数据 CSV；现代浅色界面覆盖桌面和移动端。

## 本地运行

```powershell
npm install
npm run vendor
npm run serve
```

浏览器打开 `http://127.0.0.1:18765/`。AI 接口需要本地环境变量 `DEEPSEEK_API_KEY`；未设置时页面仍可完成所有本地算法与图表。

## 测试

```powershell
node --test tests/*.test.mjs
python -m unittest discover -s tests -p "test_server.py"
npx playwright cli -s=class-lab run-code --filename=tests/ui-smoke.js
npx playwright cli -s=class-lab run-code --filename=tests/library-ai-smoke.js
npx playwright cli -s=class-lab run-code --filename=tests/code-export-smoke.js
```

浏览器回归默认使用本地 `http://127.0.0.1:18765/`，可通过 `CLASS_LAB_BASE_URL` 指向线上站点；覆盖独立视图导航、十份课程数据、宽表与长表 DTW 自动识别、上传 CSV/TSV/XLSX/XLS、AI 富文本与公式、划词引用、五类实验代码与数据导出、安全转义和 390px 移动端布局。

## 目录

- `public/`：静态前端、本地算法、示例数据与第三方浏览器资源。
- `server.py`：Python 标准库静态服务与 `/api/ai/ask` 代理，兼容 Python 3.6。
- `ops/`：原子发布、Nginx、systemd、证书申请与续期脚本。
- `tests/`：算法单测、服务端测试与浏览器回归脚本。
- `.project-os/`：项目边界、决策与生命周期记录，不进入发布包。

## 部署

服务器布局为 `/opt/class-skylery/current -> releases/<id>`，应用监听 `127.0.0.1:18770`，由 `/www/server/panel/vhost/nginx/50-class-skylery.conf` 提供 HTTPS。

首次部署顺序：

1. 将 DeepSeek 密钥写入服务器 `/etc/class-skylery/ai.env`（权限 `600`，所属 `root:root`）。密钥不得进入仓库、发布包或日志。
2. 运行 `ops/bootstrap-cert.sh`，使用服务器现有的 `acme.sh` 提交 HTTP 文件验证并签发独立证书。
3. 运行 `ops/deploy.ps1` 上传并原子发布当前版本。
4. 用 `/root/.acme.sh/acme.sh --list` 确认 `class.skylery.cn` 的下次续期时间。服务器现有 `acme.sh --cron` 会自动续期，证书安装命令同时配置 Nginx 校验与重载。

后续发布只需运行 `ops/deploy.ps1`。脚本先执行测试，保留上一版 release 与前一份 Nginx 配置；Nginx 校验、应用健康检查或失败回滚都在服务器上完成。

## 数据与隐私

上传文件在浏览器内解析和计算，不写入服务器。AI 请求只包含用户主动输入的提问、主动选中的文字、当前实验名称和简短指标摘要，不包含原始文件或数据行。服务端校验请求大小、来源、频率与超时，不记录请求正文。每 IP 的 AI 限流设为每分钟 120 次并允许 40 次突发，以兼容课堂共享出口 IP 的使用场景。

## 第三方组件

- ECharts 5.6.0（Apache-2.0）
- SheetJS 0.20.3（Apache-2.0）
- KaTeX 0.19.1（MIT）

许可证原文位于 `public/assets/vendor/`。
