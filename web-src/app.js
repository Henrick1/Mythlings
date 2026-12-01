(function () {
  const $ = id => document.getElementById(id);
  const cfg = window.PETS_CONFIG || {};
  const STATE_KEY = "pets.state.v1";
  const SESSION_KEY = "pets.session.v1";
  const SYNC_DELAY_MS = 1500;
  const SYNC_EVERY_MS = 60000;
  const LIVE_SYNC_MS = 5 * 60000;
  const THREE_LOCAL = "vendor/three.min.js";
  const THREE_CDN = "https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js";

  const store = {
    read(key) {
      try {
        return JSON.parse(localStorage.getItem(key));
      } catch (err) {
        return null;
      }
    },
    write(key, value) {
      try {
        if (value === null || value === undefined) localStorage.removeItem(key);
        else localStorage.setItem(key, JSON.stringify(value));
      } catch (err) {}
    }
  };

  const loadScript = src =>
    new Promise((resolve, reject) => {
      const el = document.createElement("script");
      el.src = src;
      el.onload = () => resolve();
      el.onerror = () => reject(new Error("falha ao carregar " + src));
      document.body.appendChild(el);
    });

  const loadScriptSafe = src => loadScript(src).catch(() => null);
  const petLoads = {};
  const hasPet = id => !!(window.Pets && window.Pets.find && window.Pets.list.some(p => p.id === id));
  function ensurePets(ids) {
    const list = Array.from(new Set(ids || [])).filter(id => meta[id] && meta[id].file && !hasPet(id));
    return Promise.all(list.map(id => petLoads[id] || (petLoads[id] = loadScriptSafe(meta[id].file))));
  }
  function neededPets() {
    if (!state) return [];
    const ids = new Set();
    state.owned.forEach(u => ids.add(Game.speciesOf(state, u)));
    (state.seen || []).forEach(x => ids.add(x));
    state.eggs.forEach(e => ids.add(e.species));
    if (Game.needsStarter(state)) Game.C.STARTERS.forEach(x => ids.add(x));
    Array.from(ids).forEach(id => nextForms(id).forEach(x => ids.add(x)));
    return Array.from(ids);
  }
  function familyOf(id) {
    const out = new Set([id]);
    let grew = true;
    while (grew) {
      grew = false;
      petIds.forEach(p => {
        const forms = nextForms(p);
        if (!out.has(p) && forms.some(f => out.has(f))) {
          out.add(p);
          grew = true;
        }
        if (out.has(p))
          forms.forEach(f => {
            if (!out.has(f)) {
              out.add(f);
              grew = true;
            }
          });
      });
    }
    return Array.from(out);
  }

  let cloud = null;
  let state = null;
  let stage = null;
  let petIds = [];
  let meta = {};
  let syncTimer = 0;
  let animateList = false;
  let preview = null;
  let starterStage = null;
  let starterSel = 0;
  let starterEgg = null;
  let eggStage = null;
  let eggTab = "inc";
  let eggSlot = 0;
  let shownEggId = null;
  let revealing = false;
  let eggTicker = 0;
  let dupeFor = null;
  let firstSyncDone = false;
  let evolvingNow = false;
  let syncing = false;
  let live = null;
  let syncAgain = false;
  let account = { offline: false, error: "", lastSync: 0 };
  let toastTimer = 0;
  let installEvent = null;
  let tab = "party";
  let swapIn = null;
  let lastPetId = null;
  let habitat = null;
  let cardOpen = false;
  let partyKey = "";
  let shopTab = "items";
  let expTicker = 0;
  let dailyShown = "";
  let expPick = null;
  let shownCoins = null;
  let coinAnim = 0;
  let bagNew = 0;
  const bought = {};
  const expDraft = { curta: [], media: [], longa: [] };

  const ITEM_ICONS = {
    madeira: '<rect x="3" y="8" width="16" height="8" rx="4" fill="#9a6a42"/><ellipse cx="19" cy="12" rx="3" ry="4" fill="#e3c08e"/><ellipse cx="19" cy="12" rx="1.6" ry="2.2" fill="none" stroke="#b88a56" stroke-width="1"/><path d="M6 10h7M5 13.5h9" stroke="#6e4a2e" stroke-width="1.1" stroke-linecap="round"/>',
    pedra: '<path d="M4 16l2-7 5-3 6 2 3 6-2 4-9 1z" fill="#a39c8d"/><path d="M6 9l5-3 6 2-4 3z" fill="#c4bdae"/><path d="M13 11l4-3 3 6-7 0z" fill="#8b8378"/>',
    minerio: '<path d="M4 16l2-7 5-3 6 2 3 6-2 4-9 1z" fill="#7d776c"/><path d="M8 11l2-2 2 1-1 3z" fill="#ff9b3d"/><path d="M13 13l2-1 1 2-2 1z" fill="#ffb54d"/><path d="M10 15l1.5-1 1 1.4-1.6.8z" fill="#5fd3ff"/>',
    fruta: '<circle cx="12" cy="14" r="7" fill="#e5484d"/><path d="M12 7c0-2 1-3 3-4" stroke="#6b4423" stroke-width="1.6" fill="none" stroke-linecap="round"/><path d="M13 6c2-1 4 0 5 1-2 1-4 1-5-1z" fill="#4caf50"/>',
    doce: '<path d="M3 9l4 3-4 3zM21 9l-4 3 4 3z" fill="#f48fb1"/><circle cx="12" cy="12" r="5.5" fill="#ec407a"/><path d="M9 10c2 1 4 3 6 4" stroke="#fff" stroke-width="1.4" fill="none" stroke-linecap="round"/>',
    petisco: '<path d="M6 8a2.5 2.5 0 1 1 3-3l6 6a2.5 2.5 0 1 1 3 3 2.5 2.5 0 1 1-3 3l-6-6a2.5 2.5 0 1 1-3-3z" fill="#d7a86e"/>',
    peixe: '<path d="M3 12c3-5 10-6 14 0-4 6-11 5-14 0z" fill="#4fa3e0"/><path d="M17 12l4-4v8z" fill="#3a86c0"/><circle cx="8" cy="11" r="1.2" fill="#123"/>',
    pocao: '<path d="M10 3h4v4l3 5a5 5 0 1 1-10 0l3-5z" fill="#f06363"/><rect x="9.5" y="2" width="5" height="2" rx="1" fill="#8d6e63"/>',
    "pocao-grande": '<path d="M9 2h6v4l4 6a7 7 0 1 1-14 0l4-6z" fill="#d32f2f"/><rect x="8.5" y="1" width="7" height="2.4" rx="1" fill="#8d6e63"/><path d="M9 14h6M12 11v6" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/>',
    reviver: '<path d="M12 2l2.6 6.3 6.4.4-5 4.2 1.7 6.6L12 16l-5.7 3.5L8 12.9 3 8.7l6.4-.4z" fill="#ffca28"/><path d="M12 8v6M9 11h6" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/>',
    dourada: '<circle cx="12" cy="14" r="7" fill="#f6c343"/><circle cx="9.5" cy="11.5" r="1.8" fill="#fff6c8"/><path d="M12 7c0-2 1-3 3-4" stroke="#6b4423" stroke-width="1.6" fill="none" stroke-linecap="round"/><path d="M13 6c2-1 4 0 5 1-2 1-4 1-5-1z" fill="#4caf50"/>',
    cristal: '<path d="M12 2l6 7-6 13-6-13z" fill="#9c7cf4"/><path d="M6 9h12M12 2l-2 7 2 13 2-13z" stroke="#e6dcff" stroke-width="1" fill="none"/>',
    banquete: '<path d="M3 13h18a9 6 0 0 1-18 0z" fill="#c98a4b"/><path d="M3 13h18" stroke="#8a5a2b" stroke-width="1.4"/><circle cx="8" cy="11" r="2.6" fill="#e5484d"/><circle cx="12.5" cy="10" r="2.8" fill="#f6c343"/><circle cx="16.5" cy="11.2" r="2.3" fill="#4caf50"/><path d="M8 8.4c0-1.2.5-1.8 1.4-2.2" stroke="#6b4423" stroke-width="1.2" fill="none" stroke-linecap="round"/>',
    brinquedos: '<path d="M3 11h18v9H3z" fill="#d9a066"/><path d="M3 11h18" stroke="#9c6b3c" stroke-width="1.6"/><circle cx="8.5" cy="8.5" r="3.5" fill="#59b7ff"/><path d="M5 8.5h7M8.5 5v7" stroke="#fff" stroke-width="1.1"/><path d="M14 9l2-5 2 5z" fill="#ff6f9c"/><circle cx="16" cy="9" r="1.6" fill="#ffcd3c"/>',
    treino: '<path d="M3 9c4 1 14 1 18 0v5c-4 1-14 1-18 0z" fill="#e5484d"/><path d="M10 14l-2 7 3-2 1 3 1-8z" fill="#c62828"/><circle cx="12" cy="11.5" r="2" fill="#ffcd3c"/>'
  };

  const EXP_LABEL = { curta: "30 min", media: "2 h", longa: "8 h" };
  const EXP_NAME = { curta: "Expedição curta", media: "Expedição média", longa: "Expedição longa" };

  const barLevel = v => (v > 50 ? "ok" : v > 25 ? "warn" : "low");

  function setBar(bar, valueEl, pct, text) {
    const p = Math.max(0, Math.min(100, pct));
    bar.firstElementChild.style.width = p + "%";
    bar.setAttribute("aria-valuenow", String(Math.round(p)));
    if (valueEl) valueEl.textContent = text !== undefined ? text : Math.round(p) + "%";
  }

  function saveState() {
    store.write(STATE_KEY, state);
  }

  function view() {
    const list = petIds.map(id => ({
      id,
      name: (meta[id] && meta[id].name) || id,
      color: (meta[id] && meta[id].color) || "#999999",
      types: (meta[id] && meta[id].types) || []
    }));
    return Game.view(state, list);
  }

  function desktopDownload() {
    const ua = navigator.userAgent;
    if (/Android|iPhone|iPad|iPod|Mobile/i.test(ua)) return null;
    const host = location.hostname.match(/^([^.]+)\.github\.io$/i);
    const repo = location.pathname.split("/").filter(Boolean)[0];
    if (!host || !repo) return null;
    const base = "https://github.com/" + host[1] + "/" + repo + "/releases/download/desktop/";
    if (/Windows/i.test(ua)) return { url: base + "Mythlings-Windows.exe", label: "Baixar para Windows" };
    if (/Linux/i.test(ua)) return { url: base + "Mythlings-Linux.AppImage", label: "Baixar para Linux" };
    return null;
  }

  function typeTags(types) {
    const box = document.createElement("span");
    box.className = "type-tags";
    (types || []).forEach(t => {
      const info = window.PetTypes && PetTypes.INFO[t];
      if (!info) return;
      const tag = document.createElement("span");
      tag.className = "type-tag";
      tag.textContent = info.name;
      tag.style.background = info.color;
      const n = parseInt(info.color.slice(1), 16);
      const lum = (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
      tag.style.color = lum > 0.62 ? "#1f2a24" : "#ffffff";
      box.append(tag);
    });
    return box;
  }

  function renderDex() {
    const v = view();
    const owned = new Set(v.ownedSpecies);
    const found = petIds.filter(id => owned.has(id)).length;
    $("dex-count").innerHTML = "<b>" + found + "</b> de " + petIds.length + " descobertas";
    setBar($("dex-count-bar"), null, petIds.length ? (found / petIds.length) * 100 : 0);
    const list = $("dex-list");
    list.replaceChildren();
    const thumbQueue = [];
    const dexOrder = petIds.slice().sort((a, b) => (meta[a] ? meta[a].dex : 999) - (meta[b] ? meta[b].dex : 999) || a.localeCompare(b));
    dexOrder.forEach((id, i) => {
      const m = meta[id] || { name: id, color: "#999999", types: [] };
      const known = owned.has(id);
      const card = document.createElement("button");
      card.type = "button";
      card.className = "dex-card" + (known ? "" : " unknown");
      card.style.setProperty("--i", String(i));
      card.style.setProperty("--c", known ? m.color : "#8a958f");
      card.disabled = !known;
      const sw = document.createElement("span");
      sw.className = "dex-art";
      sw.textContent = known ? "" : "?";
      const info = document.createElement("span");
      info.className = "dex-card-info";
      const name = document.createElement("span");
      name.className = "dex-card-name";
      name.textContent = known ? m.name : "???";
      const num = document.createElement("span");
      num.className = "dex-card-num";
      num.textContent = dexNum(id);
      info.append(name);
      if (known) {
        const dots = document.createElement("span");
        dots.className = "dex-dots";
        (m.types || []).forEach(t => {
          const d = document.createElement("i");
          d.style.background = (window.PetTypes && PetTypes.INFO[t] && PetTypes.INFO[t].color) || "#999";
          dots.append(d);
        });
        info.append(dots);
      }
      card.append(num, sw, info);
      if (known) {
        card.addEventListener("click", () => openDexDetail(id));
        thumbQueue.push([sw, id]);
      }
      list.append(card);
    });
    const step = () => {
      const job = thumbQueue.shift();
      if (!job) return;
      const [dot, sp] = job;
      const url = window.PetStage && window.THREE ? PetStage.thumbnail(window.THREE, window.PetKit, window.Pets, sp, 256, true) : null;
      if (url && dot.isConnected) {
        const img = document.createElement("img");
        img.src = url;
        img.alt = "";
        img.addEventListener("load", () => dot.classList.add("loaded"), { once: true });
        dot.append(img);
      }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  function dexNum(id) {
    const n = meta[id] && meta[id].dex < 999 ? meta[id].dex : 0;
    return "#" + String(n).padStart(3, "0");
  }

  function openDexDetail(id) {
    const fam = familyOf(id);
    if (fam.some(x => !hasPet(x))) {
      ensurePets(fam).then(() => openDexDetail(id));
      return;
    }
    const v = view();
    const m = meta[id];
    if (!m) return;
    const rows = v.party.concat(v.box).filter(p => p.species === id);
    const row = rows.find(p => p.id === v.pet) || rows.sort((a, b) => b.level - a.level)[0];
    $("dex-detail").style.setProperty("--c", m.color);
    $("dex-name").textContent = m.name;
    $("dex-types").replaceChildren(...typeTags(m.types).childNodes);
    $("dex-desc").textContent = m.description || "Ainda não há muito o que dizer sobre esta criatura.";
    const bits = [dexNum(id)];
    if (rows.length > 1) bits.push("Você tem " + rows.length + " · maior nível " + row.level);
    else if (row) bits.push("Nível " + row.level + " · " + (v.party.some(p => p.id === row.id) ? "No grupo" : "Na caixa"));
    $("dex-meta").textContent = bits.join(" · ");
    renderEvoChain(id, new Set(v.ownedSpecies));
    $("dex-list").hidden = true;
    $("dex-count-card").hidden = true;
    $("dex-detail").hidden = false;
    $("dex-back").hidden = false;
    $("dex-title").textContent = m.name;
    if (!preview) {
      preview = PetStage.create({
        canvas: $("dex-canvas"),
        THREE: window.THREE,
        kit: window.PetKit,
        Pets: window.Pets,
        reduceMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches
      });
    }
    preview.setPet(id);
    preview.setStatus({ hunger: 100, life: 100, dying: false });
    requestAnimationFrame(() => {
      preview.resize();
      preview.start();
    });
  }

  let lab = null;
  let labMove = false;
  let labIdle = true;
  let labDying = false;
  let labShiny = false;
  let labCore = null;

  const LAB_NAMES = {
    arco: "Arco voltaico", attack: "Ataque", beam: "Raio", blast: "Explosão", bless: "Bênção", bloom: "Florescer", bow: "Reverência", bubble: "Bolhas", choque: "Choque", claw: "Garra", count: "Contar", crawl: "Rastejar", cross: "Cruzar", curl: "Enrolar", curto: "Curto-circuito", dance: "Dança", eat: "Comer", eclipse: "Eclipse", flare: "Labareda", flex: "Flexionar", fly: "Voar", frost: "Nevasca", fume: "Fumaça", gills: "Guelras", hide: "Esconder", jet: "Jato", jump: "Pulo", kick: "Chute", lanterns: "Lanternas", lift: "Levantar", open: "Abrir", peek: "Espiar", psy: "Psíquico", puff: "Baforada", pulse: "Pulso", punch: "Soco", reign: "Reinar", ring: "Tocar", roar: "Rugido", roll: "Rolar", root: "Enraizar", scan: "Escanear", shadow: "Sombra", shine: "Brilho", sink: "Afundar", slam: "Pancada", sneeze: "Espirro", spark: "Faísca", spin: "Giro", splash: "Respingo", spread: "Espalhar", stomp: "Pisada", swim: "Nadar", tangle: "Embolar", toxic: "Tóxico", unwind: "Desenrolar", wag: "Abanar", wobble: "Tremida", zap: "Faísca"
  };
  function labLabel(def, k) {
    const sp = def.battle && def.battle.special && def.battle.special.action === k;
    return (LAB_NAMES[k] || k.charAt(0).toUpperCase() + k.slice(1)) + (sp ? " ★" : "");
  }

  function renderLabActions() {
    const box = $("lab-actions");
    box.replaceChildren();
    const id = $("lab-select").value;
    const def = window.Pets && Pets.find(id);
    if (!def) return;
    const add = (label, dur, fn) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "btn soft small lab-act";
      const n = document.createElement("b");
      n.textContent = label;
      b.append(n);
      if (dur) {
        const d = document.createElement("small");
        d.textContent = dur;
        b.append(d);
      }
      b.addEventListener("click", fn);
      box.append(b);
    };
    Object.keys(def.actions || {}).forEach(k => add(labLabel(def, k), def.actions[k].duration.toFixed(1) + "s", () => lab && lab.run(k)));
    add("Toque", "", () => lab && lab.interact());
  }

  function labPick(id) {
    ensurePets([id]).then(() => {
      if (!lab || $("lab-select").value !== id) return;
      labCore = null;
      lab.setCore(null);
      lab.setPet(id, labShiny);
      lab.setStatus({ hunger: 100, life: 100, dying: labDying });
      renderLabVariants();
      renderLabActions();
    });
  }

  function renderLabVariants() {
    const sel = $("lab-variant");
    const def = window.Pets && Pets.find($("lab-select").value);
    sel.replaceChildren();
    sel.hidden = !(def && def.variants === "types" && window.PetTypes);
    if (sel.hidden) return;
    const base = def.types[0];
    const add = (v, label) => {
      const op = document.createElement("option");
      op.value = v;
      op.textContent = label;
      sel.append(op);
    };
    add("", "Variante: " + PetTypes.INFO[base].name + " (padrão)");
    Object.keys(PetTypes.INFO)
      .filter(t => t !== base)
      .forEach(t => add(t, "Variante: " + PetTypes.INFO[t].name));
    sel.value = labCore || "";
  }

  function labSetShiny(on) {
    labShiny = on;
    labToggle($("lab-normal"), !on);
    labToggle($("lab-shiny"), on);
    if (lab) lab.setPet($("lab-select").value, labShiny);
  }

  function labToggle(btn, on) {
    btn.setAttribute("aria-pressed", on ? "true" : "false");
  }

  function openLab() {
    const sel = $("lab-select");
    if (!sel.options.length) {
      Object.values(meta)
        .sort((a, b) => (a.dex || 999) - (b.dex || 999))
        .forEach(m => {
          const op = document.createElement("option");
          op.value = m.id;
          op.textContent = dexNum(m.id) + " " + m.name;
          sel.append(op);
        });
      const cur = state && state.pet ? Game.speciesOf(state, state.pet) : null;
      if (cur && meta[cur]) sel.value = cur;
    }
    $("account-sheet").close();
    $("lab-sheet").showModal();
    if (!lab) {
      lab = PetStage.create({
        canvas: $("lab-canvas"),
        THREE: window.THREE,
        kit: window.PetKit,
        Pets: window.Pets,
        reduceMotion: false
      });
    }
    lab.setIdle(labIdle);
    requestAnimationFrame(() => {
      lab.resize();
      lab.start();
    });
    labPick(sel.value);
  }

  function bindLab() {
    $("lab-open").addEventListener("click", openLab);
    $("lab-select").addEventListener("change", e => labPick(e.target.value));
    $("lab-sheet").addEventListener("close", () => {
      if (lab) lab.stop();
    });
    stageGestures($("lab-preview"), () => lab, { panMode: () => labMove });
    $("lab-zoom-in").addEventListener("click", () => lab && lab.zoomBy(1.25));
    $("lab-zoom-out").addEventListener("click", () => lab && lab.zoomBy(0.8));
    $("lab-reset").addEventListener("click", () => lab && lab.resetView());
    $("lab-move").addEventListener("click", () => {
      labMove = !labMove;
      labToggle($("lab-move"), labMove);
    });
    $("lab-idle").addEventListener("click", () => {
      labIdle = !labIdle;
      labToggle($("lab-idle"), labIdle);
      if (lab) lab.setIdle(labIdle);
    });
    $("lab-normal").addEventListener("click", () => labSetShiny(false));
    $("lab-shiny").addEventListener("click", () => labSetShiny(true));
    $("lab-variant").addEventListener("change", e => {
      labCore = e.target.value || null;
      if (lab) lab.setCore(labCore);
    });
    $("lab-dying").addEventListener("click", () => {
      labDying = !labDying;
      labToggle($("lab-dying"), labDying);
      if (lab) lab.setStatus({ hunger: labDying ? 10 : 100, life: labDying ? 5 : 100, dying: labDying });
    });
  }

  function renderEvoChain(id, owned) {
    let first = id;
    const seen = new Set([id]);
    for (;;) {
      const pre = petIds.find(o => nextForms(o).includes(first));
      if (!pre || seen.has(pre)) break;
      seen.add(pre);
      first = pre;
    }
    const stages = [[{ sp: first, from: null }]];
    const used = new Set([first]);
    while (stages.length < 6) {
      const nx = [];
      stages[stages.length - 1].forEach(({ sp }) => {
        nextForms(sp).forEach(c => {
          if (used.has(c)) return;
          used.add(c);
          nx.push({ sp: c, from: sp });
        });
      });
      if (!nx.length) break;
      stages.push(nx);
    }
    $("dex-evo").hidden = stages.length < 2;
    const box = $("dex-evo-chain");
    box.replaceChildren();
    if (stages.length < 2) return;
    let n = 0;
    stages.forEach((items, si) => {
      const col = document.createElement("div");
      col.className = "evo-stage";
      items.forEach(({ sp, from }) => {
        const step = document.createElement("div");
        step.className = "evo-step";
        if (from) {
          const arrow = document.createElement("span");
          arrow.className = "evo-arrow";
          arrow.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
          const lv = document.createElement("span");
          lv.className = "evo-lv";
          const pm = meta[from];
          let txt = pm.evolveLevel ? "Nv " + pm.evolveLevel : "";
          lv.textContent = txt;
          arrow.append(lv);
          step.append(arrow);
        }
        const known = owned.has(sp);
        const node = document.createElement("button");
        node.type = "button";
        node.className = "evo-node" + (sp === id ? " current" : "") + (known ? "" : " unknown");
        node.style.setProperty("--c", meta[sp].color);
        node.style.setProperty("--i", String(n++));
        node.disabled = !known || sp === id;
        const circle = document.createElement("span");
        circle.className = "evo-circle";
        const url = PetStage.thumbnail(window.THREE, window.PetKit, window.Pets, sp, 256, true);
        if (url) {
          const img = document.createElement("img");
          img.src = url;
          img.alt = known ? meta[sp].name : "Criatura desconhecida";
          circle.append(img);
        }
        const name = document.createElement("span");
        name.className = "evo-name";
        name.textContent = known ? meta[sp].name : "???";
        node.append(circle, name);
        if (known && sp !== id) node.addEventListener("click", () => openDexDetail(sp));
        step.append(node);
        col.append(step);
      });
      box.append(col);
      if (si === 0) col.classList.add("first");
    });
  }

  function closeDexDetail() {
    if (preview) preview.stop();
    $("dex-detail").hidden = true;
    $("dex-list").hidden = false;
    $("dex-count-card").hidden = false;
    $("dex-back").hidden = true;
    $("dex-title").textContent = "Dex";
  }

  const reduce = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function makeStage(canvasId) {
    return PetStage.create({
      canvas: $(canvasId),
      THREE: window.THREE,
      kit: window.PetKit,
      Pets: window.Pets,
      reduceMotion: reduce()
    });
  }

  function stageGestures(el, getStage, o = {}) {
    const pts = new Map();
    let mode = null;
    let pinch = null;
    const measure = () => {
      const [a, b] = [...pts.values()];
      return { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    };
    el.addEventListener("pointerdown", e => {
      const st = getStage();
      if (!st) return;
      try {
        el.setPointerCapture(e.pointerId);
      } catch (_) {
        mode = mode || null;
      }
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 1) {
        mode = e.button === 2 || e.shiftKey || (o.panMode && o.panMode()) ? "pan" : "spin";
        if (mode === "spin") st.spin.begin();
      } else if (pts.size === 2) {
        if (mode === "spin") st.spin.end();
        mode = "pinch";
        pinch = measure();
      }
    });
    el.addEventListener("pointermove", e => {
      const st = getStage();
      const prev = pts.get(e.pointerId);
      if (!st || !prev) return;
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      prev.x = e.clientX;
      prev.y = e.clientY;
      if (mode === "spin" && pts.size === 1) st.spin.drag(dx, dy);
      else if (mode === "pan" && pts.size === 1) st.panBy(dx, dy);
      else if (mode === "pinch" && pts.size >= 2) {
        const g = measure();
        if (pinch.d > 8 && g.d > 8) st.zoomBy(g.d / pinch.d);
        st.panBy(g.x - pinch.x, g.y - pinch.y);
        pinch = g;
      }
    });
    const up = e => {
      const st = getStage();
      if (!pts.has(e.pointerId)) return;
      pts.delete(e.pointerId);
      if (pts.size === 0) {
        if (mode === "spin" && st) st.spin.end();
        mode = null;
      } else if (mode === "pinch" && pts.size === 1) mode = "hold";
    };
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener(
      "wheel",
      e => {
        const st = getStage();
        if (!st) return;
        e.preventDefault();
        st.zoomBy(Math.exp(-e.deltaY * 0.001));
      },
      { passive: false }
    );
    el.addEventListener("contextmenu", e => e.preventDefault());
    el.addEventListener("dblclick", () => {
      const st = getStage();
      if (st) st.resetView();
    });
  }

  function dragSpin(el, getStage, onTap) {
    let down = false;
    let x = 0;
    let y = 0;
    let sx = 0;
    let sy = 0;
    el.addEventListener("pointerdown", e => {
      const st = getStage();
      if (!st) return;
      down = true;
      x = e.clientX;
      y = e.clientY;
      sx = x;
      sy = y;
      try {
        el.setPointerCapture(e.pointerId);
      } catch (_) {
        down = true;
      }
      st.spin.begin();
    });
    el.addEventListener("pointermove", e => {
      const st = getStage();
      if (!down || !st) return;
      st.spin.drag(e.clientX - x, e.clientY - y);
      x = e.clientX;
      y = e.clientY;
    });
    const up = e => {
      const st = getStage();
      if (down && st) st.spin.end();
      const tap = down && e && e.type === "pointerup" && Math.abs(e.clientX - sx) + Math.abs(e.clientY - sy) < 10;
      down = false;
      if (tap && onTap) onTap();
    };
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
  }

  function hatchLabel(wrap, text, cls) {
    let label = wrap.querySelector(".hatch-text");
    if (!label) {
      label = document.createElement("p");
      label.className = "hatch-text";
      wrap.append(label);
    }
    label.hidden = !text;
    label.textContent = text || "";
    label.className = "hatch-text" + (cls ? " " + cls : "");
    void label.offsetWidth;
    return label;
  }

  const TAP_TEXT = ["Toque no ovo 3 vezes!", "Rachou!", "Está brilhando!", "Lá vem!"];

  function tapEgg(st, wrap, species, onDone, prep) {
    if (!st || !st.hasEgg() || st.eggCracks() >= 3) return;
    const level = st.eggTap();
    hatchLabel(wrap, TAP_TEXT[level], level % 2 ? "again" : "");
    wrap.classList.remove("knock");
    void wrap.offsetWidth;
    wrap.classList.add("knock");
    if (level >= 3) {
      const r = prep ? prep() : null;
      setTimeout(() => runHatch(st, wrap, species, () => onDone && onDone(r), r), 600);
    }
  }

  function baseIds() {
    return petIds.filter(id => !petIds.some(o => nextForms(o).includes(id)));
  }

  function route() {
    if (!state) return;
    if (Game.needsStarter(state)) {
      if (cloud && cloud.signedIn() && !firstSyncDone) {
        $("loading-text").textContent = account.offline ? "Sem conexão. Tentando de novo..." : "Sincronizando...";
        showView("loading");
        return;
      }
      enterStarter();
      return;
    }
    if (!$("starter-view").hidden && (starterEgg || !$("starter-done").hidden)) return;
    if ($("game-view").hidden) {
      showView("game");
      lastPetId = null;
    }
    render();
    maybeDaily();
  }

  function enterStarter() {
    if (!$("starter-view").hidden) return;
    showView("starter");
    if (!starterStage) starterStage = makeStage("starter-canvas");
    $("starter-pick").hidden = false;
    $("starter-done").hidden = true;
    renderStarter();
    requestAnimationFrame(() => {
      starterStage.resize();
      starterStage.start();
    });
  }

  function renderStarter() {
    const list = Game.C.STARTERS.filter(id => meta[id]);
    const id = list[starterSel] || list[0];
    const m = meta[id];
    const box = $("starter-options");
    box.replaceChildren();
    list.forEach((sid, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "starter-option";
      b.setAttribute("role", "radio");
      b.setAttribute("aria-checked", String(i === starterSel));
      b.style.setProperty("--c", meta[sid].color);
      b.style.setProperty("--i", String(i));
      const dot = document.createElement("span");
      dot.className = "dot";
      dot.style.background = meta[sid].color;
      const name = document.createElement("span");
      name.textContent = meta[sid].name;
      b.append(dot, name);
      b.addEventListener("click", () => {
        starterSel = i;
        renderStarter();
      });
      box.append(b);
    });
    document.documentElement.style.setProperty("--pet", m.color);
    $("starter-types").replaceChildren(...typeTags(m.types).childNodes);
    $("starter-desc").textContent = m.description;
    $("starter-go").textContent = "Escolher " + m.name;
    starterStage.setEgg(null);
    starterStage.setPet(id);
  }

  function runHatch(st, wrap, species, onDone, r) {
    const name = meta[species] ? meta[species].name : species;
    const rare = !!(r && r.variant);
    hatchLabel(wrap, "Vai nascer!", "again");
    wrap.classList.remove("burst", "knock");
    wrap.classList.add("hatching", "shake-3");
    st.hatch(
      species,
      () => {
        setTimeout(() => {
          wrap.classList.remove("burst");
          hatchLabel(wrap, "");
        }, 2200);
        if (onDone) onDone();
      },
      () => {
        wrap.classList.remove("shake-3", "hatching");
        void wrap.offsetWidth;
        wrap.classList.add("burst");
        hatchLabel(wrap, name + "!", "reveal");
        if (rare) {
          sparkle(wrap, wrap, "#fff1a8");
          setTimeout(() => hatchLabel(wrap, "Uma cor rara!", "reveal"), 1100);
        }
      },
      rare
    );
  }

  function chooseStarter() {
    const list = Game.C.STARTERS.filter(id => meta[id]);
    const id = list[starterSel] || list[0];
    const r = Game.chooseStarter(state, id);
    if (!r.changed) {
      route();
      return;
    }
    saveState();
    scheduleSync();
    $("starter-pick").hidden = true;
    starterStage.setEgg(meta[id].types && meta[id].types[0] ? { type: meta[id].types[0] } : { color: meta[id].color });
    starterEgg = id;
    hatchLabel($("starter-wrap"), TAP_TEXT[0]);
  }

  const fmtTime = ms => {
    const sec = Math.ceil(ms / 1000);
    if (sec >= 3600) return Math.floor(sec / 3600) + ":" + String(Math.floor((sec % 3600) / 60)).padStart(2, "0") + ":" + String(sec % 60).padStart(2, "0");
    return Math.floor(sec / 60) + ":" + String(sec % 60).padStart(2, "0");
  };

  function slotEgg(i) {
    return state.eggs.find(e => e.slot === i) || null;
  }

  const TIER_LOOK = { common: { type: "mystery", tier: "common", tint: "#9c8cc4" }, rare: { type: "mystery", tier: "rare", tint: "#6f8fc8" }, legendary: { type: "mystery", tier: "legendary", tint: "#c08a2a" } };

  function eggLook(e) {
    const m = e && meta[e.species];
    return m && m.types && m.types[0] ? { type: m.types[0], tier: e.tier || "common" } : { color: "#999999" };
  }

  function eggArt(node, look) {
    const key = typeof look === "string" ? look : look.type ? look.type + ":" + look.tier + ":" + (look.tint || "") : look.color;
    if (node.dataset.c === key && node.querySelector("img")) return;
    const url = window.PetStage && window.THREE && PetStage.eggThumbnail ? PetStage.eggThumbnail(window.THREE, look, 160) : null;
    if (!url) return;
    node.dataset.c = key;
    node.replaceChildren();
    const img = document.createElement("img");
    img.src = url;
    img.alt = "";
    node.append(img);
    node.classList.add("egg3d");
  }

  function miniEgg(look) {
    const egg = document.createElement("span");
    egg.className = "mini-egg";
    egg.style.setProperty("--c", typeof look === "string" ? look : look.color || "#c48ae8");
    eggArt(egg, look);
    return egg;
  }

  function openEggs() {
    eggTab = "inc";
    const first = [0, 1, 2].find(i => slotEgg(i));
    eggSlot = first === undefined ? 0 : first;
    shownEggId = undefined;
    revealing = false;
    dupeFor = null;
    $("egg-dupe").hidden = true;
    if (!eggStage) eggStage = makeStage("egg-canvas");
    renderEggs();
    $("egg-sheet").showModal();
    requestAnimationFrame(() => {
      eggStage.resize();
      eggStage.start();
    });
    clearInterval(eggTicker);
    eggTicker = setInterval(tickEggs, 500);
  }

  function renderEggs() {
    Game.catchUp(state);
    [["inc", "egg-incubator"], ["inv", "egg-inventory"]].forEach(([k, pane]) => {
      $("tab-" + k).setAttribute("aria-selected", String(eggTab === k));
      $(pane).hidden = eggTab !== k;
    });
    const slots = $("egg-slots");
    slots.replaceChildren();
    for (let i = 0; i < Game.C.INCUBATOR_SLOTS; i++) {
      const e = slotEgg(i);
      const b = document.createElement("button");
      b.type = "button";
      b.className = "egg-slot" + (e ? "" : " empty");
      b.setAttribute("aria-pressed", String(i === eggSlot));
      if (e) {
        b.append(miniEgg(eggLook(e)));
        const sb = document.createElement("span");
        sb.className = "sbar";
        const si = document.createElement("i");
        si.id = "slot-bar-" + i;
        si.style.width = Math.max(0, Math.min(100, eggProgressOf(e) * 100)) + "%";
        sb.append(si);
        const tm = document.createElement("span");
        tm.className = "slot-time";
        tm.id = "slot-time-" + i;
        tm.textContent = e.left <= 0 ? "Pronto!" : fmtTime(e.left);
        b.append(sb, tm);
      } else {
        const plus = document.createElement("span");
        plus.className = "slot-plus";
        plus.textContent = "+";
        const tm = document.createElement("span");
        tm.className = "slot-time";
        tm.textContent = "Vazio";
        b.append(plus, tm);
      }
      b.addEventListener("click", () => {
        if (revealing) revealing = false;
        eggSlot = i;
        renderEggs();
      });
      slots.append(b);
    }
    const used = [0, 1, 2].filter(i => slotEgg(i)).length;
    $("egg-slots-count").textContent = used + " de " + Game.C.INCUBATOR_SLOTS + " ocupadas";
    syncEggStage();
    tickEggs();

    const inv = state.eggs.filter(e => e.slot === null);
    const full = [0, 1, 2].every(i => slotEgg(i));
    $("inv-hint").textContent = inv.length
      ? full
        ? "A chocadeira está cheia. Espere um ovo chocar para colocar outro."
        : ""
      : "Nenhum ovo guardado. Compre ovos na loja da mochila.";
    const list = $("egg-list");
    list.replaceChildren();
    inv.forEach((e, k) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "item enter";
      b.style.setProperty("--i", String(k));
      const info = document.createElement("span");
      info.className = "info";
      const name = document.createElement("span");
      name.className = "name-line";
      name.textContent = Game.C.EGG_TIERS[e.tier || "common"].name;
      info.append(name);
      b.append(miniEgg(eggLook(e)), info);
      b.addEventListener("click", () => {
        const r = Game.incubate(state, e.id);
        if (!r.changed) {
          showToast("A chocadeira está cheia.");
          return;
        }
        saveState();
        scheduleSync();
        eggSlot = r.slot;
        eggTab = "inc";
        revealing = false;
        renderEggs();
        render();
      });
      list.append(b);
    });
  }

  function eggProgressOf(e) {
    const total = (Game.C.EGG_TIERS[e.tier || "common"] || Game.C.EGG_TIERS.common).ms;
    return Math.max(0, Math.min(1, 1 - e.left / total));
  }

  function syncEggStage() {
    if (!eggStage || revealing) return;
    const e = slotEgg(eggSlot);
    $("egg-empty").hidden = !!e;
    if (!e) {
      if (shownEggId !== null) {
        eggStage.setEgg(null);
        eggStage.setPet(null);
        shownEggId = null;
      }
      return;
    }
    if (shownEggId !== e.id) {
      eggStage.setPet(null);
      eggStage.setEgg(Object.assign(eggLook(e), { nest: true, care: e.care, species: e.species, progress: eggProgressOf(e) }));
      shownEggId = e.id;
    }
  }

  function tickEggs() {
    if (!state) return;
    Game.catchUp(state);
    for (let i = 0; i < Game.C.INCUBATOR_SLOTS; i++) {
      const e = slotEgg(i);
      const el = $("slot-time-" + i);
      if (e && el) el.textContent = e.left <= 0 ? "Pronto!" : fmtTime(e.left);
      const sb = $("slot-bar-" + i);
      if (e && sb) sb.style.width = Math.max(0, Math.min(100, eggProgressOf(e) * 100)) + "%";
    }
    const e = slotEgg(eggSlot);
    const has = !!e && !revealing;
    $("egg-controls").hidden = (!has && !revealing) || !!dupeFor;
    if (revealing) return;
    if (!e) return;
    setBar($("care-bar"), $("care-val"), e.care);
    $("care-bar").dataset.level = barLevel(e.care);
    if (eggStage) {
      eggStage.setEggCare(e.care);
      eggStage.setEggProgress(eggProgressOf(e));
    }
    $("egg-timer").textContent = e.left <= 0 ? "" : "Choca em " + fmtTime(e.left);
    $("egg-hint").textContent = "";
    $("egg-clean").disabled = e.left <= 0 || e.care >= 99.5;
    $("egg-play").disabled = e.left <= 0 || e.care >= 99.5;
    if (e.left <= 0 && eggStage && eggStage.hasEgg() && shownEggId === e.id && eggStage.eggCracks() === 0) {
      const lbl = $("egg-wrap").querySelector(".hatch-text");
      if (!lbl || lbl.hidden) hatchLabel($("egg-wrap"), TAP_TEXT[0]);
    }
  }

  function tapIncubatorEgg() {
    const e = slotEgg(eggSlot);
    if (!e || revealing || e.left > 0 || !eggStage || !eggStage.hasEgg()) return;
    if (eggStage.eggCracks() >= 2) {
      revealing = true;
      $("egg-clean").disabled = true;
      $("egg-play").disabled = true;
      $("egg-hint").textContent = "";
    }
    tapEgg(
      eggStage,
      $("egg-wrap"),
      e.species,
      r => finishHatch(r, e.species),
      () => {
        const r = Game.hatchEgg(state, e.id);
        if (r.changed) {
          saveState();
          scheduleSync();
        }
        return r;
      }
    );
  }

  function lineOf(species) {
    const out = [species];
    for (let i = 0; i < out.length; i++) nextForms(out[i]).forEach(x => !out.includes(x) && out.push(x));
    return out;
  }

  function showDupe(r) {
    const box = $("egg-dupe");
    const name = meta[r.species] ? meta[r.species].name : r.species;
    const t = Game.C.EGG_TIERS[r.tier] || Game.C.EGG_TIERS.common;
    const line = lineOf(r.species);
    const mates = state.owned.filter(u => u !== r.uid && line.includes(Game.speciesOf(state, u)));
    const mate = mates.sort((a, b) => Game.levelOf(state, b) - Game.levelOf(state, a))[0];
    box.replaceChildren();
    const p = document.createElement("p");
    p.textContent = "Você já tinha " + name + ". O que fazer com o novo?";
    const row = document.createElement("div");
    row.className = "btn-row";
    const mk = (label, fn) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "btn primary";
      b.innerHTML = label;
      b.addEventListener("click", fn);
      row.append(b);
    };
    const close = () => {
      dupeFor = null;
      box.hidden = true;
      renderEggs();
    };
    const convert = (mode, target) => {
      const res = Game.convertDupe(state, r.uid, mode, target, line);
      if (!res.changed) return sfx("deny");
      saveState();
      scheduleSync();
      sfx(mode === "coins" ? "coins" : "levelup");
      showToast(mode === "coins" ? "+" + res.coins + " moedas" : meta[Game.speciesOf(state, target)].name + " ganhou " + res.xp + " de XP" + (res.levels ? " e subiu para o nível " + res.level : "") + "!");
      render();
      close();
    };
    mk("Ficar com ele", close);
    mk('<i class="coin" aria-hidden="true"></i><span>Trocar por ' + t.dupCoins + "</span>", () => convert("coins"));
    if (mate) mk("<span>" + t.dupXp + " XP para " + (meta[Game.speciesOf(state, mate)] || {}).name + "</span>", () => convert("xp", mate));
    box.append(p, row);
    dupeFor = r.uid;
    box.hidden = false;
    $("egg-controls").hidden = true;
  }

  function finishHatch(r, species) {
    r = r || { changed: false };
    if (r.changed) render();
    shownEggId = null;
    const name = meta[species] ? meta[species].name : species;
    $("egg-timer").textContent = "";
    showToast(name + " nasceu e foi para " + (r.uid && state.party.includes(r.uid) ? "o seu grupo" : "a caixa") + "!");
    if (r.changed && r.dupe && state.owned.includes(r.uid)) showDupe(r);
    const slots = $("egg-slots");
    const btn = slots.children[eggSlot];
    if (btn) {
      btn.classList.add("empty");
      btn.replaceChildren();
      const tm = document.createElement("span");
      tm.className = "slot-time";
      tm.textContent = "Vazio";
      btn.append(tm);
    }
  }

  function nextForms(id) {
    const m = meta[id];
    if (!m) return [];
    const list = m.evolveBranches ? [m.evolveBranches.happy, m.evolveBranches.sad] : [m.evolvesTo];
    return list.filter(x => x && meta[x]);
  }

  function evolveTarget() {
    if (!state || !state.pet) return null;
    const m = meta[Game.speciesOf(state)];
    const target = Game.evolveTarget(m, state);
    if (!target || !meta[target] || !m.evolveLevel) return null;
    return Game.canEvolve(state, state.pet, target, m.evolveLevel) ? target : null;
  }

  function checkEvolution() {
    if (evolvingNow || !state || !stage || !state.pet || $("game-view").hidden) return;
    const id = state.pet;
    const m = meta[Game.speciesOf(state)];
    const target = evolveTarget();
    if (!target) return;
    $("evolve-btn").hidden = true;
    const to = meta[target];
    evolvingNow = true;
    const wrap = $("stage-wrap");
    ["feed", "treat", "party-btn", "feed-all", "ball-btn", "call-btn", "pet-btn"].forEach(b => ($(b).disabled = true));
    cardOpen = false;
    $("pet-card").hidden = true;
    if (habitat) {
      habitat.select(null);
      habitat.hide(id, true);
    }
    stage.setCore(Game.coreOf(state));
    stage.setPet(Game.speciesOf(state), isVariant(state.pet));
    wrap.classList.add("evolving");
    stage.resize();
    stage.start();
    hatchLabel(wrap, "Hã? " + m.name + " está evoluindo!");
    wrap.classList.remove("burst");
    wrap.classList.add("hatching", "shake-1");
    const t1 = setTimeout(() => wrap.classList.replace("shake-1", "shake-2"), 2200);
    const t2 = setTimeout(() => wrap.classList.replace("shake-2", "shake-3"), 3400);
    stage.evolve(
      target,
      () => {
        const r = Game.evolve(state, id, target, m.evolveLevel);
        evolvingNow = false;
        if (r.changed) {
          saveState();
          scheduleSync();
        }
        lastPetId = state.pet + ":" + Game.speciesOf(state);
        ["party-btn", "ball-btn", "call-btn", "pet-btn"].forEach(b => ($(b).disabled = false));
        setTimeout(() => {
          wrap.classList.remove("burst", "evolving");
          hatchLabel(wrap, "");
          stage.stop();
          if (habitat) habitat.hide(id, false);
          render();
        }, 2000);
        showToast(m.name + " evoluiu para " + to.name + "!");
        render();
      },
      () => {
        clearTimeout(t1);
        clearTimeout(t2);
        wrap.classList.remove("shake-1", "shake-2", "shake-3", "hatching");
        void wrap.offsetWidth;
        wrap.classList.add("burst");
        hatchLabel(wrap, to.name + "!", "reveal");
        document.documentElement.style.setProperty("--pet", to.color);
      }
    );
  }

  function itemIcon(id) {
    const el = document.createElement("span");
    el.className = "item-ico";
    el.innerHTML = '<svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true">' + (ITEM_ICONS[id] || "") + "</svg>";
    return el;
  }

  function itemEffect(it) {
    const parts = [];
    if (it.revive) parts.push("Tira do estado Morrendo");
    if (it.hunger) parts.push(it.hunger >= 100 ? "Fome cheia" : "+" + it.hunger + " fome");
    if (it.life && !it.revive) parts.push(it.life >= 100 ? "Vida cheia" : "+" + it.life + " vida");
    if (it.joy) parts.push(it.joy >= 100 ? "Felicidade cheia" : "+" + it.joy + " felicidade");
    if (it.joyLock) parts.push("não cai por " + Math.round(it.joyLock / 60) + " h");
    if (it.all) parts.push("todo o grupo");
    if (it.train) parts.push("XP em dobro nas próximas " + it.train + " vitórias");
    if (it.xp) parts.push("+" + it.xp + " XP");
    if (!parts.length && it.sell) parts.push("Vale " + it.sell + " moedas");
    return parts.join(" · ");
  }

  function itemRow(id, it, extra) {
    const el = document.createElement("div");
    el.className = "item";
    const info = document.createElement("span");
    info.className = "info";
    const line = document.createElement("span");
    line.className = "name-line";
    const name = document.createElement("span");
    name.textContent = it.name;
    line.append(name);
    if (extra) {
      const c = document.createElement("span");
      c.className = "lv";
      c.textContent = extra;
      line.append(c);
    }
    const eff = document.createElement("span");
    eff.className = "lv";
    eff.textContent = itemEffect(it);
    info.append(line, eff);
    el.append(itemIcon(id), info);
    return el;
  }

  function lootText(r) {
    const parts = [r.coins + " moedas"];
    Object.keys(r.items || {}).forEach(k => parts.push(Game.ITEMS[k].name + (r.items[k] > 1 ? " x" + r.items[k] : "")));
    return parts.join(", ");
  }

  const sfx = (name, x) => window.Sfx && window.Sfx.play(name, x);

  function buzz(ms) {
    try {
      if (navigator.vibrate) navigator.vibrate(ms);
    } catch (err) {}
  }

  function setBagCoins(value, animate) {
    const el = $("bag-coins");
    if (!el.firstChild || el.firstChild.nodeType !== 3) el.prepend(document.createTextNode(""));
    const txt = el.firstChild;
    cancelAnimationFrame(coinAnim);
    if (!animate || shownCoins === null || shownCoins === value) {
      shownCoins = value;
      txt.nodeValue = value.toLocaleString("pt-BR");
      return;
    }
    const from = shownCoins;
    if (value > from) sfx("coins");
    const t0 = performance.now();
    const step = now => {
      const k = Math.max(0, Math.min(1, (now - t0) / 650));
      const e = 1 - Math.pow(1 - k, 3);
      shownCoins = Math.round(from + (value - from) * e);
      txt.nodeValue = shownCoins.toLocaleString("pt-BR");
      if (k < 1) coinAnim = requestAnimationFrame(step);
      else coinAnim = 0;
    };
    coinAnim = requestAnimationFrame(step);
    el.classList.remove("spend");
    void el.offsetWidth;
    el.classList.add("spend");
    const d = document.createElement("span");
    d.className = "coin-delta";
    d.textContent = (value < from ? "-" : "+") + Math.abs(value - from);
    el.append(d);
    setTimeout(() => d.remove(), 1000);
  }

  function relRect(host, el) {
    const r = el.getBoundingClientRect();
    const h = host.getBoundingClientRect();
    return { x: r.left - h.left - host.clientLeft + host.scrollLeft, y: r.top - h.top - host.clientTop + host.scrollTop, w: r.width, h: r.height };
  }

  function flyTo(node, fromEl, toEl, onDone) {
    const host = fromEl.closest("dialog") || document.body;
    const a = relRect(host, fromEl);
    const b = relRect(host, toEl);
    node.classList.add("fly");
    host.append(node);
    const nw = node.offsetWidth || 30;
    const nh = node.offsetHeight || 30;
    const x0 = a.x + a.w / 2 - nw / 2;
    const y0 = a.y + a.h / 2 - nh / 2;
    const x1 = b.x + b.w / 2 - nw / 2;
    const y1 = b.y + b.h / 2 - nh / 2;
    const lift = Math.min(y0, y1) - 70;
    node.style.left = "0px";
    node.style.top = "0px";
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !node.animate) {
      node.remove();
      if (onDone) onDone();
      return;
    }
    const pts = [];
    for (let i = 0; i <= 12; i++) {
      const k = i / 12;
      const x = x0 + (x1 - x0) * k;
      const y = (1 - k) * (1 - k) * y0 + 2 * (1 - k) * k * lift + k * k * y1;
      const sc = i === 0 ? 0.6 : 1.25 - k * 0.7;
      pts.push({ transform: "translate(" + x + "px," + y + "px) scale(" + sc + ")", opacity: k > 0.9 ? 0.3 : 1 });
    }
    const an = node.animate(pts, { duration: 700, easing: "cubic-bezier(0.4, 0, 0.6, 1)", fill: "forwards" });
    let finished = false;
    const fin = () => {
      if (finished) return;
      finished = true;
      node.remove();
      toEl.classList.remove("got");
      void toEl.offsetWidth;
      toEl.classList.add("got");
      if (onDone) onDone();
    };
    an.onfinish = fin;
    setTimeout(fin, 800);
  }

  function sparkle(host, el, color) {
    const r = relRect(host, el);
    for (let i = 0; i < 12; i++) {
      const p = document.createElement("span");
      p.className = "spark";
      p.style.left = r.x + r.w / 2 + "px";
      p.style.top = r.y + r.h / 2 + "px";
      p.style.background = color || "var(--warn)";
      const a = (i / 12) * Math.PI * 2;
      const d = 40 + (i % 3) * 18;
      p.style.setProperty("--dx", Math.cos(a) * d + "px");
      p.style.setProperty("--dy", Math.sin(a) * d + "px");
      host.append(p);
      setTimeout(() => p.remove(), 800);
    }
  }

  function showBagNew() {
    ["bag-new", "menu-bag-new"].forEach(id => {
      const el = $(id);
      el.textContent = "+" + bagNew;
      el.hidden = bagNew <= 0;
      el.classList.remove("got");
      void el.offsetWidth;
      el.classList.add("got");
    });
  }

  function openShop(t) {
    shopTab = t || "items";
    shownCoins = null;
    if ($("bag-sheet").open) $("bag-sheet").close();
    renderShop();
    $("shop-sheet").showModal();
  }

  function openBag() {
    bagNew = 0;
    showBagNew();
    if ($("shop-sheet").open) $("shop-sheet").close();
    renderBag();
    $("bag-sheet").showModal();
  }

  const TIER_TEXT = { common: "Choca em 10 minutos.", rare: "Choca em 1 hora. Só nascem criaturas raras.", legendary: "Choca em 4 horas. Prêmio do 7º dia seguido da recompensa diária." };

  function renderEggOffers() {
    const box = $("egg-offers");
    const tiers = Object.keys(Game.C.EGG_TIERS);
    if (box.children.length !== tiers.length) {
      box.replaceChildren();
      tiers.forEach(k => {
        const t = Game.C.EGG_TIERS[k];
        const card = document.createElement("div");
        card.className = "shop-card egg-offer tier-" + k;
        card.dataset.tier = k;
        const art = document.createElement("span");
        art.className = "mini-egg big";
        art.style.setProperty("--c", TIER_LOOK[k].tint);
        eggArt(art, TIER_LOOK[k]);
        const txt = document.createElement("div");
        const h = document.createElement("h3");
        h.textContent = t.name;
        const p = document.createElement("p");
        p.className = "hint";
        p.textContent = TIER_TEXT[k];
        txt.append(h, p);
        card.append(art, txt);
        if (t.price) {
          const b = document.createElement("button");
          b.type = "button";
          b.className = "btn primary egg-buy";
          b.addEventListener("click", () => buyEggTier(k, art));
          card.append(b);
        }
        box.append(card);
      });
    }
    box.querySelectorAll(".egg-offer").forEach(card => {
      const k = card.dataset.tier;
      const t = Game.C.EGG_TIERS[k];
      const b = card.querySelector(".egg-buy");
      if (!b) return;
      const done = bought["egg-" + k] && bought["egg-" + k] > Date.now();
      b.disabled = !done && (state.coins < t.price || !Game.eggPool(state, baseIds(), k).length);
      if (done) b.textContent = "Comprado!";
      else b.innerHTML = '<i class="coin" aria-hidden="true"></i><span>' + t.price + "</span>";
      b.classList.toggle("bought", !!done);
    });
  }

  function buyEggTier(k, art) {
    if (bought["egg-" + k] && bought["egg-" + k] > Date.now()) return;
    const before = state.coins;
    const r = Game.buyEgg(state, baseIds(), Date.now(), Math.random, k);
    if (!r.changed) return sfx("deny");
    ensurePets(neededPets());
    saveState();
    scheduleSync();
    sfx("buy");
    buzz([15, 40, 25]);
    shownCoins = before;
    setBagCoins(state.coins, true);
    bought["egg-" + k] = Date.now() + 1100;
    setTimeout(() => $("shop-sheet").open && renderShop(), 1150);
    art.classList.remove("hatch-hop");
    void art.offsetWidth;
    art.classList.add("hatch-hop");
    sparkle($("shop-sheet"), art, k === "rare" ? "#bcd2ff" : "#ffe7a8");
    const mini = miniEgg(TIER_LOOK[k]);
    setTimeout(() => flyTo(mini, art, $("egg-owned")), 260);
    renderShop();
    render();
  }

  function renderShop() {
    Game.catchUp(state);
    if (!coinAnim || shownCoins === state.coins) setBagCoins(state.coins, false);
    $("tab-store").setAttribute("aria-selected", String(shopTab === "items"));
    $("tab-eggstore").setAttribute("aria-selected", String(shopTab === "eggs"));
    $("store-list").hidden = shopTab !== "items";
    $("store-hint").hidden = shopTab !== "items";
    $("egg-store").hidden = shopTab !== "eggs";
    renderEggOffers();
    const waiting = state.eggs.filter(e => e.slot === null).length;
    $("egg-owned").textContent = waiting ? (waiting === 1 ? "1 ovo esperando no inventário" : waiting + " ovos esperando no inventário") : "";
    $("shop-hint").textContent = "";
    $("store-hint").textContent = "";
    const store = $("store-list");
    store.replaceChildren();
    if (Game.offerList) {
      const offers = Game.offerList(state);
      const head = document.createElement("div");
      head.className = "sec-plate";
      const left = Math.max(0, offers.length ? offers[0].endsAt - Date.now() : 0);
      const hh = Math.floor(left / 3600000);
      const mm = Math.floor((left % 3600000) / 60000);
      head.append(Object.assign(document.createElement("span"), { textContent: "Ofertas do dia" }), Object.assign(document.createElement("span"), { textContent: "Renova em " + (hh ? hh + " h " + String(mm).padStart(2, "0") + " min" : mm + " min") }));
      store.append(head);
      offers.forEach(o => {
        const it = Game.ITEMS[o.item];
        const key = "offer-" + o.i;
        const el = itemRow(o.item, it, o.n > 1 ? "x" + o.n : "");
        el.classList.add("offer");
        const tag = document.createElement("span");
        tag.className = "offer-left";
        tag.textContent = o.left ? (o.left === 1 ? "Resta 1" : "Restam " + o.left) : "Esgotado";
        el.querySelector(".name-line").append(tag);
        const buy = document.createElement("button");
        buy.type = "button";
        buy.className = "btn primary small";
        const done = bought[key] && bought[key] > Date.now();
        if (done) buy.textContent = "Comprado!";
        else if (!o.left) buy.textContent = "Esgotado";
        else buy.innerHTML = (o.full > o.price ? "<s>" + o.full + "</s>" : "") + '<i class="coin" aria-hidden="true"></i><span>' + o.price + "</span>";
        buy.classList.toggle("bought", !!done);
        buy.setAttribute("aria-label", "Comprar " + it.name + (o.n > 1 ? " x" + o.n : "") + " por " + o.price + " moedas");
        buy.disabled = !done && (!o.left || state.coins < o.price);
        buy.addEventListener("click", () => {
          const before = state.coins;
          const r = Game.buyOffer(state, o.i);
          if (!r.changed) return sfx("deny");
          saveState();
          scheduleSync();
          sfx("buy");
          buzz(18);
          shownCoins = before;
          setBagCoins(state.coins, true);
          bought[key] = Date.now() + 900;
          setTimeout(() => $("shop-sheet").open && renderShop(), 950);
          flyTo(itemIcon(o.item), el.querySelector(".item-ico"), $("shop-bag"), () => {
            bagNew += r.n;
            showBagNew();
          });
          renderShop();
          render();
        });
        el.append(buy);
        store.append(el);
      });
      const head2 = document.createElement("div");
      head2.className = "sec-plate";
      head2.append(Object.assign(document.createElement("span"), { textContent: "Sempre à venda" }));
      store.append(head2);
    }
    Object.keys(Game.ITEMS).filter(k => Game.ITEMS[k].price).forEach(k => {
      const it = Game.ITEMS[k];
      const el = itemRow(k, it, state.inventory[k] ? "tem " + state.inventory[k] : "");
      const buy = document.createElement("button");
      buy.type = "button";
      buy.className = "btn primary small";
      const done = bought[k] && bought[k] > Date.now();
      if (done) buy.textContent = "Comprado!";
      else buy.innerHTML = '<i class="coin" aria-hidden="true"></i><span>' + it.price + "</span>";
      buy.classList.toggle("bought", !!done);
      buy.setAttribute("aria-label", "Comprar " + it.name + " por " + it.price + " moedas");
      buy.disabled = state.coins < it.price;
      buy.addEventListener("click", () => {
        const before = state.coins;
        const r = Game.buyItem(state, k);
        if (!r.changed) return sfx("deny");
        saveState();
        scheduleSync();
        sfx("buy");
        buzz(18);
        shownCoins = before;
        setBagCoins(state.coins, true);
        bought[k] = Date.now() + 900;
        setTimeout(() => $("shop-sheet").open && renderShop(), 950);
        flyTo(itemIcon(k), el.querySelector(".item-ico"), $("shop-bag"), () => {
          bagNew += 1;
          showBagNew();
        });
        renderShop();
        render();
      });
      el.append(buy);
      store.append(el);
    });
  }

  function renderBag() {
    Game.catchUp(state);
    const petName = state.pet ? (meta[Game.speciesOf(state)] || {}).name || "" : "";
    const bag = $("bag-list");
    bag.replaceChildren();
    const have = Object.keys(Game.ITEMS).filter(k => state.inventory[k] > 0);
    $("bag-to-shop").hidden = have.length > 0;
    $("bag-hint").textContent = have.length
      ? ""
      : "A mochila está vazia. Compre itens na loja ou mande bichinhos em expedições.";
    have.forEach(k => {
      const it = Game.ITEMS[k];
      const el = itemRow(k, it, "x" + state.inventory[k]);
      const box = document.createElement("span");
      box.className = "row-btns";
      if (it.hunger || it.life || it.joy || it.xp || it.revive || it.train) {
        const use = document.createElement("button");
        use.type = "button";
        use.className = "btn primary small";
        use.textContent = "Usar";
        use.disabled = !state.party.some(u => Game.canUseItem(state, k, u));
        use.addEventListener("click", () => holdItem(k));
        box.append(use);
      }
      if (it.sell) {
        const sell = document.createElement("button");
        sell.type = "button";
        sell.className = "btn soft small";
        sell.textContent = "Vender " + it.sell;
        sell.setAttribute("aria-label", "Vender por " + it.sell + " moedas");
        sell.addEventListener("click", () => {
          const r = Game.sellItem(state, k);
          if (!r.changed) return;
          saveState();
          scheduleSync();
          sfx("sell");
          showToast("+" + r.coins + " moedas");
          renderBag();
          render();
        });
        box.append(sell);
      }
      el.append(box);
      bag.append(el);
    });
  }

  let held = null;

  function holdItem(k) {
    held = k;
    sfx("pick");
    if ($("bag-sheet").open) $("bag-sheet").close();
    cardOpen = false;
    renderHand();
    render();
  }

  function dropHand() {
    held = null;
    if (habitat) habitat.hover(null);
    renderHand();
  }

  function renderHand() {
    const has = held && state && state.inventory[held] > 0;
    if (held && !has) held = null;
    $("hand").hidden = !has;
    if (!has) return;
    const it = Game.ITEMS[held];
    $("hand-item").replaceChildren(itemIcon(held));
    $("hand-item").setAttribute("aria-label", "Arraste " + it.name + " até uma criatura");
    $("hand-name").innerHTML = "";
    $("hand-name").append(it.name + " ");
    const n = document.createElement("small");
    n.textContent = "x" + state.inventory[held];
    $("hand-name").append(n);
  }

  function giveItem(uid) {
    const k = held;
    if (!k || !state || evolvingNow) return;
    const it = Game.ITEMS[k];
    const name = (meta[Game.speciesOf(state, uid)] || {}).name || "";
    if (!Game.canUseItem(state, k, uid)) {
      sfx("deny");
      showToast(name + " não precisa disso agora");
      if (habitat) habitat.hover(null);
      return;
    }
    const r = Game.useItem(state, k, uid);
    if (!r.changed) return;
    sfx(r.levels > 0 ? "levelup" : it.life || it.revive ? "heal" : "give");
    if (uid !== state.pet) Game.selectPet(state, uid);
    saveState();
    scheduleSync();
    if (habitat) {
      (r.all || [uid]).forEach(u => {
        habitat.act(u, it.hunger ? "eat" : "jump");
        habitat.emote(u, "heart");
      });
    }
    showToast(r.all ? "O grupo todo aproveitou " + it.name.toLowerCase() : r.levels > 0 ? name + " subiu para o nível " + r.level + "!" : name + " recebeu " + it.name.toLowerCase());
    cardOpen = true;
    dropHand();
    render();
  }

  function bindHand() {
    const btn = $("hand-item");
    let ghost = null;
    let downAt = null;
    const place = e => {
      ghost.style.translate = e.clientX + "px " + e.clientY + "px";
      if (habitat) habitat.hover(habitat.pick(e.clientX, e.clientY));
    };
    btn.addEventListener("pointerdown", e => {
      if (!held) return;
      e.preventDefault();
      downAt = { x: e.clientX, y: e.clientY };
      try {
        btn.setPointerCapture(e.pointerId);
      } catch (err) {
        downAt = { x: e.clientX, y: e.clientY };
      }
      ghost = document.createElement("div");
      ghost.className = "hand-ghost";
      ghost.append(itemIcon(held));
      document.body.append(ghost);
      $("hand").classList.add("dragging");
      place(e);
    });
    btn.addEventListener("pointermove", e => {
      if (ghost) place(e);
    });
    const end = e => {
      if (!ghost) return;
      ghost.remove();
      ghost = null;
      $("hand").classList.remove("dragging");
      const moved = downAt && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 12;
      const uid = moved && habitat ? habitat.pick(e.clientX, e.clientY) : null;
      if (habitat) habitat.hover(null);
      if (uid) giveItem(uid);
    };
    btn.addEventListener("pointerup", end);
    btn.addEventListener("pointercancel", end);
    $("hand-x").addEventListener("click", () => {
      sfx("drop");
      dropHand();
    });
  }

  function cleanPet(uid) {
    if (!habitat) return;
    if (!uid || !state) return habitat.brushCancel();
    const name = (meta[Game.speciesOf(state, uid)] || {}).name || "";
    const r = Game.clean(state, uid);
    if (!r.changed) {
      sfx("deny");
      showToast(name + " já está limpinho");
      habitat.brushCancel();
      return;
    }
    saveState();
    scheduleSync();
    habitat.scrub(uid);
    setTimeout(() => showToast(name + " ficou limpinho!"), 1900);
    render();
  }

  function expTypes(id) {
    return (meta[Game.speciesOf(state, id)] || {}).types || [];
  }

  function expChip(p) {
    const c = document.createElement("span");
    c.className = "exp-chip";
    const d = document.createElement("span");
    d.className = "exp-chip-art";
    d.style.setProperty("--c", p.color);
    const sp = Game.speciesOf(state, p.id);
    const url = window.PetStage && window.THREE ? PetStage.thumbnail(window.THREE, window.PetKit, window.Pets, sp, 256, true, isVariant(p.id)) : null;
    if (url) {
      const img = document.createElement("img");
      img.src = url;
      img.alt = "";
      d.append(img);
    }
    const n = document.createElement("span");
    n.className = "exp-chip-name";
    n.textContent = p.name;
    c.append(d, n);
    return c;
  }

  let expKind = null;
  const EXP_SHORT = { curta: "Curta", media: "Média", longa: "Longa" };
  const svgI = (body, size, w) => '<svg viewBox="0 0 24 24" width="' + (size || 22) + '" height="' + (size || 22) + '" fill="none" stroke="currentColor" stroke-width="' + (w || 2.4) + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + body + "</svg>";

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }

  function collectExp(kind, rows) {
    const r = Game.collectExpedition(state, kind, expTypes);
    if (!r.changed) return;
    saveState();
    scheduleSync();
    const ups = r.levels.map(l => (rows[l.id] ? rows[l.id].name : "") + " subiu para o nível " + l.level + "!");
    const names = r.pets.map(id => (rows[id] ? rows[id].name : "")).filter(Boolean);
    if (window.PetChest) {
      window.PetChest.open({
        host: $("party-sheet"),
        title: EXP_NAME[kind] + " voltou!",
        subtitle: names.join(", "),
        coins: r.coins,
        items: Object.keys(r.items || {}).map(k => ({
          html: '<svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true">' + (ITEM_ICONS[k] || "") + "</svg>",
          name: Game.ITEMS[k].name,
          count: r.items[k]
        })),
        notes: (r.effects || []).map(fx => (rows[fx.id] ? rows[fx.id].name + ": " : "") + Game.effectText(fx)).concat(ups),
        onOpen: () => buzz([20, 40, 30])
      });
    } else {
      showToast("Voltaram com " + lootText(r) + (ups.length ? ". " + ups.join(" ") : ""));
    }
    render();
  }

  function renderExp(v) {
    const list = $("exp-list");
    list.replaceChildren();
    const rows = {};
    v.party.concat(v.box).forEach(p => (rows[p.id] = p));
    Object.keys(expDraft).forEach(k => {
      expDraft[k] = expDraft[k].filter(id => rows[id] && !rows[id].away && !rows[id].dying);
    });
    const now = Date.now();
    const kinds = Object.keys(Game.C.EXPEDITIONS);
    state.expeditions.forEach(run => {
      const kind = run.kind;
      const card = el("div", "exp-run");
      const head = el("div", "exp-run-head");
      const back = run.endsAt <= now;
      head.append(el("b", "", EXP_SHORT[kind] + (back ? " · voltou!" : " · em andamento")));
      if (!back) {
        const t = el("span", "exp-time", "volta em " + fmtTime(run.endsAt - now));
        t.dataset.ends = String(run.endsAt);
        head.append(t);
      }
      card.append(head);
      const total = Math.max(1, run.endsAt - run.startAt);
      const bar = el("span", "bar mini");
      const fill = el("span", "fill");
      fill.style.width = Math.max(0, Math.min(100, ((now - run.startAt) / total) * 100)) + "%";
      bar.append(fill);
      card.append(bar);
      const foot = el("div", "exp-run-foot");
      const pets = el("div", "exp-pets");
      run.pets.forEach(id => rows[id] && pets.append(petArt(rows[id], "exp-pet")));
      foot.append(pets);
      if (back) {
        const c = el("button", "btn sun", "Receber");
        c.type = "button";
        c.addEventListener("click", () => collectExp(kind, rows));
        foot.append(c);
      }
      card.append(foot);
      list.append(card);
    });
    const free = kinds.filter(k => !state.expeditions.some(x => x.kind === k));
    if (!free.length) {
      list.append(el("p", "hint", "Todas as expedições estão em andamento."));
      return;
    }
    if (!free.includes(expKind)) expKind = free[0];
    const draft = expDraft[expKind];
    list.append(el("p", "sec-plate", "Nova expedição"));
    const grid = el("div", "exp-kinds");
    kinds.forEach(kind => {
      const ex = Game.C.EXPEDITIONS[kind];
      const busy = !free.includes(kind);
      const b = el("button", "exp-kind");
      b.type = "button";
      b.disabled = busy;
      b.setAttribute("aria-pressed", String(kind === expKind));
      b.append(el("b", "", EXP_SHORT[kind]), el("span", "dur", busy ? "em andamento" : EXP_LABEL[kind]));
      const rw = el("span", "rw");
      rw.append(el("i", "coin"), el("span", "", ex.coins[0] + "–" + ex.coins[1]));
      b.append(rw, el("span", "rw2", ex.items + (ex.items === 1 ? " item" : " itens") + (ex.rare >= 0.5 ? " · raro" : "")));
      const risk = el("span", "risk");
      const ri = el("i");
      ri.style.width = Math.round(ex.hurt * 100) + "%";
      if (ex.hurt >= 0.5) ri.classList.add("hi");
      risk.append(ri);
      b.append(risk, el("small", "", ex.hurt >= 0.5 ? "Risco alto" : ex.hurt >= 0.3 ? "Risco médio" : "Risco baixo"));
      b.addEventListener("click", () => {
        expKind = kind;
        render();
      });
      grid.append(b);
    });
    list.append(grid);
    const sec = el("p", "sec-plate");
    sec.append(el("span", "", "Quem vai"), el("span", "", draft.length + " de " + Game.C.EXPEDITION_SIZE));
    list.append(sec);
    const pick = el("div", "exp-pick");
    v.party.concat(v.box).forEach(p => {
      const on = draft.includes(p.id);
      const b = el("button", "pk");
      b.type = "button";
      b.setAttribute("aria-pressed", String(on));
      const why = p.away ? "Em expedição" : p.dying ? "Morrendo" : "Nv " + p.level;
      b.disabled = !on && (!!p.away || p.dying || draft.length >= Game.C.EXPEDITION_SIZE);
      b.append(petArt(p, "pk-art"), el("b", "", p.name), el("small", "", why));
      if (on) {
        const chk = el("span", "chk");
        chk.innerHTML = svgI('<path d="M5 12.5l4.5 4.5L19 7.5"/>', 14, 3);
        b.append(chk);
      }
      b.addEventListener("click", () => {
        const at = draft.indexOf(p.id);
        if (at >= 0) draft.splice(at, 1);
        else if (draft.length < Game.C.EXPEDITION_SIZE) draft.push(p.id);
        render();
      });
      pick.append(b);
    });
    list.append(pick);
    const names = draft.map(id => rows[id].name);
    const go = el("button", "btn primary exp-go");
    go.type = "button";
    go.innerHTML = svgI('<path d="M3 18l6-9 4 5 3-3 5 7z"/>', 22, 2.4);
    go.append(el("span", "", names.length ? "Enviar " + (names.length > 1 ? names.slice(0, -1).join(", ") + " e " + names[names.length - 1] : names[0]) : "Escolha quem vai"));
    go.disabled = !draft.length;
    go.addEventListener("click", () => {
      const r = Game.startExpedition(state, expKind, draft.slice());
      if (!r.changed) {
        showToast(r.reason === "home" ? "Deixe pelo menos um do grupo em casa." : "Não deu para partir.");
        return;
      }
      expDraft[expKind] = [];
      saveState();
      scheduleSync();
      showToast(EXP_NAME[expKind] + " partiu");
      render();
    });
    const foot = el("div", "sheet-foot");
    foot.append(go);
    list.append(foot);
  }

  function tickExp() {
    if (!$("party-sheet").open || tab !== "exp") return;
    const now = Date.now();
    let done = false;
    document.querySelectorAll("#exp-list [data-ends]").forEach(t => {
      const left = Number(t.dataset.ends) - now;
      if (left <= 0) done = true;
      else t.textContent = "volta em " + fmtTime(left);
    });
    if (done) render();
  }

  function maybeDaily() {
    if (!state || Game.needsStarter(state) || $("game-view").hidden) return;
    if (cloud && cloud.signedIn() && !firstSyncDone) return;
    if (document.querySelector("dialog[open]")) return;
    const d = Game.dailyStatus(state);
    const key = new Date().toDateString();
    if (!d.available || dailyShown === key) return;
    dailyShown = key;
    const days = $("daily-days");
    days.replaceChildren();
    Game.C.DAILY_REWARDS.forEach((c, i) => {
      const el = document.createElement("span");
      el.className = "daily-day" + (i + 1 < d.step ? " done" : i + 1 === d.step ? " today" : "") + (i === Game.C.DAILY_REWARDS.length - 1 ? " big" : "");
      const n = document.createElement("span");
      n.className = "daily-n";
      n.textContent = "Dia " + (i + 1);
      const v = document.createElement("span");
      v.className = "daily-v";
      v.textContent = String(c);
      el.append(n, v);
      days.append(el);
    });
    $("daily-hint").textContent =
      d.streak > 1
        ? d.streak + " dias seguidos! Hoje: " + d.coins + " moedas" + (d.item ? " e uma " + Game.ITEMS[d.item].name : "") + (d.egg ? " e um " + Game.C.EGG_TIERS[d.egg].name.toLowerCase() : "") + "."
        : "Volte todo dia para ganhar mais. Se faltar um dia, recomeça do dia 1.";
    $("daily-claim").textContent = "Pegar " + d.coins + " moedas";
    $("daily-sheet").showModal();
    sfx("toast");
  }

  function showToast(text) {
    const el = $("toast");
    const host = document.querySelector("dialog[open]") || document.body;
    if (el.parentNode !== host) host.append(el);
    el.hidden = true;
    void el.offsetWidth;
    el.textContent = text;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.hidden = true;
    }, 3500);
  }

  function showView(name) {
    $("loading").hidden = name !== "loading";
    $("auth-view").hidden = name !== "auth";
    $("game-view").hidden = name !== "game";
    $("starter-view").hidden = name !== "starter";
    if (name !== "starter" && starterStage) starterStage.stop();
    if (name === "game" && habitat) {
      habitat.resize();
      habitat.start();
    } else if (habitat) {
      habitat.stop();
    }
  }

  let healUntil = 0;
  let healTicker = null;
  function tickHeal() {
    const box = $("heal-timer");
    const left = healUntil - Date.now();
    if (left <= 0) {
      box.hidden = true;
      clearInterval(healTicker);
      healTicker = null;
      return;
    }
    box.hidden = false;
    const total = Game.C.TREAT_HEAL_MIN * 60000;
    $("heal-ring").style.strokeDashoffset = String(100 - Math.max(0, Math.min(100, (left / total) * 100)));
    const m = Math.ceil(left / 60000);
    const span = m >= 60 ? Math.floor(m / 60) + " h " + (m % 60) + " min" : m + " min";
    box.setAttribute("aria-label", "Em tratamento, faltam " + span);
    $("heal-left").textContent = "Vida cheia em " + span;
    box.title = box.getAttribute("aria-label");
    if (!healTicker) healTicker = setInterval(tickHeal, 5000);
  }

  const artQueue = [];
  const artUrls = {};

  function pumpArt() {
    const job = artQueue.shift();
    if (!job) return;
    const [art, key] = job;
    const sp = key.replace("*", "");
    const url = art.isConnected && window.PetStage && window.THREE ? PetStage.thumbnail(window.THREE, window.PetKit, window.Pets, sp, 256, true, key.endsWith("*")) : null;
    if (url) {
      artUrls[key] = url;
      const img = document.createElement("img");
      img.src = url;
      img.alt = "";
      art.append(img);
    }
    requestAnimationFrame(pumpArt);
  }

  function isVariant(uid) {
    return !!(state && state.variant && state.variant[uid] === 1);
  }

  function petArt(p, cls) {
    const dot = document.createElement("span");
    dot.className = cls || "pick-art";
    dot.style.setProperty("--c", p.color);
    const sp = Game.speciesOf(state, p.id) + (isVariant(p.id) ? "*" : "");
    if (artUrls[sp]) {
      const img = document.createElement("img");
      img.src = artUrls[sp];
      img.alt = "";
      dot.append(img);
    } else if (artQueue.push([dot, sp]) === 1) requestAnimationFrame(pumpArt);
    return dot;
  }

  function petStatus(p) {
    if (p.away) return [p.away.endsAt <= Date.now() ? "Voltou da expedição" : "Em expedição", "away"];
    if (p.dying) return ["Morrendo", "low"];
    if (p.hunger <= 25) return ["Com fome", "low"];
    if (p.joy <= 25) return ["Triste", "warn"];
    if (p.id === state.pet) return ["Na tela", "ok"];
    return ["Fome " + Math.round(p.hunger) + "%", ""];
  }

  function itemNode(p, tag) {
    const el = document.createElement(tag || "div");
    el.className = "item prow";
    const info = document.createElement("span");
    info.className = "info";
    const line = document.createElement("span");
    line.className = "name-line";
    const name = document.createElement("span");
    name.className = "nm";
    name.textContent = p.name;
    const lv = document.createElement("span");
    lv.className = "lv";
    lv.innerHTML = "Nv <em>" + p.level + "</em>";
    line.append(name, lv);
    const bar = document.createElement("span");
    bar.className = "bar mini";
    bar.dataset.level = barLevel(p.life);
    const fill = document.createElement("span");
    fill.className = "fill";
    fill.style.width = Math.max(0, Math.min(100, p.life)) + "%";
    bar.append(fill);
    const sub = document.createElement("span");
    sub.className = "row-sub";
    const life = document.createElement("span");
    life.textContent = "Vida " + Math.round(p.life) + "%";
    const [txt, kind] = petStatus(p);
    const st = document.createElement("span");
    st.className = "st" + (kind ? " st-" + kind : "");
    st.textContent = txt;
    sub.append(life, st);
    info.append(line, bar, sub);
    el.append(petArt(p), info);
    return el;
  }

  let boxSel = null;
  function setHero(p) {
    const art = $("party-hero-art");
    $("party-hero-name").textContent = p.name;
    $("party-hero-types").replaceChildren(...typeTags(p.types).childNodes);
    const sp = Game.speciesOf(state, p.id);
    const key = sp + (isVariant(p.id) ? "*" : "");
    if (art.dataset.sp === key) return;
    art.dataset.sp = key;
    art.replaceChildren();
    const url = window.PetStage && window.THREE && hasPet(sp) ? PetStage.thumbnail(window.THREE, window.PetKit, window.Pets, sp, 256, true, isVariant(p.id)) : null;
    if (url) {
      const img = document.createElement("img");
      img.src = url;
      img.alt = "";
      art.append(img);
    } else art.dataset.sp = "";
  }

  const INSP_ICO = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 20V12M10 20V5M15 20v-9M20 20V8"/></svg>';
  function inspBtn(p) {
    if (!window.Battle || !window.BattleUI || !BattleUI.detail) return null;
    const b = document.createElement("button");
    b.type = "button";
    b.className = "insp-btn";
    b.innerHTML = INSP_ICO;
    b.setAttribute("aria-label", "Ver detalhes de " + p.name);
    b.addEventListener("click", e => {
      e.stopPropagation();
      openInspect(p);
    });
    return b;
  }

  function openInspect(p) {
    const uid = p.id;
    if (!state.owned.includes(uid)) return;
    $("inspect-title").lastChild.textContent = p.name;
    const top = $("inspect-top");
    top.replaceChildren();
    const art = petArt(p, "insp-art");
    const plate = document.createElement("div");
    plate.className = "insp-plate";
    const lv = document.createElement("span");
    lv.className = "insp-lv";
    lv.innerHTML = "Nv <b>" + Game.levelOf(state, uid) + "</b>";
    plate.append(lv, typeTags(Battle.row(state, uid).types));
    top.append(art, plate);
    BattleUI.detail($("inspect-body"), {
      Battle,
      Types: window.PetTypes,
      row: Battle.row(state, uid),
      setMoves: async (id, list) => {
        const r = Battle.setMoves(state, id, list);
        if (r.changed) {
          saveState();
          scheduleSync();
        }
        return Battle.row(state, id);
      }
    });
    const d = $("inspect-sheet");
    if (!d.open) d.showModal();
    $("inspect-body").scrollTop = 0;
  }

  let releaseId = null;
  function moreBtn(p) {
    if (!Game.canRelease(state, p.id)) return null;
    const b = document.createElement("button");
    b.type = "button";
    b.className = "more-btn";
    b.setAttribute("aria-label", "Mais opções para " + p.name);
    b.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="5" cy="12" r="2" fill="currentColor"/><circle cx="12" cy="12" r="2" fill="currentColor"/><circle cx="19" cy="12" r="2" fill="currentColor"/></svg>';
    b.addEventListener("click", e => {
      e.stopPropagation();
      releaseId = p.id;
      $("release-title").textContent = "Liberar " + p.name + "?";
      $("release-hint").textContent = p.name + " (nível " + p.level + ") vai embora e sai da sua conta para sempre, junto com o XP. Não dá para desfazer.";
      $("release-sheet").showModal();
    });
    return b;
  }

  function renderSheet(v) {
    const partyList = $("party-list");
    const boxList = $("box-list");
    const expLocked = state.owned.length < 2 && !state.expeditions.length;
    $("tab-exp").disabled = expLocked;
    $("exp-lock").hidden = !expLocked;
    $("tab-exp").title = expLocked ? "Precisa de pelo menos 2 criaturas" : "";
    if (expLocked && tab === "exp") tab = "party";
    $("tab-party").setAttribute("aria-selected", String(tab === "party"));
    $("tab-box").setAttribute("aria-selected", String(tab === "box"));
    $("tab-exp").setAttribute("aria-selected", String(tab === "exp"));
    partyList.hidden = tab !== "party";
    boxList.hidden = tab !== "box";
    $("exp-list").hidden = tab !== "exp";
    $("exp-alert").hidden = !state.expeditions.some(x => x.endsAt <= Date.now());
    $("tab-box").innerHTML = "Caixa <span class=\"tab-n\">" + v.box.length + "</span>";
    $("tab-party").innerHTML = "Grupo <span class=\"tab-n\">" + v.party.length + "/" + Game.C.PARTY_SIZE + "</span>";
    if (tab === "box" && v.box.length && !v.box.some(p => p.id === boxSel)) boxSel = v.box[0].id;
    const heroP = tab === "party" ? v.party.find(p => p.id === v.pet) || v.party[0] : tab === "box" && !swapIn ? v.box.find(p => p.id === boxSel) : null;
    $("party-hero").hidden = !heroP;
    if (heroP) setHero(heroP);

    $("sheet-hint").textContent = tab === "box" && swapIn ? "Escolha quem sai do grupo para dar lugar ao novo bichinho." : "";

    const stagger = animateList;
    animateList = false;
    if (tab === "exp") renderExp(v);
    partyList.replaceChildren();
    v.party.forEach(p => {
      const el = itemNode(p, "button");
      el.type = "button";
      el.setAttribute("aria-pressed", String(p.id === v.pet));
      el.disabled = !!p.away;
      el.addEventListener("click", () => {
        const r = Game.selectPet(state, p.id);
        if (r.changed) {
          saveState();
          scheduleSync();
        }
        $("party-sheet").close();
        render();
      });
      const wrap = document.createElement("div");
      wrap.className = "item-wrap";
      wrap.append(el);
      const insp = inspBtn(p);
      if (insp) {
        wrap.classList.add("has-insp");
        wrap.append(insp);
      }
      const more = moreBtn(p);
      if (more) wrap.append(more);
      partyList.append(wrap);
    });

    boxList.replaceChildren();
    if (swapIn) {
      const incoming = v.box.find(b => b.id === swapIn);
      if (!incoming) {
        swapIn = null;
      } else {
        const title = document.createElement("p");
        title.className = "picker-title";
        title.textContent = "Entra: " + incoming.name;
        boxList.append(title);
        v.party.forEach(p => {
          const el = itemNode(p, "button");
          el.type = "button";
          el.setAttribute("aria-label", "Trocar " + p.name + " por " + incoming.name);
          el.disabled = !!p.away;
          el.addEventListener("click", () => {
            const r = Game.swapParty(state, p.id, incoming.id, petIds);
            swapIn = null;
            if (r.changed) {
              saveState();
              scheduleSync();
              showToast(incoming.name + " entrou no grupo");
            }
            render();
          });
          boxList.append(el);
        });
        const cancel = document.createElement("button");
        cancel.type = "button";
        cancel.className = "btn soft";
        cancel.textContent = "Cancelar";
        cancel.addEventListener("click", () => {
          swapIn = null;
          render();
        });
        boxList.append(cancel);
        return;
      }
    }
    if (!v.box.length) {
      const empty = document.createElement("p");
      empty.className = "hint";
      empty.textContent = "A caixa está vazia.";
      boxList.append(empty);
    } else {
      const grid = document.createElement("div");
      grid.className = "box-grid";
      v.box.forEach(p => {
        const cell = document.createElement("button");
        cell.type = "button";
        cell.className = "box-cell";
        cell.setAttribute("aria-pressed", String(p.id === boxSel));
        cell.setAttribute("aria-label", p.name + ", nível " + p.level);
        const lv = document.createElement("span");
        lv.className = "cell-lv";
        lv.textContent = "Nv " + p.level;
        cell.append(petArt(p, "cell-art"), lv);
        if (p.dying || p.hunger <= 25) cell.classList.add("warn");
        cell.addEventListener("click", () => {
          boxSel = p.id;
          render();
        });
        grid.append(cell);
      });
      boxList.append(grid);
      const sel = v.box.find(p => p.id === boxSel);
      if (sel) {
        const bar = document.createElement("div");
        bar.className = "box-actions sheet-foot";
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "btn primary";
        btn.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 7h11l-3.5-3.5M17 17H6l3.5 3.5"/></svg><span>Trocar com o grupo</span>';
        btn.setAttribute("aria-label", "Trocar " + sel.name + " com alguém do grupo");
        btn.addEventListener("click", () => {
          swapIn = sel.id;
          render();
        });
        bar.append(btn);
        const insp = inspBtn(sel);
        if (insp) bar.append(insp);
        const more = moreBtn(sel);
        if (more) {
          more.classList.add("inline");
          bar.append(more);
        }
        boxList.append(bar);
      }
    }
    if (stagger) {
      Array.from((tab === "party" ? partyList : tab === "exp" ? $("exp-list") : boxList).children).forEach((el, k) => {
        el.classList.add("enter");
        el.style.setProperty("--i", String(k));
      });
    }
  }

  function renderAccount() {
    const signed = cloud && cloud.signedIn();
    $("account-email").textContent = signed ? cloud.email() || "" : "Modo local";
    $("signout").hidden = !signed;
    $("sync-now").hidden = !signed;
    let status = "";
    if (!cloud || !cloud.configured) status = "A conta ainda não foi configurada. O progresso fica só neste aparelho.";
    else if (!signed) status = "";
    else if (account.error) status = account.error;
    else if (account.offline) status = "Sem conexão. Vai sincronizar quando voltar.";
    else if (account.lastSync) status = "Sincronizado às " + new Date(account.lastSync).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
    else status = "Ainda não sincronizado.";
    $("account-status").textContent = status;
    $("build").textContent = "Versão " + (window.PETS_BUILD || "local");
    soundLabel();
  }

  function soundLabel() {
    const on = !window.Sfx || window.Sfx.enabled();
    $("sound-toggle").textContent = on ? "Som ligado" : "Som desligado";
    $("sound-toggle").setAttribute("aria-pressed", on ? "true" : "false");
    $("sound-toggle").hidden = !window.Sfx;
  }

  function render() {
    if (!state || !stage || Game.needsStarter(state) || !state.pet) return;
    $("egg-alert").hidden = !state.eggs.some(e => e.slot !== null && e.left <= 0);
    if ($("town-alert")) $("town-alert").hidden = !townReady();
    const v = view();
    const info = meta[v.species] || { name: v.species, color: "#999999" };
    $("pet-name").textContent = info.name;
    const lvText = "Nv " + v.level;
    if ($("level").textContent !== lvText) {
      const had = $("level").textContent !== "";
      $("level").innerHTML = "Nv <b>" + v.level + "</b>";
      if (had) {
        $("level").classList.remove("bump");
        void $("level").offsetWidth;
        $("level").classList.add("bump");
      }
    }
    document.documentElement.style.setProperty("--pet", info.color);
    setBar($("hunger-bar"), $("hunger-val"), v.hunger);
    setBar($("life-bar"), $("life-val"), v.life);
    setBar($("joy-bar"), $("joy-val"), v.joy);
    $("joy-bar").dataset.level = barLevel(v.joy);
    setBar($("xp-bar"), $("xp-val"), (v.xp / v.xpNext) * 100);
    $("hunger-bar").dataset.level = barLevel(v.hunger);
    $("life-bar").dataset.level = barLevel(v.life);
    $("tags").textContent = "";
    [
      [v.hunger <= 25, "Fome"],
      [v.joy <= 25, "Triste"],
      [v.dying, "Morrendo"]
    ].forEach(([on, text]) => {
      if (!on) return;
      const t = document.createElement("span");
      t.className = "warn-tag";
      t.textContent = text;
      $("tags").append(t);
    });
    $("feed").disabled = v.hunger >= 100;
    $("treat").disabled = !v.treat.can;
    healUntil = v.treat.healing ? v.treat.healUntil : 0;
    tickHeal();
    $("treat").title = v.treat.healing ? "Recuperando a vida" : v.treat.used ? "Já tratada hoje" : v.dying ? "" : "Só quando estiver morrendo";
    $("party-alert").hidden = !(state.expeditions.some(x => x.endsAt <= Date.now()) || v.party.some(p => !p.away && (p.dying || p.hunger <= 25 || p.life <= 25 || p.joy <= 25)));
    $("coins-val").textContent = v.coins.toLocaleString("pt-BR");
    $("coins-btn").setAttribute("aria-label", v.coins + " moedas. Abrir a loja");
    const note = v.treat.healing ? "" : v.treat.used ? "Amanhã" : "";
    $("treat-note").textContent = note;
    $("treat-note").hidden = !note;
    if ($("shop-sheet").open) renderShop();
    if ($("bag-sheet").open) renderBag();
    renderHabitat(v, info);
    renderHand();
    if ($("party-sheet").open) renderSheet(v);
    const evo = evolvingNow ? null : evolveTarget();
    $("evolve-btn").hidden = !evo;

    if (evolvingNow) {
      ["feed", "treat", "party-btn", "feed-all", "ball-btn", "call-btn", "pet-btn"].forEach(b => ($(b).disabled = true));
    } else {
      $("party-btn").disabled = false;
    }
    if ($("account-sheet").open) renderAccount();
  }

  function evoStage(id) {
    let n = 1;
    let cur = id;
    for (let k = 0; k < 4; k++) {
      const from = Object.values(meta).find(m => m.evolvesTo === cur || (m.evolveBranches && Object.values(m.evolveBranches).includes(cur)));
      if (!from) break;
      n++;
      cur = from.id;
    }
    return Math.max(n, (meta[id] && meta[id].stage) || 0);
  }

  function habitatRows(v) {
    return v.party.filter(p => !p.away && hasPet(p.species)).map(p => ({ uid: p.id, species: p.species, variant: !!p.variant, core: p.core || null, name: (meta[p.species] && meta[p.species].name) || p.name, purse: p.purse || 0, cap: Game.C.PURSE_CAP, hunger: p.hunger, life: p.life, joy: p.joy, dirt: p.dirt || 0, dying: p.dying }));
  }

  function renderHabitat(v, info) {
    if (!habitat) return;
    const missing = v.party.filter(p => !p.away && p.species && !hasPet(p.species)).map(p => p.species);
    if (missing.length) ensurePets(missing).then(() => render());
    habitat.setParty(habitatRows(v));
    if (cardOpen && v.party.some(p => p.id === v.pet && p.away)) cardOpen = false;
    habitat.select(cardOpen ? v.pet : null);
    $("pet-card").hidden = !cardOpen;
    const key = v.species + ":" + (info.types || []).join(",");
    if (partyKey !== key) {
      partyKey = key;
      $("pet-types").replaceChildren(typeTags(info.types));
    }
    if (!evolvingNow) {
      $("feed-all").disabled = !v.party.some(p => !p.away && p.hunger < 100);
      $("pet-btn").disabled = v.dying || v.joy >= 100;
      ["ball-btn", "call-btn"].forEach(b => ($(b).disabled = !v.party.some(p => !p.away)));
    }
  }

  function petAction(uid, fn) {
    if (!state || evolvingNow) return null;
    const r = fn(uid);
    if (!r || !r.changed) return r;
    saveState();
    scheduleSync();
    if (r.levels > 0) showToast((meta[Game.speciesOf(state, uid)] || {}).name + " subiu para o nível " + r.level + "!");
    render();
    return r;
  }

  function onHabitatTap(uid) {
    if (!state || evolvingNow) return;
    if (held) {
      giveItem(uid);
      return;
    }
    const got = Game.collect(state, uid);
    if (got.changed) {
      saveState();
      scheduleSync();
      if (habitat) habitat.coins(uid, got.coins);
      sfx("coins");
    }
    if (uid !== state.pet) {
      const r = Game.selectPet(state, uid);
      if (r.changed) {
        saveState();
        scheduleSync();
      }
    }
    cardOpen = true;
    const r = petAction(uid, id => Game.play(state, Date.now(), id));
    if (!r || !r.changed) render();
  }

  const DN_ICONS = {
    day: '<circle cx="12" cy="12" r="5" fill="#ffb52e"/><g stroke="#ffb52e" stroke-width="2" stroke-linecap="round"><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/></g>',
    night: '<path d="M15 3a8 8 0 1 0 6 13A9 9 0 0 1 15 3z" fill="#7d8ce8"/>'
  };

  function setNight(v) {
    if (habitat) habitat.setNight(v);
    $("stage-wrap").classList.toggle("night", v);
    $("dn-label").textContent = v ? "Noite" : "Dia";
    $("dn-icon").innerHTML = v ? DN_ICONS.night : DN_ICONS.day;
  }

  function habitatInsets() {
    const wrap = $("stage-wrap").getBoundingClientRect();
    const top = document.querySelector("#game-view .top").getBoundingClientRect();
    const acts = $("feed-all").closest(".hab-acts").getBoundingClientRect();
    const dock = document.querySelector("#game-view .dock").getBoundingClientRect();
    const side = acts.left > wrap.left + wrap.width * 0.5;
    return { top: Math.max(0, top.bottom - wrap.top), bottom: Math.max(0, wrap.bottom - (side ? dock.top - 26 : acts.top)), right: side ? Math.max(0, wrap.right - acts.left) : 0 };
  }

  function scheduleSync() {
    if (!cloud || !cloud.signedIn()) return;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(syncNow, SYNC_DELAY_MS);
  }

  async function syncNow(opts) {
    const options = opts && typeof opts === "object" && !opts.target ? opts : {};
    if (!cloud || !cloud.signedIn()) return;
    if (syncing) {
      syncAgain = true;
      return;
    }
    syncing = true;
    try {
      let row = null;
      let same = false;
      const known = cloud.known();
      if (options.row) {
        if (options.row.updated_at && cloud.ts(options.row.updated_at) === known.updatedAt) same = true;
        else {
          row = options.row;
          cloud.seen(row);
        }
      } else if (!options.preferRemote && known.updatedAt) {
        const head = await cloud.head();
        if (head && head === known.updatedAt) same = true;
        else row = await cloud.pull();
      } else row = await cloud.pull();
      Game.catchUp(state);
      if (same) {
        if (state.actionAt > (cloud.known().actionAt || 0)) await cloud.push(state);
      } else {
        const remote = row ? Game.normalize(row.state, petIds) : null;
        const result = Game.merge(state, remote, Date.now(), { preferRemote: !!options.preferRemote && !!remote });
        state = result.state;
        const dropped = !firstSyncDone && dropBattle(false);
        if (result.push || dropped) await cloud.push(state);
        if (remote) await ensurePets(neededPets());
      }
      account.offline = false;
      account.error = "";
      account.lastSync = Date.now();
      firstSyncDone = true;
    } catch (err) {
      if (err.auth) {
        await cloud.signOut().catch(() => null);
        enterAuth("Sua sessão expirou. Entre de novo.");
      } else {
        account.offline = !!err.offline;
        account.error = err.offline ? "" : err.message;
      }
    } finally {
      syncing = false;
      saveState();
      if ($("auth-view").hidden) route();
      if (!firstSyncDone && cloud.signedIn()) setTimeout(() => syncNow(), 5000);
      if (syncAgain) {
        syncAgain = false;
        scheduleSync();
      }
    }
  }

  function startLive() {
    if (!cloud || !cloud.configured || !cloud.signedIn() || document.hidden) return;
    if (!live)
      live = PetsCloud.realtime({
        url: cfg.supabaseUrl,
        anonKey: cfg.supabaseAnonKey,
        getAuth: () => cloud.auth(),
        onChange: rec => {
          if (rec && !document.hidden) syncNow({ row: rec });
        },
        onStatus: on => {
          if (on) syncNow();
        }
      });
    live.start();
  }

  function stopLive() {
    if (live) live.stop();
  }

  let battleUi = null;
  let mapUi = null;
  let mapRegion = null;
  function battleApi() {
    const pack = () => ({ team: Battle.team(state), battle: state.battle ? Battle.snapshot(state.battle) : null, inventory: Object.assign({}, state.inventory) });
    const commit = r => {
      if (r && r.changed) {
        saveState();
        scheduleSync();
      }
    };
    return {
      meta: sp => meta[sp] || null,
      thumb: (sp, v) => (hasPet(sp) && window.PetStage && window.THREE ? PetStage.thumbnail(window.THREE, window.PetKit, window.Pets, sp, 256, true, !!v) : null),
      ensure: ids => ensurePets(ids),
      lobby: async () => {
        Game.catchUp(state);
        await ensurePets(state.party.map(u => Game.speciesOf(state, u)));
        return pack();
      },
      setMoves: async (uid, list) => {
        commit(Battle.setMoves(state, uid, list));
        return pack();
      },
      reorder: async order => {
        commit(Game.reorderParty(state, order));
        return pack();
      },
      region: () => {
        const r = mapRegion && window.Regions ? Regions.byId(mapRegion) : null;
        return r ? { name: r.name, types: r.types.slice() } : null;
      },
      start: async () => {
        const r = Battle.start(state, Date.now(), Math.random, mapRegion);
        commit(r);
        return { ok: !!r.changed, reason: r.reason, battle: state.battle ? Battle.snapshot(state.battle) : null, events: r.events || [], inventory: Object.assign({}, state.inventory) };
      },
      act: async action => {
        const r = Battle.act(state, action);
        commit(r);
        return { ok: !!r.changed, battle: r.changed ? r.battle : state.battle ? Battle.snapshot(state.battle) : null, events: r.events || [], inventory: Object.assign({}, state.inventory) };
      }
    };
  }

  function openBattle() {
    if (!window.BattleUI || !window.BattleStage || !state || Game.needsStarter(state)) return;
    if (!battleUi)
      battleUi = BattleUI.mount($("battle-view"), {
        THREE: window.THREE,
        kit: window.PetKit,
        Pets: window.Pets,
        Battle: window.Battle,
        Types: window.PetTypes,
        Game,
        api: battleApi(),
        reduceMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
        onClose: closeBattle,
        onChange: () => render()
      });
    $("battle-view").hidden = false;
    if (habitat) habitat.stop();
    battleUi.open();
  }

  function dropBattle(sync = true) {
    if (!state || !state.battle || !window.Battle || (battleUi && !$("battle-view").hidden)) return false;
    const r = Battle.act(state, { kind: "run" });
    if (!r || !r.changed) return false;
    saveState();
    if (sync) scheduleSync();
    return true;
  }

  function openMap() {
    if (!window.MapView || !window.Regions || !state || Game.needsStarter(state)) {
      openBattle();
      return;
    }
    if (!mapUi)
      mapUi = MapView.mount($("map-view"), {
        THREE: window.THREE,
        Regions: window.Regions,
        Types: window.PetTypes,
        reduceMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
        onClose: () => closeMap(true),
        onFight: id => {
          mapRegion = id;
          closeMap(false);
          openBattle();
        }
      });
    $("map-view").hidden = false;
    if (habitat) habitat.stop();
    mapUi.open();
  }

  let townUi = null;
  function townApi() {
    const T = window.PetTypes;
    const wrap = r => {
      if (r && r.changed) {
        saveState();
        scheduleSync();
        render();
      }
      return r || { changed: false };
    };
    return {
      get: () => {
        Game.catchUp(state);
        const plots = Game.townView(state);
        const pets = state.owned.map(uid => {
          const sp = Game.speciesOf(state, uid);
          const m = meta[sp] || {};
          return { uid, sp, name: m.name || sp, types: (window.Battle && Battle.speciesInfo ? Battle.speciesInfo(sp).types : m.types) || [], lv: Game.levelOf(state, uid), party: state.party.includes(uid), working: Game.isWorking(state, uid), away: Game.isAway ? Game.isAway(state, uid) : false, dying: !!state.dying[uid] };
        });
        plots.forEach(p => {
          if (!p.b) return;
          const bd = Game.BUILDINGS[p.b];
          p.workers.forEach(u => {
            const pp = pets.find(x => x.uid === u);
            if (pp) pp.match = pp.types.some(t => bd.types.includes(t));
          });
        });
        const costs = {};
        Object.keys(Game.BUILDINGS).forEach(k => (costs[k] = Game.buildCost(state, k)));
        return { plots, paths: state.town.paths.map(p => p.slice()), costs, coins: state.coins, inv: Object.assign({}, state.inventory), pets };
      },
      build: (x, z, k) => wrap(Game.townBuild(state, x, z, k)),
      move: (i, x, z) => wrap(Game.townMove(state, i, x, z)),
      path: (x, z, on) => wrap(Game.townPath(state, x, z, on)),
      upgrade: i => wrap(Game.townUpgrade(state, i)),
      assign: (i, uid) => wrap(Game.townAssign(state, i, uid)),
      unassign: uid => wrap(Game.townUnassign(state, uid)),
      collect: i => wrap(Game.townCollect(state, i))
    };
  }

  async function openTown() {
    if (!window.TownView || !window.TownModels || !state || Game.needsStarter(state)) return;
    await ensurePets(state.owned.map(u => Game.speciesOf(state, u)));
    if (!townUi)
      townUi = TownView.mount($("town-view"), {
        THREE: window.THREE,
        kit: window.PetKit,
        Pets: window.Pets,
        Game,
        api: townApi(),
        reduceMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
        itemIcon: id => itemIcon(id),
        thumb: sp => (window.PetStage && window.THREE && hasPet(sp) ? PetStage.thumbnail(window.THREE, window.PetKit, window.Pets, sp, 256, true) : null),
        typeName: t => (window.PetTypes && PetTypes.INFO[t] ? PetTypes.INFO[t].name : t),
        typeColor: t => (window.PetTypes && PetTypes.INFO[t] ? PetTypes.INFO[t].color : "#999"),
        toast: msg => showToast(msg),
        onCollect: got => {
          const n = Object.values(got || {}).reduce((a, b) => a + b, 0);
          if (n) {
            bagNew += n;
            showBagNew();
          }
        },
        onClose: () => closeTown()
      });
    $("town-view").hidden = false;
    if (habitat) habitat.stop();
    townUi.open();
  }

  function townReady() {
    if (!state || !state.town) return false;
    const v = Game.townView(state);
    return v.some(p => p.b && Object.values(p.stock).reduce((a, b) => a + b, 0) >= p.cap * 0.5);
  }

  function closeTown() {
    if (townUi) townUi.close();
    $("town-view").hidden = true;
    if (habitat && !$("game-view").hidden) {
      habitat.resize();
      habitat.start();
    }
    render();
  }

  function closeMap(resume) {
    if (mapUi) mapUi.close();
    $("map-view").hidden = true;
    if (resume && habitat && !$("game-view").hidden) {
      habitat.resize();
      habitat.start();
    }
  }

  function closeBattle() {
    if (battleUi) battleUi.close();
    $("battle-view").hidden = true;
    mapRegion = null;
    dropBattle();
    if (habitat && !$("game-view").hidden) {
      habitat.resize();
      habitat.start();
    }
    render();
  }

  function enterAuth(message) {
    if (battleUi && !$("battle-view").hidden) closeBattle();
    if (!$("map-view").hidden) closeMap(false);
    if (!$("town-view").hidden) closeTown();
    clearTimeout(syncTimer);
    stopLive();
    $("password").value = "";
    setAuthMsg(message || "", message ? "error" : "");
    showView("auth");
  }

  function setAuthMsg(text, kind) {
    const el = $("auth-msg");
    el.textContent = text;
    el.className = "msg" + (kind ? " " + kind : "");
  }

  function setAuthBusy(busy) {
    $("signin").disabled = busy;
    $("signup").disabled = busy;
  }

  async function submitAuth(mode) {
    const email = $("email").value.trim();
    const password = $("password").value;
    if (!email || !password) {
      setAuthMsg("Informe e-mail e senha.", "error");
      return;
    }
    setAuthBusy(true);
    setAuthMsg(mode === "signup" ? "Criando conta..." : "Entrando...", "");
    try {
      if (mode === "signup") {
        const r = await cloud.signUp(email, password);
        if (r.confirm) {
          setAuthMsg("Conta criada. Confirme pelo e-mail e depois entre.", "ok");
          return;
        }
      } else {
        await cloud.signIn(email, password);
      }
      $("password").value = "";
      firstSyncDone = false;
      route();
      await syncNow({ preferRemote: true });
      startLive();
    } catch (err) {
      setAuthMsg(err.offline ? "Sem conexão com a internet." : err.message, "error");
    } finally {
      setAuthBusy(false);
    }
  }

  function bindUi() {
    document.addEventListener(
      "click",
      e => {
        const b = e.target.closest && e.target.closest("button, .dex-card, [role=button]");
        if (b && !b.disabled) sfx("tap");
      },
      true
    );
    $("auth-form").addEventListener("submit", e => {
      e.preventDefault();
      submitAuth("signin");
    });
    $("signup").addEventListener("click", () => submitAuth("signup"));

    $("feed").addEventListener("click", () => {
      const id = state.pet;
      const r = petAction(id, uid => Game.feed(state, Date.now(), uid));
      if (r && r.changed && habitat) habitat.feed(id);
    });

    $("feed-all").addEventListener("click", () => {
      if (!state || evolvingNow) return;
      const now = Date.now();
      const fed = [];
      let up = null;
      state.party.forEach(uid => {
        if (Game.isAway(state, uid)) return;
        const r = Game.feed(state, now, uid);
        if (!r.changed) return;
        fed.push(uid);
        if (r.levels > 0) up = { uid, level: r.level };
      });
      if (!fed.length) return;
      saveState();
      scheduleSync();
      if (habitat) fed.forEach(uid => habitat.feed(uid));
      if (up) showToast((meta[Game.speciesOf(state, up.uid)] || {}).name + " subiu para o nível " + up.level + "!");
      render();
    });

    $("ball-btn").addEventListener("click", () => {
      if (!habitat || evolvingNow) return;
      cardOpen = false;
      habitat.throwBall();
      render();
    });

    $("call-btn").addEventListener("click", () => {
      if (!habitat || evolvingNow) return;
      cardOpen = false;
      habitat.call();
      render();
    });

    $("pet-btn").addEventListener("click", () => {
      if (!state || !habitat) return;
      habitat.cuddle(state.pet);
      petAction(state.pet, uid => Game.play(state, Date.now(), uid));
    });

    $("card-close").addEventListener("click", () => {
      cardOpen = false;
      render();
    });

    $("daynight").addEventListener("click", () => setNight(!(habitat && habitat.isNight())));
    bindHand();

    $("treat").addEventListener("click", () => {
      const r = Game.treat(state);
      if (!r.changed) return;
      saveState();
      scheduleSync();
      render();
    });

    $("party-btn").addEventListener("click", () => {
      tab = "party";
      expPick = null;
      swapIn = null;
      animateList = true;
      $("party-sheet").showModal();
      clearInterval(expTicker);
      expTicker = setInterval(tickExp, 1000);
      render();
    });

    $("tab-party").addEventListener("click", () => {
      tab = "party";
      swapIn = null;
      animateList = true;
      render();
    });
    $("tab-exp").addEventListener("click", () => {
      tab = "exp";
      expPick = null;
      swapIn = null;
      animateList = true;
      render();
    });
    $("party-sheet").addEventListener("close", () => clearInterval(expTicker));
    $("shop-btn").addEventListener("click", () => {
      if (Game.dailyStatus(state).available) {
        dailyShown = "";
        maybeDaily();
        if ($("daily-sheet").open) return;
      }
      openShop("items");
    });
    $("bag-btn").addEventListener("click", openBag);
    document.querySelectorAll(".dock .dk").forEach(b => {
      b.addEventListener("click", () => {
        b.classList.remove("tap");
        void b.offsetWidth;
        b.classList.add("tap");
      });
      b.addEventListener("animationend", ev => {
        if (ev.animationName === "dk-tap") b.classList.remove("tap");
      });
    });
    $("shop-bag").addEventListener("click", openBag);
    $("bag-to-shop").addEventListener("click", () => openShop("items"));
    $("tab-eggstore").addEventListener("click", () => {
      shopTab = "eggs";
      renderShop();
    });
    $("tab-store").addEventListener("click", () => {
      shopTab = "items";
      renderShop();
    });
    $("daily-claim").addEventListener("click", () => {
      const r = Game.claimDaily(state, Date.now(), baseIds());
      $("daily-sheet").close();
      if (!r.changed) return;
      sfx("reward");
      if (r.egg) ensurePets(neededPets());
      saveState();
      scheduleSync();
      showToast("+" + r.coins + " moedas" + (r.item ? " e " + Game.ITEMS[r.item].name : "") + (r.egg ? " e um " + Game.C.EGG_TIERS[r.egg].name.toLowerCase() : ""));
      render();
    });
    $("tab-box").addEventListener("click", () => {
      tab = "box";
      swapIn = null;
      animateList = true;
      render();
    });

    $("starter-go").addEventListener("click", chooseStarter);
    $("evolve-btn").addEventListener("click", checkEvolution);
    $("starter-start").addEventListener("click", () => {
      $("starter-done").hidden = true;
      if (starterStage) starterStage.stop();
      showView("game");
      lastPetId = null;
      render();
    });
    dragSpin($("starter-wrap"), () => starterStage, () => {
      if (!starterEgg) return;
      const id = starterEgg;
      tapEgg(starterStage, $("starter-wrap"), id, () => {
        starterEgg = null;
        $("starter-hello").textContent = "Nasceu o seu " + meta[id].name + "!";
        $("starter-done").hidden = false;
      });
    });
    dragSpin($("egg-wrap"), () => eggStage, tapIncubatorEgg);
    $("egg-btn").addEventListener("click", openEggs);
    $("egg-sheet").addEventListener("close", () => {
      clearInterval(eggTicker);
      if (eggStage) eggStage.stop();
      revealing = false;
    });
    [["inc", "tab-inc"], ["inv", "tab-inv"]].forEach(([k, id]) => {
      $(id).addEventListener("click", () => {
        eggTab = k;
        renderEggs();
      });
    });
    ["clean", "play"].forEach(kind => {
      $("egg-" + kind).addEventListener("click", () => {
        const e = slotEgg(eggSlot);
        if (!e) return;
        const r = Game.careEgg(state, e.id, kind);
        if (!r.changed) return;
        saveState();
        scheduleSync();
        if (eggStage) eggStage.eggDo(kind);
        tickEggs();
        render();
      });
    });
    $("battle-btn").addEventListener("click", () => openMap());
    $("town-btn").addEventListener("click", () => openTown());
    $("coins-btn").addEventListener("click", () => openShop());
    $("bag-shop").addEventListener("click", () => openShop());
    $("dex-btn").addEventListener("click", () => {
      closeDexDetail();
      renderDex();
      $("dex-sheet").showModal();
    });
    $("dex-back").addEventListener("click", closeDexDetail);
    $("dex-sheet").addEventListener("close", () => {
      if (preview) preview.stop();
    });
    stageGestures($("dex-preview"), () => preview);
    bindLab();

    $("account-btn").addEventListener("click", () => {
      $("account-sheet").showModal();
      renderAccount();
    });

    $("sync-now").addEventListener("click", () => syncNow({ preferRemote: false }));
    $("sound-toggle").addEventListener("click", () => {
      if (!window.Sfx) return;
      window.Sfx.toggle();
      soundLabel();
      sfx("tap");
    });

    $("release-cancel").addEventListener("click", () => $("release-sheet").close());
    $("release-ok").addEventListener("click", () => {
      const id = releaseId;
      releaseId = null;
      $("release-sheet").close();
      const vv = view();
      const name = id && vv.party.concat(vv.box).find(p => p.id === id);
      const r = id ? Game.releasePet(state, id) : { changed: false };
      if (!r.changed) return;
      Object.keys(expDraft).forEach(k => (expDraft[k] = expDraft[k].filter(x => x !== id)));
      if (swapIn === id) swapIn = null;
      saveState();
      scheduleSync();
      showToast((name ? name.name : "A criatura") + " foi liberada");
      render();
    });

    const dl = desktopDownload();
    if (dl) {
      $("desk-dl-link").href = dl.url;
      $("desk-dl-link").textContent = dl.label;
      $("desk-dl-link").hidden = false;
    }

    $("signout").addEventListener("click", async () => {
      $("account-sheet").close();
      await cloud.signOut().catch(() => null);
      account = { offline: false, error: "", lastSync: 0 };
      firstSyncDone = false;
      enterAuth("");
    });

    document.querySelectorAll("dialog").forEach(d => {
      d.addEventListener("click", e => {
        if (e.target === d) d.close();
      });
      d.querySelectorAll("[data-close]").forEach(b => b.addEventListener("click", () => d.close()));
    });


    window.addEventListener("resize", () => {
      if (habitat) habitat.resize();
      [stage, starterStage, eggStage, preview].forEach(st => st && st.resize());
    });
    window.addEventListener("orientationchange", () => setTimeout(() => habitat && habitat.resize(), 200));

    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState !== "visible") {
        stopLive();
        return;
      }
      Game.catchUp(state);
      saveState();
      render();
      syncNow();
      startLive();
    });
    window.addEventListener("online", () => syncNow());

    window.addEventListener("beforeinstallprompt", e => {
      e.preventDefault();
      installEvent = e;
      $("install").hidden = false;
    });
    $("install").addEventListener("click", async () => {
      if (!installEvent) return;
      installEvent.prompt();
      await installEvent.userChoice.catch(() => null);
      installEvent = null;
      $("install").hidden = true;
    });
    window.addEventListener("appinstalled", () => {
      $("install").hidden = true;
      $("install-hint").hidden = true;
    });

    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const standalone = window.matchMedia("(display-mode: standalone)").matches || navigator.standalone;
    if (ios && !standalone) {
      $("install-hint").textContent = "Para instalar no iPhone: toque em Compartilhar e depois em Adicionar à Tela de Início.";
      $("install-hint").hidden = false;
    }
  }

  async function boot() {
    try {
      try {
        await loadScript(THREE_LOCAL);
      } catch (err) {
        await loadScript(THREE_CDN);
      }
      if (!window.THREE) throw new Error("three");
      await loadScriptSafe("lib/sfx.js");
      if (window.Sfx) window.Sfx.setStageResolver(id => (meta[id] ? evoStage(id) : 0));
      await loadScript("lib/game.js");
      await loadScript("lib/cloud.js");
      await loadScript("lib/types.js");
      await loadScript("lib/pet-kit.js");
      await loadScriptSafe("lib/gltf.js");
      await loadScript("lib/egg.js");
      await loadScriptSafe("lib/chest.js");
      await loadScript("lib/stage.js");
      await loadScriptSafe("lib/ship.js");
      await loadScript("lib/habitat.js");
      await loadScript("lib/ui-icons.js");
      await loadScriptSafe("lib/regions.js");
      await loadScript("lib/battle.js");
      await loadScriptSafe("lib/battle-stage.js");
      await loadScriptSafe("lib/battle-ui.js");
      await loadScriptSafe("lib/map.js");
      await loadScriptSafe("lib/town-models.js");
      await loadScriptSafe("lib/town.js");
      await loadScript("pets-list.js");
    } catch (err) {
      let tries = 0;
      try {
        tries = Number(sessionStorage.getItem("pets.boot.retry") || 0);
        sessionStorage.setItem("pets.boot.retry", String(tries + 1));
      } catch (e) {}
      if (tries < 2) {
        $("loading-text").textContent = "Atualizando o app...";
        setTimeout(() => location.reload(), 2500);
        return;
      }
      $("loading-text").textContent = "Não foi possível carregar o app. Verifique a conexão e recarregue.";
      return;
    }
    try {
      sessionStorage.removeItem("pets.boot.retry");
    } catch (e) {}

    (window.PET_META || []).forEach(p => {
      meta[p.id] = { id: p.id, dex: p.dex || 999, name: p.name, color: p.color, types: p.types, description: p.description || "", evolvesTo: p.evolvesTo || null, evolveBranches: p.evolveBranches || null, evolveLevel: p.evolveLevel || 0, evolveKos: p.evolveKos || 0, stage: p.stage || 0, file: p.file, hash: p.hash };
    });
    petIds = Object.keys(meta).sort();
    if (window.Battle) Battle.setMeta(window.PET_META || []);

    state = Game.normalize(store.read(STATE_KEY), petIds);
    Game.catchUp(state);
    saveState();
    dropBattle(false);
    await Promise.all([ensurePets(neededPets()), PetStage.loadThumbs ? PetStage.loadThumbs(meta) : null]);

    cloud = PetsCloud.create({
      url: cfg.supabaseUrl,
      anonKey: cfg.supabaseAnonKey,
      store: {
        get: () => store.read(SESSION_KEY),
        set: v => store.write(SESSION_KEY, v)
      },
      fetch: window.fetch.bind(window)
    });

    stage = PetStage.create({
      canvas: $("stage"),
      THREE: window.THREE,
      kit: window.PetKit,
      Pets: window.Pets,
      reduceMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches
    });
    habitat = PetHabitat.create({
      canvas: $("habitat"),
      fx: $("hab-fx"),
      THREE: window.THREE,
      kit: window.PetKit,
      Pets: window.Pets,
      reduceMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
      wide: window.innerWidth >= 900 && window.innerHeight >= 521 && window.innerWidth > window.innerHeight,
      insets: habitatInsets,
      stageOf: evoStage,
      paused: () => !!document.querySelector("dialog.sheet[open]"),
      onTap: onHabitatTap,
      onBrush: uid => cleanPet(uid),
      onKick: uid => petAction(uid, id => Game.play(state, Date.now(), id)),
      onEmpty: () => {
        if (!cardOpen) return;
        cardOpen = false;
        render();
      }
    });
    const hour = new Date().getHours();
    setNight(hour >= 19 || hour < 6);

    bindUi();

    setInterval(() => {
      if (!state) return;
      Game.catchUp(state);
      saveState();
      render();
      maybeDaily();
    }, Game.C.TICK_MS);
    setInterval(() => {
      if (document.hidden) return;
      if (live && live.live() && Date.now() - account.lastSync < LIVE_SYNC_MS) return;
      syncNow();
    }, SYNC_EVERY_MS);

    if (cloud.configured && !cloud.signedIn()) {
      enterAuth("");
      return;
    }
    route();
    if (cloud.signedIn()) {
      syncNow();
      startLive();
    }
    if (location.hash === "#conta") {
      history.replaceState(null, "", location.pathname + location.search);
      $("account-sheet").showModal();
      renderAccount();
    }
  }

  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("sw.js").catch(() => null);
    });
  }

  boot();
})();
