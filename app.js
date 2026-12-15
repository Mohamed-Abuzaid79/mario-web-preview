/* Mario AI, in the browser: the same engine, one page, no build step. */
const API = "/api/v1";
function cookieToken() {
  const match = document.cookie.match(/(?:^|;\s*)mario_token=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : "";
}

const store = {
  get token() { return localStorage.getItem("mario.token") || cookieToken() || ""; },
  set token(v) {
    // the phone keeps it once: a cookie survives a changed port, localStorage does not
    try { localStorage.setItem("mario.token", v || ""); } catch (e) { /* private mode */ }
    try {
      document.cookie = "mario_token=" + encodeURIComponent(v || "") +
        "; path=/; max-age=" + (v ? 31536000 : 0) + "; samesite=lax";
    } catch (e) { /* cookies off */ }
  },
};

const url = new URL(location.href);
if (url.searchParams.get("t")) {
  store.token = url.searchParams.get("t");
  url.searchParams.delete("t");
  // keep the hash: it names the tab the link asked for
  history.replaceState({}, "", url.pathname + (url.hash || ""));
}

async function api(path, options = {}) {
  const response = await fetch(API + path, {
    ...options,
    headers: {
      "Authorization": "Bearer " + store.token,
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });
  if (response.status === 401) {
    showUnlock(true);
    throw new Error("unauthorized");
  }
  const text = await response.text();
  let body = null;
  try { body = text ? JSON.parse(text) : null; } catch { body = { raw: text }; }
  if (!response.ok) throw new Error((body && (body.detail || body.error)) || response.statusText);
  return body;
}

const el = (id) => document.getElementById(id);
function showUnlock(on) { el("unlock").hidden = !on; }
function escapeHtml(text) {
  return String(text ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

/* ---- chat ---------------------------------------------------------- */
function addMessage(kind, text) {
  const node = document.createElement("div");
  node.className = "msg " + kind;
  node.textContent = text;
  el("messages").appendChild(node);
  el("messages").scrollTop = el("messages").scrollHeight;
  return node;
}

let conversationId = null;
let lastSent = "";

function convLabel(row) {
  return row.title || row.summary || ("محادثة " + row.id);
}

function setConvLabel(text) {
  const label = el("conv-current-label");
  if (label) label.textContent = text;
}

async function loadConversations() {
  const data = await api("/conversations");
  const rows = data.conversations || [];
  const menu = el("conv-menu");
  if (menu) {
    menu.innerHTML = `<button type="button" class="menu-row" data-conv="">محادثة جديدة</button>` +
      rows.map((row) => `<button type="button" class="menu-row" data-conv="${row.id}">` +
        `${escapeHtml(convLabel(row))}</button>`).join("");
  }
  const current = rows.find((row) => Number(row.id) === Number(conversationId));
  setConvLabel(current ? convLabel(current) : "محادثة جديدة");
  return rows;
}

function closeConvMenu() {
  const menu = el("conv-menu");
  if (menu) menu.hidden = true;
}

async function openConversation(id) {
  conversationId = id ? Number(id) : null;
  closeConvMenu();
  el("messages").innerHTML = "";
  if (!conversationId) { setConvLabel("محادثة جديدة"); return; }
  const data = await api("/conversations/" + conversationId + "/messages");
  (data.messages || []).forEach((row) => {
    const mine = row.role === "user";
    addMessage(mine ? "user" : "bot", row.content || row.text || "");
  });
  const rows = await loadConversations().catch(() => []);
  const current = (rows || []).find((row) => Number(row.id) === Number(conversationId));
  setConvLabel(current ? convLabel(current) : "محادثة " + conversationId);
}

async function send(text) {
  if (!text.trim()) return;
  lastSent = text;
  addMessage("user", text);
  el("input").value = "";
  const waiting = addMessage("bot", "…");
  el("chat-hint").textContent = "بيفكر…";
  try {
    const answer = await api("/chat", { method: "POST",
      body: JSON.stringify({ message: text, conversation_id: conversationId }) });
    if (answer.conversation_id) {
      conversationId = answer.conversation_id;
      loadConversations().catch(() => {});
    }
    waiting.textContent = answer.reply || answer.status || "(مفيش رد)";
    if (answer.status === "awaiting_approval") {
      waiting.className = "msg warn";
      el("chat-hint").textContent = "مستني موافقة منك في تاب الموافقات.";
    } else if (answer.status && answer.status !== "ok") {
      waiting.className = "msg err";
      el("chat-hint").textContent = answer.error || "";
    }
  } catch (error) {
    waiting.className = "msg err";
    waiting.textContent = "مشكلة: " + error.message;
    const again = document.createElement("button");
    again.className = "ghost";
    again.textContent = "إعادة المحاولة";
    again.addEventListener("click", () => { again.remove(); waiting.remove(); send(lastSent); });
    waiting.appendChild(document.createElement("br"));
    waiting.appendChild(again);
  }
  if (!el("chat-hint").textContent.includes("موافقة")) el("chat-hint").textContent = "";
}

el("composer").addEventListener("submit", (event) => {
  event.preventDefault();
  send(el("input").value);
});
el("input").addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); send(el("input").value); }
});
el("conv-current").addEventListener("click", () => {
  const menu = el("conv-menu");
  if (menu) menu.hidden = !menu.hidden;
});
document.addEventListener("click", (event) => {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;
  const picked = target.dataset.conv;
  if (picked !== undefined) {
    openConversation(picked).catch((error) => alert(error.message));
    return;
  }
  if (!target.closest("#conv-picker")) closeConvMenu();
});
el("conv-new").addEventListener("click", () => { openConversation("").catch(() => {}); });
el("conv-del").addEventListener("click", async () => {
  if (!conversationId) { alert("مفيش محادثة مفتوحة."); return; }
  if (!confirm("أحذف المحادثة دي من السجل؟")) return;
  await api("/conversations/" + conversationId, { method: "DELETE" });
  await openConversation("");
  await loadConversations();
});

/* ---- files --------------------------------------------------------- */
async function loadRoots() {
  const data = await api("/files/roots");
  const rows = data.roots || [];
  el("roots-list").innerHTML = rows.map((row) => `
    <li><span class="grow">${escapeHtml(row.path || "")}</span>
    <small>${row.files ?? ""}</small>
    <button class="ghost" data-root-del="${row.id}">إزالة</button></li>`).join("");
  return rows;
}

async function loadFiles(query = "") {
  const kind = (el("file-kind")?.value || "").trim();
  const since = el("file-since")?.value || "";
  const until = el("file-until")?.value || "";
  const params = new URLSearchParams({ limit: "60" });
  if (query) params.set("q", query);
  if (kind) params.set("kind", kind);
  if (since) params.set("since", since);
  if (until) params.set("until", until);
  const data = await api((query || kind || since || until ? "/files/search?" : "/files?") + params);
  const rows = data.results || data.files || [];
  el("file-list").innerHTML = rows.map((row) => `
    <li><span class="grow">${escapeHtml(row.name || row.path)}</span>
    <small>${escapeHtml(row.path || "")}</small>
    <button class="ghost" data-detail="${row.id}">تفاصيل</button>
    <button class="ghost" data-ocr="${row.id}">اقرا النص</button></li>`).join("") ||
    `<li><small>${query || kind || since || until
      ? "مفيش ملف بالوصف ده. جرّب كلمة أقصر أو امسح الفلاتر."
      : "مفيش ملفات مفهرسة لسه. ضيف مجلد تحت واضغط «فحص جديد»."}</small></li>`;
  const status = await api("/files/status");
  el("file-stats").innerHTML = [
    ["ملف مفهرس", status.files ?? status.indexed ?? 0],
    ["مجلدات", (status.roots || []).length],
    ["ناقص", status.missing ?? 0],
  ].map(([label, value]) => `<div class="stat"><b>${value}</b><span>${label}</span></div>`).join("");
  return rows;
}

async function showDuplicates() {
  const data = await api("/files/duplicates");
  const groups = data.groups || [];
  el("file-list").innerHTML = groups.map((group) => `
    <li><span class="grow">${escapeHtml((group.paths || [group.path || ""])[0] || "")}</span>
    <small>${(group.paths || []).length} نسخة · ${group.size ?? ""}</small></li>`).join("") ||
    "<li><small>مفيش ملفات مكررة.</small></li>";
}

async function showDetail(id) {
  const data = await api("/files/" + id);
  const file = data.file || data;
  const rows = [
    ["الاسم", file.name], ["المسار", file.path], ["النوع", file.kind || file.ext],
    ["الحجم", file.size], ["آخر تعديل", file.mtime],
  ].filter(([, value]) => value !== undefined && value !== null);
  nav.push("الملفات / " + (file.name || id), { view: "file", id: id }, "file/" + id);
  const panel = el("file-detail");
  panel.hidden = false;
  panel.innerHTML = rows.map(([label, value]) =>
    `<div class="note"><b>${escapeHtml(label)}:</b> ${escapeHtml(String(value))}</div>`).join("")
    + (data.text ? `<pre class="note">${escapeHtml(String(data.text).slice(0, 4000))}</pre>` : "");
  panel.scrollIntoView({ block: "start", behavior: "smooth" });
}

async function readText(id) {
  const data = await api("/files/" + id + "/ocr-text");
  const text = (data.text || "").trim();
  if (text) { alert(text.slice(0, 4000)); return; }
  await api("/files/ocr/start", { method: "POST", body: JSON.stringify({ doc_ids: [id] }) });
  alert("بدأت قراءة النص. اضغط «اقرا النص» تاني بعد شوية.");
}

el("root-add").addEventListener("click", async () => {
  const path = (el("root-path").value || "").trim();
  if (!path) { alert("اكتب مسار المجلد."); return; }
  try {
    await api("/files/roots", { method: "POST", body: JSON.stringify({ path: path }) });
    el("root-path").value = "";
    await loadRoots();
    await loadFiles(el("file-q").value);
  } catch (error) { alert("مشكلة: " + error.message); }
});
el("file-scan-cancel").addEventListener("click", async () => {
  try { await api("/files/scan/cancel", { method: "POST", body: "{}" }); loadFiles(el("file-q").value); }
  catch (error) { alert("مشكلة: " + error.message); }
});
el("file-dups").addEventListener("click", () => showDuplicates().catch((error) => alert(error.message)));

document.addEventListener("click", async (event) => {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;
  try {
    if (target.dataset.rootDel) {
      if (!confirm("أشيل المجلد ده من الفهرسة؟ الملفات نفسها مش هتتمسح.")) return;
      await api("/files/roots/" + target.dataset.rootDel, { method: "DELETE" });
      await loadRoots();
      await loadFiles(el("file-q").value);
    }
    if (target.dataset.detail) await showDetail(target.dataset.detail);
    if (target.dataset.ocr) await readText(target.dataset.ocr);
  } catch (error) { alert("مشكلة: " + error.message); }
});

/* ---- getting back out -------------------------------------------------
   Every detail view (a person, a group, a file) is a step: the breadcrumb says where you
   are, and both the back button and the browser's own back button take the same step. */
const nav = {
  current: null,
  show(path, state) {
    this.current = state || null;
    const bar = el("crumb");
    const label = el("crumb-path");
    if (bar && label) {
      bar.hidden = false;
      label.textContent = path;
    }
  },
  clear() {
    this.current = null;
    const bar = el("crumb");
    if (bar) bar.hidden = true;
  },
  push(path, state, hash) {
    this.show(path, state);
    try { history.pushState(state, "", "#" + hash); } catch (e) { /* file:// */ }
  },
};

function closeDetail() {
  const person = el("faces-person");
  if (person) person.hidden = true;
  const grid = el("faces-photos");
  if (grid) grid.innerHTML = "";
  const note = el("group-note");
  if (note) note.textContent = "";
  const more = el("group-more");
  if (more) more.hidden = true;
  const detail = el("file-detail");
  if (detail) { detail.hidden = true; detail.innerHTML = ""; }
  view.person = null;
  view.group = null;
  view.groupLabel = "";
  nav.clear();
}

function goHome() {
  closeDetail();
  showTab("chat");
  try { history.pushState({ tab: "chat" }, "", "#chat"); } catch (e) { /* ignore */ }
}

window.addEventListener("popstate", (event) => {
  const state = event.state;
  if (state && state.view === "person") { openPerson(state.name, true).catch(() => closeDetail()); return; }
  if (state && state.view === "group") { openGroup(state.id, state.label, true).catch(() => closeDetail()); return; }
  if (state && state.tab) { closeDetail(); showTab(state.tab); return; }
  closeDetail();
});

/* ---- faces --------------------------------------------------------- */
const PAGE = 60;
let peopleCache = [];
const picked = new Set();
let groupsPicked = new Set();
const view = { person: null, personOffset: 0, group: null, groupOffset: 0, groupLabel: "" };

function thumbUrl(photo) {
  const stamp = photo.stamp || "";
  return API + "/thumbs?path=" + encodeURIComponent(photo.path || "") +
         "&stamp=" + encodeURIComponent(stamp) + "&t=" + encodeURIComponent(store.token);
}

async function loadPeople(query = "") {
  const data = await api("/faces");
  const q = (query || "").trim().toLowerCase();
  peopleCache = (data.people || []).filter((person) =>
    !q || (person.name || "").toLowerCase().includes(q));
  el("people-list").innerHTML = peopleCache.map((person) => `
    <li>
      <span class="grow">${escapeHtml(person.name)}</span>
      <small>${person.photos ?? 0} صورة${person.embedding ? " · متعرَّف عليه" : ""}</small>
      <button data-person="${encodeURIComponent(person.name)}">اعرض الصور</button>
      <button class="ghost" data-rename="${encodeURIComponent(person.name)}">تغيير الاسم</button>
    </li>`).join("") || `<li><small>${q
      ? "مفيش شخص بالاسم ده. جرّب حرف واحد أو امسح البحث."
      : "مفيش أشخاص بالاسم لسه. سمّي مجموعة من تحت وهتظهر هنا."}</small></li>`;
  const names = el("people-names");
  if (names) {
    names.innerHTML = peopleCache.map((person) =>
      `<option value="${escapeHtml(person.name)}"></option>`).join("");
  }
  return data;
}

function cellHtml(photo, kind) {
  const docId = Number(photo.doc_id || 0);
  const badge = kind === "person" ? view.person : view.groupLabel;
  const extra = kind === "group"
    ? `<button class="ghost" data-remove="${docId}" data-group="${view.group}">إزالة من المجموعة</button>`
    : "";
  return `
    <div class="cell" data-doc="${docId}">
      <label class="tick"><input type="checkbox" data-tick="${docId}"${picked.has(docId) ? " checked" : ""}></label>
      <img src="${thumbUrl(photo)}" alt="" loading="lazy" onerror="this.style.display='none'">
      <span class="badge">${escapeHtml(badge || "")}</span>
      <small class="fname">${escapeHtml(photo.name || "")}</small>
      ${extra}
      <button class="danger" data-delete="${encodeURIComponent(photo.path || "")}">حذف من الجهاز</button>
    </div>`;
}

function paint(grid, photos, kind) {
  grid.insertAdjacentHTML("beforeend", photos.map((photo) => cellHtml(photo, kind)).join(""));
}

function updatePickBar() {
  const bar = el("pick-bar");
  if (!bar) return;
  bar.hidden = picked.size === 0;
  el("pick-count").textContent = "مختار " + picked.size + " صورة";
}

async function openPerson(name, fromHistory = false) {
  if (!fromHistory) nav.push("الوجوه / " + name, { view: "person", name: name },
                             "person/" + encodeURIComponent(name));
  view.person = name;
  view.personOffset = 0;
  const data = await api("/faces/" + encodeURIComponent(name) +
                         "/photos?limit=" + PAGE + "&offset=0");
  const photos = data.photos || [];
  el("faces-person").hidden = false;
  el("person-title").textContent = name;
  const grid = el("person-photos");
  grid.innerHTML = "";
  paint(grid, photos, "person");
  view.personOffset = photos.length;
  el("person-more").hidden = photos.length < PAGE;
  el("person-note").textContent = photos.length
    ? "" : "الشخص ده مش عليه صور مسجّلة لسه. سجّل صوره من مجلد الشخص على E:.";
  el("faces-person").scrollIntoView({ block: "start", behavior: "smooth" });
}

async function morePerson() {
  if (!view.person) return;
  const data = await api("/faces/" + encodeURIComponent(view.person) +
                         "/photos?limit=" + PAGE + "&offset=" + view.personOffset);
  const photos = data.photos || [];
  paint(el("person-photos"), photos, "person");
  view.personOffset += photos.length;
  el("person-more").hidden = photos.length < PAGE;
}

async function openGroup(id, label, fromHistory = false) {
  if (!fromHistory) nav.push("الوجوه / " + (label || ("المجموعة " + id)),
                             { view: "group", id: id, label: label || "" },
                             "group/" + id);
  view.group = id;
  view.groupLabel = label || "";
  view.groupOffset = 0;
  const data = await api("/faces/groups/" + id + "?limit=" + PAGE + "&offset=0");
  const photos = data.photos || [];
  if (!view.groupLabel) view.groupLabel = data.group?.label || data.group?.person || "";
  const grid = el("faces-photos");
  grid.innerHTML = "";
  paint(grid, photos, "group");
  view.groupOffset = photos.length;
  el("group-more").hidden = photos.length < PAGE;
  el("group-note").textContent = photos.length
    ? "المجموعة " + id + " · " + (data.group?.photos ?? photos.length) + " صورة"
    : "المجموعة دي فاضية.";
  el("faces-photos").scrollIntoView({ block: "start", behavior: "smooth" });
}

async function moreGroup() {
  if (!view.group) return;
  const data = await api("/faces/groups/" + view.group +
                         "?limit=" + PAGE + "&offset=" + view.groupOffset);
  const photos = data.photos || [];
  paint(el("faces-photos"), photos, "group");
  view.groupOffset += photos.length;
  el("group-more").hidden = photos.length < PAGE;
}

async function renamePerson(name) {
  const value = prompt("الاسم الجديد لـ " + name + "؟", name);
  if (!value || value.trim() === name) return;
  await api("/faces/" + encodeURIComponent(name) + "/rename",
            { method: "POST", body: JSON.stringify({ name: value.trim() }) });
  if (view.person === name) view.person = value.trim();
  await loadFaces();
}

async function assignPicked() {
  const person = (el("pick-person").value || "").trim();
  if (!person) { alert("اكتب اسم الشخص اللي الصور دي بتاعته."); return; }
  const ids = Array.from(picked);
  await api("/faces/assign", { method: "POST",
    body: JSON.stringify({ person: person, doc_ids: ids }) });
  picked.clear();
  updatePickBar();
  el("pick-person").value = "";
  await loadFaces();
  if (view.person === person) await openPerson(person);
}

async function mergePicked() {
  const ids = Array.from(groupsPicked);
  if (ids.length !== 2) { alert("اختار مجموعتين بالظبط."); return; }
  const [keep, other] = ids;
  await api("/faces/groups/" + keep + "/merge", { method: "POST",
    body: JSON.stringify({ other: other }) });
  groupsPicked = new Set();
  el("groups-bar").hidden = true;
  await loadFaces();
}

const groupsAll = { items: [], query: "", shown: 0, filtered: [], loading: false };
const GROUPS_PAGE = 500;
const GROUPS_CHUNK = 60;

async function fetchAllGroups() {
  const all = [];
  const seen = new Set();
  for (let offset = 0; offset < 20000; offset += GROUPS_PAGE) {
    const page = await api("/faces/groups?limit=" + GROUPS_PAGE + "&offset=" + offset + "&light=1");
    const rows = page.groups || [];
    let added = 0;
    rows.forEach((group) => {
      if (seen.has(group.id)) return;
      seen.add(group.id);
      all.push(group);
      added += 1;
    });
    // an older engine ignores offset and hands back the same page: stop instead of looping
    if (rows.length < GROUPS_PAGE || added === 0) break;
  }
  groupsAll.items = all;
}

function groupLabel(group) {
  return group.label || group.person || ("مجموعة " + group.id);
}

function renderGroups(reset = false) {
  const q = (groupsAll.query || "").trim().toLowerCase();
  if (reset) {
    groupsAll.filtered = groupsAll.items.filter((group) =>
      !q || groupLabel(group).toLowerCase().includes(q) || String(group.id) === q);
    groupsAll.shown = 0;
    el("faces-list").innerHTML = "";
    const note = el("groups-count-note");
    if (note) {
      note.textContent = q
        ? groupsAll.filtered.length + " مجموعة بالفلتر من " + groupsAll.items.length
        : groupsAll.items.length + " مجموعة";
    }
  }
  const slice = groupsAll.filtered.slice(groupsAll.shown, groupsAll.shown + GROUPS_CHUNK);
  el("faces-list").insertAdjacentHTML("beforeend", slice.map((group) => `
    <li data-group="${group.id}" class="tight">
      <label class="tick"><input type="checkbox" data-gtick="${group.id}"></label>
      <span class="grow">${escapeHtml(groupLabel(group))}</span>
      <small>${group.photos ?? group.size ?? 0} صورة</small>
      <button class="ghost" data-open="${group.id}" data-label="${escapeHtml(groupLabel(group))}">اعرض</button>
      <button data-name="${group.id}">اسم</button>
      <button class="ghost" data-skip="${group.id}">تخطي</button>
    </li>`).join(""));
  groupsAll.shown += slice.length;
  const tail = el("groups-tail");
  if (tail) {
    tail.textContent = groupsAll.shown < groupsAll.filtered.length
      ? "فيه " + (groupsAll.filtered.length - groupsAll.shown) + " مجموعة كمان — انزل تحت"
      : "";
  }
}

async function loadFaces() {
  const status = await api("/faces/groups/status");
  const counts = status.counts || {};
  const people = await loadPeople(el("faces-q") ? el("faces-q").value : "");
  const peoplePhotos = (people.people || []).reduce((total, person) => total + (person.photos || 0), 0);
  el("faces-stats").innerHTML = [
    ["أشخاص", people.count ?? 0],
    ["صور في مجلدات الأشخاص", peoplePhotos],
    ["مجموعات بلا اسم", counts.new?.groups ?? 0],
    ["صور في المجموعات", counts.new?.photos ?? 0],
  ].map(([label, value]) => `<div class="stat"><b>${value}</b><span>${label}</span></div>`).join("");
  if (!groupsAll.items.length) await fetchAllGroups();
  renderGroups(true);
}

document.addEventListener("change", (event) => {
  const target = event.target;
  if (!(target instanceof HTMLInputElement)) return;
  if (target.dataset.tick) {
    const id = Number(target.dataset.tick);
    if (target.checked) picked.add(id); else picked.delete(id);
    updatePickBar();
  }
  if (target.dataset.gtick) {
    const id = Number(target.dataset.gtick);
    if (target.checked) groupsPicked.add(id); else groupsPicked.delete(id);
    const bar = el("groups-bar");
    bar.hidden = groupsPicked.size === 0;
    el("groups-count").textContent = "مختار " + groupsPicked.size + " مجموعة";
    el("groups-merge").disabled = groupsPicked.size !== 2;
  }
});

document.addEventListener("click", async (event) => {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;
  try {
    if (target.dataset.person) await openPerson(decodeURIComponent(target.dataset.person));
    if (target.dataset.rename) await renamePerson(decodeURIComponent(target.dataset.rename));
    if (target.dataset.open) await openGroup(target.dataset.open, target.dataset.label);
    if (target.id === "crumb-back") history.back();
    if (target.dataset.name) {
      const value = prompt("اسم الشخص؟");
      if (value) {
        await api(`/faces/groups/${target.dataset.name}/name`,
                  { method: "POST", body: JSON.stringify({ name: value }) });
        loadFaces();
      }
    }
    if (target.dataset.skip) {
      await api(`/faces/groups/${target.dataset.skip}/skip`, { method: "POST" });
      loadFaces();
    }
    if (target.dataset.remove) {
      if (confirm("أشيلها من المجموعة دي بس؟ الملف مش هيتمسح.")) {
        await api(`/faces/groups/${target.dataset.group}/remove`,
                  { method: "POST", body: JSON.stringify({ doc_id: Number(target.dataset.remove) }) });
        if (view.group) openGroup(view.group, view.groupLabel);
      }
    }
    if (target.dataset.delete) {
      if (confirm("أحذف الصورة من الجهاز؟ هتروح سلة المحذوفات.")) {
        await api("/faces/photos/delete", { method: "POST",
          body: JSON.stringify({ path: decodeURIComponent(target.dataset.delete) }) });
        target.closest(".cell")?.remove();
        loadFaces();
      }
    }
  } catch (error) {
    alert("مشكلة: " + error.message);
  }
});

/* ---- memory, tasks, approvals, settings ---------------------------- */
async function loadMemory(query = "") {
  if (query) {
    const data = await api("/memory/search?q=" + encodeURIComponent(query));
    el("mem-list").innerHTML = (data.results || []).map((row) => `
      <li><span class="grow">${escapeHtml(row.text || row.title || "")}</span>
      <small>${escapeHtml(row.path || "")}</small></li>`).join("") ||
      "<li><small>مفيش نتايج في الذاكرة للكلمة دي.</small></li>";
  } else {
    el("mem-list").innerHTML = "";
  }
  const notes = await api("/memory/notes");
  el("notes-list").innerHTML = (notes.notes || []).map((note) => `
    <li><span class="grow">${escapeHtml(note.title || "")}
      ${note.body ? "<br><small>" + escapeHtml(note.body) + "</small>" : ""}</span>
    <button class="ghost" data-note-edit="${note.id}">تعديل</button>
    <button class="ghost" data-note-del="${note.id}">حذف</button></li>`).join("") ||
    "<li><small>مفيش ملاحظات. اكتب عنوان فوق واضغط «إضافة ملاحظة».</small></li>";
}

async function addNote() {
  const title = (el("note-title").value || "").trim();
  if (!title) { alert("اكتب عنوان الملاحظة."); return; }
  await api("/memory/notes", { method: "POST",
    body: JSON.stringify({ title: title, body: (el("note-body").value || "").trim() }) });
  el("note-title").value = "";
  el("note-body").value = "";
  await loadMemory(el("mem-q").value);
}

async function editNote(id) {
  const notes = await api("/memory/notes");
  const note = (notes.notes || []).find((row) => Number(row.id) === Number(id)) || {};
  const title = prompt("العنوان:", note.title || "");
  if (title === null) return;
  const body = prompt("النص:", note.body || "");
  if (body === null) return;
  await api("/memory/notes/" + id, { method: "PUT",
    body: JSON.stringify({ title: title, body: body }) });
  await loadMemory(el("mem-q").value);
}

async function deleteNote(id) {
  if (!confirm("أحذف الملاحظة دي؟")) return;
  await api("/memory/notes/" + id, { method: "DELETE" });
  await loadMemory(el("mem-q").value);
}

async function loadTaskKinds() {
  const data = await api("/tasks/kinds");
  const kinds = data.kinds || [];
  el("task-kind").innerHTML = kinds.map((row) =>
    `<option value="${escapeHtml(row.kind || row)}">${escapeHtml(row.title || row.kind || row)}</option>`
  ).join("");
  return kinds;
}

async function loadTasks() {
  const data = await api("/tasks?limit=50");
  el("tasks-list").innerHTML = (data.tasks || []).map((task) => `
    <li><span class="grow">${escapeHtml(task.title || task.kind || task.id)}</span>
    <small>${escapeHtml(task.status || "")}${task.error ? " · " + escapeHtml(String(task.error).slice(0, 80)) : ""}</small>
    ${task.status === "running" || task.status === "queued"
      ? `<button class="ghost" data-cancel="${task.id}">إلغاء</button>` : ""}
    ${task.status === "failed" || task.status === "canceled"
      ? `<button class="ghost" data-retry="${task.id}">إعادة</button>` : ""}
    </li>`).join("") ||
    "<li><small>مفيش مهام. اختار نوع مهمة فوق واضغط «إنشاء مهمة».</small></li>";
  if (!el("task-kind").children.length) await loadTaskKinds().catch(() => {});
}

async function addTask() {
  const title = (el("task-title").value || "").trim();
  const kind = el("task-kind").value;
  if (!title) { alert("اكتب عنوان المهمة."); return; }
  if (!kind) { alert("اختار نوع المهمة."); return; }
  await api("/tasks", { method: "POST",
    body: JSON.stringify({ title: title, kind: kind, payload: {} }) });
  el("task-title").value = "";
  await loadTasks();
}

async function loadApprovals() {
  const data = await api("/approvals?status=pending");
  const rows = data.approvals || [];
  el("approvals-list").innerHTML = rows.map((row) => `
    <li><span class="grow">${escapeHtml(row.title || row.action_key || row.id)}</span>
    <small>${escapeHtml(String(row.detail || row.summary || "").slice(0, 90))}</small>
    <button data-approve="${row.id}">موافقة</button>
    <button class="ghost" data-deny="${row.id}">رفض</button></li>`).join("") ||
    "<li><small>مفيش حاجة مستنية موافقتك دلوقتي.</small></li>";
  const grants = await api("/approvals/grants");
  el("grants-list").innerHTML = (grants.grants || []).map((row) => `
    <li><span class="grow">${escapeHtml(row.phase_key || "")}</span>
    <small>${escapeHtml(row.level || "")} · باقي ${row.expires_in_minutes ?? "?"} دقيقة · استُخدم ${row.uses ?? 0}</small>
    <button class="ghost" data-revoke="${encodeURIComponent(row.phase_key || "")}">إلغاء التصريح</button></li>`
  ).join("") || "<li><small>مفيش تصاريح دائمة.</small></li>";
  const execs = await api("/executions");
  el("executions-list").innerHTML = (execs.executions || []).slice(0, 20).map((row) => `
    <li><span class="grow">${escapeHtml(row.action_key || row.action || row.kind || row.id)}</span>
    <small>${escapeHtml(row.status || "")} · ${escapeHtml(row.created_at || row.ts || "")}</small></li>`
  ).join("") || "<li><small>مفيش تنفيذ مسجّل.</small></li>";
}

async function loadSettings() {
  const status = await api("/status");
  el("settings-stats").innerHTML = [
    ["النسخة", status.app?.version ?? "?"],
    ["الموديل", status.model?.model ?? "?"],
    ["مهام شغالة", status.tasks?.active ?? 0],
    ["موافقات", status.approvals?.pending ?? 0],
  ].map(([label, value]) => `<div class="stat"><b>${escapeHtml(value)}</b><span>${label}</span></div>`).join("");
  const models = await api("/models");
  el("models-list").innerHTML = (models.providers || []).map((row) => `
    <li><span class="grow">${escapeHtml(row.name || "")}</span>
    <small>${escapeHtml(row.model || "")}${row.configured ? "" : " · مش متظبط"}${row.health ? " · " + escapeHtml(String(row.health)) : ""}</small></li>`
  ).join("") || "<li><small>مفيش مزوّدين.</small></li>";
  await loadWebGuests().catch(() => {});
  const ext = await api("/extensions");
  el("extensions-list").innerHTML = (ext.slots || []).map((row) => `
    <li><span class="grow">${escapeHtml(row.title || row.key || "")}</span>
    <small>${escapeHtml(row.status || row.summary || "")}</small></li>`).join("") ||
    "<li><small>مفيش إضافات.</small></li>";
  el("settings-raw").textContent = JSON.stringify(status, null, 2).slice(0, 4000);
}

let tempTick = null;

function fmtLeft(seconds) {
  const m = Math.floor(seconds / 60);
  const sec = seconds % 60;
  return m + ":" + String(sec).padStart(2, "0");
}

function showTemp(left) {
  const badge = el("temp-badge");
  const line = el("temp-left");
  if (left > 0) {
    if (badge) { badge.hidden = false; badge.textContent = "مفتوح للكل · " + fmtLeft(left); }
    if (line) line.textContent = "فاضل " + fmtLeft(left) + " وبعدها يقفل لوحده. أي حد معاه اللينك داخل دلوقتي.";
  } else {
    if (badge) badge.hidden = true;
    if (line) line.textContent = "الصفحة مقفولة: محتاجة توكن.";
  }
}

function startTempClock(left) {
  if (tempTick) { clearInterval(tempTick); tempTick = null; }
  let remain = Number(left) || 0;
  showTemp(remain);
  if (remain <= 0) return;
  tempTick = setInterval(() => {
    remain -= 1;
    showTemp(remain);
    if (remain <= 0) { clearInterval(tempTick); tempTick = null; boot(); }
  }, 1000);
}

async function loadWebGuests() {
  const data = await api("/web/visitors");
  el("visitors-stats").innerHTML = `
    <div class="stat"><b>${data.online ?? 0}</b><span>متصلين دلوقتي</span></div>
    <div class="stat"><b>${(data.visitors || []).length}</b><span>زوار مسجّلين</span></div>`;
  el("visitors-list").innerHTML = (data.visitors || []).map((row) => `
    <li><span class="grow">${escapeHtml(row.ip || "")}</span>
    <small>${escapeHtml(String(row.agent || "").slice(0, 60))} · آخر زيارة ${escapeHtml(String(row.last_seen || "").slice(0, 16))} · ${row.hits ?? 0} مرة</small></li>`
  ).join("") || "<li><small>مفيش زوار بعد.</small></li>";
  startTempClock(data.seconds_left || 0);
}

async function openTemp() {
  const minutes = Number(el("temp-minutes").value || 60);
  const result = await api("/web/temp-open", { method: "POST",
    body: JSON.stringify({ minutes: minutes }) });
  startTempClock(result.seconds_left || minutes * 60);
  await loadWebGuests();
}

async function closeTemp() {
  await api("/web/temp-close", { method: "POST", body: "{}" });
  startTempClock(0);
  await loadWebGuests();
}

async function checkModels() {
  el("models-health").disabled = true;
  el("models-health").textContent = "بيفحص…";
  try {
    await api("/models/health", { method: "POST", body: "{}" });
    await loadSettings();
  } finally {
    el("models-health").disabled = false;
    el("models-health").textContent = "افحص الموديلات";
  }
}

document.addEventListener("click", async (event) => {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;
  try {
    if (target.dataset.approve) {
      await api(`/approvals/${target.dataset.approve}/approve`, { method: "POST", body: "{}" });
      loadApprovals();
    }
    if (target.dataset.deny) {
      await api(`/approvals/${target.dataset.deny}/deny`, { method: "POST", body: "{}" });
      loadApprovals();
    }
    if (target.dataset.cancel) {
      await api(`/tasks/${target.dataset.cancel}/cancel`, { method: "POST" });
      loadTasks();
    }
    if (target.dataset.retry) {
      await api(`/tasks/${target.dataset.retry}/retry`, { method: "POST", body: "{}" });
      loadTasks();
    }
    if (target.dataset.noteEdit) await editNote(target.dataset.noteEdit);
    if (target.dataset.noteDel) await deleteNote(target.dataset.noteDel);
    if (target.dataset.revoke) {
      const key = decodeURIComponent(target.dataset.revoke);
      if (!key) { alert("التصريح ده مش معروف."); return; }
      if (!confirm("ألغي التصريح الدائم ده؟")) return;
      await api("/approvals/grants/" + encodeURIComponent(key) + "/revoke",
                { method: "POST", body: "{}" });
      loadApprovals();
    }
  } catch (error) { alert("مشكلة: " + error.message); }
});

/* ---- tabs and boot ------------------------------------------------- */
const EMPTY = {
  files: "file-list", faces: "faces-list", memory: "notes-list",
  tasks: "tasks-list", approvals: "approvals-list",
};

function explain(tab, error) {
  const target = EMPTY[tab];
  if (!target) return;
  const why = error && error.message === "unauthorized"
    ? "الصفحة محتاجة التوكن بتاع ماريو. الزقه في شاشة الدخول."
    : "مقدرتش أجيب البيانات: " + ((error && error.message) || "سبب غير معروف");
  el(target).innerHTML = `<li><small>${escapeHtml(why)}</small></li>`;
}

function guard(tab, fn) {
  return async () => {
    try { await fn(); }
    catch (error) { explain(tab, error); throw error; }
  };
}

const loaders = { chat: guard("chat", () => loadConversations()),
                  files: guard("files", async () => { await loadRoots(); await loadFiles(); }),
                  faces: guard("faces", loadFaces),
                  memory: guard("memory", () => loadMemory()), tasks: guard("tasks", loadTasks),
                  approvals: guard("approvals", loadApprovals),
                  settings: guard("settings", loadSettings) };

function showTab(name) {
  document.querySelectorAll(".tab").forEach((tab) => tab.classList.toggle("on", tab.id === "tab-" + name));
  document.querySelectorAll("#tabs button").forEach((button) =>
    button.classList.toggle("on", button.dataset.tab === name));
  if (loaders[name]) loaders[name]().catch((error) => { el("state").textContent = error.message; });
}

el("tabs").addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (button) {
    showTab(button.dataset.tab);
    try { history.pushState({ tab: button.dataset.tab }, "", "#" + button.dataset.tab); } catch (e) { /* ignore */ }
  }
});

// a link can name a tab: http://127.0.0.1:8790/#faces opens straight on it
const HASH_TABS = ["chat", "files", "faces", "memory", "tasks", "approvals", "settings"];
function tabFromHash() {
  const name = (location.hash || "").replace("#", "").split("/")[0];
  return HASH_TABS.includes(name) ? name : "";
}
window.addEventListener("hashchange", () => {
  const name = tabFromHash();
  if (name) showTab(name);
});
el("file-search").addEventListener("click", () => loadFiles(el("file-q").value));
el("file-scan").addEventListener("click", async () => {
  try { await api("/files/scan", { method: "POST", body: "{}" }); loadFiles(); }
  catch (error) { alert(error.message); }
});
el("faces-search").addEventListener("click", () => loadPeople(el("faces-q").value)
  .catch((error) => explain("faces", error)));
el("faces-q").addEventListener("keydown", (event) => {
  if (event.key === "Enter") loadPeople(el("faces-q").value).catch((error) => explain("faces", error));
});
el("person-close").addEventListener("click", () => { el("faces-person").hidden = true; });
el("person-rename").addEventListener("click", () => {
  if (view.person) renamePerson(view.person).catch((error) => alert(error.message));
});
el("person-more").addEventListener("click", () => morePerson().catch((error) => alert(error.message)));
el("group-more").addEventListener("click", () => moreGroup().catch((error) => alert(error.message)));
el("pick-assign").addEventListener("click", () => assignPicked().catch((error) => alert(error.message)));
el("pick-clear").addEventListener("click", () => {
  picked.clear();
  document.querySelectorAll("input[data-tick]").forEach((box) => { box.checked = false; });
  updatePickBar();
});
el("groups-merge").addEventListener("click", () => mergePicked().catch((error) => alert(error.message)));
el("groups-clear").addEventListener("click", () => {
  groupsPicked = new Set();
  document.querySelectorAll("input[data-gtick]").forEach((box) => { box.checked = false; });
  el("groups-bar").hidden = true;
});
el("faces-groups").addEventListener("click", async () => {
  try { await api("/faces/groups/cluster", { method: "POST" }); loadFaces(); }
  catch (error) { alert(error.message); }
});
el("faces-refresh").addEventListener("click", async () => {
  groupsAll.items = [];
  await loadFaces();
});
el("home-btn").addEventListener("click", goHome);
el("groups-q").addEventListener("input", () => {
  groupsAll.query = el("groups-q").value;
  renderGroups(true);
});
window.addEventListener("scroll", () => {
  if (document.getElementById("tab-faces")?.classList.contains("on") !== true) return;
  if (groupsAll.shown >= groupsAll.filtered.length) return;
  const near = window.innerHeight + window.scrollY >= document.body.offsetHeight - 400;
  if (near) renderGroups(false);
}, { passive: true });
el("mem-search").addEventListener("click", () => loadMemory(el("mem-q").value));
el("note-add").addEventListener("click", () => addNote().catch((error) => alert(error.message)));
el("task-add").addEventListener("click", () => addTask().catch((error) => alert(error.message)));
el("models-health").addEventListener("click", () => checkModels().catch((error) => alert(error.message)));
el("temp-open").addEventListener("click", () => openTemp().catch((error) => alert(error.message)));
el("temp-close").addEventListener("click", () => closeTemp().catch((error) => alert(error.message)));
el("stop-all").addEventListener("click", async () => {
  if (confirm("إيقاف كل حاجة الآن؟")) { await api("/stop", { method: "POST", body: "{}" }); loadSettings(); }
});
el("resume-all").addEventListener("click", async () => {
  await api("/resume", { method: "POST", body: "{}" }); loadSettings();
});
el("reload-token").addEventListener("click", () => { store.token = ""; showUnlock(true); });
el("unlock-go").addEventListener("click", () => {
  store.token = el("token").value.trim();
  showUnlock(false);
  boot();
});

async function boot() {
  if (!store.token) { showUnlock(true); return; }
  try {
    const status = await api("/status");
    el("state").textContent = (status.app?.version || "") + " · " + (status.model?.model || "");
    showUnlock(false);
    const wanted = tabFromHash();
    if (wanted && wanted !== "chat") showTab(wanted);
    const rows = await loadConversations().catch(() => []);
    if (!conversationId && rows && rows.length) {
      await openConversation(rows[0].id).catch(() => {});
    }
  } catch (error) {
    el("state").textContent = error.message === "unauthorized"
      ? "محتاج التوكن" : error.message;
  }
}
boot();
setInterval(() => { if (store.token && document.visibilityState === "visible") boot(); }, 15000);
