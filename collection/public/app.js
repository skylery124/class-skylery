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
  $("hint").textContent = file ? sizeLabel(file.size) + " · 点击重新选择" : "单个文件不超过 100 MB，多文件请打包为 ZIP 或 RAR，支持 DOCX";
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
  const data = {group:$("group").value, members:readMembers(), name:file.name, note:$("note").value.trim()};
  if (!/^[0-9]{1,3}$/.test(data.group) || Number(data.group)>100) {
    $("group").setCustomValidity("请输入 0 至 100 的整数");
    return $("group").reportValidity();
  }
  if (!data.members) return;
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
    form.querySelector(".primary").textContent = progress.value === 100 ? "正在保存…" : "上传中 " + progress.value + "%";
  };
  req.onloadend = () => {
    busy = false;
    for (const field of [...form.elements, $("admin")]) field.disabled = false;
    progress.hidden = true;
    form.querySelector(".primary").textContent = "提交代码　↑";
    if (req.status === 201 && req.response?.receipt) {
      $("receipt").textContent = "第 " + Number(data.group) + " 组 · " + file.name + " · 回执号 " + req.response.receipt;
      form.reset();readMembers=rosterEditor($("members"));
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
const selected = new Set();
let visible = [], operation = null, running = false, stop = false, epoch = 0;
const review = $("review"), body = $("reviewBody");
const score = r => r.manual ?? r.ai?.score;
const stamp = n => new Date(n).toLocaleString("zh-CN",{timeZone:"Asia/Shanghai"});
const title = r => "第 " + r.group + " 组 · " + r.name;
function action(label,fn) {
  const b = text("button",label);
  b.type = "button";
  b.onclick = fn;
  b.disabled = running;
  return b;
}
async function api(path,data) {
  const res = await fetch("/api/"+path,{method:"POST",headers,body:JSON.stringify(data)});
  if (res.status===401) {leave(); throw Error("会话已过期，请重新登录");}
  const value = await res.json().catch(()=>({}));
  if (!res.ok) throw Error(value.error || "请求失败，请刷新后核对");
  return value;
}
function replaceRecord(r) {
  entries = entries.map(old=>old.id===r.id?r:old);
}
function people(r) {
  if (Array.isArray(r.members)) return r.members;
  return r.members.split(/[、,，;；\n]+/).map(name=>name.trim()).filter(Boolean).map(name=>({name,number:""}));
}
function rosterEditor(host, initial=[{}]) {
  const list=document.createElement("div");
  function add(person={}) {
    const row=document.createElement("div");
    row.className="member-row";
    for(const [key,label] of [["name","姓名"],["number","学号"]]){
      const wrap=text("label",label+" *"),input=document.createElement("input");
      input.placeholder=key==="name"?"成员姓名":"10 位数字";
      input.required=true;
      input.autocomplete="off";
      input.value=person[key]||"";
      input.className=key;
      if(key==="number"){
        input.inputMode="numeric";input.pattern="[0-9]{10}";input.title="请输入完整的 10 位数字学号";
      }else input.maxLength=80;
      wrap.append(input);row.append(wrap);
    }
    const remove=action("移除",()=>{row.remove();sync();});
    remove.disabled=false;row.append(remove);list.append(row);sync();
  }
  function sync(){
    for(const button of list.querySelectorAll("button"))button.hidden=list.children.length===1;
    for(const input of list.querySelectorAll("input"))input.setCustomValidity("");
  }
  list.oninput=sync;
  const plus=action("＋ 添加成员",()=>{add();list.lastElementChild.querySelector("input").focus();});
  plus.disabled=false;
  host.replaceChildren(list,plus);
  initial.forEach(add);
  return ()=>{
    const seen=new Set(), result=[];
    for(const row of list.children){
      const name=row.querySelector(".name"),num=row.querySelector(".number");
      if(!name.value.trim())name.setCustomValidity("请填写姓名");
      if(seen.has(num.value))num.setCustomValidity("同组成员学号不能重复");
      if(!name.reportValidity()||!num.reportValidity())return null;
      seen.add(num.value);result.push({name:name.value.trim(),number:num.value});
    }
    return result;
  };
}
let readMembers=rosterEditor($("members"));
function amend(r){
  const editor=document.createElement("div");
  const read=rosterEditor(editor,people(r));
  modal("编辑本次提交的成员","保存成员",async()=>{
    const members=read();
    if(!members)throw Error("请检查成员信息");
    replaceRecord(await api("edit",{id:r.id,members}));draw();
  });
  body.append(text("p",title(r)),editor);
}
function groupChange(r){
  const restore=!!r.deleted;
  const ids=entries.filter(x=>restore?x.deleted===r.deleted:!x.deleted&&x.group===r.group).map(x=>x.id);
  const verb=restore?"恢复":"删除";
  modal(verb+"第 "+r.group+" 组","确认"+verb,async()=>{
    await api("group",{id:r.id,group:r.group,action:restore?"restore":"delete",confirmed:true,ids});
    selected.clear();await refresh();
    $("job").textContent="已"+verb+"第 "+r.group+" 组的 "+ids.length+" 份提交。";
  });
  body.append(text("p",restore?"恢复这批 "+ids.length+" 份提交，保留之前的归档状态。":"将本组全部 "+ids.length+" 份提交（包括历史和已归档版本）、成员信息和评分移入回收站。可在回收站整批恢复。"));
}

function summary() {
  const trashMode=$("scope").value==="trash";
  document.querySelector(".batch").hidden=trashMode;
  $("summary").textContent = "显示 " + visible.length + " 份 · 已选 " + selected.size + " 份";
  $("selectAll").textContent = visible.length && selected.size===visible.length ? "取消全选" : "全选当前";
  $("gradeMany").disabled = running || !selected.size || $("scope").value==="archived";
  $("archiveMany").disabled = running || !selected.size;
  $("archiveMany").textContent = $("scope").value==="archived" ? "批量恢复" : "批量归档";
  $("export").textContent = selected.size ? "导出所选 CSV" : "导出当前 CSV";
}
function detail(a) {
  const box = document.createElement("details");
  box.append(text("summary","AI 建议 "+a.score+" 分 · "+stamp(a.time)),
    text("p",["正确性","完成度","可读性","健壮性"].map((k,i)=>k+" "+a.points[i]+"/"+[40,25,20,15][i]).join("　")),
    text("p",a.feedback),text("p","模型 "+a.model+" · 教师要求 "+(a.rubric || "通用标准")));
  return box;
}
function draw() {
  const q = $("filter").value.trim().toLowerCase(), scope=$("scope").value;
  const kept=entries.filter(r=>!r.deleted),active=kept.filter(r=>!r.archived);
  const latest=new Map();
  for (const r of active) if (!latest.has(r.group)) latest.set(r.group,r);
  const current=[...latest.values()];
  $("metrics").replaceChildren(...[["已交小组",current.length],["最新待 AI 评分",current.filter(r=>!r.ai).length],
    ["最新已定分",current.filter(r=>r.manual!=null).length],["已归档文件",kept.length-active.length]].map(([label,n])=>{
      const el=text("div",label); el.append(text("b",n)); return el;
    }));
  visible=(scope==="latest"?current:scope==="all"?active:scope==="trash"?entries.filter(r=>r.deleted):kept.filter(r=>r.archived)).filter(r=>{
    const match=!q || (/^\d+$/.test(q) ? r.group===Number(q)||people(r).some(m=>m.number===q):[...people(r).map(m=>m.name),r.name,r.note,r.id].some(v=>v.toLowerCase().includes(q)));
    return match && ({"":true,todo:!r.ai,ai:!!r.ai,manual:r.manual!=null,star:r.star})[$("state").value];
  });
  if ($("sort").value==="group") visible.sort((a,b)=>a.group-b.group);
  if ($("sort").value==="score") visible.sort((a,b)=>(score(b)??-1)-(score(a)??-1));
  for (const id of selected) if (!visible.some(r=>r.id===id)) selected.delete(id);
  summary();
  $("records").replaceChildren(...visible.map(r=>{
    const card=document.createElement("article"), head=document.createElement("div"), buttons=document.createElement("div");
    const check=document.createElement("input");
    check.type="checkbox";check.checked=selected.has(r.id);check.disabled=running;
    check.setAttribute("aria-label","选择"+title(r));
    check.onchange=()=>{if(check.checked)selected.add(r.id);else selected.delete(r.id);summary();};
    const groupEight=Number(r.group)===8;
    const badge=text("span",r.manual!=null?(groupEight?"成绩 "+r.manual+" 分":"教师定分 "+r.manual):r.ai?"AI 建议 "+r.ai.score:"待评分");
    badge.className="score"+(score(r)==null?" pending":"");
    head.append(check,text("b",(r.star?"★ ":"")+"第 "+r.group+" 组"),text("p",stamp(r.time)+" · "+r.id.slice(0,10)),badge);
    const download=text("a","↓ "+r.name+" · "+sizeLabel(r.size));
    download.href="/api/files/"+r.id;download.download=r.name;
    card.append(head);
    if(r.deleted){
      check.remove();badge.remove();
      card.append(text("p",r.name),action("恢复整组",()=>groupChange(r)));
      return card;
    }
    card.append(text("p",people(r).map(m=>m.name+"　"+(m.number||"未录入学号")).join("\n")),download);
    if (r.note) card.append(text("p","提交备注　"+r.note));
    if (r.comment) card.append(text("p","教师评语　"+r.comment));
    if (r.ai) card.append(detail(r.ai));
    if (r.history?.length) {
      const past=document.createElement("details");past.append(text("summary","历史评分（"+r.history.length+"）"));
      for (const a of [...r.history].reverse()) past.append(detail(a));
      card.append(past);
    }
    buttons.className="actions";
    if (!groupEight && !r.archived) buttons.append(action(r.ai?"AI 重评":"AI 评分",()=>grade([r])));
    buttons.append(action("预览评分内容",()=>preview(r)));
    if (!groupEight) buttons.append(action("教师复核",()=>manual(r)));
    buttons.append(
      action(r.star?"取消标星":"标星",()=>edit(r,{star:!r.star})),
      action("查看同组",()=>{ $("scope").value="all";$("filter").value=r.group;$("state").value="";selected.clear();draw();$("filter").focus(); }),
      action(r.archived?"恢复":"归档",()=>archive([r])));
    buttons.append(action("编辑成员",()=>amend(r)),action("删除整组",()=>groupChange(r)));
    card.append(buttons);
    return card;
  }));
  if(!visible.length)$("records").append(text("article","暂无符合条件的提交。"));
}
function modal(label,confirm,fn) {
  $("reviewTitle").textContent=label;
  $("confirmReview").hidden=!confirm;
  $("confirmReview").textContent=confirm;
  $("reviewError").textContent="";
  body.replaceChildren();
  operation=fn;
  review.showModal();
}
$("closeReview").onclick=()=>review.close();
$("reviewForm").onsubmit=async e=>{
  e.preventDefault();
  if (!operation) return;
  $("confirmReview").disabled=true;
  const submitted=operation;
  try {await submitted();if(operation===submitted)review.close();} catch(err){$("reviewError").textContent=err.message;}
  finally {$("confirmReview").disabled=false;}
};
async function preview(r) {
  modal("评分内容预览","",null);
  const target=text("div","读取中…");body.append(target);
  try {const data=await api("preview",{id:r.id});target.replaceChildren(text("p",title(r)),text("pre",data.code));}
  catch(err){target.textContent=err.message;}
}
async function edit(r,patch) {
  try {replaceRecord(await api("edit",{id:r.id,...patch}));draw();}
  catch(err){$("job").textContent=err.message;}
}
function field(label,el) {
  const wrap=text("label",label);wrap.append(el);body.append(wrap);
}
function manual(r) {
  const n=document.createElement("input"),comment=document.createElement("textarea");
  n.type="number";n.min=0;n.max=100;n.value=r.manual??"";
  comment.maxLength=1000;comment.rows=4;comment.value=r.comment||"";
  modal("教师复核","保存复核",async()=>{
    replaceRecord(await api("edit",{id:r.id,manual:n.value===""?null:Number(n.value),comment:comment.value}));draw();
  });
  body.append(text("p",title(r)));
  if(r.ai)body.append(detail(r.ai));
  field("教师定分（0–100，留空撤销定分）",n);field("教师评语 · 仅后台可见",comment);
}
function archive(rows) {
  const label=rows[0].archived?"恢复":"归档";
  modal(label+" "+rows.length+" 份文件","确认"+label,()=>batch(rows,false,""));
  body.append(text("p","归档保留原文件和评分。最新版视图会显示各组最近的未归档提交。"),text("p",rows.map(title).join("\n")));
}
let configured=false;
function showKeyStatus(state){
  configured=state.configured;
  $("keyStatus").textContent=configured?"已配置 · 仅手动评分":"未配置 · AI 评分暂停";
}
$("keySettings").onclick=()=>{
  const input=document.createElement("input");
  input.type="password";input.autocomplete="new-password";input.maxLength=203;
  input.placeholder="sk-…";input.required=true;
  modal("DeepSeek 评分密钥","验证并保存",async()=>{
    const pending=api("scoring-key",{action:"save",key:input.value.trim()});
    input.value="";
    showKeyStatus(await pending);
  });
  field(configured?"替换密钥":"添加密钥",input);
  body.append(text("p","验证只查询模型列表，不发送作业。保存后单独和批量评分都使用新密钥，验证失败保留当前设置。"));
  if(configured) body.append(action("停用评分密钥",()=>{
    modal("停用评分密钥","确认停用",async()=>{
      showKeyStatus(await api("scoring-key",{action:"disable"}));
    });
    body.append(text("p","停用后暂停 AI 评分，保留已有成绩。"));
  }));
};
review.addEventListener("close",()=>{
  if(!review.open) body.querySelectorAll('input[type=password]').forEach(el=>el.value="");
});
function grade(rows) {
  if(!configured) return $("keySettings").click();
  const rubric=document.createElement("textarea");rubric.rows=4;rubric.maxLength=2000;
  rubric.placeholder="例如：要求手写算法，说明边界条件，禁止直接调用封装函数。";
  if(rows.length===1)rubric.value=rows[0].ai?.rubric||"";
  modal("AI 评分 · "+rows.length+" 份","确认发送并评分",()=>batch(rows,true,rubric.value.trim()));
  body.append(text("p","正确性 40 · 完成度 25 · 可读性 20 · 健壮性 15"),
    text("p","确认后逐份将提取的源码和教师要求发送至 DeepSeek，可能产生费用。请先预览并确认代码中没有敏感信息。不会执行代码，AI 建议需人工复核。"),
    text("p","支持源码、Notebook、DOCX 正文和 ZIP / RAR 内的上述文件，不识别截图，最多 4 万字符，跳过第三方依赖与不可读文件，超长时按文件节选并标记部分审阅。关闭页面会中止后续任务。"));
  field("题目与教师要求（选填）",rubric);
  body.append(text("p",rows.map(r=>title(r)+(r.ai?" · 重评，保留旧分":"")).join("\n")));
}
async function batch(rows,isAI,rubric) {
  review.close();running=true;stop=false;
  const version=epoch, errors=[], results=[];
  let done=0;
  $("stop").hidden=false;
  draw();
  for(const r of rows) {
    if(stop || epoch!==version)break;
    $("job").textContent=(isAI?"评分":"更新")+"中 "+(done+errors.length+1)+"/"+rows.length+" · "+title(r);
    if(isAI && !results.length && !errors.length) $("job").scrollIntoView({block:"center"});
    try {
      const value=await api(isAI?"grade":"edit",isAI?{id:r.id,confirmed:true,previous:r.ai?.time??null,rubric}:{id:r.id,archived:!r.archived});
      if(epoch!==version)return;
      if(isAI) results.push(value);
      replaceRecord(value);selected.delete(r.id);done++;
    } catch(err){errors.push(title(r)+" · "+err.message);}
  }
  if(epoch!==version)return;
  $("job").textContent=["成功 "+done+" 份，失败 "+errors.length+" 份，未处理 "+(rows.length-done-errors.length)+" 份",...errors].join("\n");
  running=false;$("stop").hidden=true;draw();
  if(isAI && !review.open){
    modal("AI 评分结果","",null);
    body.append(text("p",$("job").textContent));
    for(const row of results){
      const report=detail(row.ai);
      report.open=true;
      body.append(text("h3",title(row)),report);
    }
    review.scrollTop=0;
  }
}
$("stop").onclick=()=>{stop=true;$("job").textContent="等待当前请求完成，之后停止。";};
for(const id of ["scope","sort","state","filter"]) $(id).oninput=()=>{selected.clear();draw();};
$("selectAll").onclick=()=>{if(selected.size===visible.length)selected.clear();else visible.forEach(r=>selected.add(r.id));draw();};
const chosen=()=>visible.filter(r=>selected.has(r.id));
$("gradeMany").onclick=()=>grade(chosen());
$("archiveMany").onclick=()=>archive(chosen());
$("export").onclick=()=>{
  const rows=selected.size?chosen():visible;
  const data=[["组号","姓名","学号","小组成绩","成绩来源","文件","提交时间","回执","备注","AI 建议","教师定分","教师评语","AI 评语","状态"],
    ...rows.flatMap(r=>people(r).map(m=>[r.group,m.name,m.number,score(r),r.manual!=null?"教师定分":r.ai?"AI 建议":"未评分",r.name,stamp(r.time),r.id.slice(0,10),r.note,r.ai?.score,r.manual,r.comment,r.ai?.feedback,r.archived?"已归档":"有效"]))];
  downloadCsv(data,"小组提交与评分.csv");
};
function downloadCsv(data,filename){
  const csv=data.map(row=>row.map(v=>{
    const s=String(v??"").replace(/^\s*[=+@-]/,m=>"'"+m);
    return '"'+s.replaceAll('"','""')+'"';
  }).join(",")).join("\r\n");
  const a=document.createElement("a");a.href=URL.createObjectURL(new Blob(["\uFEFF",csv],{type:"text/csv"}));
  a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
};

function leave() {
  configured=false;$("keyStatus").textContent="";
  epoch++; running=false;stop=true;selected.clear();review.close();body.replaceChildren();operation=null;
  $("job").textContent="";$("stop").hidden=true;$("metrics").replaceChildren();$("summary").textContent="";
  $("scope").value="latest";$("state").value="";$("sort").value="time";
  entries = [];
  $("records").replaceChildren();
  $("filter").value = "";
  $("scores").replaceChildren();
  $("panel").hidden = true;
  $("student").hidden = false;
  $("admin").textContent = "管理后台 ↗";
}
function renderScores(host,rows,allowExport){
    const exportScores=action("导出成绩表 CSV",()=>{
      const data=[["组号","姓名","学号","小组成绩","评语"],
        ...rows.scores.flatMap(r=>people(r).map(m=>[
          r.group,m.name,m.number,r.score??"待评分",r.comment||"暂无评语"
        ]))];
      downloadCsv(data,"小组成员成绩表.csv");
    });
    exportScores.className="primary";
    host.replaceChildren(...(allowExport?[exportScores]:[]),...rows.scores.map(r=>{
      const card=document.createElement("article");
      const header=document.createElement("div");
      header.className="bar";
      header.append(text("h3","第 "+r.group+" 组"),text("strong",r.score==null?"待评分":r.score+" 分"));
      card.append(header);
      for(const m of people(r)){
        const member=document.createElement("div");
        member.className="score-member";
        member.append(text("span",m.name),text("span",m.number||"未登记学号"));
        card.append(member);
      }
      card.append(text("p",r.comment||"暂无评语"));
      return card;
    }));
    if(!rows.scores.length) host.textContent="暂无成绩";
}
async function refresh() {
  const response = await fetch("/api/records");
  if (!response.ok) throw Error();
  const rows = await response.json();
  if ($("panel").hidden && !dialog.open) return;
  const viewer=Array.isArray(rows.scores);
  entries = viewer ? [] : rows;
  $("controls").hidden=viewer;
  $("scores").hidden=!viewer;
  $("panel").querySelector("h1").textContent=viewer?"小组成绩":"小组作业管理";
  $("panel").querySelector("small").textContent=viewer?"COURSE  /  SCORES":"COURSE  /  REVIEW";
  dialog.close();
  $("panel").hidden = false;
  $("student").hidden = true;
  $("showcase").hidden=true;
  $("admin").textContent = "返回提交页";
  if(viewer){
    $("records").replaceChildren();
    renderScores($("scores"),rows,true);
  } else {
    draw();
    showPublication(await api("public-display",{action:"status"}));
    showKeyStatus(await api("scoring-key",{action:"status"}));
  }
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

$("refresh").onclick = () => refresh().catch(() => {leave(); $("admin").click();});
$("logout").onclick = async () => {
  leave();
  loadPublic();
  try {if (!(await fetch("/api/logout",{method:"POST",headers})).ok) throw Error();}
  catch {alert("未能确认会话已注销，请检查网络后关闭浏览器。");}
};
window.addEventListener("pagehide",leave);

let publicMode=false;
function showPublication({enabled}){
  publicMode=enabled;
  $("publish").disabled=false;
  $("publish").textContent=enabled?"关闭公开展示":"公开展示";
  $("publication").textContent=enabled?"已公开 · 暂停提交":"未公开 · 正常接收提交";
}
$("publish").onclick=()=>{
  const enabled=!publicMode;
  modal(enabled?"公开展示成绩":"恢复作业提交",enabled?"确认公开":"关闭展示并恢复提交",async()=>{
    showPublication(await api("public-display",{action:"set",enabled}));
  });
  body.append(text("p",enabled?
    "任何访客都能看到各组最新有效提交的姓名、学号后四位、成绩和评语。请先确认评语不含隐私信息。展示期间暂停上传，公开页不提供导出。":
    "关闭后首页恢复上传表单，访客将无法再查询成绩。"));
};
let publicRequest=0;
async function loadPublic(){
  if(!$("panel").hidden || document.hidden)return;
  const version=++publicRequest;
  let rows;
  try{
    const response=await fetch("/api/public-scores",{cache:"no-store"});
    if(response.ok) rows=await response.json();
  }catch{}
  if(version!==publicRequest || !$("panel").hidden)return;
  const visible=Array.isArray(rows?.scores);
  $("student").hidden=visible;
  $("showcase").hidden=!visible;
  if(visible) renderScores($("publicScores"),rows,false);
  else $("publicScores").replaceChildren();
}
window.addEventListener("pageshow",loadPublic);
document.addEventListener("visibilitychange",loadPublic);
setInterval(loadPublic,15000);
