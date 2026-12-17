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

await stat(path.join(target, "echarts.min.js"));
await stat(path.join(target, "xlsx.full.min.js"));
console.log("Vendored ECharts 5.6.0 and SheetJS 0.18.5.");
