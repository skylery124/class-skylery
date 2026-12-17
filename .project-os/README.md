# `.project-os` 使用说明 — class-skylery

## 目录用途

- `config.json`：项目级分类与安全策略。
- `project-card.md`：目标、输入、交付物、权限和复现基线。
- `session-log.md`：人类可读的全过程记录。
- `decisions.md`：关键决策与影响。
- `inventory/`：只读文件扫描快照和分类摘要。
- `cleanup/`：每次隔离的机器可读清单（建议纳入 Git）。
- `quarantine/`：被移出工作区的文件，已由本目录 `.gitignore` 排除。
- `reports/`：带时间戳的收尾报告。
- `run-log.jsonl`：只追加的机器日志。

## 安全边界

1. 扫描和分类绝不移动文件。
2. `close` 默认只生成评估，不清理。
3. 清理只处理同时满足规则、未被 Git 跟踪、超过冷静期且哈希可验证的候选项。
4. 清理是隔离，不是永久删除；可用 `undo` 恢复。
5. `.project-os` 不得保存令牌、密钥、个人信息或受限原文。
