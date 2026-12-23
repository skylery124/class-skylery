import { cp, mkdir, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const target = path.join(root, "public", "assets", "vendor");

await mkdir(target, { recursive: true });
await cp(path.join(root, "node_modules", "echarts", "dist", "echarts.min.js"), path.join(target, "echarts.min.js"));
await cp(path.join(root, "node_modules", "echarts", "LICENSE"), path.join(target, "echarts.LICENSE"));
await cp(path.join(root, "node_modules", "xlsx", "dist", "xlsx.full.min.js"), path.join(target, "xlsx.full.min.js"));
await cp(path.join(root, "node_modules", "xlsx", "LICENSE"), path.join(target, "xlsx.LICENSE"));
await mkdir(path.join(target, "katex", "fonts"), { recursive: true });
await cp(path.join(root, "node_modules", "katex", "dist", "katex.mjs"), path.join(target, "katex", "katex.mjs"));
await cp(path.join(root, "node_modules", "katex", "dist", "katex.min.css"), path.join(target, "katex", "katex.min.css"));
await cp(path.join(root, "node_modules", "katex", "dist", "fonts"), path.join(target, "katex", "fonts"), { recursive: true });
await cp(path.join(root, "node_modules", "katex", "LICENSE"), path.join(target, "katex", "LICENSE"));

await stat(path.join(target, "echarts.min.js"));
await stat(path.join(target, "xlsx.full.min.js"));
await stat(path.join(target, "katex", "katex.mjs"));
await stat(path.join(target, "katex", "katex.min.css"));
console.log("Vendored ECharts 5.6.0, SheetJS 0.20.3, and KaTeX 0.19.1.");
