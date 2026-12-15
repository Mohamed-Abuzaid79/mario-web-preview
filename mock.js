/* A stand-in for the Mario AI backend: every request is answered from the data below.
   Nothing here is real. No personal data, no paths from anyone's machine, no network. */
(function () {
  // the preview has no accounts and no token: the page opens straight on the content
  try { localStorage.setItem("mario.token", "demo-preview"); } catch (e) { /* private mode */ }
  try { document.cookie = "mario_token=demo-preview; path=/; max-age=31536000; samesite=lax"; } catch (e) { /* cookies off */ }

  const people = [
    { name: "Sample Person A", photos: 148, embedding: true, ready: true },
    { name: "Sample Person B", photos: 92, embedding: true, ready: true },
    { name: "Sample Person C", photos: 61, embedding: false, ready: true },
    { name: "Sample Person D", photos: 0, embedding: false, ready: false },
    { name: "Sample Person E", photos: 233, embedding: true, ready: true },
    { name: "Sample Person F", photos: 12, embedding: false, ready: true },
  ];

  const groups = [];
  for (let i = 0; i < 240; i += 1) {
    groups.push({
      id: 400 + i,
      label: null,
      person: null,
      state: "new",
      size: 500 - i,
      photos: 300 - i,
    });
  }

  const files = [];
  for (let i = 0; i < 24; i += 1) {
    files.push({
      id: i + 1,
      name: "sample-report-" + String(i + 1).padStart(2, "0") + ".pdf",
      path: "Samples/reports/sample-report-" + String(i + 1).padStart(2, "0") + ".pdf",
      kind: "pdf",
      ext: ".pdf",
      size: 184320 + i * 4096,
      mtime: "2026-12-01T09:00:00+00:00",
    });
  }

  const photoSet = [];
  for (let i = 0; i < 180; i += 1) {
    photoSet.push({
      doc_id: 1000 + i,
      name: "sample-photo-" + String(i + 1).padStart(3, "0") + ".jpg",
      path: "Samples/photos/sample-photo-" + String(i + 1).padStart(3, "0") + ".jpg",
      stamp: "1700000000",
      score: 0.9,
    });
  }

  const data = {
    status: {
      app: { version: "0.16.19-demo", running: true },
      model: { provider: "demo", model: "demo-model" },
      tasks: { active: 1 },
      approvals: { pending: 2 },
    },
    filesStatus: {
      files: 12710,
      roots: [{ id: 1, path: "Samples", files: 12710 }],
      missing: 2,
    },
    roots: [{ id: 1, path: "Samples", label: "Samples", files: 12710 }],
    duplicates: { groups: [] },
    files: { files: files },
    fileDetail: {
      file: files[0],
      text: "A short excerpt of the file's extracted text would appear here in the real app.",
    },
    faces: { people: people, count: people.length,
             photos: people.reduce((total, person) => total + person.photos, 0) },
    groupsStatus: {
      status: { running: false },
      counts: { new: { groups: groups.length, photos: groups.reduce((t, g) => t + g.photos, 0) } },
      estimate: {},
    },
    groups: { groups: groups },
    photos: { photos: photoSet },
    notes: { notes: [
      { id: 1, title: "Sample note", body: "A short note body, for the screenshot." },
      { id: 2, title: "Another note", body: "Notes are stored on the machine, not in the cloud." },
    ] },
    preferences: { preferences: [{ key: "app.language", value: "ar" }] },
    memorySearch: { results: [
      { text: "A matching line from the memory index.", path: "memory/facts" },
      { text: "A second matching line.", path: "memory/decisions" },
    ] },
    taskKinds: { kinds: [
      { kind: "files.index", title: "Index a folder" },
      { kind: "files.ocr", title: "Read text from files" },
      { kind: "faces.cluster", title: "Group faces" },
    ] },
    tasks: { tasks: [
      { id: 1, title: "Index a folder", kind: "files.index", status: "running" },
      { id: 2, title: "Read text from scanned pages", kind: "files.ocr", status: "queued" },
      { id: 3, title: "Group faces", kind: "faces.cluster", status: "done" },
    ] },
    approvals: { approvals: [
      { id: 11, title: "Delete 3 duplicate files", action_key: "files.delete",
        detail: "Moves them to the Recycle Bin" },
      { id: 12, title: "Install an update", action_key: "app.update",
        detail: "Package 0.16.19, 52 files" },
    ] },
    grants: { grants: [] },
    executions: { executions: [
      { id: 1, action_key: "files.ocr", status: "ok", created_at: "2026-12-15T12:30:00+00:00" },
    ] },
    models: { providers: [
      { name: "demo-provider", model: "demo-model", configured: true, health: "ok" },
    ] },
    extensions: { slots: [
      { key: "computer_control", title: "Windows computer control", status: "off" },
    ] },
    visitors: { online: 2, seconds_left: 0, visitors: [
      { ip: "192.168.1.20", agent: "Mozilla/5.0 (Linux; Android 13) Chrome/120",
        first_seen: "2026-12-15T10:02:00+00:00", last_seen: "2026-12-15T12:41:00+00:00",
        hits: 7 },
      { ip: "127.0.0.1", agent: "Mozilla/5.0 (Windows NT 10.0) Chrome/120",
        first_seen: "2026-12-15T08:10:00+00:00", last_seen: "2026-12-15T12:44:00+00:00",
        hits: 41 },
    ] },
    conversations: { conversations: [
      { id: 1, title: "Sample conversation" },
      { id: 2, title: "Another sample conversation" },
    ] },
    messages: { messages: [
      { role: "user", content: "كم عميل عندي في CRM الشهر ده؟" },
      { role: "assistant", content: "في قاعدة البيانات 42 عميل نشط، منهم 7 اتضافوا الشهر ده. " +
                                    "أكبر ثلاث قطاعات: أدوية 18، مكملات غذائية 13، أغذية 11." },
      { role: "user", content: "وريني عروض الأسعار اللي بعتها لشركة النيل." },
      { role: "assistant", content: "لقيت 3 ملفات: عرض سعر ماكينة تعبئة (12 مارس)، " +
                                    "عرض قطع غيار (2 أبريل)، وعرض خط كامل (18 مايو). " +
                                    "الأول والتالت اتبعتوا فعلاً، والتاني مسودة." },
      { role: "user", content: "اعمللي ملخص للثلاثة في 3 سطور." },
      { role: "assistant", content: "1) ماكينة تعبئة 128 ألف جنيه، تسليم 6 أسابيع. " +
                                    "2) قطع غيار 14 ألف، متاحة فورًا. " +
                                    "3) خط كامل 610 آلاف، دراسة جدوى مرفقة. " +
                                    "الملاحظة المشتركة: العميل طالب ضمان سنتين في التلاتة." },
    ] },
    tempOpen: { status: "ok", minutes: 30, seconds_left: 1800, open_until: 0 },
    tempClose: { status: "ok", seconds_left: 0 },
    chat: { status: "ok", conversation_id: 1,
            reply: "This is a demo answer. In the real app the engine replies here." },
  };

  function pick(url) {
    const path = String(url).split("?")[0];
    const tail = path.replace(/^.*\/api\/v1/, "");
    if (/\/thumbs$/.test(tail)) return null;
    if (/^\/status$/.test(tail)) return data.status;
    if (/^\/files\/status$/.test(tail)) return data.filesStatus;
    if (/^\/files\/roots$/.test(tail)) return data.roots;
    if (/^\/files\/duplicates$/.test(tail)) return data.duplicates;
    if (/^\/files\/search$/.test(tail)) return { query: "", results: data.files.files.slice(0, 8) };
    if (/^\/files\/\d+$/.test(tail)) return data.fileDetail;
    if (/^\/files\/\d+\/ocr-text$/.test(tail)) return { doc_id: 1, text: "" };
    if (/^\/files$/.test(tail)) return data.files;
    if (/^\/faces$/.test(tail)) return data.faces;
    if (/^\/faces\/groups\/status$/.test(tail)) return data.groupsStatus;
    if (/^\/faces\/groups$/.test(tail)) {
      const limit = Number((String(url).split("limit=")[1] || "100").split("&")[0]);
      const offset = Number((String(url).split("offset=")[1] || "0").split("&")[0]);
      return { groups: data.groups.groups.slice(offset, offset + (limit || 100)) };
    }
    if (/^\/faces\/\d+$/.test(tail)) return { group: { id: 400, photos: 300 }, photos: data.photos.photos.slice(0, 60) };
    if (/^\/faces\/[^/]+\/photos$/.test(tail)) return { person: "Sample Person A", photos: data.photos.photos.slice(0, 60) };
    if (/^\/memory\/notes$/.test(tail)) return data.notes;
    if (/^\/memory\/preferences$/.test(tail)) return data.preferences;
    if (/^\/memory\/search$/.test(tail)) return data.memorySearch;
    if (/^\/tasks\/kinds$/.test(tail)) return data.taskKinds;
    if (/^\/tasks$/.test(tail)) return data.tasks;
    if (/^\/approvals\/grants$/.test(tail)) return data.grants;
    if (/^\/approvals$/.test(tail)) return data.approvals;
    if (/^\/executions$/.test(tail)) return data.executions;
    if (/^\/models$/.test(tail)) return data.models;
    if (/^\/extensions$/.test(tail)) return data.extensions;
    if (/^\/web\/visitors$/.test(tail)) return data.visitors;
    if (/^\/web\/temp-open$/.test(tail)) return data.tempOpen;
    if (/^\/web\/temp-close$/.test(tail)) return data.tempClose;
    if (/^\/conversations$/.test(tail)) return data.conversations;
    if (/^\/conversations\/\d+\/messages$/.test(tail)) return data.messages;
    if (/^\/chat$/.test(tail)) return data.chat;
    return {};
  }

  // every request is answered locally: nothing leaves the browser
  window.fetch = function (url, options) {
    const answer = pick(url);
    if (answer === null) {
      return Promise.resolve(new Response("", { status: 404 }));
    }
    return Promise.resolve(new Response(JSON.stringify(answer), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    }));
  };

  // pictures: a coloured square per photo, drawn in the page, no files and no server
  const palette = ["#2FD8FF", "#6E5BFF", "#2BE2A6", "#FFB84D", "#FF5C7A", "#93A6C6"];
  window.thumbUrl = function (photo) {
    const key = String((photo && photo.path) || "");
    let hash = 0;
    for (let i = 0; i < key.length; i += 1) hash = (hash * 31 + key.charCodeAt(i)) % 9973;
    const colour = palette[hash % palette.length];
    const label = (photo && photo.name ? photo.name : "sample").replace(/[<>&"]/g, "");
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="180">' +
      '<rect width="240" height="180" fill="' + colour + '" opacity="0.35"/>' +
      '<circle cx="120" cy="72" r="34" fill="' + colour + '" opacity="0.85"/>' +
      '<text x="120" y="150" font-size="14" text-anchor="middle" fill="#E9F1FF">' +
      label + "</text></svg>";
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  };
}());
