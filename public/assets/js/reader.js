import { renderResults } from "./reader-results.js";

const root = document.querySelector("#lab-code");
const find = selector => root.querySelector(selector);
const tabs = [...root.querySelectorAll(".reader-tabs button")];
const source = find(".reader-source code");
const status = find("#reader-status");
const lessons = [
  {
    title: "前两条记录有多像？",
    intro: "先看课堂表的前两行。5 项里只有信用评级不同，距离就是 1 ÷ 5 = 0.2，相似度是 1 − 0.2 = 0.8。再看 Fn 怎样比较 UCI 数据中的年龄和类别，遇到缺失值时跳过对应列。",
    core: "def Fn(",
    packages: "numpy pandas",
  },
  {
    title: "怎样把 13 个特征画在一张平面图上？",
    intro: "这段代码调用 scikit-learn 的 PCA。先把每列调到可比较的尺度，再给每条记录算出两个坐标。前两张图用同一批坐标换两种方式着色，第三张图展示保留多少方差。最后会生成一份 CSV。",
    core: "scaler = StandardScaler",
    packages: "numpy pandas matplotlib scikit-learn ucimlrepo",
  },
];
let current = 0;
let request = 0;
let code = "";
export function readerTopic() {
  return tabs[current].textContent;
}

function render(text, core) {
  const fragment = document.createDocumentFragment();
  let doc = false;
  for (const line of text.split("\n")) {
    const span = document.createElement("span");
    const trimmed = line.trimStart();
    if (trimmed.startsWith(core)) span.id = "reader-core";
    if (trimmed.startsWith("# 读懂")) span.className = "reader-note";
    else if (doc || trimmed.startsWith("#") || trimmed.startsWith('"""')) span.className = "reader-comment";
    if ((line.match(/"""/g) || []).length % 2) doc = !doc;
    span.textContent = line;
    fragment.append(span, "\n");
  }
  source.replaceChildren(fragment);
  source.parentElement.scrollTop = 0;
}

async function select(index) {
  const id = ++request;
  current = index;
  const lesson = lessons[index];
  const file = `task${index + 1}.py`;
  tabs.forEach((tab, i) => tab.setAttribute("aria-pressed", String(i === index)));
  find("h2").textContent = lesson.title;
  find(".reader-guide p").textContent = lesson.intro;
  find("details pre").textContent = `python -m pip install ${lesson.packages}\npython ${file}`;
  find("strong").textContent = file + " · 中文注释版";
  const link = find(".reader-bar a");
  renderResults(find("#reader-results"), index);
  link.href = "/examples/" + file;
  link.download = file;
  code = "";
  source.replaceChildren();
  find("#read-copy").disabled = find("#read-core").disabled = true;
  status.textContent = "正在读取代码…";
  try {
    const response = await fetch(link.href);
    if (!response.ok) throw Error();
    const text = await response.text();
    if (request !== id) return;
    code = text;
    render(code, lesson.core);
    find("#read-copy").disabled = find("#read-core").disabled = false;
    status.textContent = "绿色注释解释关键步骤。选中看不懂的语句，可以向 AI 助教提问。";
  } catch {
    if (request === id) status.textContent = "读取失败，请再次点击文件名重试。";
  }
}

tabs.forEach((tab, index) => tab.onclick = () => select(index));
find("#read-results").onclick = () => {
  const results = find("#reader-results");
  results.focus({ preventScroll: true });
  results.scrollIntoView({ block: "start" });
};
find("#read-copy").onclick = async () => {
  try {
    await navigator.clipboard.writeText(code);
    status.textContent = "已复制完整代码和注释。";
  } catch {
    window.getSelection().selectAllChildren(source);
    status.textContent = "已选中代码，请使用系统复制功能。";
  }
};
find("#read-core").onclick = () => {
  const box = source.parentElement;
  box.scrollIntoView({ block: "center" });
  box.scrollTop = find("#reader-core").offsetTop - 20;
};
export function showReader() {
  if (!code) select(current);
}
