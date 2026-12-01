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
    head.append(backBtn, plate, resBar);
    const view = h("div", "mp-view");
    const canvas = h("canvas", "mp-canvas");
    const tagLayer = h("div", "mp-tags");
    const card = h("div", "mp-card tw-card");
    card.hidden = true;
    view.append(canvas, tagLayer, card);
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
    const PLOTS = [
      { x: -2.75, z: -0.55 },
      { x: 2.75, z: -0.55 },
      { x: 0, z: -2.35 }
    ];
    const PLAZA = { x: 0, z: 1.75 };
    const onPath = (x, z) => {
      const segs = PLOTS.map(p => [PLAZA, p]);
      return segs.some(([a, b]) => {
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
        return Math.hypot(x - (a.x + dx * t), z - (a.z + dz * t)) < 0.42;
      });
    };
    const nearPlot = (x, z, m = 0) => PLOTS.some(p => Math.abs(x - p.x) < 1.25 + m && Math.abs(z - p.z) < 1.15 + m) || Math.hypot(x - PLAZA.x, z - PLAZA.z) < 1.25 + m;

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
      const P = new THREE.Color(0xd8c294);
      vcolor(g, (x, y, z, c) => {
        const n = lumps(x * 0.4, 0, z * 0.4, 2);
        c.copy(A).lerp(B, Math.max(0, n) * 0.8).lerp(C, Math.max(0, -n) * 0.5);
        if (onPath(x, z)) c.lerp(P, 0.85);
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

    {
      const plaza = new THREE.Group();
      const disc = mesh(new THREE.CylinderGeometry(1.15, 1.2, 0.08, 40), vmat(0.9));
      vcolor(disc.geometry, (x, y, z, c) => {
        const a = Math.atan2(z, x);
        const r = Math.hypot(x, z);
        const ring = Math.floor(r / 0.28);
        const tile = Math.floor((a + Math.PI) * (3 + ring * 2)) % 2;
        c.set(tile ? 0xd3c7b1 : 0xc1b39a);
        if (r > 1.08) c.set(0xa59882);
      });
      put(plaza, disc, 0, 0.02, 0);
      const well = new THREE.Group();
      put(well, mesh(new THREE.CylinderGeometry(0.42, 0.45, 0.42, 20, 1, true), TM.stoneM), 0, 0.27, 0);
      put(well, mesh(new THREE.TorusGeometry(0.43, 0.06, 8, 24), TM.stoneM), 0, 0.48, 0).rotation.x = Math.PI / 2;
      const water = mesh(new THREE.CircleGeometry(0.4, 24), mat(0x4fb8d6, 0.15, { emissive: 0x1a6a8a, emissiveIntensity: 0.2 }), false);
      water.rotation.x = -Math.PI / 2;
      put(well, water, 0, 0.36, 0);
      [-1, 1].forEach(s => put(well, TM.plank(0.07, 0.75, 0.07, TM.woodD), s * 0.42, 0.48, 0));
      const beam = mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.95, 8), TM.woodM);
      beam.rotation.z = Math.PI / 2;
      put(well, beam, 0, 1.1, 0);
      const roof = new THREE.Group();
      [-1, 1].forEach(s => {
        const r = put(roof, mesh(TM.rbox(0.62, 0.05, 1.08, 0.02), mat(0xc0533b, 0.7)), s * 0.25, 0, 0);
        r.rotation.z = -s * 0.65;
      });
      put(well, roof, 0, 1.3, 0);
      well.rotation.y = 0.6;
      const bucket = mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.12, 12), mat(0x8a5a35, 0.8));
      put(well, bucket, 0, 0.75, 0);
      const rope = mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.3, 4), mat(0xd9c39a, 0.9), false);
      put(well, rope, 0, 0.95, 0);
      put(plaza, well, 0, 0.06, 0);
      [-1, 1].forEach(s => {
        const lamp = new THREE.Group();
        put(lamp, TM.plank(0.08, 1.1, 0.08, TM.woodD), 0, 0, 0);
        const arm = TM.plank(0.28, 0.05, 0.05, TM.woodD);
        put(lamp, arm, s * 0.12, 1.02, 0);
        const ln = TM.lantern();
        put(lamp, ln, s * 0.24, 0.98, 0);
        put(plaza, lamp, s * 1.05, 0.06, 0.55);
      });
      plaza.position.set(PLAZA.x, 0, PLAZA.z);
      scene.add(plaza);
      const sign = new THREE.Group();
      put(sign, TM.plank(0.08, 0.9, 0.08, TM.woodD), 0, 0, 0);
      const arrows = [
        [0.55, 0.7, -0.5, 0xe5484d],
        [0.55, 0.52, 0.55, 0x8b8378],
        [0.55, 0.34, 2.2, 0x6a3fb5]
      ];
      arrows.forEach(([w, y, rot, c]) => {
        const a = new THREE.Group();
        const s = new THREE.Shape();
        s.moveTo(0, -0.07);
        s.lineTo(w - 0.1, -0.07);
        s.lineTo(w, 0);
        s.lineTo(w - 0.1, 0.07);
        s.lineTo(0, 0.07);
        s.lineTo(0, -0.07);
        const g = new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2 });
        put(a, mesh(g, TM.woodL), 0, 0, -0.02);
        put(a, mesh(new THREE.CircleGeometry(0.035, 12), mat(c, 0.5), false), w - 0.16, 0, 0.035);
        a.rotation.y = rot;
        put(sign, a, 0, y, 0);
      });
      put(scene, sign, 1.35, 0, 2.6);
    }

    {
      const flowerC = [0xffd84a, 0xffffff, 0xff8fb8, 0xb59cff];
      let n = 0;
      let guard = 0;
      while (n < 46 && guard++ < 3000) {
        const x = rr(-RX, RX);
        const z = rr(-RZ, RZ);
        if (islandF(x, z) > 0.85 || nearPlot(x, z, 0.15) || onPath(x, z)) continue;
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
        if (islandF(x, z) > 0.95 || nearPlot(x, z, -0.05) || onPath(x, z)) continue;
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
      [[-4.4, -1.6, 1], [-3.6, -3.0, 0.9], [4.3, -1.8, 1.05], [3.5, -3.1, 0.85], [-1.6, -3.6, 0.8], [1.7, -3.7, 0.85], [-4.7, 0.9, 0.75], [4.7, 0.8, 0.8]].forEach(([x, z, s]) => tree(x, z, s));
      const bush = (x, z, s) => {
        const b = new THREE.Group();
        [[0, 0.22, 0, 0.3], [0.26, 0.17, 0.05, 0.22], [-0.24, 0.16, 0.06, 0.22]].forEach(([px, py, pz, r], i) => put(b, mesh(TM.CANOPY[i % 3], TM.canopyM), px, py, pz, r));
        put(scene, b, x, 0, z, s);
      };
      [[-1.5, 2.9, 0.9], [2.4, 2.4, 1], [-3.4, 2.2, 0.85], [3.8, 2.0, 0.8], [-0.9, -1.2, 0.7], [1.0, -1.3, 0.7]].forEach(([x, z, s]) => bush(x, z, s));
      [[-2.2, 3.1], [2.6, 3.3], [-4.6, -0.2]].forEach(([x, z], i) => put(scene, mesh(TM.stoneGeo(0.22, i), TM.stoneM), x, 0.08, z, [1.3, 0.7, 1]));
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

    const plotObjs = PLOTS.map((p, i) => ({ i, x: p.x, z: p.z, key: "", g: null, anims: [], work: [], workers: [], tag: null, data: null }));
    const pick = new THREE.Group();
    scene.add(pick);
    plotObjs.forEach(po => {
      const hit = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.6, 2.3), new THREE.MeshBasicMaterial({ visible: false }));
      hit.position.set(po.x, 0.8, po.z);
      hit.userData.plot = po.i;
      pick.add(hit);
    });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.04, 8, 60), new THREE.MeshBasicMaterial({ color: 0xffcd3c }));
    ring.rotation.x = -Math.PI / 2;
    ring.visible = false;
    scene.add(ring);

    const disposeTree = g => g.traverse(m => m.isMesh && m.geometry && m.geometry.dispose());

    const petH = 0.62;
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

    function syncPlot(po, d) {
      po.data = d;
      const key = (d.b || "none") + ":" + (d.lv || 0);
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
        po.tag = h("button", "mp-tag tw-tag");
        po.tag.type = "button";
        po.tag.addEventListener("click", e => {
          e.stopPropagation();
          select(po.i);
        });
        tagLayer.append(po.tag);
      }
      const ready = d.ready ? Object.values(d.ready).reduce((a, b) => a + b, 0) : 0;
      po.tag.replaceChildren();
      if (!d.b) {
        po.tag.classList.add("empty");
        po.tag.append(h("span", "tw-plus", "+"), h("span", "mp-tag-name", "Construir"));
      } else {
        po.tag.classList.remove("empty");
        const txt = h("span", "mp-tag-txt");
        txt.append(h("span", "mp-tag-name", d.name), h("small", "tw-lv", "Nível " + d.lv + " · " + d.workers.length + "/" + d.slots + " trabalhando"));
        po.tag.append(txt);
        if (ready) {
          const b = h("b", "tw-ready", String(ready));
          po.tag.append(b);
        }
      }
      po.tag.classList.toggle("has", ready > 0);
    }

    let state = null;
    let petsBy = {};
    let selected = null;
    let mode = "info";

    function refresh() {
      state = o.api.get();
      petsBy = {};
      state.pets.forEach(p => (petsBy[p.uid] = p));
      state.plots.forEach((d, i) => syncPlot(plotObjs[i], d));
      renderRes();
      if (selected !== null) renderCard();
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

    function renderCard() {
      const d = state.plots[selected];
      card.replaceChildren();
      card.hidden = false;
      const close = h("button", "tw-close");
      close.type = "button";
      close.setAttribute("aria-label", "Fechar");
      close.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>';
      close.addEventListener("click", () => select(null));
      card.append(close);
      if (!d.b) {
        card.append(h("h3", "mp-name", "Terreno vazio"), h("p", "mp-info", "Escolha o que construir aqui."));
        const list = h("div", "tw-blist");
        Object.keys(Game.BUILDINGS).forEach(k => {
          const bd = Game.BUILDINGS[k];
          const taken = state.plots.some(p => p.b === k);
          const row = h("div", "tw-brow");
          const info = h("div", "tw-binfo");
          info.append(h("b", "", bd.name), h("span", "", bd.desc));
          const tps = h("div", "tw-types");
          bd.types.forEach(t => {
            const s = h("span", "type-tag", o.typeName(t));
            s.style.background = o.typeColor(t);
            tps.append(s);
          });
          info.append(tps, costRow(bd.cost[0]));
          const btn = h("button", "bt-primary tw-btn", taken ? "Já construído" : "Construir");
          btn.type = "button";
          btn.disabled = taken || !Game.costOk({ coins: state.coins, inventory: state.inv }, bd.cost[0]);
          btn.addEventListener("click", () => act(o.api.build(selected, k), "build"));
          row.append(info, btn);
          list.append(row);
        });
        card.append(list);
        return;
      }
      const bd = Game.BUILDINGS[d.b];
      const title = h("h3", "mp-name");
      title.append(document.createTextNode(d.name + " "), h("small", "tw-lvl", "Nível " + d.lv));
      card.append(title);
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

    function select(i) {
      selected = i;
      mode = "info";
      plotObjs.forEach(po => po.tag && po.tag.classList.toggle("on", po.i === i));
      if (i === null) {
        card.hidden = true;
        ring.visible = false;
        return;
      }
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
      const hit = ray.intersectObjects(pick.children, false)[0];
      select(hit ? hit.object.userData.plot : null);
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
      if (!panMax) return;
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
      const d = Math.max(15.5, ((narrow ? 0.66 : 1) * (RX + 0.6)) / tanH);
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
            m.position.set(po.x, 0.6, po.z + 0.4);
            scene.add(m);
            const a = (i / 14) * TAU;
            burst.push({ m, v: new THREE.Vector3(Math.cos(a) * 1.6, 3 + rr(0, 1.5), Math.sin(a) * 1.6), life: 0.9 });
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
      if (selected !== null) {
        const po = plotObjs[selected];
        ring.visible = true;
        ring.position.set(po.x, 0.08, po.z);
        ring.scale.set(1.35 * (1 + 0.03 * Math.sin(t * 4)), 1.25 * (1 + 0.03 * Math.sin(t * 4)), 1);
      }
      plotObjs.forEach(po => {
        if (!po.tag) return;
        tmp.set(po.x, 2.1, po.z).project(camera);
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
      },
      refresh
    };
  }
  root.TownView = { mount };
})(typeof window !== "undefined" ? window : globalThis);
