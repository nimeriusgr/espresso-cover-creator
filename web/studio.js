// ESPRESSO STUDIO — sidebar navigation and the hand-off of finished files to the Social page.
(() => {
  const page = document.body.dataset.page;
  const I = {
    covers: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/></svg>',
    subs: '<svg viewBox="0 0 24 24"><rect x="2" y="4" width="20" height="16" rx="3"/><path d="M6 12h4M14 12h4M6 16h8M16 16h2"/></svg>',
    social: '<svg viewBox="0 0 24 24"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/></svg>',
    voice: '<svg viewBox="0 0 24 24"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v5M8 22h8"/></svg>',
    web: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>',
    analytics: '<svg viewBox="0 0 24 24"><path d="M4 20V14M10 20V9M16 20V12M22 20H2M20 20V5"/></svg>',
    chatgpt: '<svg viewBox="0 0 24 24"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/><path d="M8.5 10.5h7M8.5 13.5h4.5"/></svg>',
  };
  const ITEMS = [
    ["covers", "./", "Covers", "9:16 · 4:5 · TikTok"],
    ["subs", "subs.html", "Υπότιτλοι", "Whisper · SRT · burn-in"],
    ["social", "social.html", "Social", "FB · IG · TikTok · YT · X"],
    ["voice", "voice.html", "Voiceover", "Magnific · μέσα στο Studio"],
    ["chatgpt", "https://chatgpt.com/", "ChatGPT", "παράθυρο στο πλάι ↗", true],
    ["web", "https://www.espressonews.gr/", "Espressonews.gr", "το site · παράθυρο ↗", true],              // the site does not allow being shown inside other sites
    ["analytics", "https://analytics.google.com/analytics/web/", "Google Analytics", "στατιστικά · παράθυρο ↗", true],   // OpenAI does not allow it inside other sites
  ];
  const item = ([id, href, label, sub, ext], n) => `<a class="nav${page === id ? " on" : ""}" href="${href}"${ext ? ' target="_blank" rel="noopener" data-side' : ""} style="--n:${n}">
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
    // ChatGPT cannot be shown inside the Studio, so it opens as a narrow window docked to the right of the screen
    // (the same window is reused on every click).
    side.querySelectorAll("a[data-side]").forEach(a => a.onclick = e => {
      e.preventDefault();
      const w = Math.min(560, Math.round(screen.availWidth * 0.36)), left = (screen.availLeft || 0) + screen.availWidth - w;
      const win = window.open(a.href, "espresso-" + a.textContent.trim().slice(0, 12).replace(/\W+/g, ""), `popup=yes,width=${w},height=${screen.availHeight},left=${left},top=${screen.availTop || 0}`);
      if (win) win.focus(); else location.assign(a.href);
    });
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
      if (thumbs) d.thumbs = { ...(d.thumbs || {}), ...thumbs };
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
