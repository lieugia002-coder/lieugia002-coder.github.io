/* ============================================================
   games-menu.js
   Tự động quét repo GitHub, tìm mọi folder có file index.html
   và dựng menu chuyển hướng vào <div id="games-root"></div>.
   Upload folder game mới là menu tự có, không cần sửa code.
   ============================================================ */
(function () {
  "use strict";

  /* ---------- CẤU HÌNH ---------- */
  var CONFIG = {
    repo: "lieugia002-coder/lieugia002-coder.github.io", // chủ-repo/tên-repo
    // Folder KHÔNG hiển thị trong menu (so khớp chữ thường).
    // Folder bắt đầu bằng "." hoặc "_" luôn bị bỏ qua.
    exclude: ["assets", "images", "img", "css", "js", "fonts", "static", "docs", "node_modules"],
    refreshAfterMs: 5 * 60 * 1000, // quét lại sau 5 phút
    cacheKey: "gamesMenu:v1"
  };

  var root = document.getElementById("games-root");
  if (!root) return;

  var ICONS = ["🎮", "🕹️", "👾", "🎲", "🧩", "🏓", "🚀", "🐍", "🎯", "🃏", "🏁", "⚔️"];

  /* ---------- CSS tự chèn (dùng biến màu của trang chủ) ---------- */
  var css = [
    ".gm-lead{margin:-.6rem 0 1.4rem;max-width:36rem}",
    ".gm-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:1.2rem}",
    ".gm-card{display:flex;flex-direction:column;gap:.5rem;padding:1.2rem 1.2rem 1.3rem;color:inherit;text-decoration:none;",
    "  transition:transform .12s,box-shadow .12s}",
    ".gm-card:hover{transform:translate(-2px,-2px);box-shadow:7px 7px 0 var(--broth,#2a1810)}",
    ".gm-card:active{transform:translate(4px,4px);box-shadow:0 0 0 var(--broth,#2a1810)}",
    ".gm-icon{display:grid;place-items:center;width:64px;height:64px;font-size:2rem;line-height:1;",
    "  background:var(--yolk,#ffc82e);border:3px solid var(--broth,#2a1810);border-radius:50%}",
    ".gm-title{font-family:var(--display,Anton,Impact,sans-serif);font-weight:400;font-size:1.6rem;line-height:1.05;margin:.3rem 0 0;overflow-wrap:anywhere}",
    ".gm-desc{margin:0;font-size:.9rem;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}",
    ".gm-go{margin-top:auto;padding-top:.5rem;font-weight:800}",
    ".gm-state{padding:1.4rem;text-align:center}",
    ".gm-state p{margin:0 0 .8rem}",
    ".gm-state p:last-child{margin-bottom:0}"
  ].join("\n");
  var style = document.createElement("style");
  style.textContent = css;
  document.head.appendChild(style);

  /* ---------- khung section ---------- */
  root.innerHTML = "";
  var section = el("section", "block");
  section.id = "games";
  var wrap = el("div", "wrap");
  var h2 = el("h2"); h2.textContent = "Khu giải trí cho kẻ sắp đói";
  var lead = el("p", "gm-lead");
  lead.textContent = "Bụng đói thì chơi game cho quên đói. Chọn một trò bên dưới.";
  var body = el("div");
  wrap.appendChild(h2); wrap.appendChild(lead); wrap.appendChild(body);
  section.appendChild(wrap); root.appendChild(section);

  /* ---------- tiện ích ---------- */
  function el(tag, cls) { var e = document.createElement(tag); if (cls) e.className = cls; return e; }

  function prettify(name) {
    var s = name.replace(/[-_]+/g, " ").trim();
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
  function pickIcon(name) {
    var h = 0;
    for (var i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
    return ICONS[h % ICONS.length];
  }
  function loadCache() {
    try { return JSON.parse(localStorage.getItem(CONFIG.cacheKey)) || null; } catch (e) { return null; }
  }
  function saveCache(list) {
    try { localStorage.setItem(CONFIG.cacheKey, JSON.stringify({ t: Date.now(), list: list })); } catch (e) {}
  }

  /* ---------- hiển thị ---------- */
  function renderState(message, withRetry) {
    body.innerHTML = "";
    var box = el("div", "card gm-state");
    var p = el("p"); p.textContent = message; box.appendChild(p);
    if (withRetry) {
      var b = el("button", "btn"); b.type = "button"; b.textContent = "Thử lại";
      b.addEventListener("click", function () { refresh(true); });
      box.appendChild(b);
    }
    body.appendChild(box);
  }

  function renderList(list) {
    if (!list.length) {
      renderState("Chưa có game nào. Upload một folder có file index.html lên repo là nó xuất hiện ở đây.");
      return;
    }
    body.innerHTML = "";
    var grid = el("div", "gm-grid");
    list.forEach(function (g) {
      var a = el("a", "card gm-card");
      a.href = "/" + encodeURIComponent(g.name) + "/";
      var icon = el("span", "gm-icon"); icon.textContent = g.icon; icon.setAttribute("aria-hidden", "true");
      var t = el("h3", "gm-title"); t.textContent = g.title;
      var d = el("p", "gm-desc"); d.textContent = g.desc || "Bấm vào để chơi thử.";
      var go = el("span", "gm-go"); go.textContent = "Chơi ngay";
      a.appendChild(icon); a.appendChild(t); a.appendChild(d); a.appendChild(go);
      grid.appendChild(a);
    });
    body.appendChild(grid);
  }

  /* ---------- quét repo ---------- */
  async function scan() {
    var res = await fetch("https://api.github.com/repos/" + CONFIG.repo + "/contents/", {
      headers: { Accept: "application/vnd.github+json" }
    });
    if (!res.ok) throw new Error("GitHub API " + res.status);
    var items = await res.json();

    var dirs = items.filter(function (i) {
      var n = i.name.toLowerCase();
      return i.type === "dir" && n[0] !== "." && n[0] !== "_" && CONFIG.exclude.indexOf(n) === -1;
    });

    // Chỉ giữ folder thực sự có index.html trên web (đã deploy xong)
    var found = await Promise.all(dirs.map(async function (d) {
      try {
        var r = await fetch("/" + encodeURIComponent(d.name) + "/index.html", { cache: "no-cache" });
        if (!r.ok) return null;
        var doc = new DOMParser().parseFromString(await r.text(), "text/html");
        var title = (doc.title || "").trim();
        var descMeta = doc.querySelector('meta[name="description"]');
        var iconMeta = doc.querySelector('meta[name="game-icon"]');
        return {
          name: d.name,
          title: title || prettify(d.name),
          desc: descMeta ? descMeta.getAttribute("content").trim() : "",
          icon: iconMeta ? iconMeta.getAttribute("content").trim() : pickIcon(d.name)
        };
      } catch (e) { return null; }
    }));

    return found.filter(Boolean).sort(function (a, b) {
      return a.name.localeCompare(b.name, "vi", { numeric: true });
    });
  }

  var busy = false;
  async function refresh(force) {
    if (busy) return;
    var cached = loadCache();
    if (cached && !force && Date.now() - cached.t < CONFIG.refreshAfterMs) return; // còn mới, khỏi quét lại
    busy = true;
    if (!cached || force) renderState("Đang tìm game...");
    try {
      var list = await scan();
      saveCache(list);
      renderList(list);
    } catch (e) {
      if (cached) renderList(cached.list);
      else renderState("Chưa tải được danh sách game (GitHub giới hạn số lần truy cập, thử lại sau ít phút).", true);
    } finally { busy = false; }
  }

  var first = loadCache();
  if (first) renderList(first.list); else renderState("Đang tìm game...");
  refresh(false);
})();
