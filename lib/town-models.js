(function (root) {
  function create(THREE, seed = 11) {
    const TAU = Math.PI * 2;
    let sd = seed;
    const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    const rr = (a, b) => a + rnd() * (b - a);
    const matCache = {};
    const mat = (c, r = 0.8, extra = {}) => {
      const key = c + "|" + r + "|" + JSON.stringify(extra);
      if (!extra.noCache && matCache[key]) return matCache[key];
      const m = new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: r }, extra));
      delete m.noCache;
      if (!extra.noCache) matCache[key] = m;
      return m;
    };
    const mesh = (g, m, cast = true, recv = true) => {
      const o = new THREE.Mesh(g, m);
      o.castShadow = cast;
      o.receiveShadow = recv;
      return o;
    };
    const put = (parent, o, x = 0, y = 0, z = 0, s) => {
      o.position.set(x, y, z);
      if (s != null) Array.isArray(s) ? o.scale.set(s[0], s[1], s[2]) : o.scale.setScalar(s);
      parent.add(o);
      return o;
    };
    const lumps = (x, y, z, k) => Math.sin(x * 7.1 + k) * Math.sin(y * 6.3 + k * 1.7) * Math.sin(z * 5.9 - k) * 0.6 + Math.sin(x * 13.7 - y * 11.1 + z * 9.3 + k * 2.3) * 0.3;

    const rbox = (w, h, d, r = 0.05, seg = 3) => {
      const s = new THREE.Shape();
      const x0 = -w / 2 + r;
      const z0 = -d / 2 + r;
      const x1 = w / 2 - r;
      const z1 = d / 2 - r;
      s.moveTo(x0, -d / 2);
      s.lineTo(x1, -d / 2);
      s.quadraticCurveTo(w / 2, -d / 2, w / 2, z0);
      s.lineTo(w / 2, z1);
      s.quadraticCurveTo(w / 2, d / 2, x1, d / 2);
      s.lineTo(x0, d / 2);
      s.quadraticCurveTo(-w / 2, d / 2, -w / 2, z1);
      s.lineTo(-w / 2, z0);
      s.quadraticCurveTo(-w / 2, -d / 2, x0, -d / 2);
      const bev = Math.min(r, h / 3);
      const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.001, h - bev * 2), bevelEnabled: true, bevelThickness: bev, bevelSize: bev * 0.9, bevelSegments: seg, curveSegments: 6 });
      g.rotateX(-Math.PI / 2);
      g.translate(0, bev, 0);
      g.computeVertexNormals();
      return g;
    };

    const vcolor = (g, fn) => {
      const p = g.attributes.position;
      const col = new Float32Array(p.count * 3);
      const c = new THREE.Color();
      for (let i = 0; i < p.count; i++) {
        fn(p.getX(i), p.getY(i), p.getZ(i), c, i);
        col.set([c.r, c.g, c.b], i * 3);
      }
      g.setAttribute("color", new THREE.BufferAttribute(col, 3));
      return g;
    };
    const vmat = (r = 0.85, extra = {}) => new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: r }, extra));

    const canopyGeo = k => {
      const g = new THREE.SphereGeometry(1, 16, 12);
      const pos = g.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const y = pos.getY(i);
        const z = pos.getZ(i);
        const n = lumps(x * 1.3, y * 1.3, z * 1.3, k);
        const kk = 0.86 + n * 0.1;
        pos.setXYZ(i, x * kk, y * kk * 0.88, z * kk);
      }
      g.computeVertexNormals();
      const A = new THREE.Color(0x245a2a);
      const B = new THREE.Color(0x3f8c3c);
      const C = new THREE.Color(0x76b856);
      return vcolor(g, (x, y, z, c) => {
        const f = Math.max(0, Math.min(1, 0.45 + y * 0.5 + lumps(x, y, z, k + 3) * 0.4));
        if (f < 0.5) c.copy(A).lerp(B, f * 2);
        else c.copy(B).lerp(C, (f - 0.5) * 2);
      });
    };
    const CANOPY = [0, 1, 2].map(k => canopyGeo(k * 1.7 + 0.4));
    const canopyM = vmat(0.82);

    const woodM = mat(0x9a6a42, 0.82);
    const woodD = mat(0x6e4a2e, 0.85);
    const woodL = mat(0xc89a64, 0.78);
    const stoneM = mat(0xb7b0a2, 0.92, { flatShading: true });
    const ironM = mat(0x3d3f46, 0.45, { metalness: 0.55 });
    const ropeM = mat(0xd9c39a, 0.9);

    const plank = (w, h, d, m = woodM) => mesh(rbox(w, h, d, Math.min(w, h, d) * 0.25, 2), m);

    function stoneGeo(r, k) {
      const g = new THREE.DodecahedronGeometry(r, 1);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i);
        const y = p.getY(i);
        const z = p.getZ(i);
        const n = 1 + lumps(x * 3, y * 3, z * 3, k) * 0.18;
        p.setXYZ(i, x * n, y * n, z * n);
      }
      g.computeVertexNormals();
      return g;
    }

    function fruitTree(opts = {}) {
      const g = new THREE.Group();
      const h = opts.h || 1.25;
      const pts = [];
      for (let i = 0; i <= 6; i++) {
        const t = i / 6;
        pts.push(new THREE.Vector3(Math.sin(t * 2.2) * 0.06, t * h, Math.cos(t * 1.7) * 0.03 - 0.03));
      }
      const trunk = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, 0.07, 8), mat(0x7a5236, 0.9));
      g.add(trunk);
      const base = mesh(new THREE.CylinderGeometry(0.07, 0.13, 0.14, 8), mat(0x7a5236, 0.9));
      put(g, base, 0, 0.07, 0);
      [-1, 1].forEach(s => {
        const c = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0.02, h * 0.62, 0), new THREE.Vector3(s * 0.18, h * 0.75, 0.04), new THREE.Vector3(s * 0.3, h * 0.92, 0.02));
        g.add(mesh(new THREE.TubeGeometry(c, 6, 0.035, 6), mat(0x7a5236, 0.9)));
      });
      const crown = new THREE.Group();
      crown.position.y = h;
      g.add(crown);
      const clumps = [
        [0, 0.12, 0, 0.5],
        [-0.34, -0.04, 0.08, 0.38],
        [0.34, -0.02, -0.05, 0.4],
        [0.02, 0.42, -0.02, 0.34],
        [0.05, -0.05, 0.3, 0.32],
        [-0.05, 0.02, -0.3, 0.32]
      ];
      clumps.forEach(([x, y, z, r], k) => put(crown, mesh(CANOPY[k % 3], canopyM), x, y, z, r));
      const fruitC = opts.gold ? 0xffc93c : opts.color || 0xe5484d;
      const fm = mat(fruitC, opts.gold ? 0.25 : 0.35, opts.gold ? { emissive: 0xffa800, emissiveIntensity: 0.35, metalness: 0.3 } : {});
      const goldM = mat(0xffc93c, 0.25, { emissive: 0xffa800, emissiveIntensity: 0.35, metalness: 0.3 });
      const stemM = mat(0x5a3a1e, 0.8);
      const fruits = [];
      const nF = opts.fruits || 9;
      for (let i = 0; i < nF; i++) {
        const yy = 1 - (2 * (i + 0.5)) / nF;
        const th = i * 2.39996 + 0.7;
        const rad = Math.sqrt(1 - yy * yy);
        const dir = new THREE.Vector3(Math.cos(th) * rad, yy * 0.6 - 0.15, Math.sin(th) * rad);
        const f = new THREE.Group();
        const ball = mesh(new THREE.SphereGeometry(0.075, 14, 10), i < (opts.goldN || 0) ? goldM : fm);
        ball.scale.set(1, 0.92, 1);
        f.add(ball);
        const st = mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.05, 4), stemM, false);
        st.position.y = 0.085;
        f.add(st);
        f.position.copy(dir.multiplyScalar(0.55)).add(new THREE.Vector3(0, 0.05, 0));
        crown.add(f);
        fruits.push(f);
      }
      g.userData.sway = t => {
        crown.rotation.z = Math.sin(t * 0.9 + (opts.phase || 0)) * 0.035;
        crown.rotation.x = Math.sin(t * 0.7 + (opts.phase || 0) * 1.3) * 0.025;
      };
      g.userData.fruits = fruits;
      return g;
    }

    function rockHill(rad, h, k) {
      const g = new THREE.IcosahedronGeometry(1, 3);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        let x = p.getX(i);
        let y = p.getY(i);
        let z = p.getZ(i);
        const n = lumps(x * 1.6, y * 1.6, z * 1.6, k) * 0.22 + lumps(x * 4, y * 4, z * 4, k + 2) * 0.06;
        const kk = 1 + n;
        if (y < 0) y *= 0.15;
        p.setXYZ(i, x * kk * rad, Math.max(0, y) * kk * h, z * kk * rad);
      }
      g.computeVertexNormals();
      const A = new THREE.Color(0x8b8378);
      const B = new THREE.Color(0xb3aa9a);
      const G = new THREE.Color(0x6aac4e);
      return vcolor(g, (x, y, z, c) => {
        const n = lumps(x * 3, y * 3, z * 3, k + 5);
        c.copy(A).lerp(B, Math.max(0, Math.min(1, 0.5 + n)));
        const up = y / h;
        if (up > 0.72 + n * 0.1) c.lerp(G, Math.min(1, (up - 0.72) * 5));
      });
    }

    function minecart(load) {
      const g = new THREE.Group();
      const body = new THREE.CylinderGeometry(0.26, 0.19, 0.2, 4, 1, true);
      body.rotateY(Math.PI / 4);
      const b = mesh(body, mat(0x8a5a35, 0.75, { side: THREE.DoubleSide }));
      b.scale.set(1.15, 1, 0.75);
      put(g, b, 0, 0.21, 0);
      put(g, mesh(new THREE.BoxGeometry(0.38, 0.02, 0.26), mat(0x6a4428, 0.8)), 0, 0.12, 0);
      [0.15, 0.27].forEach(y => {
        const band = mesh(new THREE.CylinderGeometry(0.21 + (y - 0.11) * 0.36, 0.21 + (y - 0.11) * 0.36, 0.02, 4, 1, true), ironM);
        band.geometry.rotateY(Math.PI / 4);
        band.scale.set(1.16, 1, 0.76);
        put(g, band, 0, y, 0);
      });
      [-1, 1].forEach(sx =>
        [-1, 1].forEach(sz => {
          const w = mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 14), ironM);
          w.rotation.x = Math.PI / 2;
          put(g, w, sx * 0.13, 0.07, sz * 0.14);
        })
      );
      const rocks = [];
      const rm = [mat(0x9a9385, 0.9, { flatShading: true }), mat(0xe07b2c, 0.5, { flatShading: true, emissive: 0x7a2c00, emissiveIntensity: 0.25 })];
      for (let i = 0; i < 7; i++) {
        const r = mesh(stoneGeo(0.06, i), rm[i % 3 === 0 ? 1 : 0]);
        put(g, r, rr(-0.13, 0.13), 0.3 + rr(0, 0.05), rr(-0.07, 0.07));
        rocks.push(r);
      }
      g.userData.setFill = k => rocks.forEach((r, i) => (r.visible = i < Math.round(k * rocks.length)));
      g.userData.setFill(load);
      return g;
    }

    function rails(len) {
      const g = new THREE.Group();
      [-0.12, 0.12].forEach(x => put(g, mesh(new THREE.BoxGeometry(0.025, 0.025, len), ironM), x, 0.045, 0));
      const n = Math.round(len / 0.18);
      for (let i = 0; i < n; i++) put(g, plank(0.36, 0.03, 0.07, woodD), 0, 0.01, -len / 2 + (i + 0.5) * (len / n));
      return g;
    }

    function lantern() {
      const g = new THREE.Group();
      put(g, mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.02, 8), ironM), 0, 0, 0);
      const glass = mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.1, 8), mat(0xffe08a, 0.2, { emissive: 0xffb43c, emissiveIntensity: 1.1, noCache: true }), false);
      put(g, glass, 0, -0.06, 0);
      put(g, mesh(new THREE.ConeGeometry(0.06, 0.06, 8), ironM), 0, 0.035, 0);
      put(g, mesh(new THREE.TorusGeometry(0.02, 0.005, 4, 10), ironM, false), 0, 0.075, 0);
      g.userData.glass = glass;
      return g;
    }

    function crystal(color, s = 1) {
      const g = new THREE.Group();
      const m = mat(color, 0.15, { emissive: color, emissiveIntensity: 0.45, transparent: true, opacity: 0.92, flatShading: true, noCache: true });
      [[0, 0, 0, 1, 0], [0.07, 0, 0.03, 0.7, 0.35], [-0.06, 0, -0.02, 0.6, -0.4]].forEach(([x, y, z, k, tilt]) => {
        const c = mesh(new THREE.OctahedronGeometry(0.08, 0), m);
        c.scale.set(k * s, k * s * 2.4, k * s);
        c.position.set(x * s, (y + 0.15 * k) * s, z * s);
        c.rotation.z = tilt;
        g.add(c);
      });
      g.userData.m = m;
      return g;
    }

    function pickaxe() {
      const g = new THREE.Group();
      const h = mesh(new THREE.CylinderGeometry(0.02, 0.024, 0.6, 8), woodM);
      put(g, h, 0, 0.3, 0);
      const pts = [];
      for (let i = 0; i <= 8; i++) {
        const t = i / 8 - 0.5;
        pts.push(new THREE.Vector3(t * 0.42, -Math.abs(t) * Math.abs(t) * 0.35, 0));
      }
      const head = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.028, 6), mat(0x8d939c, 0.35, { metalness: 0.7 }));
      put(g, head, 0, 0.6, 0);
      [-1, 1].forEach(s => put(g, mesh(new THREE.ConeGeometry(0.028, 0.07, 6), mat(0x8d939c, 0.35, { metalness: 0.7 })), s * 0.235, 0.545, 0).rotation.z = s * 2.1);
      put(g, mesh(new THREE.BoxGeometry(0.07, 0.07, 0.07), ironM), 0, 0.6, 0);
      g.rotation.z = 0.35;
      return g;
    }

    function bottle(color, s = 1) {
      const g = new THREE.Group();
      const pts = [[0.001, 0], [0.05, 0], [0.065, 0.03], [0.065, 0.08], [0.03, 0.11], [0.02, 0.14], [0.022, 0.15], [0.001, 0.15]].map(p => new THREE.Vector2(p[0] * s, p[1] * s));
      put(g, mesh(new THREE.LatheGeometry(pts, 14), mat(0xdff6ff, 0.05, { transparent: true, opacity: 0.45, metalness: 0.1 }), false), 0, 0, 0);
      const liq = mesh(new THREE.CylinderGeometry(0.056 * s, 0.045 * s, 0.07 * s, 14), mat(color, 0.3, { emissive: color, emissiveIntensity: 0.3 }), false);
      put(g, liq, 0, 0.042 * s, 0);
      put(g, mesh(new THREE.CylinderGeometry(0.018 * s, 0.016 * s, 0.03 * s, 8), mat(0xb98a55, 0.8), false), 0, 0.155 * s, 0);
      return g;
    }

    function cauldron(liq = 0x7cff6a, glow = 0x3fd84a) {
      const g = new THREE.Group();
      const pts = [[0.001, 0.02], [0.12, 0.03], [0.2, 0.1], [0.22, 0.2], [0.2, 0.28], [0.21, 0.3], [0.19, 0.3], [0.18, 0.28]].map(p => new THREE.Vector2(p[0], p[1]));
      put(g, mesh(new THREE.LatheGeometry(pts, 24), mat(0x2c2c33, 0.45, { metalness: 0.5, side: THREE.DoubleSide })), 0, 0.08, 0);
      [0, 1, 2].forEach(i => {
        const a = (i / 3) * TAU;
        const leg = mesh(new THREE.CylinderGeometry(0.02, 0.012, 0.12, 6), ironM);
        put(g, leg, Math.cos(a) * 0.13, 0.05, Math.sin(a) * 0.13);
      });
      const liquid = mesh(new THREE.CircleGeometry(0.185, 24), mat(liq, 0.2, { emissive: glow, emissiveIntensity: 0.8 }), false);
      liquid.rotation.x = -Math.PI / 2;
      put(g, liquid, 0, 0.34, 0);
      const fireM = mat(0xff8a2a, 0.4, { emissive: 0xff5a00, emissiveIntensity: 1.2, noCache: true });
      for (let i = 0; i < 3; i++) {
        const lg = mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.24, 8), mat(0x6e4a2e, 0.9));
        lg.rotation.z = Math.PI / 2;
        lg.rotation.y = (i / 3) * Math.PI;
        put(g, lg, 0, 0.025, 0);
      }
      const flames = [];
      for (let i = 0; i < 4; i++) {
        const f = mesh(new THREE.ConeGeometry(0.035, 0.1, 8), fireM, false);
        put(g, f, Math.cos(i * 1.6) * 0.05, 0.07, Math.sin(i * 1.6) * 0.05);
        flames.push(f);
      }
      const bubs = [];
      const bm = mat(new THREE.Color(liq).lerp(new THREE.Color(0xffffff), 0.3).getHex(), 0.2, { emissive: glow, emissiveIntensity: 0.6, transparent: true, opacity: 0.85 });
      for (let i = 0; i < 6; i++) {
        const b = mesh(new THREE.SphereGeometry(0.03, 10, 8), bm, false);
        g.add(b);
        bubs.push({ b, ph: i / 6 });
      }
      g.userData.anim = t => {
        flames.forEach((f, i) => (f.scale.y = 0.8 + Math.abs(Math.sin(t * 9 + i * 1.7)) * 0.6));
        fireM.emissiveIntensity = 1 + Math.sin(t * 13) * 0.2;
        bubs.forEach(o => {
          const k = (t * 0.6 + o.ph) % 1;
          const a = o.ph * TAU * 3;
          o.b.position.set(Math.cos(a) * 0.08, 0.34 + k * 0.35, Math.sin(a) * 0.08);
          o.b.scale.setScalar(0.4 + k * 0.9);
          o.b.visible = k < 0.92;
        });
      };
      return g;
    }

    function patch(kind, k) {
      const g = new THREE.Group();
      const edge = { pomar: 0x4f8a3a, mina: 0x6f685c, lab: 0x8e8473 }[kind];
      put(g, mesh(rbox(1.08, 0.05, 1.08, 0.16), mat(edge, 0.95), false, true), 0, 0, 0);
      const top = new THREE.PlaneGeometry(0.94, 0.94, 30, 30);
      top.rotateX(-Math.PI / 2);
      const p = top.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i);
        const z = p.getZ(i);
        const e = Math.max(Math.abs(x), Math.abs(z));
        p.setY(i, e > 0.44 ? -0.006 : 0);
      }
      const A = new THREE.Color();
      const B = new THREE.Color();
      vcolor(top, (x, y, z, c) => {
        const n = lumps(x * 2.2, 0, z * 2.2, k);
        if (kind === "pomar") {
          c.set(0x67a94c).lerp(B.set(0x579a40), Math.max(0, n) * 0.9);
          const r = Math.hypot(x, z * 1.1);
          const d = Math.max(0, Math.min(1, (0.3 - r) / 0.06 + n * 0.4));
          c.lerp(A.set(0x7a5a3a).lerp(B.set(0x5e4329), Math.max(0, lumps(x * 9, 0, z * 9, k + 1))), d);
        } else if (kind === "mina") {
          const sp = lumps(x * 14, 1, z * 14, k + 2);
          c.set(0x9d9586).lerp(B.set(0x7a7266), Math.max(0, sp) * 1.2).lerp(A.set(0xb3ab9c), Math.max(0, -sp) * 0.7);
          const r = Math.hypot(x, z);
          if (r > 0.38) c.lerp(B.set(0x72a453), Math.min(0.55, (r - 0.38) * 4 + n * 0.3));
        } else {
          const q = 0.235;
          const row = Math.floor((z + 1) / q);
          const off = (row % 2) * q * 0.5;
          const fx = (((x + 1 + off) / q) % 1 + 1) % 1;
          const fz = (((z + 1) / q) % 1 + 1) % 1;
          const tile = Math.floor((x + 1 + off) / q) * 7 + row * 13;
          const t = 0.5 + 0.5 * Math.sin(tile * 2.7);
          c.set(0xcfc5b2).lerp(B.set(0xb3a891), t * 0.7);
          if (fx < 0.08 || fz < 0.1) c.set(0x8e8473);
        }
      });
      top.computeVertexNormals();
      put(g, mesh(top, vmat(0.95), false, true), 0, 0.052, 0);
      return g;
    }

    function basket(color, goldN = 0) {
      const g = new THREE.Group();
      const pts = [[0.001, 0], [0.09, 0], [0.115, 0.02], [0.135, 0.11], [0.142, 0.125], [0.128, 0.125], [0.122, 0.11], [0.103, 0.025], [0.001, 0.025]].map(q => new THREE.Vector2(q[0], q[1]));
      const lg = new THREE.LatheGeometry(pts, 20);
      vcolor(lg, (x, y, z, c) => {
        const a = Math.atan2(z, x);
        const band = Math.floor(y / 0.025);
        c.set((Math.floor((a + Math.PI) * 3.2) + band) % 2 ? 0xc89a5a : 0xa77a40);
        if (y > 0.115) c.set(0x8a6232);
      });
      put(g, mesh(lg, vmat(0.85, { side: THREE.DoubleSide })), 0, 0, 0);
      const hd = mesh(new THREE.TorusGeometry(0.125, 0.012, 6, 22, Math.PI), mat(0x8a6232, 0.85));
      put(g, hd, 0, 0.12, 0);
      const fm = mat(color, 0.35);
      const gm = mat(0xffc93c, 0.25, { emissive: 0xffa800, emissiveIntensity: 0.35, metalness: 0.3 });
      const fruits = [];
      const spots = [[0, 0.1, 0], [-0.06, 0.09, 0.04], [0.06, 0.09, -0.04], [0.05, 0.09, 0.06], [-0.05, 0.09, -0.06], [0.01, 0.14, 0.02], [-0.03, 0.135, -0.02]];
      spots.forEach(([x, y, z], i) => {
        const b = mesh(new THREE.SphereGeometry(0.045, 12, 8), i < goldN ? gm : fm);
        put(g, b, x, y, z);
        fruits.push(b);
      });
      g.userData.setFill = k => fruits.forEach((b, i) => (b.visible = i < Math.round(k * fruits.length)));
      return g;
    }

    function stumpAxe() {
      const g = new THREE.Group();
      const bark = mat(0x7a5236, 0.92);
      const endM = mat(0xe3c08e, 0.8);
      put(g, mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.13, 12), bark), 0, 0.065, 0);
      put(g, mesh(new THREE.CircleGeometry(0.098, 16), endM, false), 0, 0.131, 0).rotation.x = -Math.PI / 2;
      [0.035, 0.07].forEach(r => put(g, mesh(new THREE.RingGeometry(r, r + 0.006, 16), mat(0xb88a56, 0.8), false), 0, 0.133, 0).rotation.x = -Math.PI / 2);
      const axe = new THREE.Group();
      put(axe, mesh(new THREE.CylinderGeometry(0.012, 0.015, 0.3, 6), woodL), 0, 0.15, 0);
      const bs = new THREE.Shape();
      bs.moveTo(0, -0.03);
      bs.lineTo(0.06, -0.05);
      bs.quadraticCurveTo(0.085, 0, 0.06, 0.05);
      bs.lineTo(0, 0.03);
      bs.lineTo(0, -0.03);
      const blade = new THREE.ExtrudeGeometry(bs, { depth: 0.016, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 1 });
      blade.translate(0, 0, -0.008);
      put(axe, mesh(blade, mat(0xa4abb4, 0.3, { metalness: 0.7 })), 0.008, 0.02, 0);
      axe.rotation.z = 2.55;
      put(g, axe, 0.02, 0.19, 0);
      const logs = new THREE.Group();
      [[0, 0.04, 0], [0, 0.04, 0.085], [0, 0.11, 0.042]].forEach(([x, y, z]) => {
        const lg = new THREE.Group();
        lg.add(mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.26, 10), bark));
        [-1, 1].forEach(s => {
          const e = mesh(new THREE.CircleGeometry(0.037, 12), endM, false);
          e.position.y = s * 0.131;
          e.rotation.x = s > 0 ? -Math.PI / 2 : Math.PI / 2;
          lg.add(e);
        });
        lg.rotation.z = Math.PI / 2;
        put(logs, lg, x, y, z);
      });
      put(g, logs, 0.02, 0, 0.16).rotation.y = 0.3;
      return g;
    }

    function ladder(h) {
      const g = new THREE.Group();
      [-1, 1].forEach(s => put(g, plank(0.03, h, 0.03, woodM), s * 0.07, 0, 0));
      for (let y = 0.1; y < h - 0.04; y += 0.12) put(g, plank(0.15, 0.022, 0.026, woodL), 0, y, 0);
      return g;
    }

    function pomar(lv) {
      const g = new THREE.Group();
      const anims = [];
      g.add(patch("pomar", 1));
      const tr = fruitTree({ h: 0.78 + lv * 0.1, fruits: 6 + lv * 3, goldN: lv >= 3 ? 4 : 0, phase: 0.6 });
      put(g, tr, 0, 0.05, -0.06, 0.5 + lv * 0.055);
      tr.rotation.y = 0.9;
      anims.push(tr.userData.sway);
      const bk = basket(0xe5484d, lv >= 3 ? 2 : 0);
      put(g, bk, 0.3, 0.05, 0.3);
      bk.rotation.y = -0.5;
      g.userData.fill = bk.userData.setFill;
      for (let i = 0; i < 2 + lv; i++) {
        const a = i * 2.2 + 0.4;
        const f = mesh(new THREE.SphereGeometry(0.04, 10, 8), mat(0xe5484d, 0.35));
        put(g, f, Math.cos(a) * (0.2 + (i % 2) * 0.07), 0.085, Math.sin(a) * 0.2 + 0.05, [1, 0.9, 1]);
      }
      if (lv >= 2) {
        const st = stumpAxe();
        put(g, st, -0.3, 0.05, 0.26);
        st.rotation.y = -0.4;
      }
      if (lv >= 3) {
        const ld = ladder(0.95);
        ld.rotation.x = -0.32;
        ld.rotation.y = -0.7;
        put(g, ld, 0.27, 0.05, -0.08);
      }
      return { g, anims, work: [[-0.5, 0.18], [0.52, 0.12], [0.05, 0.5]] };
    }

    function oreRock(lv) {
      const g = new THREE.Group();
      const rad = 0.3 + lv * 0.03;
      const hh = 0.42 + lv * 0.08;
      const rock = mesh(rockHill(rad, hh, 3.3), vmat(0.95));
      rock.scale.set(1.15, 1, 1);
      put(g, rock, 0, 0.03, -0.05);
      const nug = [mat(0xe9852f, 0.45, { flatShading: true, emissive: 0x8a3a00, emissiveIntensity: 0.35 }), mat(0xffcd3c, 0.3, { flatShading: true, metalness: 0.5, emissive: 0x7a5200, emissiveIntensity: 0.25 })];
      const spots = [[-0.6, 0.35], [0.3, 0.25], [0.95, 0.5], [-0.15, 0.7], [1.6, 0.3], [-1.2, 0.55], [0.6, 0.85]];
      spots.slice(0, 4 + lv).forEach(([a, e], i) => {
        const r = rad * 1.15 * Math.cos(e) * 0.93;
        const n = mesh(stoneGeo(0.035 + (i % 3) * 0.01, i + 7), nug[i % 3 === 2 ? 1 : 0]);
        put(g, n, Math.sin(a) * r, 0.03 + Math.sin(e) * hh * 0.93, -0.05 + Math.cos(a) * r * 0.88, [1, 0.7, 1]);
        n.lookAt(n.position.x * 2, n.position.y * 1.5, n.position.z * 2 + 0.1);
      });
      const crack = mat(0x3a332c, 1);
      [[-0.1, 0.55, 0.3], [0.2, 0.4, 0.15]].forEach(([a, e, rz]) => {
        const r = rad * 1.15 * Math.cos(e) * 0.98;
        const c = mesh(new THREE.BoxGeometry(0.008, 0.1, 0.006), crack, false);
        put(g, c, Math.sin(a) * r, 0.03 + Math.sin(e) * hh * 0.98, -0.05 + Math.cos(a) * r);
        c.rotation.set(-0.6, a, rz);
      });
      return { g, rad, hh };
    }

    function oreBucket() {
      const g = new THREE.Group();
      const pts = [[0.001, 0], [0.085, 0], [0.1, 0.13], [0.108, 0.135], [0.1, 0.135], [0.092, 0.125], [0.08, 0.012], [0.001, 0.012]].map(q => new THREE.Vector2(q[0], q[1]));
      const lg = new THREE.LatheGeometry(pts, 18);
      vcolor(lg, (x, y, z, c) => c.set(Math.floor((Math.atan2(z, x) + Math.PI) * 2.6) % 2 ? 0x9a6a42 : 0x86593a));
      put(g, mesh(lg, vmat(0.85, { side: THREE.DoubleSide })), 0, 0, 0);
      [0.03, 0.11].forEach(y => put(g, mesh(new THREE.TorusGeometry(0.088 + y * 0.12, 0.007, 4, 20), ironM, false), 0, y, 0).rotation.x = Math.PI / 2);
      const rm = [stoneM, mat(0xe9852f, 0.45, { flatShading: true, emissive: 0x8a3a00, emissiveIntensity: 0.3 })];
      const rocks = [];
      for (let i = 0; i < 6; i++) {
        const r = mesh(stoneGeo(0.04, i + 3), rm[i % 2]);
        put(g, r, Math.cos(i * 2.1) * 0.045, 0.1 + (i > 3 ? 0.04 : 0), Math.sin(i * 2.1) * 0.045);
        rocks.push(r);
      }
      g.userData.setFill = k => rocks.forEach((r, i) => (r.visible = i < Math.round(k * rocks.length)));
      return g;
    }

    function mina(lv) {
      const g = new THREE.Group();
      const anims = [];
      g.add(patch("mina", 2));
      const R = oreRock(lv);
      g.add(R.g);
      const px = pickaxe();
      px.rotation.set(0, 0.5, Math.PI - 0.45);
      put(g, px, 0.12, R.hh + 0.27, -0.06, 0.58);
      [[-0.36, 0.3, 0.06], [0.4, -0.3, 0.05], [-0.3, -0.38, 0.045], [0.12, 0.4, 0.035]].forEach(([x, z, r], i) => put(g, mesh(stoneGeo(r, i + 20), stoneM), x, 0.07, z, [1.2, 0.75, 1]));
      if (lv >= 2) {
        [[-0.2, 0.72, -0.25, 0x5fd3ff, 0.55], [0.26, 0.6, -0.3, 0x5fd3ff, 0.45], [-0.32, 0.38, 0.1, 0x8fe8ff, 0.4]].forEach(([x, y, z, c, s], i) => {
          const cr = crystal(c, s);
          put(g, cr, x, y * R.hh, z);
          cr.rotation.set(-0.3, i * 1.3, x > 0 ? -0.5 : 0.5);
          anims.push(t => (cr.userData.m.emissiveIntensity = 0.35 + 0.25 * Math.max(0, Math.sin(t * 1.6 + i * 1.3))));
        });
        const post = new THREE.Group();
        put(post, plank(0.045, 0.62, 0.045, woodD), 0, 0, 0);
        put(post, plank(0.16, 0.035, 0.035, woodD), 0.06, 0.58, 0);
        const ln = lantern();
        put(post, ln, 0.12, 0.55, 0);
        anims.push(t => (ln.userData.glass.material.emissiveIntensity = 0.95 + Math.sin(t * 9) * 0.08 + Math.sin(t * 23) * 0.06));
        put(g, post, -0.42, 0.05, -0.3);
      }
      if (lv >= 3) {
        const top = crystal(0xb48aff, 1.25);
        put(g, top, -0.12, R.hh - 0.02, -0.02);
        top.rotation.z = 0.25;
        anims.push(t => (top.userData.m.emissiveIntensity = 0.45 + 0.3 * Math.sin(t * 2)));
        const rl = rails(0.5);
        rl.rotation.y = Math.PI / 2;
        put(g, rl, 0.18, 0.05, 0.36, 0.8);
        const cart = minecart(0.6);
        put(g, cart, 0.18, 0.08, 0.36, 0.72);
        cart.rotation.y = Math.PI / 2;
        g.userData.fill = cart.userData.setFill;
        anims.push(t => (cart.position.x = 0.18 + Math.sin(t * 0.7) * 0.04));
      } else {
        const bk = oreBucket();
        put(g, bk, 0.32, 0.05, 0.3);
        g.userData.fill = bk.userData.setFill;
      }
      return { g, anims, work: [[-0.52, 0.2], [0.55, 0.05], [-0.05, 0.52]] };
    }

    function erlen(color, s = 1) {
      const g = new THREE.Group();
      const pts = [[0.001, 0], [0.06, 0], [0.066, 0.012], [0.026, 0.09], [0.022, 0.13], [0.027, 0.137], [0.02, 0.137]].map(q => new THREE.Vector2(q[0] * s, q[1] * s));
      put(g, mesh(new THREE.LatheGeometry(pts, 16), mat(0xe6f8ff, 0.05, { transparent: true, opacity: 0.42, side: THREE.DoubleSide }), false), 0, 0, 0);
      const lp = [[0.001, 0.004], [0.054, 0.004], [0.058, 0.014], [0.036, 0.055], [0.001, 0.055]].map(q => new THREE.Vector2(q[0] * s, q[1] * s));
      put(g, mesh(new THREE.LatheGeometry(lp, 16), mat(color, 0.25, { emissive: color, emissiveIntensity: 0.35 }), false), 0, 0, 0);
      return g;
    }

    function roundFlask(color) {
      const g = new THREE.Group();
      const glass = mat(0xe6f8ff, 0.05, { transparent: true, opacity: 0.4 });
      put(g, mesh(new THREE.SphereGeometry(0.07, 16, 12), glass, false), 0, 0.13, 0);
      put(g, mesh(new THREE.SphereGeometry(0.062, 16, 12, 0, TAU, Math.PI * 0.5, Math.PI * 0.5), mat(color, 0.25, { emissive: color, emissiveIntensity: 0.45 }), false), 0, 0.13, 0);
      put(g, mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.1, 10, 1, true), glass, false), 0, 0.23, 0);
      put(g, mesh(new THREE.TorusGeometry(0.06, 0.006, 4, 16), ironM, false), 0, 0.075, 0).rotation.x = Math.PI / 2;
      [0, 1, 2].forEach(i => {
        const a = (i / 3) * TAU;
        put(g, mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.08, 4), ironM, false), Math.cos(a) * 0.06, 0.036, Math.sin(a) * 0.06);
      });
      return g;
    }

    function bottleCrate() {
      const g = new THREE.Group();
      const w = 0.26;
      const d = 0.18;
      [-1, 1].forEach(s => {
        put(g, plank(w, 0.08, 0.018, woodL), 0, 0, (s * d) / 2);
        put(g, plank(0.018, 0.08, d, woodL), (s * w) / 2, 0, 0);
      });
      put(g, plank(w, 0.015, d, woodD), 0, 0.005, 0);
      const cols = [0xff5a6a, 0xff5a6a, 0x5fb8ff, 0xff5a6a, 0xffcd3c, 0x5fb8ff];
      const bs = [];
      cols.forEach((c, i) => {
        const b = bottle(c, 0.85);
        put(g, b, -0.08 + (i % 3) * 0.08, 0.015, i < 3 ? -0.04 : 0.045);
        bs.push(b);
      });
      g.userData.setFill = k => bs.forEach((b, i) => (b.visible = i < Math.round(k * bs.length)));
      return g;
    }

    function lab(lv) {
      const g = new THREE.Group();
      const anims = [];
      g.add(patch("lab", 3));
      const liq = [[0x7cff6a, 0x3fd84a], [0x6fd2ff, 0x1f8cff], [0xd08aff, 0x9a3cff]][lv - 1];
      const cau = cauldron(liq[0], liq[1]);
      put(g, cau, 0.08, 0.05, -0.1, 1.12);
      anims.push(cau.userData.anim);
      const ladle = new THREE.Group();
      put(ladle, mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.42, 6), woodL), 0, 0.21, 0);
      put(ladle, mesh(new THREE.SphereGeometry(0.035, 10, 6, 0, TAU, Math.PI / 2, Math.PI / 2), ironM), 0, 0, 0);
      ladle.rotation.z = -0.45;
      put(g, ladle, 0.13, 0.32, -0.12, 0.85);
      anims.push(t => (ladle.rotation.y = Math.sin(t * 1.3) * 0.5));
      const cr = bottleCrate();
      put(g, cr, 0.3, 0.05, 0.32);
      cr.rotation.y = -0.4;
      g.userData.fill = cr.userData.setFill;
      if (lv >= 2) {
        const tb = new THREE.Group();
        put(tb, plank(0.34, 0.03, 0.2, woodL), 0, 0.24, 0);
        [-1, 1].forEach(sx => [-1, 1].forEach(sz => put(tb, plank(0.03, 0.24, 0.03, woodD), sx * 0.14, 0, sz * 0.07)));
        put(tb, erlen(0x5fb8ff), -0.1, 0.27, 0.02);
        put(tb, erlen(0xff8ad8, 0.8), -0.02, 0.27, -0.05);
        put(tb, roundFlask(0xffcd3c), 0.09, 0.27, 0);
        put(g, tb, -0.3, 0.05, -0.22);
        tb.rotation.y = 1.1;
      }
      if (lv >= 3) {
        const book = new THREE.Group();
        put(book, plank(0.04, 0.26, 0.04, woodD), 0, 0, 0);
        const top = new THREE.Group();
        put(top, plank(0.2, 0.02, 0.14, woodD), 0, 0, 0);
        [-1, 1].forEach(s => {
          const pg = mesh(rbox(0.09, 0.022, 0.12, 0.01), mat(0xf3ead6, 0.9));
          put(top, pg, s * 0.048, 0.02, 0).rotation.z = -s * 0.12;
        });
        put(top, mesh(rbox(0.2, 0.012, 0.13, 0.005), mat(0x6a3fb5, 0.7)), 0, 0.015, 0);
        top.rotation.x = 0.45;
        put(book, top, 0, 0.27, 0);
        put(g, book, -0.36, 0.05, 0.24);
        book.rotation.y = 0.7;
        const sparks = [];
        [0xff8ad8, 0x8ae8ff, 0xffe27a, 0xd08aff].forEach((c, i) => {
          const o = mesh(new THREE.OctahedronGeometry(0.03, 0), mat(c, 0.15, { emissive: c, emissiveIntensity: 1 }), false);
          g.add(o);
          sparks.push({ o, ph: i / 4 });
        });
        anims.push(t =>
          sparks.forEach(s => {
            const k = (t * 0.35 + s.ph) % 1;
            const a = s.ph * TAU + t * 0.8;
            s.o.position.set(0.08 + Math.cos(a) * 0.16, 0.5 + k * 0.45, -0.1 + Math.sin(a) * 0.16);
            s.o.rotation.y = t * 3;
            s.o.scale.setScalar(Math.sin(k * Math.PI));
          })
        );
      }
      return { g, anims, work: [[-0.52, 0.2], [0.55, 0.05], [-0.05, 0.55]] };
    }

    function ghost() {
      const g = new THREE.Group();
      const m = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.28, depthWrite: false });
      put(g, new THREE.Mesh(rbox(1.04, 0.02, 1.04, 0.14), m), 0, 0.03, 0);
      const pts = [];
      const h = 0.52;
      const r = 0.12;
      for (let i = 0; i <= 40; i++) {
        const k = i / 40;
        const q = Math.floor(k * 4);
        const f = k * 4 - q;
        const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
        const a = c[q % 4];
        const b = c[(q + 1) % 4];
        pts.push(new THREE.Vector3((a[0] + (b[0] - a[0]) * f) * (h - r * 0), 0, (a[1] + (b[1] - a[1]) * f) * h));
      }
      const line = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true, "catmullrom", 0.05), 80, 0.018, 4, true), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 }));
      put(g, line, 0, 0.05, 0);
      g.userData.mats = [m, line.material];
      return g;
    }

    const BUILD = { pomar, mina, lab };
    function building(kind, lv) {
      const out = BUILD[kind](lv);
      out.g.userData.fill = out.g.userData.fill || (() => {});
      return out;
    }

    return { building, ghost, fruitTree, rockHill, stoneGeo, lumps, rbox, vcolor, vmat, mat, mesh, put, CANOPY, canopyM, lantern, crystal, plank, woodM, woodD, woodL, stoneM };
  }
  root.TownModels = { create };
})(typeof window !== "undefined" ? window : globalThis);
