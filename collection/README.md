## 当前线上站点 · 小组代码收集

线上入口使用 collection/server.py 和 collection/public。根目录教学站文档保留供回退参考，根目录 ops/deploy.ps1 会重新上线教学站。收集站部署时设置 CLASS_SSH，执行 python collection/deploy.py，首次安装才使用 --init-key 交互录入密钥。仅在服务器已有该域名 Nginx、证书和 systemd 服务配置时使用。

组号为 0 至 100 的整数，成员和一个非空文件必填，备注选填，单文件最多 100 MiB。同组多次提交独立保存。文件与同名 JSON 元数据位于 /var/lib/class-skylery-box，备份时两者一起保留，禁止纳入版本控制。服务仅接受本机反向代理，依赖 Nginx 登录限速和 HTTPS。后台会话一小时后失效。下载的代码需自行检查，避免直接执行未知文件。
## 手动评分与复核

后台按组显示最新未归档版本。批量操作只涉及当前选中记录，归档可恢复。教师定分与 AI 建议分别保存，重新评分保留历史。备份收件目录时请同时保存 .bin、.json 和 .review。CSV 仅导出当前筛选或勾选的记录。

服务读取服务器 ai.env 中的 DEEPSEEK_API_KEY。只有管理员确认的 POST /api/grade 会调用模型。批量请求由当前页面顺序发起，停止后不再发下一份。预览与评分共用提取器，最多 4 万字符，ZIP 限 24 MiB、500 条目，源码总计最多 3 MiB。不会执行代码。过滤常见凭据和长数字不能保证匿名，请先核对预览。模型评分仅供教师复核，尤其需要检查源码中诱导打分的指令。

运行 python collection/test_grading.py 验证离线提取和模拟评分。
