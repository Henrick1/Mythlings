(function (root) {
  const RES = ["madeira", "pedra", "minerio"];
  const NAMES = { coins: "Moedas", madeira: "Madeira", pedra: "Pedra", minerio: "Minério" };

  function mount(host, o) {
    const THREE = o.THREE;
    const Game = o.Game;
    const TAU = Math.PI * 2;
    const reduce = !!o.reduceMotion;
    const icon = (k, s, w) => (root.PetIcons ? root.PetIcons.svg(k, s, w) : "");
    const h = (tag, cls, text) => {
      const e = document.createElement(tag);
      if (cls) e.className = cls;
      if (text != null) e.textContent = text;
      return e;
    };
    const fmtN = n => (n >= 10 ? Math.floor(n) : Math.floor(n * 10) / 10).toLocaleString("pt-BR");
    const TM = root.TownModels.create(THREE, 21);
    const { mat, mesh, put, lumps, vcolor, vmat } = TM;
    let sd = 5;
    const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    const rr = (a, b) => a + rnd() * (b - a);

    const wrap = h("div", "bt mp tw");
    const head = h("header", "bt-head");
    const backBtn = h("button", "bt-x");
    backBtn.type = "button";
    backBtn.setAttribute("aria-label", "Voltar");
    backBtn.innerHTML = icon("back", 22, 2.6);
    const plate = h("h2", "bt-plate");
    plate.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-5h4v5"/></svg>';
    plate.append(h("span", "", "Vila"));
    const resBar = h("div", "tw-res");
    const buildBtn = h("button", "tw-build");
    buildBtn.type = "button";
    buildBtn.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 6l4 4"/><path d="M4 20l8.5-8.5"/><path d="M12 4l8 8-3 3-8-8z"/></svg>';
    const buildLbl = h("span", "", "Construir");
    buildBtn.append(buildLbl);
    const pathBtn = h("button", "tw-build tw-path");
    pathBtn.type = "button";
    pathBtn.hidden = true;
    pathBtn.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 21l3-18M17 21l-3-18"/><path d="M12 6v2M12 11v2M12 16v2"/></svg>';
    pathBtn.append(h("span", "", "Caminho"), h("i", "coin"), h("b", "", String(Game.PATH_COST)));
    const tools = h("div", "tw-tools");
    tools.append(pathBtn, buildBtn);
    head.append(backBtn, plate, resBar);
    const view = h("div", "mp-view");
    const canvas = h("canvas", "mp-canvas");
    const tagLayer = h("div", "mp-tags");
    const card = h("div", "mp-card tw-card");
    card.hidden = true;
    view.append(canvas, tagLayer, tools, card);
    canvas.style.touchAction = "none";
    wrap.append(head, view);
    host.replaceChildren(wrap);

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setClearColor(0x9fd3ea, 1);
    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0xbfe4f2, 26, 52);
    const camera = new THREE.PerspectiveCamera(34, 1, 0.3, 200);
    scene.add(new THREE.HemisphereLight(0xeaf6ff, 0x5f7f4a, 0.6));
    const sun = new THREE.DirectionalLight(0xfff0d8, 0.92);
    sun.position.set(-6, 14, 8);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 40 });
    sun.shadow.bias = -0.0008;
    scene.add(sun);

    const RX = 5.4;
    const RZ = 4.3;
    const SE = 2.6;
    const islandF = (x, z) => Math.pow(Math.abs(x / RX), SE) + Math.pow(Math.abs(z / RZ), SE);
    const seR = a => Math.pow(Math.pow(Math.abs(Math.cos(a)), SE) + Math.pow(Math.abs(Math.sin(a)), SE), -1 / SE);
    const CELL = Game.TOWN_CELL;
    const GRID = Game.TOWN_GRID;
    const inGrid = (x, z, m = 0) => GRID.some(([a, b]) => Math.abs(x - a * CELL) < CELL / 2 + m && Math.abs(z - b * CELL) < CELL / 2 + m);
    const cellKey = (x, z) => x + "," + z;

    {
      const NA = 160;
      const NR = 48;
      const gp = [];
      const gi = [];
      gp.push(0, 0, 0);
      for (let j = 1; j <= NR; j++) {
        const f = j / NR;
        for (let i = 0; i < NA; i++) {
          const a = (i / NA) * TAU;
          gp.push(Math.cos(a) * seR(a) * RX * f, 0, Math.sin(a) * seR(a) * RZ * f);
        }
      }
      for (let i = 0; i < NA; i++) gi.push(0, 1 + ((i + 1) % NA), 1 + i);
      for (let j = 1; j < NR; j++)
        for (let i = 0; i < NA; i++) {
          const a = 1 + (j - 1) * NA + i;
          const b = 1 + (j - 1) * NA + ((i + 1) % NA);
          const c = a + NA;
          const d = b + NA;
          gi.push(a, b, c, b, d, c);
        }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(gp, 3));
      g.setIndex(gi);
      const A = new THREE.Color(0x6fb552);
      const B = new THREE.Color(0x58a043);
      const C = new THREE.Color(0x84c25e);
      vcolor(g, (x, y, z, c) => {
        const n = lumps(x * 0.4, 0, z * 0.4, 2);
        c.copy(A).lerp(B, Math.max(0, n) * 0.8).lerp(C, Math.max(0, -n) * 0.5);
        const f = islandF(x, z);
        if (f > 0.9) c.lerp(new THREE.Color(0x4f9440), Math.min(1, (f - 0.9) * 5));
      });
      g.computeVertexNormals();
      const ground = mesh(g, vmat(0.93), false, true);
      scene.add(ground);
      const lip = [];
      for (let i = 0; i < 160; i++) {
        const a = (i / 160) * TAU;
        lip.push(new THREE.Vector3(Math.cos(a) * seR(a) * RX * 1.0, -0.02, Math.sin(a) * seR(a) * RZ * 1.0));
      }
      scene.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lip, true), 240, 0.09, 8, true), mat(0x4f9440, 0.9), false, true));
      const rim = [];
      const N = 96;
      for (let i = 0; i <= N; i++) {
        const a = (i / N) * TAU;
        rim.push(new THREE.Vector3(Math.cos(a) * seR(a) * RX, 0, Math.sin(a) * seR(a) * RZ));
      }
      const layers = [
        [0, 1, 0x6b4a2e],
        [-0.25, 0.97, 0x7d5a3a],
        [-0.8, 0.86, 0x8c7a66],
        [-1.6, 0.68, 0x9a8b78],
        [-2.6, 0.45, 0x857563],
        [-3.6, 0.22, 0x75665a],
        [-4.3, 0.04, 0x6a5c50]
      ];
      const pos = [];
      const col = [];
      const ind = [];
      const cc = new THREE.Color();
      layers.forEach(([y, k, c], li) => {
        cc.set(c);
        for (let i = 0; i <= N; i++) {
          const a = (i / N) * TAU;
          const wob = li ? 1 + lumps(Math.cos(a) * 3, li, Math.sin(a) * 3, 4) * 0.12 : 1;
          pos.push(Math.cos(a) * seR(a) * RX * k * wob, y + (li ? lumps(a * 2, li, 0, 1) * 0.18 : -0.02), Math.sin(a) * seR(a) * RZ * k * wob);
          const tint = 0.85 + lumps(a * 5, li * 2, 0, 3) * 0.15;
          col.push(cc.r * tint, cc.g * tint, cc.b * tint);
        }
      });
      for (let l = 0; l < layers.length - 1; l++)
        for (let i = 0; i < N; i++) {
          const a = l * (N + 1) + i;
          const b = a + N + 1;
          ind.push(a, b, a + 1, a + 1, b, b + 1);
        }
      const ug = new THREE.BufferGeometry();
      ug.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      ug.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
      ug.setIndex(ind);
      ug.computeVertexNormals();
      const under = mesh(ug, vmat(0.95, { side: THREE.DoubleSide }), true, false);
      scene.add(under);
      const rootM = mat(0x6e4a2e, 0.9);
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * TAU + rr(-0.1, 0.1);
        const r0 = seR(a);
        const x = Math.cos(a) * r0 * RX * 0.9;
        const z = Math.sin(a) * r0 * RZ * 0.9;
        const len = rr(0.6, 1.6);
        const pts = [new THREE.Vector3(x, -0.6, z), new THREE.Vector3(x * 1.03, -0.6 - len * 0.5, z * 1.03 + rr(-0.1, 0.1)), new THREE.Vector3(x * 1.01, -0.6 - len, z * 1.01)];
        scene.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 8, rr(0.03, 0.06), 5), rootM, false, false));
      }
      const vineM = mat(0x4f9440, 0.9);
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * TAU + 0.15;
        const r0 = seR(a);
        const x = Math.cos(a) * r0 * RX * 1.0;
        const z = Math.sin(a) * r0 * RZ * 1.0;
        if (z < -1) continue;
        const len = rr(0.4, 1.1);
        const pts = [new THREE.Vector3(x, 0, z), new THREE.Vector3(x * 1.02, -len * 0.5, z * 1.02), new THREE.Vector3(x * 0.99, -len, z * 0.99)];
        scene.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 8, 0.025, 4), vineM, false, false));
        const leaf = mesh(new THREE.SphereGeometry(0.06, 8, 6), vineM, false, false);
        leaf.position.copy(pts[2]);
        leaf.scale.set(1, 0.6, 1);
        scene.add(leaf);
      }
    }

    const decoRef = {};
    {
      const flowerC = [0xffd84a, 0xffffff, 0xff8fb8, 0xb59cff];
      let n = 0;
      let guard = 0;
      while (n < 46 && guard++ < 3000) {
        const x = rr(-RX, RX);
        const z = rr(-RZ, RZ);
        if (islandF(x, z) > 0.85 || inGrid(x, z, 0.05)) continue;
        const f = new THREE.Group();
        put(f, mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.14, 5), mat(0x4f9a44)), 0, 0.07, 0);
        const pm = mat(flowerC[n % 4], 0.6);
        for (let k = 0; k < 5; k++) {
          const pt = mesh(new THREE.SphereGeometry(0.035, 8, 6), pm, false);
          const a = (k / 5) * TAU;
          put(f, pt, Math.cos(a) * 0.04, 0.15, Math.sin(a) * 0.04, [1, 0.4, 1]);
        }
        put(f, mesh(new THREE.SphereGeometry(0.025, 8, 6), mat(0xffb52e, 0.5), false), 0, 0.16, 0);
        put(scene, f, x, 0, z);
        n++;
      }
      const tuft = new THREE.ConeGeometry(0.035, 0.16, 4);
      const inst = new THREE.InstancedMesh(tuft, mat(0x5aa646, 0.9, { flatShading: true }), 420);
      const ob = new THREE.Object3D();
      let k = 0;
      guard = 0;
      while (k < 420 && guard++ < 9000) {
        const x = rr(-RX, RX);
        const z = rr(-RZ, RZ);
        if (islandF(x, z) > 0.95 || inGrid(x, z, -0.04)) continue;
        ob.position.set(x, 0.06, z);
        ob.rotation.set(rr(-0.3, 0.3), rr(0, TAU), rr(-0.3, 0.3));
        ob.scale.setScalar(rr(0.6, 1.3));
        ob.updateMatrix();
        inst.setMatrixAt(k++, ob.matrix);
      }
      inst.count = k;
      inst.receiveShadow = true;
      scene.add(inst);
      const tree = (x, z, s) => {
        const t = new THREE.Group();
        put(t, mesh(new THREE.CylinderGeometry(0.11, 0.17, 1.1, 10), mat(0x7a5236, 0.9)), 0, 0.55, 0);
        [[0, 1.45, 0, 0.62], [-0.38, 1.22, 0.1, 0.45], [0.36, 1.25, -0.08, 0.48], [0.05, 1.85, -0.05, 0.42], [0.1, 1.2, 0.36, 0.38]].forEach(([px, py, pz, r], i) => put(t, mesh(TM.CANOPY[i % 3], TM.canopyM), px, py, pz, r));
        put(scene, t, x, 0, z, s);
        t.rotation.y = rr(0, TAU);
      };
      const rimAt = (a, k) => [Math.cos(a) * seR(a) * RX * k, Math.sin(a) * seR(a) * RZ * k];
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * TAU + 0.07;
        const [x, z] = rimAt(a, 0.9);
        if (z > 2.2 || inGrid(x, z, 0.32)) continue;
        if (Math.sin(a) > 0.1) continue;
        tree(x, z, rr(0.62, 0.82));
      }
      const bush = (x, z, s) => {
        const b = new THREE.Group();
        [[0, 0.22, 0, 0.3], [0.26, 0.17, 0.05, 0.22], [-0.24, 0.16, 0.06, 0.22]].forEach(([px, py, pz, r], i) => put(b, mesh(TM.CANOPY[i % 3], TM.canopyM), px, py, pz, r));
        put(scene, b, x, 0, z, s);
      };
      for (let i = 0; i < 22; i++) {
        const a = (i / 22) * TAU + 0.21;
        const [x, z] = rimAt(a, 0.91);
        if (Math.sin(a) < -0.35 || inGrid(x, z, 0.12)) continue;
        if (i % 3 === 1) put(scene, mesh(TM.stoneGeo(0.17, i), TM.stoneM), x, 0.06, z, [1.3, 0.7, 1]);
        else bush(x, z, rr(0.55, 0.75));
      }
      const per = 5;
      const gt = new THREE.InstancedMesh(new THREE.ConeGeometry(0.03, 0.13, 4), mat(0x5aa646, 0.9, { flatShading: true }), GRID.length * per);
      const base = [];
      const cellIdx = {};
      GRID.forEach(([cx, cz], ci) => {
        cellIdx[cellKey(cx, cz)] = ci;
        for (let k = 0; k < per; k++) {
          ob.position.set(cx * CELL + rr(-0.27, 0.27), 0.05, cz * CELL + rr(-0.27, 0.27));
          ob.rotation.set(rr(-0.3, 0.3), rr(0, TAU), rr(-0.3, 0.3));
          ob.scale.setScalar(rr(0.6, 1.2));
          ob.updateMatrix();
          base.push(ob.matrix.clone());
          gt.setMatrixAt(ci * per + k, ob.matrix);
        }
      });
      gt.receiveShadow = true;
      scene.add(gt);
      const zero = new THREE.Matrix4().makeScale(0, 0, 0);
      decoRef.hide = used => {
        GRID.forEach(([cx, cz], ci) => {
          const off = used.has(cellKey(cx, cz));
          for (let k = 0; k < per; k++) gt.setMatrixAt(ci * per + k, off ? zero : base[ci * per + k]);
        });
        gt.instanceMatrix.needsUpdate = true;
      };
    }

    const gridSet = new Set(GRID.map(([a, b]) => cellKey(a, b)));
    const overlayM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.3, depthWrite: false });
    const overlay = new THREE.Mesh(new THREE.BufferGeometry(), overlayM);
    overlay.visible = false;
    scene.add(overlay);
    function buildOverlay(used) {
      const pos = [];
      const q = CELL / 2 - 0.035;
      GRID.forEach(([cx, cz]) => {
        if (used.has(cellKey(cx, cz))) return;
        const x = cx * CELL;
        const z = cz * CELL;
        pos.push(x - q, 0.03, z - q, x - q, 0.03, z + q, x + q, 0.03, z + q, x - q, 0.03, z - q, x + q, 0.03, z + q, x + q, 0.03, z - q);
      });
      overlay.geometry.dispose();
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      overlay.geometry = g;
    }
    const pathMat = vmat(0.92);
    let pathMesh = null;
    const slabX = TM.rbox(0.34, 0.035, 0.42, 0.04);
    const slabZ = TM.rbox(0.42, 0.035, 0.34, 0.04);
    const slabC = TM.rbox(0.42, 0.035, 0.42, 0.13);
    const edgeX = TM.rbox(0.34, 0.025, 0.5, 0.05);
    const edgeZ = TM.rbox(0.5, 0.025, 0.34, 0.05);
    const edgeC = TM.rbox(0.5, 0.025, 0.5, 0.17);
    const cobG = [0, 1, 2].map(k => TM.stoneGeo(0.055, k + 30));
    function buildPaths(paths) {
      const set = new Set(paths.map(p => cellKey(p[0], p[1])));
      const pos = [];
      const nor = [];
      const col = [];
      const m4 = new THREE.Matrix4();
      const nm = new THREE.Matrix3();
      const v = new THREE.Vector3();
      const c = new THREE.Color();
      const add = (g, mtx, hex) => {
        const gg = g.index ? g.toNonIndexed() : g;
        const P = gg.attributes.position;
        const N = gg.attributes.normal;
        nm.getNormalMatrix(mtx);
        c.set(hex);
        for (let i = 0; i < P.count; i++) {
          v.fromBufferAttribute(P, i).applyMatrix4(mtx);
          pos.push(v.x, v.y, v.z);
          v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize();
          nor.push(v.x, v.y, v.z);
          col.push(c.r, c.g, c.b);
        }
      };
      let sd2 = 7;
      paths.forEach(([px, pz]) => {
        sd2 = (Math.abs(px * 73856093) ^ Math.abs(pz * 19349663)) % 2147483646 + 1;
        const rn = () => (sd2 = (sd2 * 16807) % 2147483647) / 2147483647;
        const x = px * CELL;
        const z = pz * CELL;
        const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => set.has(cellKey(px + a, pz + b)));
        m4.makeTranslation(x, 0.004, z);
        add(edgeC, m4, 0x93734a);
        m4.makeTranslation(x, 0.012, z);
        add(slabC, m4, 0xc7a673);
        nb.forEach((on, k) => {
          if (!on) return;
          const dx = k === 0 ? 1 : k === 1 ? -1 : 0;
          const dz = k === 2 ? 1 : k === 3 ? -1 : 0;
          m4.makeTranslation(x + dx * 0.15, 0.004, z + dz * 0.15);
          add(dx ? edgeX : edgeZ, m4, 0x93734a);
          m4.makeTranslation(x + dx * 0.15, 0.012, z + dz * 0.15);
          add(dx ? slabX : slabZ, m4, 0xc7a673);
        });
        const n = 4 + Math.floor(rn() * 3);
        for (let i = 0; i < n; i++) {
          let ox = (rn() - 0.5) * 0.32;
          let oz = (rn() - 0.5) * 0.32;
          const k = Math.floor(rn() * 4);
          if (nb[k] && rn() < 0.6) {
            if (k < 2) ox = (k === 0 ? 1 : -1) * (0.18 + rn() * 0.1);
            else oz = (k === 2 ? 1 : -1) * (0.18 + rn() * 0.1);
          }
          const sc = 0.7 + rn() * 0.6;
          m4.compose(new THREE.Vector3(x + ox, 0.045, z + oz), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rn() * TAU, 0)), new THREE.Vector3(sc, 0.28, sc));
          add(cobG[i % 3], m4, [0xaea592, 0x9c927e, 0xbdb4a1][Math.floor(rn() * 3)]);
        }
      });
      if (pathMesh) {
        scene.remove(pathMesh);
        pathMesh.geometry.dispose();
        pathMesh = null;
      }
      if (!pos.length) return;
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
      g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
      pathMesh = new THREE.Mesh(g, pathMat);
      pathMesh.receiveShadow = true;
      scene.add(pathMesh);
    }
    const clouds = [];
    {
      const cm = mat(0xffffff, 0.95, { transparent: true, opacity: 0.92 });
      for (let i = 0; i < 9; i++) {
        const c = new THREE.Group();
        for (let k = 0; k < 4; k++) put(c, mesh(new THREE.SphereGeometry(rr(0.7, 1.1), 14, 10), cm, false, false), k * 0.8 - 1.2, rr(-0.1, 0.3), rr(-0.3, 0.3), [1, 0.6, 0.8]);
        c.position.set(rr(-14, 14), rr(-6, -2.5), rr(-16, 6));
        c.scale.setScalar(rr(0.8, 1.5));
        scene.add(c);
        clouds.push(c);
      }
    }

    const plotObjs = [];
    const pick = new THREE.Group();
    scene.add(pick);
    const ring = TM.ghost();
    ring.userData.mats[0].color.set(0xffcd3c);
    ring.userData.mats[0].opacity = 0.35;
    ring.userData.mats[1].color.set(0xffcd3c);
    ring.userData.mats[1].opacity = 1;
    ring.visible = false;
    scene.add(ring);
    const hover = TM.ghost();
    hover.visible = false;
    scene.add(hover);
    const setHover = (x, z, size, ok) => {
      hover.visible = true;
      hover.position.set(x, 0.035, z);
      hover.scale.setScalar(size);
      hover.userData.mats.forEach(m => m.color.set(ok ? 0x7dff9a : 0xff6b6b));
    };
    const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

    const disposeTree = g => g.traverse(m => m.isMesh && m.geometry && m.geometry.dispose());

    const petH = 0.48;
    function makeWorker(uid, sp) {
      const def = o.Pets && o.Pets.find ? o.Pets.find(sp) : null;
      if (!def) return null;
      const holder = new THREE.Group();
      const pet = def.create({ THREE, kit: o.kit, reduceMotion: reduce, motion: reduce ? 0.3 : 1 });
      holder.add(pet.root);
      pet.root.traverse(m => {
        if (m.isMesh) m.castShadow = true;
      });
      scene.add(holder);
      return { uid, sp, pet, holder, fit: 0, at: 0, seg: 0, t0: rr(0, 6), nextAct: rr(2, 5), act: null, yaw: 0 };
    }
    function fitWorker(w) {
      w.pet.root.scale.setScalar(1);
      w.pet.root.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(w.pet.root);
      const hh = box.max.y - box.min.y;
      if (hh > 0.01) {
        w.pet.root.scale.setScalar(petH / hh);
        w.pet.root.position.y = -box.min.y * (petH / hh);
      }
    }

    function syncPlot(i, d) {
      let po = plotObjs[i];
      if (!po) {
        po = plotObjs[i] = { i, x: 0, z: 0, key: "", g: null, anims: [], work: [], workers: [], tag: null, data: null };
        po.hit = new THREE.Mesh(new THREE.BoxGeometry(CELL * 1.9, 1.5, CELL * 1.9), new THREE.MeshBasicMaterial({ visible: false }));
        po.hit.userData.plot = i;
        pick.add(po.hit);
      }
      po.data = d;
      po.x = (d.x + 0.5) * CELL;
      po.z = (d.z + 0.5) * CELL;
      po.hit.position.set(po.x, 0.75, po.z);
      if (po.g) po.g.position.set(po.x, 0.02, po.z);
      const key = d.b + ":" + d.lv;
      if (key !== po.key) {
        if (po.g) {
          scene.remove(po.g);
          disposeTree(po.g);
        }
        const b = TM.building(d.b, d.lv);
        po.g = b.g;
        po.anims = b.anims;
        po.work = b.work;
        b.g.position.set(po.x, 0.02, po.z);
        b.g.traverse(m => {
          if (m.isMesh) {
            m.castShadow = m.castShadow !== false;
            m.receiveShadow = true;
          }
        });
        scene.add(b.g);
        po.key = key;
        po.pop = 1;
      }
      const cap = d.cap || 1;
      const tot = d.stock ? Object.values(d.stock).reduce((a, b) => a + b, 0) : 0;
      if (po.g && po.g.userData.fill) po.g.userData.fill(Math.min(1, tot / cap));
      const want = d.workers || [];
      po.workers = po.workers.filter(w => {
        if (want.includes(w.uid)) return true;
        scene.remove(w.holder);
        disposeTree(w.holder);
        return false;
      });
      want.forEach(uid => {
        if (po.workers.some(w => w.uid === uid)) return;
        const info = petsBy[uid];
        if (!info) return;
        const w = makeWorker(uid, info.sp);
        if (w) po.workers.push(w);
      });
      if (!po.tag) {
        po.tag = h("button", "tw-bub");
        po.tag.type = "button";
        po.tag.addEventListener("click", e => {
          e.stopPropagation();
          if (moving === null) select(po.i);
        });
        tagLayer.append(po.tag);
      }
      const ready = d.ready ? Object.values(d.ready).reduce((a, b) => a + b, 0) : 0;
      const tk = Object.keys(d.ready || {}).sort((a, b) => d.ready[b] - d.ready[a])[0];
      const sig = ready + ":" + tk;
      if (po.tag.dataset.sig !== sig) {
        po.tag.dataset.sig = sig;
        po.tag.replaceChildren();
        if (ready) po.tag.append(o.itemIcon(tk), h("b", "", String(ready)));
        po.tag.setAttribute("aria-label", d.name + (ready ? ", " + ready + " para coletar" : ""));
      }
      po.tag.hidden = !ready;
    }

    let state = null;
    let petsBy = {};
    let selected = null;
    let cellSel = null;
    let mode = "info";
    let buildMode = false;
    let moving = null;
    let pathTool = false;
    let occSig = "";
    const used = new Set();
    const plotAt = (cx, cz, skip = -1) => (state ? state.plots.findIndex((d, i) => i !== skip && cx >= d.x && cx <= d.x + 1 && cz >= d.z && cz <= d.z + 1) : -1);
    const pathAt = (cx, cz) => !!state && state.paths.some(p => p[0] === cx && p[1] === cz);
    const freeAt = (ax, az, skip = -1) => [[0, 0], [1, 0], [0, 1], [1, 1]].every(([a, b]) => gridSet.has(cellKey(ax + a, az + b)) && !pathAt(ax + a, az + b) && plotAt(ax + a, az + b, skip) < 0);
    const bestAnchor = (c, skip = -1) => {
      if (freeAt(c.ax, c.az, skip)) return [c.ax, c.az, true];
      const alt = [[c.cx - 1, c.cz - 1], [c.cx, c.cz - 1], [c.cx - 1, c.cz], [c.cx, c.cz]]
        .filter(([x, z]) => freeAt(x, z, skip))
        .sort((p, q) => Math.hypot((p[0] + 0.5) * CELL - c.px, (p[1] + 0.5) * CELL - c.pz) - Math.hypot((q[0] + 0.5) * CELL - c.px, (q[1] + 0.5) * CELL - c.pz))[0];
      return alt ? [alt[0], alt[1], true] : [c.ax, c.az, false];
    };
    const moveBar = h("div", "tw-movebar");
    moveBar.hidden = true;
    const moveCancel = h("button", "tw-btn tw-up", "Cancelar");
    moveCancel.type = "button";
    moveBar.append(moveCancel);
    view.append(moveBar);
    moveCancel.addEventListener("click", () => {
      moving = null;
      hover.visible = false;
      overlay.visible = false;
      moveBar.hidden = true;
      tools.hidden = false;
      refresh();
    });
    function setBuild(on) {
      buildMode = on;
      if (!on) pathTool = false;
      buildBtn.classList.toggle("on", on);
      buildBtn.setAttribute("aria-pressed", on ? "true" : "false");
      buildLbl.textContent = on ? "Pronto" : "Construir";
      pathBtn.hidden = !on;
      pathBtn.classList.toggle("on", pathTool);
      pathBtn.setAttribute("aria-pressed", pathTool ? "true" : "false");
      overlay.visible = buildMode || moving !== null;
      hover.visible = false;
    }
    buildBtn.addEventListener("click", () => {
      if (moving !== null) return;
      select(null);
      setBuild(!buildMode);
    });
    pathBtn.addEventListener("click", () => {
      pathTool = !pathTool;
      select(null);
      setBuild(true);
    });

    function refresh() {
      state = o.api.get();
      petsBy = {};
      state.pets.forEach(p => (petsBy[p.uid] = p));
      state.plots.forEach((d, i) => syncPlot(i, d));
      const sig = JSON.stringify([state.plots.map(d => [d.x, d.z]), state.paths]);
      if (sig !== occSig) {
        occSig = sig;
        used.clear();
        state.plots.forEach(d => [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(([a, b]) => used.add(cellKey(d.x + a, d.z + b))));
        state.paths.forEach(p => used.add(cellKey(p[0], p[1])));
        decoRef.hide(used);
        buildOverlay(used);
        buildPaths(state.paths);
      }
      overlay.visible = buildMode || moving !== null;
      if (!state.plots.length && !buildMode && moving === null && selected === null && !cellSel) setBuild(true);
      renderRes();
      if (selected !== null || cellSel) {
        const d = selected !== null ? state.plots[selected] : null;
        const sig = JSON.stringify([selected, cellSel, mode, state.coins, state.inv, d && [d.lv, d.x, d.z, d.workers, d.ready, d.rates, Math.floor(Object.values(d.stock).reduce((a, b) => a + b, 0))], state.pets.map(p => p.uid + p.party + p.working + p.away)]);
        if (sig !== cardSig) renderCard();
      }
    }

    function resChip(k, n, need) {
      const c = h("span", "tw-chip" + (need != null && n < need ? " low" : ""));
      if (k === "coins") c.append(h("i", "coin"));
      else c.append(o.itemIcon(k));
      c.append(h("b", "", need != null ? need.toLocaleString("pt-BR") : n.toLocaleString("pt-BR")));
      c.title = NAMES[k] || k;
      return c;
    }

    function renderRes() {
      resBar.replaceChildren(resChip("coins", state.coins), ...RES.map(k => resChip(k, state.inv[k] || 0)));
    }

    function costRow(cost) {
      const row = h("div", "tw-cost");
      Object.keys(cost).forEach(k => row.append(resChip(k, k === "coins" ? state.coins : state.inv[k] || 0, cost[k])));
      return row;
    }

    function itemName(k) {
      return (Game.ITEMS[k] && Game.ITEMS[k].name) || k;
    }

    let cardSig = "";
    function renderCard() {
      const d = selected !== null ? state.plots[selected] : null;
      cardSig = JSON.stringify([selected, cellSel, mode, state.coins, state.inv, d && [d.lv, d.x, d.z, d.workers, d.ready, d.rates, Math.floor(Object.values(d.stock).reduce((a, b) => a + b, 0))], state.pets.map(p => p.uid + p.party + p.working + p.away)]);
      card.replaceChildren();
      card.hidden = false;
      const close = h("button", "tw-close");
      close.type = "button";
      close.setAttribute("aria-label", "Fechar");
      close.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>';
      close.addEventListener("click", () => select(null));
      card.append(close);
      if (!d) {
        card.append(h("h3", "mp-name", "Construir"));
        const list = h("div", "tw-blist");
        Object.keys(Game.BUILDINGS).forEach(k => {
          const bd = Game.BUILDINGS[k];
          const cost = state.costs[k];
          const row = h("div", "tw-brow");
          const info = h("div", "tw-binfo");
          info.append(h("b", "", bd.name), h("span", "", bd.desc));
          const tps = h("div", "tw-types");
          bd.types.forEach(t => {
            const s = h("span", "type-tag", o.typeName(t));
            s.style.background = o.typeColor(t);
            tps.append(s);
          });
          info.append(tps, costRow(cost));
          const btn = h("button", "bt-primary tw-btn", "Construir");
          btn.type = "button";
          btn.disabled = !Game.costOk({ coins: state.coins, inventory: state.inv }, cost);
          btn.addEventListener("click", () => {
            const r = o.api.build(cellSel.x, cellSel.z, k);
            if (r && r.changed) {
              cellSel = null;
              setBuild(false);
              selected = state.plots.length;
              refresh();
              const po = plotObjs[selected];
              if (po) po.pop = 1;
              if (root.Sfx) root.Sfx.play("levelup");
              select(selected);
            } else act(r, "build");
          });
          row.append(info, btn);
          list.append(row);
        });
        card.append(list);
        return;
      }
      const bd = Game.BUILDINGS[d.b];
      const title = h("h3", "mp-name");
      title.append(document.createTextNode(d.name + " "), h("small", "tw-lvl", "Nível " + d.lv));
      const mv = h("button", "tw-move");
      mv.type = "button";
      mv.setAttribute("aria-label", "Mover");
      mv.title = "Mover";
      mv.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v18M3 12h18"/><path d="M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3"/></svg>';
      mv.addEventListener("click", () => {
        const i = selected;
        select(null);
        moving = i;
        setBuild(false);
        moveBar.hidden = false;
        tools.hidden = true;
        refresh();
      });
      card.append(title, mv);
      const tps = h("div", "tw-types");
      tps.append(h("span", "tw-hint", "Rende mais com"));
      bd.types.forEach(t => {
        const s = h("span", "type-tag", o.typeName(t));
        s.style.background = o.typeColor(t);
        tps.append(s);
      });
      card.append(tps);
      const prod = h("div", "tw-prod");
      const outKeys = Object.keys(bd.out[d.lv - 1]);
      const tot = Object.values(d.stock).reduce((a, b) => a + b, 0);
      outKeys.forEach(k => {
        const r = h("div", "tw-out");
        r.append(o.itemIcon(k));
        const tx = h("span", "tw-out-t");
        tx.append(h("b", "", itemName(k)), h("small", "", d.rates[k] ? fmtN(d.rates[k]) + " por hora" : "Sem trabalhadores"));
        r.append(tx, h("b", "tw-out-n", String(Math.floor((d.stock[k] || 0) + 1e-6))));
        prod.append(r);
      });
      card.append(prod);
      const bar = h("div", "tw-bar");
      const fill = h("i");
      fill.style.width = Math.min(100, (tot / d.cap) * 100) + "%";
      bar.append(fill);
      const barRow = h("div", "tw-barrow");
      barRow.append(h("span", "", "Armazém"), bar, h("span", "", Math.floor(tot) + "/" + d.cap));
      card.append(barRow);
      const wl = h("div", "tw-workers");
      wl.append(h("span", "tw-wl", "Trabalhando"));
      const slots = h("div", "tw-slots");
      for (let i = 0; i < 3; i++) {
        const uid = d.workers[i];
        const s = h("button", "tw-slot");
        s.type = "button";
        if (i >= d.slots) {
          s.classList.add("lock");
          s.disabled = true;
          s.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="1"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
          s.title = "Libera no nível " + (i + 1);
        } else if (uid && petsBy[uid]) {
          const p = petsBy[uid];
          const img = h("img");
          img.alt = "";
          const url = o.thumb(p.sp);
          if (url) img.src = url;
          s.append(img, h("small", "", p.name));
          if (p.match) s.append(h("b", "tw-match", "+60%"));
          s.setAttribute("aria-label", "Tirar " + p.name + " do trabalho");
          s.addEventListener("click", () => act(o.api.unassign(uid), "unassign"));
        } else {
          s.classList.add("add");
          s.append(h("span", "tw-plus", "+"));
          s.setAttribute("aria-label", "Colocar uma criatura para trabalhar");
          s.addEventListener("click", () => {
            mode = "pick";
            renderPicker();
          });
        }
        slots.append(s);
      }
      wl.append(slots);
      card.append(wl);
      const acts = h("div", "tw-acts");
      const ready = Object.values(d.ready).reduce((a, b) => a + b, 0);
      const col = h("button", "bt-primary tw-btn", ready ? "Coletar " + ready : "Nada para coletar");
      col.type = "button";
      col.disabled = !ready;
      col.addEventListener("click", () => act(o.api.collect(selected), "collect"));
      acts.append(col);
      if (d.next) {
        const up = h("button", "tw-btn tw-up");
        up.type = "button";
        up.append(h("span", "", "Melhorar para nível " + (d.lv + 1)), costRow(d.next));
        up.disabled = !Game.costOk({ coins: state.coins, inventory: state.inv }, d.next);
        up.addEventListener("click", () => act(o.api.upgrade(selected), "upgrade"));
        acts.append(up);
      } else acts.append(h("span", "tw-max", "Nível máximo"));
      card.append(acts);
      if (mode === "pick") renderPicker();
    }

    function renderPicker() {
      const d = state.plots[selected];
      const old = card.querySelector(".tw-pick");
      if (old) old.remove();
      const box = h("div", "tw-pick");
      const top = h("div", "tw-pick-top");
      top.append(h("b", "", "Quem vai trabalhar?"));
      const x = h("button", "tw-pick-x", "Cancelar");
      x.type = "button";
      x.addEventListener("click", () => {
        mode = "info";
        box.remove();
      });
      top.append(x);
      box.append(top);
      const bd = Game.BUILDINGS[d.b];
      const list = h("div", "tw-pick-list");
      const cands = state.pets
        .filter(p => !d.workers.includes(p.uid) && !p.away && !p.dying)
        .map(p => Object.assign({}, p, { good: p.types.some(t => bd.types.includes(t)) }))
        .sort((a, b) => b.good - a.good || a.party - b.party || b.lv - a.lv);
      if (!cands.length) list.append(h("p", "mp-info", "Nenhuma criatura disponível agora."));
      cands.forEach(p => {
        const b = h("button", "tw-cand");
        b.type = "button";
        const img = h("img");
        img.alt = "";
        const url = o.thumb(p.sp);
        if (url) img.src = url;
        const tx = h("span", "tw-cand-t");
        tx.append(h("b", "", p.name), h("small", "", "Nv " + p.lv + (p.party ? " · no grupo" : p.working ? " · em outra construção" : " · na caixa")));
        b.append(img, tx);
        if (p.good) b.append(h("em", "tw-match", "+60%"));
        b.addEventListener("click", () => {
          mode = "info";
          act(o.api.assign(selected, p.uid), "assign");
        });
        list.append(b);
      });
      box.append(list);
      card.append(box);
      if (box.scrollIntoView) box.scrollIntoView({ block: "nearest", behavior: o.reduceMotion ? "auto" : "smooth" });
    }

    function act(r, kind) {
      if (r && r.changed) {
        if (root.Sfx) root.Sfx.play(kind === "collect" ? "buy" : kind === "build" || kind === "upgrade" ? "levelup" : "pick");
        const po = plotObjs[selected];
        if (kind === "build" || kind === "upgrade") po.pop = 1;
        if (kind === "collect") po.burst = 1;
        if (kind === "collect" && o.onCollect) o.onCollect(r.got);
      } else if (root.Sfx) root.Sfx.play("deny");
      if (r && r.reason === "last" && o.toast) o.toast("O grupo precisa de pelo menos uma criatura");
      refresh();
    }

    function select(i, cell) {
      selected = i;
      cellSel = i === null && cell ? cell : null;
      mode = "info";
      if (i === null && !cellSel) {
        card.hidden = true;
        tools.hidden = moving !== null;
        ring.visible = false;
        return;
      }
      tools.hidden = true;
      renderCard();
    }

    const ndc = new THREE.Vector2();
    const ray = new THREE.Raycaster();
    canvas.addEventListener("click", ev => {
      if (suppress) {
        suppress = false;
        return;
      }
      const r = canvas.getBoundingClientRect();
      ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      const hit = moving === null ? ray.intersectObjects(pick.children, false)[0] : null;
      if (hit) {
        setBuild(false);
        select(hit.object.userData.plot);
        return;
      }
      const pt = ray.ray.intersectPlane(groundPlane, tmp);
      if (!pt) {
        select(null);
        return;
      }
      const cx = Math.round(pt.x / CELL);
      const cz = Math.round(pt.z / CELL);
      const cc = { px: pt.x, pz: pt.z, cx, cz, ax: Math.round(pt.x / CELL - 0.5), az: Math.round(pt.z / CELL - 0.5) };
      const [ax, az, fits] = bestAnchor(cc, moving === null ? -1 : moving);
      if (moving !== null) {
        if (fits) {
          const i = moving;
          const r = o.api.move(i, ax, az);
          moving = null;
          moveBar.hidden = true;
          tools.hidden = false;
          hover.visible = false;
          if (r && r.changed) {
            if (plotObjs[i]) plotObjs[i].pop = 1;
            if (root.Sfx) root.Sfx.play("pick");
          }
          refresh();
          select(i);
        } else if (root.Sfx) root.Sfx.play("deny");
        return;
      }
      const occ = plotAt(cx, cz);
      if (occ >= 0) select(occ);
      else if (fits) select(null, { x: ax, z: az });
      else {
        if (buildMode && gridSet.has(cellKey(cx, cz)) && root.Sfx) root.Sfx.play("deny");
        select(null);
        if (!gridSet.has(cellKey(cx, cz))) setBuild(false);
      }
    });
    const cellFromEvent = e => {
      const r = canvas.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      const pt = ray.ray.intersectPlane(groundPlane, tmp);
      return pt ? { px: pt.x, pz: pt.z, cx: Math.round(pt.x / CELL), cz: Math.round(pt.z / CELL), ax: Math.round(pt.x / CELL - 0.5), az: Math.round(pt.z / CELL - 0.5) } : null;
    };
    let paint = null;
    const paintAt = e => {
      const c = cellFromEvent(e);
      if (!c || !gridSet.has(cellKey(c.cx, c.cz)) || plotAt(c.cx, c.cz) >= 0) return;
      const k = cellKey(c.cx, c.cz);
      if (paint.last === k) return;
      paint.last = k;
      if (paint.on === null) paint.on = !pathAt(c.cx, c.cz);
      if (pathAt(c.cx, c.cz) === paint.on) return;
      const r = o.api.path(c.cx, c.cz, paint.on);
      if (r && r.changed) {
        if (root.Sfx) root.Sfx.play("pick");
        refresh();
      } else if (r && r.reason === "cost" && !paint.warned) {
        paint.warned = true;
        if (root.Sfx) root.Sfx.play("deny");
      }
    };
    canvas.addEventListener("pointerdown", e => {
      if (!(buildMode && pathTool)) return;
      paint = { on: null, last: null };
      paintAt(e);
    });
    canvas.addEventListener("pointermove", e => {
      if (paint) return paintAt(e);
      if (e.pointerType !== "mouse" || !(buildMode || moving !== null)) {
        hover.visible = false;
        return;
      }
      const c = cellFromEvent(e);
      if (!c) return (hover.visible = false);
      if (pathTool && moving === null) {
        if (!gridSet.has(cellKey(c.cx, c.cz))) return (hover.visible = false);
        setHover(c.cx * CELL, c.cz * CELL, 0.5, plotAt(c.cx, c.cz) < 0);
        return;
      }
      if (moving === null && plotAt(c.cx, c.cz) >= 0) return (hover.visible = false);
      if (![[0, 0], [1, 0], [0, 1], [1, 1]].some(([a, b]) => gridSet.has(cellKey(c.ax + a, c.az + b)))) return (hover.visible = false);
      const [hx, hz, ok] = bestAnchor(c, moving === null ? -1 : moving);
      setHover((hx + 0.5) * CELL, (hz + 0.5) * CELL, 1, ok);
    });
    canvas.addEventListener("pointerleave", () => (hover.visible = false));
    window.addEventListener("pointerup", () => {
      if (paint) {
        paint = null;
        suppress = true;
      }
    });
    backBtn.addEventListener("click", () => o.onClose && o.onClose());

    let W = 1;
    let H = 1;
    let camDist = 15.5;
    let pan = 0;
    let panMax = 0;
    const placeCam = () => {
      const narrow = W / H < 0.8;
      camera.position.set(pan, camDist * 0.8, camDist * 0.6);
      camera.lookAt(pan, narrow ? -0.6 : -0.4, narrow ? 0.5 : 0.1);
    };
    let drag = null;
    canvas.addEventListener("pointerdown", e => {
      if (!panMax || (buildMode && pathTool)) return;
      drag = { x: e.clientX, p: pan, moved: false };
    });
    window.addEventListener("pointermove", e => {
      if (!drag) return;
      const dx = e.clientX - drag.x;
      if (Math.abs(dx) > 6) drag.moved = true;
      pan = Math.max(-panMax, Math.min(panMax, drag.p - (dx / W) * (RX * 1.4)));
      placeCam();
    });
    window.addEventListener("pointerup", () => {
      if (drag && drag.moved) suppress = true;
      drag = null;
    });
    let suppress = false;
    const resize = () => {
      const r = view.getBoundingClientRect();
      W = Math.max(1, r.width);
      H = Math.max(1, r.height);
      renderer.setSize(W, H, false);
      camera.aspect = W / H;
      const narrow = W / H < 0.8;
      const tanH = Math.tan((17 * Math.PI) / 180) * (W / H);
      const d = Math.max(12.8, ((narrow ? 0.5 : 1) * (RX + 0.2)) / tanH);
      camDist = d;
      panMax = narrow ? Math.max(0, RX + 0.4 - tanH * d) : 0;
      pan = Math.max(-panMax, Math.min(panMax, pan));
      scene.fog.near = d * 0.95;
      scene.fog.far = d * 2.4;
      placeCam();
      camera.updateProjectionMatrix();
    };
    const ro = window.ResizeObserver ? new ResizeObserver(resize) : null;
    if (ro) ro.observe(view);

    const clock = new THREE.Clock();
    const tmp = new THREE.Vector3();
    let raf = 0;
    let running = false;
    let lastRefresh = 0;
    const burst = [];
    const frame = () => {
      if (!running) return;
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, clock.getDelta());
      const t = clock.elapsedTime;
      if (t - lastRefresh > 5) {
        lastRefresh = t;
        refresh();
      }
      clouds.forEach((c, i) => {
        c.position.x += dt * (0.25 + (i % 3) * 0.1);
        if (c.position.x > 16) c.position.x = -16;
      });
      plotObjs.forEach(po => {
        if (!po.g) return;
        if (!reduce) po.anims.forEach(f => f(t));
        if (po.pop) {
          po.pop = Math.max(0, po.pop - dt * 2.2);
          const k = po.pop;
          po.g.scale.set(1 + Math.sin(k * Math.PI) * 0.08, 1 - Math.sin(k * Math.PI * 2) * 0.06, 1 + Math.sin(k * Math.PI) * 0.08);
        }
        if (po.burst) {
          po.burst = 0;
          for (let i = 0; i < 14; i++) {
            const m = mesh(new THREE.OctahedronGeometry(0.07, 0), mat(0xffcd3c, 0.3, { emissive: 0xffb000, emissiveIntensity: 0.7 }), false, false);
            m.position.set(po.x, 0.6, po.z + 0.2);
            scene.add(m);
            const a = (i / 14) * TAU;
            burst.push({ m, v: new THREE.Vector3(Math.cos(a) * 1.1, 2.6 + rr(0, 1.2), Math.sin(a) * 1.1), life: 0.9 });
          }
        }
        po.workers.forEach((w, wi) => {
          if (w.fit < 3 && t > w.at) {
            fitWorker(w);
            w.fit++;
            w.at = t + 1.5;
          }
          const spots = po.work.length ? po.work : [[0, 0.6]];
          const A = spots[wi % spots.length];
          const B = spots[(wi + 1) % spots.length];
          const cyc = 7;
          const ph = ((t + w.t0) % cyc) / cyc;
          let x;
          let z;
          let moving = false;
          if (ph < 0.35) {
            x = A[0];
            z = A[1];
          } else if (ph < 0.5) {
            const k = (ph - 0.35) / 0.15;
            x = A[0] + (B[0] - A[0]) * k;
            z = A[1] + (B[1] - A[1]) * k;
            moving = true;
          } else if (ph < 0.85) {
            x = B[0];
            z = B[1];
          } else {
            const k = (ph - 0.85) / 0.15;
            x = B[0] + (A[0] - B[0]) * k;
            z = B[1] + (A[1] - B[1]) * k;
            moving = true;
          }
          const wx = po.x + x * 1.0;
          const wz = po.z + z * 1.0 + 0.05;
          if (moving) {
            const dx = wx - w.holder.position.x;
            const dz = wz - w.holder.position.z;
            if (Math.hypot(dx, dz) > 0.001) w.yaw = Math.atan2(dx, dz);
          } else w.yaw += (Math.atan2(-x * 0.3, 1) - w.yaw) * Math.min(1, dt * 3);
          w.holder.position.set(wx, 0.06 + (moving && !reduce ? Math.abs(Math.sin(t * 10)) * 0.06 : 0), wz);
          w.holder.rotation.y = w.yaw;
          w.nextAct -= dt;
          if (!w.act && w.nextAct <= 0 && !moving) {
            w.act = { name: "jump", p: 0, n: 1, dur: 0.95 };
            w.nextAct = rr(3, 7);
          }
          if (w.act) {
            w.act.p += dt / w.act.dur;
            if (w.act.p >= 1) w.act = null;
          }
          try {
            w.pet.update({ t: t + w.t0, pointer: { x: 0, y: 0 }, lookYaw: 0, lookPitch: 0, blink: (t + w.t0) % 4 < 0.12 ? 0.1 : 1, action: w.act ? { name: w.act.name, p: w.act.p, n: 1 } : null, hunger: 100, life: 100, joy: 100, dying: false, motion: reduce ? 0.3 : 1, reduceMotion: reduce, swim: 0 });
          } catch (e) {
            w.act = null;
          }
        });
      });
      for (let i = burst.length - 1; i >= 0; i--) {
        const b = burst[i];
        b.life -= dt;
        b.v.y -= 9 * dt;
        b.m.position.addScaledVector(b.v, dt);
        b.m.rotation.y += dt * 8;
        b.m.scale.setScalar(Math.max(0.01, b.life));
        if (b.life <= 0) {
          scene.remove(b.m);
          burst.splice(i, 1);
        }
      }
      const rs = moving !== null ? plotObjs[moving] : selected !== null ? plotObjs[selected] : null;
      if (rs || cellSel) {
        ring.visible = true;
        if (rs) ring.position.set(rs.x, 0.04, rs.z);
        else ring.position.set((cellSel.x + 0.5) * CELL, 0.04, (cellSel.z + 0.5) * CELL);
        ring.scale.setScalar(1 + 0.03 * Math.sin(t * 4));
      } else ring.visible = false;
      if (buildMode || moving !== null) overlayM.opacity = 0.22 + 0.1 * Math.sin(t * 3);
      plotObjs.forEach(po => {
        if (!po.tag) return;
        if (po.tag.hidden) return;
        tmp.set(po.x, po.data && po.data.b === "pomar" ? 1.55 : 1.2, po.z).project(camera);
        const sx = (tmp.x * 0.5 + 0.5) * W;
        const sy = (-tmp.y * 0.5 + 0.5) * H;
        const tw = po.tag.offsetWidth / 2;
        const tx = Math.max(tw + 6, Math.min(W - tw - 6, sx));
        po.tag.style.transform = "translate(" + Math.round(tx) + "px," + Math.round(sy) + "px) translate(-50%, -100%)";
      });
      renderer.render(scene, camera);
    };

    return {
      open() {
        resize();
        refresh();
        running = true;
        cancelAnimationFrame(raf);
        clock.getDelta();
        frame();
      },
      close() {
        running = false;
        cancelAnimationFrame(raf);
        select(null);
        setBuild(false);
        moving = null;
        moveBar.hidden = true;
        tools.hidden = false;
      },
      refresh
    };
  }
  root.TownView = { mount };
})(typeof window !== "undefined" ? window : globalThis);
