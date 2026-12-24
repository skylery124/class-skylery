
## 当前线上站点 · 小组代码收集

线上入口使用 collection/server.py 和 collection/public。根目录教学站文档保留供回退参考，根目录 ops/deploy.ps1 会重新上线教学站。收集站部署时设置 CLASS_SSH，执行 python collection/deploy.py，首次安装才使用 --init-key 交互录入密钥。仅在服务器已有该域名 Nginx、证书和 systemd 服务配置时使用。

组号为 0 至 100 的整数，成员和一个非空文件必填，备注选填，单文件最多 100 MiB。同组多次提交独立保存。文件与同名 JSON 元数据位于 /var/lib/class-skylery-box，备份时两者一起保留，禁止纳入版本控制。服务仅接受本机反向代理，依赖 Nginx 登录限速和 HTTPS。后台会话一小时后失效。下载的代码需自行检查，避免直接执行未知文件。
