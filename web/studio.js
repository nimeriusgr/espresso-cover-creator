// ESPRESSO STUDIO — sidebar navigation and the hand-off of finished files to the Social page.
(() => {
  const page = document.body.dataset.page;
  const I = {
    covers: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/></svg>',
    subs: '<svg viewBox="0 0 24 24"><rect x="2" y="4" width="20" height="16" rx="3"/><path d="M6 12h4M14 12h4M6 16h8M16 16h2"/></svg>',
    social: '<svg viewBox="0 0 24 24"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/></svg>',
    notes: '<svg viewBox="0 0 24 24"><path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 12h7M9 16h5"/></svg>',
    library: '<svg viewBox="0 0 24 24"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M8 16l2.5-3 2 2 1.5-2 2 3"/></svg>',
    compress: '<svg viewBox="0 0 24 24"><path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7"/></svg>',
    voice: '<svg viewBox="0 0 24 24"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v5M8 22h8"/></svg>',
  };
  const ITEMS = [
    ["covers", "./", "Covers", "9:16 · 4:5 · TikTok"],
    ["subs", "subs.html", "Υπότιτλοι", "Whisper · SRT · burn-in"],
    ["social", "social.html", "Social", "FB · IG · TikTok · YT · X"],
    ["voice", "voice.html", "Voiceover", "Magnific · μέσα στο Studio"],
    ["compress", "compress.html", "Συμπίεση", "μικρότερα βίντεο · MP4"],
    ["library", "library.html", "Βιβλιοθήκη", "logos · outros · υλικό"],
    ["notes", "notes.html", "Σημειώσεις", "ιδέες · θέματα · links"],
  ];
  const item = ([id, href, label, sub], n) => `<a class="nav${page === id ? " on" : ""}" href="${href}" title="${label}" style="--n:${n}">
      <i class="no">${String(n + 1).padStart(2, "0")}</i>${I[id]}<span class="lb"><b>${label}</b><small>${sub}</small></span>${page === id ? '<em class="air">ON AIR</em>' : ""}</a>`;
  const side = document.getElementById("side");
  if (side) {
    side.innerHTML =
      `<a class="brand" href="./"><img src="studio-logo.png" alt="ESPRESSO STUDIO"></a>
       <div class="clock"><span class="rec"></span><span>LIVE</span><time id="clk">--:--:--</time></div>
       <div class="rundown"><div class="rd-h"><span>RUNDOWN</span><span>${ITEMS.length} ΘΕΜΑΤΑ</span></div>
       ${ITEMS.map(item).join("")}</div>
       <div class="foot"><span class="tick"><span>ESPRESSO STUDIO · ESPRESSONEWS.GR · ΕΙΔΗΣΕΙΣ ΤΩΡΑ · </span><span>ESPRESSO STUDIO · ESPRESSONEWS.GR · ΕΙΔΗΣΕΙΣ ΤΩΡΑ · </span></span></div>`;
    const clk = side.querySelector("#clk");
    const tickClock = () => { clk.textContent = new Date().toLocaleTimeString("el-GR", { hour12: false, timeZone: "Europe/Athens" }); };
    tickClock(); setInterval(tickClock, 1000);
    // light / dark mode: the choice is remembered on this computer (the page's <head> applies it before drawing)
    const SUN = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
    const MOON = '<svg viewBox="0 0 24 24"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';
    const thm = document.createElement("button");
    thm.type = "button"; thm.className = "thm";
    const showThm = () => { const dark = document.documentElement.dataset.theme === "dark";
      thm.innerHTML = dark ? SUN : MOON; thm.title = dark ? "Φωτεινό θέμα" : "Σκοτεινό θέμα"; thm.setAttribute("aria-label", thm.title); };
    thm.onclick = () => { const t = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
      document.documentElement.dataset.theme = t; try { localStorage.setItem("studioTheme", t); } catch {} showThm(); };
    showThm(); side.appendChild(thm);
    // who is logged in (the Social / Σημειώσεις login) and a logout button, on every page
    fetch("/api/social/me", { headers: { accept: "application/json" } }).then(r => r.ok ? r.json() : null).then(j => {
      if (!j || !j.loggedIn || !j.user) return;
      const box = document.createElement("div");
      box.className = "acct";
      box.innerHTML = `<span class="av">${(j.user.name || "?").trim().charAt(0).toUpperCase()}</span><span class="nm"></span>
        <button type="button" title="Αποσύνδεση από το Studio" aria-label="Αποσύνδεση"><svg viewBox="0 0 24 24"><path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l-5-5 5-5M5 12h11"/></svg><span>Αποσύνδεση</span></button>`;
      box.querySelector(".nm").textContent = j.user.name || j.user.email || "";
      box.querySelector("button").onclick = async () => {
        await fetch("/api/social/logout", { method: "POST" }).catch(() => {});
        // pages that need the login show their login form again; the others just lose the name
        if (["social", "notes", "library"].includes(page)) location.reload(); else { box.remove(); window.Studio?.toast("Αποσυνδέθηκες."); }
      };
      side.appendChild(box);
    }).catch(() => {});
  }

  // ---- hand-off store (IndexedDB, same origin) ----
  const db = () => new Promise((ok, no) => {
    const r = indexedDB.open("espresso-studio", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("outbox");
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
  });
  const tx = async (mode, fn) => { const d = await db(); return new Promise((ok, no) => {
    const t = d.transaction("outbox", mode), s = t.objectStore("outbox"), req = fn(s);
    t.oncomplete = () => ok(req && req.result); t.onerror = () => no(t.error); }); };

  const get = k => tx("readonly", s => s.get(k));
  const put = (k, v) => tx("readwrite", s => s.put(v, k));
  window.Studio = {
    // The Social page keeps one draft post (files, thumbnails, caption) until it is scheduled.
    async getDraft() { return (await get("draft").catch(() => null)) || { files: [], thumbs: {}, caption: "" }; },
    async saveDraft(d) { await put("draft", d).catch(() => {}); },
    // A publish in progress (Social page): survives refresh and is resumed when the page opens again.
    async getJob() { return (await get("job").catch(() => null)) || null; },
    async saveJob(j) { await put("job", j).catch(() => {}); },
    async clearJob() { await tx("readwrite", s => s.delete("job")).catch(() => {}); },
    // Add files and/or thumbnails to the draft and open the Social page. files: [{blob, name}], thumbs: {r916, r45} blobs
    async sendToSocial(files = [], caption = "", thumbs = null) {
      const d = await this.getDraft();
      d.files = [...(d.files || []), ...files];
      if (thumbs) {
        d.thumbs = { ...(d.thumbs || {}), ...thumbs };
        // Covers that the older button added to the draft as post photos: they are the thumbnails now
        d.files = d.files.filter(f => f.name !== "COVER INSTAGRAM.jpg" && f.name !== "COVER TIKTOK.jpg");
      }
      if (caption && !d.caption) d.caption = caption;
      d.note = files.length ? "Τα αρχεία ήρθαν από το Studio" : "Τα thumbnails ήρθαν από τα Covers";
      await this.saveDraft(d);
      location.href = "social.html";
    },
    toast(msg) {
      let t = document.querySelector(".toast");
      if (!t) { t = document.createElement("div"); t.className = "toast"; document.body.appendChild(t); }
      t.textContent = msg; t.classList.add("show"); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove("show"), 2600);
    },
  };
})();
