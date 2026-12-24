"use strict";
const $ = id => document.getElementById(id);
const form = $("submission"), dialog = document.querySelector("dialog");
const progress = document.querySelector("progress");
const sizeLabel = n => n < 1024 ? n + " B" : n < 1048576 ? Math.ceil(n / 1024) + " KB" : (n / 1048576).toFixed(2) + " MB";
const headers = {"X-Class":"1"};
let entries = [], busy = false;
function pick() {
  const file = $("file").files[0];
  $("filename").textContent = file ? file.name : "点击选择文件，或拖放到这里";
  $("hint").textContent = file ? sizeLabel(file.size) + " · 点击重新选择" : "单个文件不超过 100 MB，多文件请打包为 ZIP";
  const invalid = file && (!file.size || file.size > 100 * 1024 ** 2);
  $("message").textContent = invalid ? "请选择非空且不超过 100 MB 的文件。" : "";
  return file && !invalid;
}
$("file").onchange = pick;
$("drop").ondragover = e => {e.preventDefault(); $("drop").classList.add("over");};
$("drop").ondragleave = () => $("drop").classList.remove("over");
$("drop").ondrop = e => {
  e.preventDefault();
  $("drop").classList.remove("over");
  if (busy) return;
  if (e.dataTransfer.files.length !== 1) {
    $("file").value = "";
    pick();
    $("message").textContent = "一次只可上传一个文件，多份代码请打包。";
    return;
  }
  $("file").files = e.dataTransfer.files;
  pick();
};
$("group").oninput = () => $("group").setCustomValidity("");
form.onsubmit = e => {
  e.preventDefault();
  if (busy || !pick()) return;
  const file = $("file").files[0];
  const data = {group:$("group").value, members:$("members").value.trim(), name:file.name, note:$("note").value.trim()};
  if (!/^[0-9]{1,3}$/.test(data.group) || Number(data.group)>100) {
    $("group").setCustomValidity("请输入 0 至 100 的整数");
    return $("group").reportValidity();
  }
  if (!data.members) {
    $("message").textContent = "请填写小组成员。";
    return $("members").focus();
  }
  const req = new XMLHttpRequest();
  req.open("POST","/api/submit");
  req.setRequestHeader("X-Class","1");
  req.setRequestHeader("X-Submission", btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(data)))));
  req.responseType = "json";
  busy = true;
  for (const field of [...form.elements, $("admin")]) field.disabled = true;
  progress.value = 0;
  progress.hidden = false;
  req.upload.onprogress = e => {
    progress.value = Math.round(e.loaded/file.size*100);
    form.querySelector("button").textContent = progress.value === 100 ? "正在保存…" : "上传中 " + progress.value + "%";
  };
  req.onloadend = () => {
    busy = false;
    for (const field of [...form.elements, $("admin")]) field.disabled = false;
    progress.hidden = true;
    form.querySelector("button").textContent = "提交代码　↑";
    if (req.status === 201 && req.response?.receipt) {
      $("receipt").textContent = "第 " + Number(data.group) + " 组 · " + file.name + " · 回执号 " + req.response.receipt;
      form.reset();
      pick();
      form.hidden = true;
      $("success").hidden = false;
    } else {
      $("message").textContent = ({413:"文件超过 100 MB。",400:"请检查组号、成员和文件名。",429:"提交过于频繁，请稍后再试。",507:"服务器空间不足，请联系管理员。"})[req.status] || "未收到提交回执，请检查网络后重试。";
    }
  };
  req.send(file);
};
$("again").onclick = () => {form.hidden = false; $("success").hidden = true;};
function text(tag, content) {
  const el = document.createElement(tag);
  el.textContent = content;
  return el;
}
function draw() {
  const q = $("filter").value.trim().toLowerCase();
  const rows = entries.filter(item => !q || (/^\d+$/.test(q) ? item.group === Number(q) : [item.members,item.name].some(v=>v.toLowerCase().includes(q))));
  $("summary").textContent = new Set(rows.map(r=>r.group)).size + " 个小组 · " + rows.length + " 次提交，按时间倒序排列";
  $("records").replaceChildren(...rows.map(r => {
    const card = document.createElement("article"), head = document.createElement("div");
    head.append(text("b","第 " + r.group + " 组"), text("p",new Date(r.time).toLocaleString("zh-CN",{timeZone:"Asia/Shanghai"}) + " · " + r.id.slice(0,10)));
    card.append(head,text("p","成员　" + r.members),text("p","备注　" + (r.note || "无")));
    const link = text("a","↓ 下载　" + r.name + " · " + sizeLabel(r.size));
    link.href = "/api/files/" + r.id;
    link.download = r.name;
    card.append(link);
    return card;
  }));
}
function leave() {
  entries = [];
  $("records").replaceChildren();
  $("filter").value = "";
  $("panel").hidden = true;
  $("student").hidden = false;
  $("admin").textContent = "管理后台 ↗";
}
async function refresh() {
  const response = await fetch("/api/records");
  if (!response.ok) throw Error();
  const rows = await response.json();
  if ($("panel").hidden && !dialog.open) return;
  entries = rows;
  dialog.close();
  $("panel").hidden = false;
  $("student").hidden = true;
  $("admin").textContent = "返回提交页";
  draw();
}
$("admin").onclick = () => {
  if (!$("panel").hidden) return $("logout").click();
  $("error").textContent = "";
  dialog.showModal();
};
$("cancel").onclick = () => dialog.close();
dialog.onclose = () => $("login").reset();
$("login").onsubmit = async e => {
  e.preventDefault();
  const btn = $("login").querySelector(".primary");
  btn.disabled = true;
  try {
    const result = await fetch("/api/login",{method:"POST",headers,body:$("key").value});
    if (!result.ok) $("error").textContent = result.status === 429 ? "尝试过于频繁，请稍后再试。" : "密钥有误，请重新输入。";
    else await refresh();
  } catch { $("error").textContent = "无法加载后台，请重试。"; }
  finally {btn.disabled = false;}
};
$("filter").oninput = draw;
$("refresh").onclick = () => refresh().catch(() => {leave(); $("admin").click();});
$("logout").onclick = async () => {
  leave();
  try {if (!(await fetch("/api/logout",{method:"POST",headers})).ok) throw Error();}
  catch {alert("未能确认会话已注销，请检查网络后关闭浏览器。");}
};
window.addEventListener("pagehide",leave);
