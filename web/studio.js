// ESPRESSO STUDIO — sidebar navigation and the hand-off of finished files to the Social page.
(() => {
  const page = document.body.dataset.page;
  const I = {
    covers: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/></svg>',
    subs: '<svg viewBox="0 0 24 24"><rect x="2" y="4" width="20" height="16" rx="3"/><path d="M6 12h4M14 12h4M6 16h8M16 16h2"/></svg>',
    social: '<svg viewBox="0 0 24 24"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/></svg>',
  };
  const item = (id, href, label) => `<a class="nav${page === id ? " on" : ""}" href="${href}">${I[id]}<span>${label}</span></a>`;
  const side = document.getElementById("side");
  if (side) side.innerHTML =
    `<a class="brand" href="./"><img src="e-box.png" alt=""><div class="wm"><b>ESPRESSO</b><span>STUDIO</span></div></a>
     <div class="sec-label">Εργαλεία</div>
     ${item("covers", "./", "Covers")}${item("subs", "subs.html", "Υπότιτλοι")}
     <div class="sec-label">Δημοσίευση</div>
     ${item("social", "social.html", "Social")}
     <div class="foot"><a href="https://espressonews.gr" target="_blank" rel="noopener">espressonews.gr</a></div>`;

  // ---- hand-off store (IndexedDB, same origin) ----
  const db = () => new Promise((ok, no) => {
    const r = indexedDB.open("espresso-studio", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("outbox");
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
  });
  const tx = async (mode, fn) => { const d = await db(); return new Promise((ok, no) => {
    const t = d.transaction("outbox", mode), s = t.objectStore("outbox"), req = fn(s);
    t.oncomplete = () => ok(req && req.result); t.onerror = () => no(t.error); }); };

  window.Studio = {
    // Put finished files in the outbox and open the Social page. files: [{blob, name}]
    async sendToSocial(files, caption = "") {
      await tx("readwrite", s => s.put({ files, caption, at: Date.now() }, "pending"));
      location.href = "social.html";
    },
    async takePending() {
      const v = await tx("readonly", s => s.get("pending"));
      if (v) await tx("readwrite", s => s.delete("pending"));
      return v || null;
    },
    toast(msg) {
      let t = document.querySelector(".toast");
      if (!t) { t = document.createElement("div"); t.className = "toast"; document.body.appendChild(t); }
      t.textContent = msg; t.classList.add("show"); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove("show"), 2600);
    },
  };
})();
