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
      const stemM = mat(0x5a3a1e, 0.8);
      const fruits = [];
      const nF = opts.fruits || 9;
      for (let i = 0; i < nF; i++) {
        const yy = 1 - (2 * (i + 0.5)) / nF;
        const th = i * 2.39996 + 0.7;
        const rad = Math.sqrt(1 - yy * yy);
        const dir = new THREE.Vector3(Math.cos(th) * rad, yy * 0.6 - 0.15, Math.sin(th) * rad);
        const f = new THREE.Group();
        const ball = mesh(new THREE.SphereGeometry(0.075, 14, 10), fm);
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

    function picketFence(len, n) {
      const g = new THREE.Group();
      const step = len / (n - 1);
      for (let i = 0; i < n; i++) {
        const p = new THREE.Group();
        put(p, plank(0.08, 0.36, 0.035, woodL), 0, 0, 0);
        const tip = mesh(new THREE.ConeGeometry(0.057, 0.08, 4), woodL);
        tip.rotation.y = Math.PI / 4;
        put(p, tip, 0, 0.4, 0, [1, 1, 0.45]);
        put(g, p, -len / 2 + i * step, 0, 0);
      }
      [0.09, 0.26].forEach(y => put(g, plank(len + 0.06, 0.05, 0.03, woodM), 0, y, -0.03));
      return g;
    }

    function crate(fill = 0, color = 0xe5484d, w = 0.42, d = 0.32, h = 0.24) {
      const g = new THREE.Group();
      const m = woodL;
      [0, 1].forEach(row => {
        [-1, 1].forEach(s => {
          put(g, plank(w, h * 0.38, 0.025, m), 0, row * h * 0.48 + 0.01, (s * d) / 2);
          put(g, plank(0.025, h * 0.38, d, m), (s * w) / 2, row * h * 0.48 + 0.01, 0);
        });
      });
      [-1, 1].forEach(sx =>
        [-1, 1].forEach(sz => {
          put(g, plank(0.045, h, 0.045, woodD), (sx * w) / 2, 0, (sz * d) / 2);
        })
      );
      put(g, plank(w, 0.02, d, woodD), 0, 0.01, 0);
      const fm = mat(color, 0.35);
      const fruits = [];
      for (let i = 0; i < 10; i++) {
        const b = mesh(new THREE.SphereGeometry(0.06, 12, 8), fm);
        const col = i % 4;
        const row = Math.floor(i / 4);
        put(g, b, -w / 2 + 0.07 + col * ((w - 0.14) / 3) + (row % 2) * 0.03, h * 0.55 + row * 0.07, -d / 2 + 0.08 + (row % 2) * 0.14 + rr(-0.02, 0.02));
        fruits.push(b);
      }
      g.userData.setFill = k => fruits.forEach((b, i) => (b.visible = i < Math.round(k * fruits.length)));
      g.userData.setFill(fill);
      return g;
    }

    function logPile() {
      const g = new THREE.Group();
      const bark = mat(0x7a5236, 0.92);
      const endM = mat(0xe3c08e, 0.8);
      const rows = [3, 2, 1];
      rows.forEach((n, r) => {
        for (let i = 0; i < n; i++) {
          const lg = new THREE.Group();
          lg.add(mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.6, 12), bark));
          [-1, 1].forEach(s => {
            const e = mesh(new THREE.CircleGeometry(0.068, 14), endM, false);
            e.position.y = s * 0.301;
            e.rotation.x = s > 0 ? -Math.PI / 2 : Math.PI / 2;
            lg.add(e);
            const ring = mesh(new THREE.RingGeometry(0.025, 0.03, 14), mat(0xb88a56, 0.8), false);
            ring.position.y = s * 0.302;
            ring.rotation.x = e.rotation.x;
            lg.add(ring);
          });
          lg.rotation.z = Math.PI / 2;
          lg.rotation.y = rr(-0.06, 0.06);
          put(g, lg, 0, 0.075 + r * 0.13, (i - (n - 1) / 2) * 0.155);
        }
      });
      return g;
    }

    function wheelbarrow() {
      const g = new THREE.Group();
      const tray = new THREE.CylinderGeometry(0.3, 0.2, 0.18, 4, 1, true);
      tray.rotateY(Math.PI / 4);
      const t = mesh(tray, mat(0x5b8fb9, 0.5, { side: THREE.DoubleSide, metalness: 0.2 }));
      t.scale.set(1, 1, 0.7);
      put(g, t, 0, 0.27, 0);
      put(g, mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.01, 4), mat(0x4a7aa0, 0.5)), 0, 0.18, 0).rotation.y = Math.PI / 4;
      const wheel = new THREE.Group();
      wheel.add(mesh(new THREE.TorusGeometry(0.1, 0.03, 8, 20), mat(0x2f2f35, 0.7)));
      for (let i = 0; i < 4; i++) {
        const sp = mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.2, 4), ironM, false);
        sp.rotation.z = (i / 4) * Math.PI;
        wheel.add(sp);
      }
      wheel.rotation.y = Math.PI / 2;
      put(g, wheel, 0.34, 0.1, 0);
      [-1, 1].forEach(s => {
        const hdl = mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.7, 6), woodD);
        hdl.rotation.z = Math.PI / 2 - 0.25;
        put(g, hdl, -0.12, 0.26, s * 0.12);
        const leg = mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.2, 6), woodD);
        put(g, leg, -0.2, 0.1, s * 0.12);
      });
      const fm = mat(0xe5484d, 0.35);
      for (let i = 0; i < 6; i++) put(g, mesh(new THREE.SphereGeometry(0.055, 10, 8), fm), rr(-0.12, 0.12), 0.34 + rr(0, 0.04), rr(-0.09, 0.09));
      return g;
    }

    function gableHouse(w, d, h, wallC, roofC, opts = {}) {
      const g = new THREE.Group();
      put(g, mesh(rbox(w + 0.08, 0.12, d + 0.08, 0.03), stoneM), 0, 0, 0);
      const wall = mesh(rbox(w, h, d, 0.03), mat(wallC, 0.85));
      put(g, wall, 0, 0.1, 0);
      const beamM = woodD;
      [-1, 1].forEach(sx =>
        [-1, 1].forEach(sz => {
          put(g, plank(0.07, h, 0.07, beamM), (sx * (w - 0.03)) / 2, 0.1, (sz * (d - 0.03)) / 2);
        })
      );
      put(g, plank(w + 0.02, 0.06, 0.06, beamM), 0, 0.1 + h * 0.55, d / 2);
      const rh = h * 0.6;
      const tri = new THREE.Shape();
      tri.moveTo(-w / 2, 0);
      tri.lineTo(w / 2, 0);
      tri.lineTo(0, rh);
      tri.lineTo(-w / 2, 0);
      const gable = new THREE.ExtrudeGeometry(tri, { depth: d, bevelEnabled: false });
      gable.translate(0, 0, -d / 2);
      put(g, mesh(gable, mat(wallC, 0.85)), 0, 0.1 + h, 0);
      const slope = Math.hypot(w / 2 + 0.12, rh);
      const ang = Math.atan2(rh, w / 2 + 0.12);
      const roofM = mat(roofC, 0.7);
      const roofD = mat(new THREE.Color(roofC).multiplyScalar(0.75).getHex(), 0.7);
      [-1, 1].forEach(s => {
        const side = new THREE.Group();
        const rows = 4;
        for (let i = 0; i < rows; i++) {
          const sh = mesh(rbox(slope / rows + 0.03, 0.05, d + 0.26, 0.02), i % 2 ? roofM : roofD);
          sh.position.set((i + 0.5) * (slope / rows) - slope / 2, i * 0.004, 0);
          side.add(sh);
        }
        side.rotation.z = s * -ang;
        side.position.set(s * ((w / 2 + 0.12) / 2), 0.1 + h + rh / 2 + 0.02, 0);
        if (s < 0) side.rotation.z = ang;
        if (s < 0) side.scale.x = -1;
        g.add(side);
      });
      put(g, mesh(new THREE.CylinderGeometry(0.035, 0.035, d + 0.3, 8), roofD), 0, 0.1 + h + rh + 0.04, 0).rotation.x = Math.PI / 2;
      if (opts.door !== false) {
        const door = new THREE.Group();
        put(door, plank(0.3, 0.46, 0.04, mat(0x7b4a2a, 0.75)), 0, 0, 0);
        const arch = mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.04, 16, 1, false, 0, Math.PI), mat(0x7b4a2a, 0.75));
        arch.rotation.x = Math.PI / 2;
        arch.rotation.z = Math.PI / 2;
        arch.rotation.set(Math.PI / 2, 0, -Math.PI / 2);
        put(door, arch, 0, 0.46, 0);
        put(door, mesh(new THREE.SphereGeometry(0.025, 8, 6), mat(0xffcd3c, 0.3, { metalness: 0.6 })), 0.09, 0.24, 0.03);
        put(g, door, opts.doorX || 0, 0.1, d / 2 + 0.01);
      }
      if (opts.window !== false) {
        const wnd = new THREE.Group();
        put(wnd, plank(0.26, 0.24, 0.04, woodD), 0, 0, 0);
        const glass = mesh(new THREE.BoxGeometry(0.2, 0.18, 0.02), mat(0xffe7a3, 0.3, { emissive: 0xffc861, emissiveIntensity: 0.55 }), false);
        put(wnd, glass, 0, 0.12, 0.02);
        put(wnd, mesh(new THREE.BoxGeometry(0.2, 0.02, 0.025), woodD, false), 0, 0.12, 0.035);
        put(wnd, mesh(new THREE.BoxGeometry(0.02, 0.18, 0.025), woodD, false), 0, 0.12, 0.035);
        put(wnd, plank(0.32, 0.04, 0.08, woodM), 0, -0.02, 0.04);
        wnd.rotation.y = Math.PI / 2;
        put(g, wnd, w / 2 + 0.01, 0.1 + h * 0.4, 0);
      }
      return g;
    }

    function pomar(lv) {
      const g = new THREE.Group();
      const anims = [];
      const soil = mesh(rbox(2.3, 0.08, 2.1, 0.12), vmat(0.95));
      vcolor(soil.geometry, (x, y, z, c) => c.set(0x6fb552).lerp(new THREE.Color(0x5a9a44), Math.max(0, lumps(x * 2, 0, z * 2, 1)) * 0.6));
      put(g, soil, 0, 0, 0);
      for (let i = 0; i < 3; i++) {
        const row = mesh(rbox(1.7, 0.07, 0.22, 0.08), mat(0x7a5236, 0.95));
        put(g, row, -0.05, 0.06, -0.55 + i * 0.5);
      }
      const fence = new THREE.Group();
      put(fence, picketFence(2.1, 12), 0, 0.06, -1.0);
      put(fence, picketFence(1.9, 11), -1.1, 0.06, -0.05).rotation.y = Math.PI / 2;
      put(fence, picketFence(1.9, 11), 1.1, 0.06, -0.05).rotation.y = -Math.PI / 2;
      [-0.62, 0.62].forEach(x => put(fence, picketFence(0.75, 5), x, 0.06, 0.95));
      g.add(fence);
      const spots = lv >= 3 ? [[-0.6, -0.55], [0.55, -0.6], [-0.55, 0.15], [0.6, 0.1]] : lv === 2 ? [[-0.55, -0.5], [0.55, -0.55], [0, 0.05]] : [[-0.5, -0.4], [0.5, -0.3]];
      spots.forEach(([x, z], i) => {
        const tr = fruitTree({ h: 0.95 + (i % 2) * 0.15, phase: i * 1.3, gold: lv >= 3 && i === 3, fruits: 9 });
        put(g, tr, x, 0.06, z, 0.8 + (lv - 1) * 0.06);
        tr.rotation.y = i * 1.7;
        anims.push(tr.userData.sway);
      });
      const cr = crate(0.6);
      put(g, cr, 0.62, 0.06, 0.62);
      cr.rotation.y = -0.4;
      g.userData.fill = cr.userData.setFill;
      if (lv >= 2) {
        put(g, logPile(), -0.72, 0.06, 0.55).rotation.y = 0.25;
        const wb = wheelbarrow();
        put(g, wb, 0.1, 0.06, 0.62, 0.9).rotation.y = 2.6;
      }
      if (lv >= 3) {
        const shed = gableHouse(0.62, 0.5, 0.45, 0xf1e3c6, 0xc0533b, { window: false });
        put(g, shed, 0.02, 0.06, -0.15, 0.95);
        shed.rotation.y = 0;
        const hive = new THREE.Group();
        const hm = mat(0xf2b94b, 0.6);
        [0.13, 0.11, 0.08].forEach((r, i) => put(hive, mesh(new THREE.SphereGeometry(r, 16, 10), hm), 0, 0.1 + i * 0.11, 0, [1, 0.62, 1]));
        put(hive, mesh(new THREE.CircleGeometry(0.03, 10), mat(0x2b1a0a, 0.9), false), 0, 0.12, 0.13);
        put(g, hive, -0.9, 0.06, -0.8);
      }
      const sign = signPost(0xe5484d);
      put(g, sign, -0.9, 0.06, 0.9);
      return { g, anims, work: [[0, 0.45], [-0.35, 0.5], [0.35, 0.4]] };
    }

    function signPost(color) {
      const g = new THREE.Group();
      put(g, plank(0.06, 0.55, 0.06, woodD), 0, 0, 0);
      const b = plank(0.38, 0.22, 0.05, woodL);
      put(g, b, 0, 0.4, 0.03);
      put(g, mesh(new THREE.SphereGeometry(0.06, 12, 8), mat(color, 0.4)), 0, 0.51, 0.07, [1, 1, 0.4]);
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

    function mina(lv) {
      const g = new THREE.Group();
      const anims = [];
      const pad = mesh(rbox(2.3, 0.08, 2.1, 0.12), vmat(0.95));
      vcolor(pad.geometry, (x, y, z, c) => c.set(0x7aa957).lerp(new THREE.Color(0xa58b62), Math.max(0, Math.min(1, 0.6 - z * 0.4 + lumps(x * 2, 0, z * 2, 3) * 0.4))));
      put(g, pad, 0, 0, 0);
      const hr = 0.72 + lv * 0.06;
      const hh = 0.85 + lv * 0.15;
      const hill = mesh(rockHill(hr, hh, 2.1), vmat(0.95));
      hill.scale.set(1.25, 1, 0.85);
      put(g, hill, 0, 0.04, -0.55);
      [[-0.8, -0.35, 0.36, 0.55], [0.82, -0.4, 0.32, 0.5], [0.45, -0.85, 0.3, 0.6]].forEach(([x, z, r, h], i) => {
        const m = mesh(rockHill(r, h, 4 + i), vmat(0.95));
        put(g, m, x, 0.04, z);
      });
      const ent = new THREE.Group();
      const hole = new THREE.CylinderGeometry(0.3, 0.3, 0.5, 18, 1, true, -Math.PI / 2, Math.PI);
      const holeM = mat(0x140f0c, 1, { side: THREE.DoubleSide });
      const tube = mesh(hole, holeM, false);
      tube.rotation.x = Math.PI / 2;
      put(ent, tube, 0, 0.3, -0.18);
      const back = mesh(new THREE.PlaneGeometry(0.62, 0.62), holeM, false);
      put(ent, back, 0, 0.3, -0.42);
      put(ent, mesh(new THREE.BoxGeometry(0.6, 0.3, 0.5), holeM, false), 0, 0.15, -0.18);
      const arch = new THREE.Shape();
      arch.moveTo(-0.29, 0);
      arch.lineTo(0.29, 0);
      arch.lineTo(0.29, 0.38);
      arch.quadraticCurveTo(0.29, 0.6, 0, 0.6);
      arch.quadraticCurveTo(-0.29, 0.6, -0.29, 0.38);
      arch.lineTo(-0.29, 0);
      const mouth = mesh(new THREE.ShapeGeometry(arch, 8), mat(0x0d0a08, 1), false);
      put(ent, mouth, 0, 0.005, 0.03);
      const inner = mesh(new THREE.ShapeGeometry(arch, 8), mat(0x2a1d14, 1), false);
      put(ent, inner, 0, 0.005, -0.05, [0.82, 0.85, 1]);
      [-1, 1].forEach(s => put(ent, plank(0.1, 0.66, 0.1, woodM), s * 0.34, 0, 0.06));
      put(ent, plank(0.86, 0.1, 0.12, woodM), 0, 0.64, 0.06);
      [-1, 1].forEach(s => {
        const br = plank(0.06, 0.26, 0.06, woodD);
        br.rotation.z = s * 0.8;
        put(ent, br, s * 0.24, 0.5, 0.08);
      });
      const lan = lantern();
      put(ent, lan, 0.3, 0.6, 0.16);
      put(ent, mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.06, 4), ironM, false), 0.3, 0.66, 0.16);
      anims.push(t => (lan.userData.glass.material.emissiveIntensity = 0.95 + Math.sin(t * 9) * 0.08 + Math.sin(t * 23) * 0.06));
      put(g, ent, 0, 0.04, 0.2);
      put(g, rails(0.8), 0, 0.04, 0.68);
      const cart = minecart(0.6);
      put(g, cart, 0, 0.09, 0.7);
      g.userData.fill = cart.userData.setFill;
      anims.push(t => (cart.position.z = 0.7 + Math.sin(t * 0.6) * 0.05));
      [[-0.75, 0.6], [0.8, 0.55], [-0.95, -0.1]].forEach(([x, z], i) => {
        const st = mesh(stoneGeo(0.12 + i * 0.03, i + 4), stoneM);
        put(g, st, x, 0.1, z, [1.2, 0.8, 1]);
      });
      if (lv >= 2) {
        const veins = [[-0.55, 0.62, 0.05, 0x5fd3ff], [0.5, 0.5, 0.0, 0xff9b3d], [0.15, 0.85, -0.3, 0x5fd3ff], [-0.25, 0.4, 0.28, 0xff9b3d]];
        veins.forEach(([x, y, z, c], i) => {
          const cr = crystal(c, 0.7);
          put(g, cr, x * hr * 1.2, y * 0.9 + lv * 0.05, -0.2 + z * 0.6);
          cr.rotation.set(rr(-0.4, 0.4), rr(0, 3), rr(-0.5, 0.5));
          anims.push(t => (cr.userData.m.emissiveIntensity = 0.35 + 0.25 * Math.max(0, Math.sin(t * 1.6 + i * 1.3))));
        });
        const pile = new THREE.Group();
        for (let i = 0; i < 6; i++) put(pile, mesh(stoneGeo(0.08, i + 9), i % 2 ? mat(0xe07b2c, 0.5, { flatShading: true }) : stoneM), rr(-0.12, 0.12), 0.06 + (i > 3 ? 0.08 : 0), rr(-0.1, 0.1));
        put(g, pile, 0.75, 0.04, 0.25);
        put(g, pickaxe(), -0.7, 0.04, 0.25).rotation.y = 0.6;
      }
      if (lv >= 3) {
        const top = crystal(0xb48aff, 2.2);
        put(g, top, 0.1, hh - 0.1, -0.6);
        anims.push(t => {
          top.userData.m.emissiveIntensity = 0.45 + 0.3 * Math.sin(t * 2);
          top.rotation.y = t * 0.3;
        });
        const crane = new THREE.Group();
        put(crane, plank(0.08, 1.1, 0.08, woodM), 0, 0, 0);
        const arm = plank(0.7, 0.07, 0.07, woodM);
        put(crane, arm, 0.3, 1.05, 0);
        const brace = plank(0.05, 0.42, 0.05, woodD);
        brace.rotation.z = -0.8;
        put(crane, brace, 0.14, 0.82, 0);
        const rope = mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.5, 4), ropeM, false);
        put(crane, rope, 0.6, 0.83, 0);
        const bucket = mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.12, 12), mat(0x8a5a35, 0.8));
        put(crane, bucket, 0.6, 0.53, 0);
        anims.push(t => {
          const y = 0.53 + Math.sin(t * 0.8) * 0.12;
          bucket.position.y = y;
          rope.scale.y = (1.06 - y) / 0.5;
          rope.position.y = (1.06 + y) / 2;
        });
        put(g, crane, 0.95, 0.04, -0.55).rotation.y = Math.PI * 0.85;
        const flag = new THREE.Group();
        put(flag, mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.5, 6), woodD), 0, 0.25, 0);
        const cloth = mesh(new THREE.PlaneGeometry(0.22, 0.14, 6, 1), mat(0xffcd3c, 0.6, { side: THREE.DoubleSide, noCache: true }));
        put(flag, cloth, 0.11, 0.42, 0);
        const cp = cloth.geometry.attributes.position;
        const base = Array.from(cp.array);
        anims.push(t => {
          for (let i = 0; i < cp.count; i++) cp.setZ(i, Math.sin(t * 4 + base[i * 3] * 20) * 0.02 * (base[i * 3] + 0.11) * 4);
          cp.needsUpdate = true;
        });
        put(g, flag, -0.4, hh - 0.25, -0.62);
      }
      put(g, signPost(0x8b8378), 0.95, 0.06, 0.9);
      return { g, anims, work: [[-0.4, 0.55], [0.45, 0.6], [0, 0.35]] };
    }

    function stoneTower(r, h, k) {
      const g = new THREE.CylinderGeometry(r * 0.94, r, h, 20, 8);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i);
        const y = p.getY(i);
        const z = p.getZ(i);
        const a = Math.atan2(z, x);
        const row = Math.floor((y + h / 2) / 0.12);
        const n = 1 + Math.abs(Math.sin(a * 10 + row * 1.3)) * 0.025;
        p.setXYZ(i, x * n, y, z * n);
      }
      g.computeVertexNormals();
      const A = new THREE.Color(0xcfc6b4);
      const B = new THREE.Color(0xa99e8a);
      return vcolor(g, (x, y, z, c) => {
        const a = Math.atan2(z, x);
        const row = Math.floor((y + h / 2) / 0.12);
        const brick = Math.sin(a * 10 + (row % 2) * 1.57) * Math.sin(row * 2.1 + k);
        c.copy(A).lerp(B, Math.max(0, Math.min(1, 0.5 + brick * 0.5)));
      });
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

    function cauldron() {
      const g = new THREE.Group();
      const pts = [[0.001, 0.02], [0.12, 0.03], [0.2, 0.1], [0.22, 0.2], [0.2, 0.28], [0.21, 0.3], [0.19, 0.3], [0.18, 0.28]].map(p => new THREE.Vector2(p[0], p[1]));
      put(g, mesh(new THREE.LatheGeometry(pts, 24), mat(0x2c2c33, 0.45, { metalness: 0.5, side: THREE.DoubleSide })), 0, 0.08, 0);
      [0, 1, 2].forEach(i => {
        const a = (i / 3) * TAU;
        const leg = mesh(new THREE.CylinderGeometry(0.02, 0.012, 0.12, 6), ironM);
        put(g, leg, Math.cos(a) * 0.13, 0.05, Math.sin(a) * 0.13);
      });
      const liquid = mesh(new THREE.CircleGeometry(0.185, 24), mat(0x7cff6a, 0.2, { emissive: 0x3fd84a, emissiveIntensity: 0.8 }), false);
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
      const bm = mat(0x9dff8f, 0.2, { emissive: 0x3fd84a, emissiveIntensity: 0.6, transparent: true, opacity: 0.85 });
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

    function lab(lv) {
      const g = new THREE.Group();
      const anims = [];
      const pad = mesh(rbox(2.3, 0.08, 2.1, 0.12), vmat(0.95));
      vcolor(pad.geometry, (x, y, z, c) => {
        const tile = (Math.floor((x + 5) * 3) + Math.floor((z + 5) * 3)) % 2;
        c.set(tile ? 0xc9bfae : 0xb5ab99).lerp(new THREE.Color(0x7aa957), Math.max(0, Math.min(1, (Math.abs(x) - 0.85) * 3, 1)) * 0.0);
      });
      put(g, pad, 0, 0, 0);
      const th = 1.0 + (lv - 1) * 0.3;
      const tr = 0.42;
      const towerG = new THREE.Group();
      put(towerG, mesh(stoneTower(tr, th, 1), vmat(0.9)), 0, th / 2, 0);
      put(towerG, mesh(new THREE.CylinderGeometry(tr + 0.06, tr + 0.08, 0.1, 20), stoneM), 0, 0.05, 0);
      const roofH = 0.7 + lv * 0.08;
      const roofG = new THREE.ConeGeometry(tr + 0.14, roofH, 16, 4);
      const rp = roofG.attributes.position;
      for (let i = 0; i < rp.count; i++) {
        const y = rp.getY(i);
        const f = (y + roofH / 2) / roofH;
        const sag = 1 - Math.sin(f * Math.PI) * 0.08;
        rp.setX(i, rp.getX(i) * sag);
        rp.setZ(i, rp.getZ(i) * sag);
      }
      roofG.computeVertexNormals();
      vcolor(roofG, (x, y, z, c) => {
        const a = Math.atan2(z, x);
        c.set(Math.sin(a * 8) > 0 ? 0x6a3fb5 : 0x5a32a0).lerp(new THREE.Color(0x8c63d6), Math.max(0, (y / roofH) * 0.6));
      });
      const roof = mesh(roofG, vmat(0.6));
      put(towerG, roof, 0, th + roofH / 2 + 0.02, 0);
      put(towerG, mesh(new THREE.TorusGeometry(tr + 0.12, 0.035, 8, 24), mat(0x4a2c80, 0.6)), 0, th + 0.03, 0).rotation.x = Math.PI / 2;
      const tip = new THREE.Group();
      put(tip, mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.25, 6), mat(0xffcd3c, 0.3, { metalness: 0.7 })), 0, 0.12, 0);
      const star = mesh(new THREE.OctahedronGeometry(0.06, 0), mat(0xffe27a, 0.2, { emissive: 0xffc23d, emissiveIntensity: 0.8 }));
      put(tip, star, 0, 0.28, 0, [1, 1.3, 0.4]);
      put(towerG, tip, 0, th + roofH, 0);
      anims.push(t => (star.rotation.y = t * 1.5));
      const winM = mat(0xc9a7ff, 0.2, { emissive: 0x9a6bff, emissiveIntensity: 0.7, noCache: true });
      [0.32, th - 0.25].forEach((y, i) => {
        if (i === 0 && lv < 1) return;
        const wnd = new THREE.Group();
        const glass = mesh(new THREE.CircleGeometry(0.09, 20), winM, false);
        put(wnd, glass, 0, 0, 0.005);
        put(wnd, mesh(new THREE.TorusGeometry(0.09, 0.018, 6, 20), woodD), 0, 0, 0.01);
        put(wnd, mesh(new THREE.BoxGeometry(0.18, 0.012, 0.01), woodD, false), 0, 0, 0.015);
        put(wnd, mesh(new THREE.BoxGeometry(0.012, 0.18, 0.01), woodD, false), 0, 0, 0.015);
        const a = i ? 0.5 : -0.9;
        wnd.position.set(Math.sin(a) * (tr + 0.02), y + 0.25, Math.cos(a) * (tr + 0.02));
        wnd.rotation.y = a;
        towerG.add(wnd);
      });
      anims.push(t => (winM.emissiveIntensity = 0.6 + Math.sin(t * 2.2) * 0.2));
      const door = new THREE.Group();
      put(door, plank(0.28, 0.4, 0.05, mat(0x6a3f22, 0.75)), 0, 0, 0);
      const arch = mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.05, 16, 1, false, 0, Math.PI), mat(0x6a3f22, 0.75));
      arch.rotation.set(Math.PI / 2, 0, -Math.PI / 2);
      put(door, arch, 0, 0.4, 0);
      put(door, mesh(new THREE.TorusGeometry(0.17, 0.03, 6, 16, Math.PI), stoneM), 0, 0.4, 0.01);
      put(door, mesh(new THREE.SphereGeometry(0.02, 8, 6), mat(0xffcd3c, 0.3, { metalness: 0.6 })), 0.08, 0.2, 0.03);
      put(towerG, door, 0, 0.08, tr - 0.02);
      const chim = new THREE.Group();
      put(chim, mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.4, 10), stoneM), 0, 0.2, 0);
      put(chim, mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.05, 10), stoneM), 0, 0.42, 0);
      put(towerG, chim, 0.22, th + 0.1, -0.15);
      const puffs = [];
      const pm = [0xff8ad8, 0x8ae8ff, 0xb48aff];
      for (let i = 0; i < 5; i++) {
        const m = mat(pm[i % 3], 0.4, { transparent: true, opacity: 0.8, emissive: pm[i % 3], emissiveIntensity: 0.25, noCache: true });
        const p = mesh(new THREE.SphereGeometry(0.06, 12, 8), m, false);
        towerG.add(p);
        puffs.push({ p, m, ph: i / 5 });
      }
      anims.push(t =>
        puffs.forEach(o => {
          const k = (t * 0.25 + o.ph) % 1;
          o.p.position.set(0.22 + Math.sin(t + o.ph * 6) * 0.05 * k, th + 0.55 + k * 0.8, -0.15 + k * 0.1);
          o.p.scale.setScalar(0.6 + k * 1.4);
          o.m.opacity = 0.8 * (1 - k);
        })
      );
      put(g, towerG, -0.35, 0.06, -0.3);
      const cau = cauldron();
      put(g, cau, 0.5, 0.06, 0.45);
      anims.push(cau.userData.anim);
      const table = new THREE.Group();
      put(table, plank(0.6, 0.04, 0.28, woodL), 0, 0.3, 0);
      [-1, 1].forEach(sx => [-1, 1].forEach(sz => put(table, plank(0.04, 0.3, 0.04, woodD), sx * 0.26, 0, sz * 0.1)));
      [0xff5a6a, 0x5fb8ff, 0xb48aff, 0x7cff6a].forEach((c, i) => put(table, bottle(c, 1 + (i % 2) * 0.25), -0.2 + i * 0.13, 0.34, (i % 2) * 0.05 - 0.02));
      put(g, table, 0.55, 0.06, -0.35).rotation.y = -0.3;
      const rack = new THREE.Group();
      const potions = [];
      for (let i = 0; i < 8; i++) {
        const b = bottle([0xff5a6a, 0xff5a6a, 0x5fb8ff, 0xffcd3c][i % 4], 0.9);
        put(rack, b, (i % 4) * 0.12 - 0.18, Math.floor(i / 4) * 0.2 + 0.05, 0);
        potions.push(b);
      }
      put(rack, plank(0.5, 0.03, 0.14, woodM), 0, 0.03, 0);
      put(rack, plank(0.5, 0.03, 0.14, woodM), 0, 0.23, 0);
      [-1, 1].forEach(s => put(rack, plank(0.03, 0.42, 0.14, woodD), s * 0.26, 0, 0));
      put(g, rack, -0.85, 0.06, 0.55).rotation.y = 0.5;
      g.userData.fill = k => potions.forEach((b, i) => (b.visible = i < Math.round(k * potions.length)));
      if (lv >= 2) {
        const alembic = new THREE.Group();
        const glassM = mat(0xdff6ff, 0.05, { transparent: true, opacity: 0.35 });
        put(alembic, mesh(new THREE.SphereGeometry(0.13, 18, 12), glassM, false), 0, 0.2, 0);
        const liq = mesh(new THREE.SphereGeometry(0.11, 18, 12, 0, TAU, Math.PI * 0.55, Math.PI * 0.45), mat(0x5fb8ff, 0.2, { emissive: 0x2a7cff, emissiveIntensity: 0.5 }), false);
        put(alembic, liq, 0, 0.2, 0);
        const coil = new THREE.CatmullRomCurve3(Array.from({ length: 16 }, (_, i) => new THREE.Vector3(0.18 + Math.cos(i * 1.2) * 0.06, 0.4 - i * 0.022, Math.sin(i * 1.2) * 0.06)));
        put(alembic, mesh(new THREE.TubeGeometry(coil, 40, 0.012, 6), mat(0xd08a4a, 0.3, { metalness: 0.6 }), false), 0, 0, 0);
        put(alembic, mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 6), mat(0xd08a4a, 0.3, { metalness: 0.6 })), 0.09, 0.38, 0).rotation.z = -0.9;
        put(alembic, plank(0.36, 0.06, 0.24, woodM), 0.06, 0, 0);
        put(g, alembic, -0.85, 0.06, -0.55);
        const annex = gableHouse(0.55, 0.5, 0.42, 0xe9dcc2, 0x5a32a0, { window: true });
        put(g, annex, 0.25, 0.06, -0.72, 0.9);
      }
      if (lv >= 3) {
        const orbs = [];
        [0xff8ad8, 0x8ae8ff, 0xffe27a].forEach((c, i) => {
          const o = mesh(new THREE.SphereGeometry(0.07, 16, 12), mat(c, 0.15, { emissive: c, emissiveIntensity: 0.9 }), false);
          towerG.add(o);
          orbs.push(o);
        });
        anims.push(t =>
          orbs.forEach((o, i) => {
            const a = t * 0.9 + (i / 3) * TAU;
            o.position.set(Math.cos(a) * 0.75, th + 0.25 + Math.sin(t * 1.7 + i) * 0.1, Math.sin(a) * 0.75);
          })
        );
        const balcony = new THREE.Group();
        put(balcony, mesh(new THREE.CylinderGeometry(tr + 0.16, tr + 0.16, 0.05, 20), stoneM), 0, 0, 0);
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * TAU;
          put(balcony, plank(0.03, 0.14, 0.03, woodD), Math.cos(a) * (tr + 0.14), 0.02, Math.sin(a) * (tr + 0.14));
        }
        put(balcony, mesh(new THREE.TorusGeometry(tr + 0.14, 0.015, 6, 28), woodD), 0, 0.16, 0).rotation.x = Math.PI / 2;
        put(towerG, balcony, 0, th * 0.62, 0);
      }
      put(g, signPost(0x6a3fb5), 0.95, 0.06, 0.92);
      return { g, anims, work: [[0.05, 0.55], [-0.4, 0.75], [0.25, 0.15]] };
    }

    function emptyPlot() {
      const g = new THREE.Group();
      const anims = [];
      const pad = mesh(rbox(2.2, 0.06, 2.0, 0.12), vmat(0.95));
      vcolor(pad.geometry, (x, y, z, c) => c.set(0xa58b62).lerp(new THREE.Color(0x8d744f), Math.max(0, lumps(x * 3, 0, z * 3, 7)) * 0.8));
      put(g, pad, 0, 0, 0);
      const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
      const pts = [];
      corners.forEach(([sx, sz]) => {
        const st = plank(0.07, 0.32, 0.07, woodL);
        put(g, st, sx * 0.98, 0.03, sz * 0.88);
        put(g, mesh(new THREE.ConeGeometry(0.05, 0.08, 4), woodL), sx * 0.98, 0.39, sz * 0.88).rotation.y = Math.PI / 4;
        pts.push(new THREE.Vector3(sx * 0.98, 0.28, sz * 0.88));
      });
      for (let i = 0; i < 4; i++) {
        const a = pts[i];
        const b = pts[(i + 1) % 4];
        const mid = a.clone().add(b).multiplyScalar(0.5);
        mid.y -= 0.05;
        g.add(mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, mid, b), 10, 0.01, 5), mat(0xffcd3c, 0.7), false));
      }
      const planks = new THREE.Group();
      for (let i = 0; i < 4; i++) {
        const p = plank(0.8, 0.05, 0.14, i % 2 ? woodL : woodM);
        put(planks, p, rr(-0.04, 0.04), 0.03 + i * 0.05, (i % 2) * 0.03);
        p.rotation.y = rr(-0.1, 0.1);
      }
      put(g, planks, 0.4, 0.03, 0.35).rotation.y = 0.5;
      const hammer = new THREE.Group();
      put(hammer, mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.32, 6), woodM), 0, 0, 0).rotation.z = Math.PI / 2;
      put(hammer, mesh(rbox(0.07, 0.14, 0.07, 0.015), ironM), 0.16, -0.07, -0.035);
      put(g, hammer, -0.3, 0.06, 0.5).rotation.y = 0.8;
      const sign = new THREE.Group();
      put(sign, plank(0.06, 0.6, 0.06, woodD), 0, 0, 0);
      const board = plank(0.5, 0.3, 0.05, woodL);
      put(sign, board, 0, 0.42, 0.03);
      const plus = new THREE.Group();
      put(plus, mesh(new THREE.BoxGeometry(0.16, 0.045, 0.02), mat(0x2e7d54, 0.5)), 0, 0, 0);
      put(plus, mesh(new THREE.BoxGeometry(0.045, 0.16, 0.02), mat(0x2e7d54, 0.5)), 0, 0, 0);
      put(sign, plus, 0, 0.57, 0.065);
      put(g, sign, -0.4, 0.03, -0.2);
      anims.push(t => (plus.scale.setScalar(1 + Math.sin(t * 3) * 0.08)));
      return { g, anims, work: [] };
    }

    const BUILD = { pomar, mina, lab };
    function building(kind, lv) {
      const out = kind && BUILD[kind] ? BUILD[kind](lv) : emptyPlot();
      out.g.userData.fill = out.g.userData.fill || (() => {});
      return out;
    }

    return { building, fruitTree, rockHill, stoneGeo, lumps, rbox, vcolor, vmat, mat, mesh, put, CANOPY, canopyM, lantern, signPost, crystal, plank, woodM, woodD, woodL, stoneM };
  }
  root.TownModels = { create };
})(typeof window !== "undefined" ? window : globalThis);
