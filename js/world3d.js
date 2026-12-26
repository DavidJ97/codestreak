/* ============================================================================
   world3d.js — La machine : ta leçon du jour, en 3D
   ----------------------------------------------------------------------------
   Une machine isométrique raconte ta progression :
     - les leçons arrivent en cubes numérotés sur le tapis roulant ;
     - tu fais glisser le cube du jour sur la plateforme : la leçon s'ouvre ;
     - chaque jour terminé devient un bloc incandescent sur la plateforme ;
     - leçon du jour faite : la cage de verre se referme jusqu'à demain ;
     - les 30 jours finis : une médaille s'élève.

   États (ctx.mode) : "attente" → "tenu" → "pose", ou "fait", "gain", "fini".

   Technique : Three.js r128, caméra orthographique, ombres douces, reflets
   métalliques (environnement généré), textures dessinées dans un <canvas>.
   La prise du cube est un vrai <button> posé par-dessus : elle marche au
   doigt, à la souris et au clavier, et laisse défiler la page ailleurs.
   Sans WebGL : la scène est masquée, le bouton « Résoudre » suffit.
   ========================================================================== */

const World = (() => {
  const TOTAL = 30, COLS = 6;
  /** Case d'un jour sur la plateforme : on remplit du fond vers l'avant. */
  const cell = (i) => ({ x: ((i % COLS) - 2.5) * 0.62, z: (Math.floor(i / COLS) - 2) * 0.72 });
  const blockH = (i) => 0.34 + ((i * 7) % 5) * 0.13 + (4 - Math.floor(i / COLS)) * 0.16;
  /** Couleur des cubes, par semaine : du cobalt vers la braise. */
  const WEEKS = [["#2f63ff", "#ffffff"], ["#8fb0ff", "#0b1626"], ["#f3ede4", "#0b1626"], ["#ffc06a", "#1f1003"], ["#ff6a2a", "#ffffff"]];

  let T = null;            // THREE
  let ctx = null;          // état de la scène montée

  const lerp = (a, b, t) => a + (b - a) * t;

  /* ---------- Formes utiles ---------- */

  /** Rectangle arrondi (forme 2D), centré. */
  function roundedRect(w, d, r) {
    const s = new T.Shape(), x = -w / 2, y = -d / 2;
    s.moveTo(x + r, y);
    s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + d - r); s.quadraticCurveTo(x + w, y + d, x + w - r, y + d);
    s.lineTo(x + r, y + d); s.quadraticCurveTo(x, y + d, x, y + d - r);
    s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
    return s;
  }

  /** Une dalle arrondie posée à plat (épaisseur h), base à y = 0. */
  function slab(w, d, h, r, mat) {
    const g = new T.ExtrudeGeometry(roundedRect(w, d, r), {
      depth: h, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.025, bevelSegments: 2, curveSegments: 10,
    });
    g.rotateX(-Math.PI / 2);
    const m = new T.Mesh(g, mat);
    m.castShadow = true; m.receiveShadow = true;
    return m;
  }

  /** Texture dessinée dans un canvas. */
  function canvasTex(w, h, draw) {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const g = c.getContext("2d");
    draw(g, w, h);
    const t = new T.CanvasTexture(c);
    t.encoding = T.sRGBEncoding;
    t.anisotropy = 4;
    return { tex: t, canvas: c, g };
  }

  /** Rectangle arrondi dans un canvas 2D. */
  function rr(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }

  /* ---------- Construction de la scène ---------- */

  function build(stage, opts) {
    const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.outputEncoding = T.sRGBEncoding;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.85;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.setClearColor(0x000000, 0);
    stage.appendChild(renderer.domElement);

    const scene = new T.Scene();

    // Reflets : un petit « studio » (murs gris, panneaux lumineux) converti en environnement
    const pmrem = new T.PMREMGenerator(renderer);
    const studio = new T.Scene();
    studio.add(new T.Mesh(new T.BoxGeometry(30, 30, 30), new T.MeshBasicMaterial({ color: 0x24242c, side: T.BackSide })));
    const panel = (c, x, y, z, w, h) => { const p = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: c, side: T.DoubleSide })); p.position.set(x, y, z); p.lookAt(0, 0, 0); studio.add(p); };
    panel(0xffffff, -8, 10, 6, 10, 4);
    panel(0xffb27a, 10, 4, -4, 6, 8);
    panel(0x6f93ff, -10, 3, -8, 6, 6);
    scene.environment = pmrem.fromScene(studio, 0.04).texture;

    // Caméra isométrique
    const camera = new T.OrthographicCamera(-5, 5, 4, -4, 0.1, 200);
    const camDir = new T.Vector3(1, 0.92, 1).normalize();

    // Lumières
    scene.add(new T.HemisphereLight(0xcfd8ff, 0x0b0b10, 0.35));
    const key = new T.DirectionalLight(0xffffff, 1.3);
    key.position.set(-6, 14, 8);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -12; key.shadow.camera.right = 12; key.shadow.camera.top = 12; key.shadow.camera.bottom = -12;
    key.shadow.radius = 6; key.shadow.bias = -0.0006;
    scene.add(key);
    const glow = new T.PointLight(0xff6a2a, 1.5, 9); glow.position.set(0, 1.2, 0); scene.add(glow);
    const rim = new T.PointLight(0x4f7bff, 2, 16); rim.position.set(-6, 3, -5); scene.add(rim);

    // Sol : n'affiche que les ombres
    const floor = new T.Mesh(new T.PlaneGeometry(80, 80), new T.ShadowMaterial({ opacity: 0.45 }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

    // Matériaux
    const M = {
      dark: new T.MeshStandardMaterial({ color: 0x16161b, roughness: 0.5, metalness: 0.35, envMapIntensity: 0.35 }),
      darker: new T.MeshStandardMaterial({ color: 0x0d0d10, roughness: 0.6, metalness: 0.5, envMapIntensity: 0.4 }),
      copper: new T.MeshStandardMaterial({ color: 0xff5a1f, emissive: 0xff4a10, emissiveIntensity: 0.9, roughness: 0.35, metalness: 0.2, envMapIntensity: 0.3 }),
      metal: new T.MeshStandardMaterial({ color: 0x8d929c, roughness: 0.28, metalness: 1, envMapIntensity: 0.8 }),
      slat: new T.MeshStandardMaterial({ color: 0x1c1c22, roughness: 0.5, metalness: 0.5, envMapIntensity: 0.4 }),
      gold: new T.MeshStandardMaterial({ color: 0xffc457, roughness: 0.22, metalness: 1 }),
      glass: new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.12, depthWrite: false }),
      ember: new T.MeshStandardMaterial({ color: 0xc23a08, emissive: 0xff3c00, emissiveIntensity: 0.42, roughness: 0.38, metalness: 0.1, envMapIntensity: 0.6 }),
      screen: new T.MeshStandardMaterial({ color: 0x0a0a0d, roughness: 0.12, metalness: 0.8 }),
    };

    /* La plateforme : dalles sombres et filets de cuivre empilés */
    const pad = new T.Group();
    let y = 0;
    [[M.darker, 0.22], [M.copper, 0.04], [M.dark, 0.1], [M.copper, 0.04], [M.dark, 0.3]].forEach(([mat, h], i) => {
      const s = slab(4.4 - (i === 4 ? 0.06 : 0), 4.4 - (i === 4 ? 0.06 : 0), h, 0.5, mat);
      s.position.y = y; pad.add(s); y += h + 0.05;
    });
    const padTop = y;
    // Grille gravée sur le dessus
    const gridPts = [];
    for (let i = -3; i <= 3; i++) {
      const k = i * 0.55;
      gridPts.push(-1.65, 0, k, 1.65, 0, k, k, 0, -1.65, k, 0, 1.65);
    }
    const gridGeo = new T.BufferGeometry();
    gridGeo.setAttribute("position", new T.Float32BufferAttribute(gridPts, 3));
    const gridMat = new T.LineBasicMaterial({ color: 0x3a3a46, transparent: true, opacity: 0.9 });
    const grid = new T.LineSegments(gridGeo, gridMat);
    grid.position.y = padTop + 0.01;
    pad.add(grid);
    scene.add(pad);

    /* Le tapis roulant : de chaque côté de la plateforme */
    const beltY = 0.42;
    const belts = [];
    [-1, 1].forEach((side) => {
      const g = new T.Group();
      const len = 7;
      const cx = side * (2.2 + len / 2 + 0.15);
      const base = new T.Mesh(new T.BoxGeometry(len, 0.3, 1.9), M.darker); base.position.set(cx, 0.15, 0); base.castShadow = base.receiveShadow = true; g.add(base);
      [-1, 1].forEach((s) => {
        const rail = new T.Mesh(new T.BoxGeometry(len, 0.55, 0.14), M.metal); rail.position.set(cx, 0.32, s * 1.02); rail.castShadow = true; g.add(rail);
        const strip = new T.Mesh(new T.BoxGeometry(len, 0.04, 0.03), M.copper); strip.position.set(cx, 0.08, s * 1.1); g.add(strip);
      });
      // Les lattes qui défilent
      const N = 30;
      const slats = new T.InstancedMesh(new T.BoxGeometry(0.1, 0.05, 1.75), M.slat, N);
      slats.receiveShadow = true;
      g.add(slats);
      // Une arche métallique au bout
      const ax = side * (2.2 + 1.3);
      const arch = new T.Group();
      [-1, 1].forEach((s) => { const leg = new T.Mesh(new T.BoxGeometry(0.5, 1.9, 0.22), M.metal); leg.position.set(0, 0.95, s * 1.2); leg.castShadow = true; arch.add(leg); });
      const top = new T.Mesh(new T.BoxGeometry(0.5, 0.26, 2.62), M.metal); top.position.y = 1.95; top.castShadow = true; arch.add(top);
      const inner = new T.Mesh(new T.BoxGeometry(0.52, 0.05, 2.1), M.copper); inner.position.y = 1.8; arch.add(inner);
      arch.position.x = ax;
      g.add(arch);
      scene.add(g);
      belts.push({ side, slats, N, len, cx });
    });

    /* Les cubes du tapis : un par jour à venir, numéro dessiné sur les faces visibles */
    const cubeGeo = new T.BoxGeometry(1.15, 1.15, 1.15);
    const cubes = [0, 1, 2, 3, 4].map((k) => {
      const day = opts.day + k;
      if (day >= TOTAL) return null;
      const [bg, fg] = WEEKS[Math.floor(day / 7)];
      const face = (shade) => new T.MeshStandardMaterial({ roughness: 0.32, metalness: 0.12, envMapIntensity: 0.7, map: canvasTex(256, 256, (g, w, h) => {
        g.fillStyle = bg; g.fillRect(0, 0, w, h);
        g.fillStyle = `rgba(0,0,0,${shade})`; g.fillRect(0, 0, w, h);
        g.strokeStyle = "rgba(255,255,255,.35)"; g.lineWidth = 5; rr(g, 14, 14, w - 28, h - 28, 22); g.stroke();
        g.fillStyle = fg; g.font = "600 150px Inter, system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(day + 1, w / 2, h / 2 + 10);
        // Les rayures des grands chiffres du tableau de bord
        g.fillStyle = bg; for (let y2 = 60; y2 < 210; y2 += 13) g.fillRect(24, y2, w - 48, 3.5);
      }).tex });
      const top = face(0), front = face(0.1), right = face(0.22);
      const m = new T.Mesh(cubeGeo, [right, right, top, top, front, front]);
      m.castShadow = true; m.receiveShadow = true;
      m.position.set(-9 - k, beltY + 0.58, 0);
      scene.add(m);
      return m;
    }).filter(Boolean);

    /* La cage de verre (« Construire ») et ses blocs incandescents */
    const cage = new T.Group();
    const cageBox = new T.Mesh(new T.BoxGeometry(4.1, 1.9, 4.1), M.glass);
    cageBox.position.y = 0.95;
    cage.add(cageBox);
    const cageEdges = new T.LineSegments(new T.EdgesGeometry(cageBox.geometry), new T.LineBasicMaterial({ color: 0xd8dde8 }));
    cageEdges.position.copy(cageBox.position);
    cage.add(cageEdges);
    const emberN = TOTAL;
    const embers = new T.InstancedMesh(new T.BoxGeometry(0.52, 1, 0.6), M.ember, emberN);
    embers.castShadow = true;
    scene.add(embers); // les jours terminés
    cage.position.y = padTop;
    cage.scale.setScalar(0.001);
    scene.add(cage);

    /* L'écran flottant (comme un téléphone posé dans l'air) */
    const screenGroup = new T.Group();
    const body = new T.Mesh(new T.BoxGeometry(3, 1.9, 0.12), M.screen); body.castShadow = true; screenGroup.add(body);
    const face = canvasTex(768, 480, () => {});
    const faceMesh = new T.Mesh(new T.PlaneGeometry(2.86, 1.78), new T.MeshBasicMaterial({ map: face.tex, toneMapped: false }));
    faceMesh.position.z = 0.065;
    screenGroup.add(faceMesh);
    screenGroup.rotation.set(-0.12, Math.PI / 4, 0);
    screenGroup.scale.setScalar(1.2);
    scene.add(screenGroup);

    /* La médaille (« Certifier ») */
    const medal = new T.Group();
    const disc = new T.Mesh(new T.CylinderGeometry(0.85, 0.85, 0.16, 56), M.gold);
    disc.rotation.x = Math.PI / 2; disc.castShadow = true; medal.add(disc);
    const rimRing = new T.Mesh(new T.TorusGeometry(0.85, 0.07, 16, 56), M.gold); medal.add(rimRing);
    const starTex = canvasTex(256, 256, (g, w) => {
      g.fillStyle = "#e9a93a"; g.beginPath(); g.arc(w / 2, w / 2, w / 2, 0, 7); g.fill();
      g.fillStyle = "#fff4d6"; g.beginPath();
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 42 : 96; g.lineTo(w / 2 + Math.cos(a) * r, w / 2 + Math.sin(a) * r); }
      g.fill();
    }).tex;
    [1, -1].forEach((s) => { const f = new T.Mesh(new T.CircleGeometry(0.7, 48), new T.MeshStandardMaterial({ map: starTex, roughness: 0.3, metalness: 0.6 })); f.position.z = s * 0.085; if (s < 0) f.rotation.y = Math.PI; medal.add(f); });
    // Ruban
    [-1, 1].forEach((s) => { const r = new T.Mesh(new T.BoxGeometry(0.28, 0.9, 0.03), M.copper); r.position.set(s * 0.22, -1.05, 0); r.rotation.z = s * 0.25; medal.add(r); });
    medal.scale.setScalar(0.001);
    scene.add(medal);

    /* Les ondes radar (« Veille ») */
    const rings = [0, 1, 2].map(() => {
      const r = new T.Mesh(new T.RingGeometry(0.92, 1, 72), new T.MeshBasicMaterial({ color: 0xff8a4a, transparent: true, opacity: 0, side: T.DoubleSide, toneMapped: false }));
      r.rotation.x = -Math.PI / 2; r.position.y = padTop + 0.03;
      scene.add(r);
      return r;
    });

    return { renderer, scene, camera, camDir, M, pad, padTop, grid, gridMat, glow, belts, beltY, cubes, cage, embers, emberN,
      screenGroup, face, medal, rings, camX: -2.4, zoom: 1, mouse: { x: 0, y: 0 }, smooth: { x: 0, y: 0 },
      cageS: 0.001, medalS: 0.001, ringA: 0, gridGlow: 0, grow: new Float32Array(TOTAL), hold: new T.Vector3() };
  }

  /* ---------- L'écran de la machine ---------- */

  function drawScreen() {
    const { g, canvas, tex } = ctx.face, { day, title, done } = ctx.opts;
    const w = canvas.width, h = canvas.height, font = (wt, px) => `${wt} ${px}px Inter, system-ui, sans-serif`;
    const bg = g.createLinearGradient(0, 0, w, h); bg.addColorStop(0, "#16171f"); bg.addColorStop(1, "#090a0e");
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.textBaseline = "alphabetic";
    g.fillStyle = "#ffb27a"; g.font = font(600, 32); g.fillText(day < TOTAL ? `Jour ${day + 1}` : "Parcours terminé", 44, 70);
    // Titre sur trois lignes au plus
    g.fillStyle = "#fff"; g.font = font(600, 62);
    let line = "", y = 158;
    title.split(" ").forEach((word) => {
      if (g.measureText(line + word).width > w - 88 && line) { g.fillText(line.trim(), 44, y); y += 72; line = ""; }
      line += word + " ";
    });
    g.fillText(line.trim(), 44, y);
    // Une diode par jour
    for (let i = 0; i < TOTAL; i++) {
      g.fillStyle = i < done ? "#ff7a3d" : i === day ? "#ffffff" : "rgba(255,255,255,.16)";
      rr(g, 44 + i * 22.8, h - 62, 15, 26, 4); g.fill();
    }
    tex.needsUpdate = true;
  }

  /* ---------- Animation ---------- */

  function resize() {
    const { renderer, camera } = ctx;
    const r = ctx.stage.getBoundingClientRect();
    if (!r.width) return;
    renderer.setSize(r.width, r.height, false);
    ctx.aspect = r.width / r.height;
  }

  /** Point 3D → pixels dans la scène. */
  function toScreen(v) {
    const p = v.clone().project(ctx.camera), r = ctx.stage.getBoundingClientRect();
    return [(p.x + 1) / 2 * r.width, (1 - p.y) / 2 * r.height];
  }
  /** Pixels → point 3D, à la hauteur où l'on tient le cube. */
  function toWorld(e) {
    const r = ctx.stage.getBoundingClientRect(), ray = new T.Raycaster();
    ray.setFromCamera({ x: (e.clientX - r.left) / r.width * 2 - 1, y: 1 - (e.clientY - r.top) / r.height * 2 }, ctx.camera);
    return ray.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), -(ctx.padTop + 1.3)), new T.Vector3());
  }
  const overPad = (v) => Math.abs(v.x) < 2.5 && Math.abs(v.z) < 2.5;

  function frame(now) {
    if (!ctx) return;
    if (!ctx.stage.isConnected) { destroy(); return; }
    ctx.raf = requestAnimationFrame(frame);
    if (!ctx.visible) return;
    const t = now / 1000, dt = Math.min(0.05, t - (ctx.t || t)); ctx.t = t;
    const { camera, camDir, cubes, belts, beltY, padTop, mode, opts } = ctx;
    const ease = (r) => ctx.still ? 1 : 1 - Math.exp(-r * dt); // même vitesse à 60 ou 120 images par seconde
    const k = ease(4);
    const waiting = mode === "attente" || mode === "tenu";

    // Caméra : la machine entière au repos, la plateforme quand il s'y passe quelque chose
    const phone = ctx.aspect < 1.25;
    ctx.camX = lerp(ctx.camX, waiting ? (phone ? -1.35 : -1.1) : 0, k);
    ctx.zoom = lerp(ctx.zoom, waiting ? 1.06 : 1.2, k);
    ctx.smooth.x = lerp(ctx.smooth.x, ctx.mouse.x, ease(3)); ctx.smooth.y = lerp(ctx.smooth.y, ctx.mouse.y, ease(3));
    const H = Math.max(8.2, 10 / ctx.aspect) / ctx.zoom;
    camera.top = H / 2; camera.bottom = -H / 2; camera.left = -H * ctx.aspect / 2; camera.right = H * ctx.aspect / 2;
    camera.updateProjectionMatrix();
    const target = new T.Vector3(ctx.camX, phone ? 1.9 : 1.7, 0);
    const dir = camDir.clone().applyAxisAngle(new T.Vector3(0, 1, 0), ctx.smooth.x * 0.1);
    dir.y += -ctx.smooth.y * 0.06;
    camera.position.copy(target).addScaledVector(dir.normalize(), 40);
    camera.lookAt(target);

    // Tapis : il avance tant qu'une leçon attend
    const m = new T.Matrix4();
    ctx.belt = (ctx.belt || 0) + dt * (ctx.still ? 0 : mode === "attente" ? 0.05 : 0.015);
    belts.forEach((b) => {
      for (let i = 0; i < b.N; i++) {
        m.makeTranslation(b.cx - b.len / 2 + ((i / b.N + ctx.belt) % 1) * b.len, 0.33, 0);
        b.slats.setMatrixAt(i, m);
      }
      b.slats.instanceMatrix.needsUpdate = true;
    });

    // Les cubes : celui du jour devant l'arche, les suivants derrière
    const hero = cubes[0], c = cell(opts.day);
    cubes.forEach((cube, i) => {
      if (i) return void (cube.position.x = lerp(cube.position.x, -4.65 - (i - 1) * 1.45, ease(2.5)));
      if (mode === "attente") {
        const y = beltY + 0.62 + (ctx.still ? 0 : Math.max(0, Math.sin(t * 2.2)) * 0.16);
        cube.position.lerp(ctx.hold.set(-2.95, y, 0), ease(6)); cube.rotation.z = lerp(cube.rotation.z, 0, ease(8)); cube.rotation.x = lerp(cube.rotation.x, 0, ease(8));
      } else if (mode === "tenu") {
        const dx = ctx.aim.x - cube.position.x, dz = ctx.aim.z - cube.position.z;
        cube.position.lerp(ctx.aim, ease(18));
        cube.rotation.z = lerp(cube.rotation.z, -dx * 0.35, ease(10)); cube.rotation.x = lerp(cube.rotation.x, dz * 0.35, ease(10)); // il penche dans l'élan
      } else if (mode === "pose" || mode === "gain") {
        const u = Math.min(1, (t - ctx.t0) / (ctx.still ? 0.01 : 0.62)), q = 1 - Math.pow(1 - u, 3);
        const from = ctx.from;
        cube.position.set(lerp(from.x, c.x, q), lerp(from.y, padTop + 0.3, u * u), lerp(from.z, c.z, q));
        cube.scale.setScalar(lerp(1, 0.5, q)); cube.rotation.set(0, q * Math.PI / 2, 0);
        if (u >= 1) { cube.visible = false; if (!ctx.landed) { ctx.landed = t; opts.onLanded?.(); } }
      } else cube.visible = false;
    });

    // Les jours terminés : des blocs incandescents
    const filled = opts.done + (ctx.landed ? 1 : 0);
    for (let i = 0; i < ctx.emberN; i++) {
      const p = cell(i), on = i < filled;
      ctx.grow[i] = lerp(ctx.grow[i], on ? 1 : 0, ease(on ? 5 : 8));
      const hgt = Math.max(0.001, blockH(i) * ctx.grow[i] * (1 + (ctx.still ? 0 : Math.sin(t * 1.4 + i * 1.7) * 0.04)));
      m.compose(new T.Vector3(p.x, padTop + hgt / 2, p.z), new T.Quaternion(), new T.Vector3(ctx.grow[i] || 0.001, hgt, ctx.grow[i] || 0.001));
      ctx.embers.setMatrixAt(i, m);
    }
    ctx.embers.instanceMatrix.needsUpdate = true;

    // La plateforme appelle le cube : grille et ondes s'allument
    const call = mode === "tenu" ? (overPad(ctx.aim) ? 1 : 0.6) : mode === "attente" ? 0.18 : ctx.landed ? Math.max(0, 1 - (t - ctx.landed)) : 0.1;
    ctx.gridGlow = lerp(ctx.gridGlow, call, ease(8));
    ctx.gridMat.color.setRGB(lerp(0.23, 1, ctx.gridGlow), lerp(0.23, 0.55, ctx.gridGlow), lerp(0.27, 0.24, ctx.gridGlow));
    ctx.glow.intensity = 0.8 + filled * 0.05 + ctx.gridGlow * 2.6;
    ctx.ringA = lerp(ctx.ringA, mode === "tenu" ? 1 : mode === "attente" && !ctx.still ? 0.35 : ctx.landed && t - ctx.landed < 1 ? 1 : 0, ease(6));
    ctx.rings.forEach((r, i) => {
      const u = ((t * 0.45) + i / 3) % 1;
      r.scale.setScalar(0.3 + u * 1.9); r.material.opacity = (1 - u) * 0.9 * ctx.ringA;
    });

    // Leçon du jour faite : la cage se referme jusqu'à demain
    ctx.cageS = lerp(ctx.cageS, mode === "fait" || (mode === "gain" && ctx.landed && t - ctx.landed > 0.7) ? 1 : 0.001, ease(4));
    ctx.cage.scale.set(1, Math.max(0.001, ctx.cageS), 1); ctx.cage.visible = ctx.cageS > 0.01;

    // L'écran flotte derrière la plateforme
    const sg = ctx.screenGroup;
    sg.position.set(-1.7, (waiting ? (phone ? 4.15 : 3.7) : 3.35) + (ctx.still ? 0 : Math.sin(t * 1.2) * 0.07), -2.3); sg.visible = waiting || mode === "pose" || (mode === "fait" && opts.done < 7);

    // La médaille des 30 jours
    ctx.medalS = lerp(ctx.medalS, mode === "fini" ? 1 : 0.001, ease(4));
    ctx.medal.scale.setScalar(Math.max(0.001, ctx.medalS * 1.5));
    ctx.medal.position.set(0.9, padTop + 2.6 + Math.sin(t * 1.5) * 0.12, 1.2); ctx.medal.rotation.y = t * 1.1;

    ctx.renderer.render(ctx.scene, camera);
    // La prise suit le cube du jour
    if (ctx.grip && hero) { const [x, y] = toScreen(hero.position); ctx.grip.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`; ctx.grip.hidden = !waiting; }
  }

  function setMode(mode) {
    ctx.mode = mode;
    const texts = { attente: "glisse le cube sur la plateforme", tenu: "dépose-le ici", pose: "leçon chargée", fait: "leçon du jour terminée", fini: "30 jours sur 30" };
    const el = ctx.stage.querySelector(".w3-status");
    if (el) el.textContent = texts[mode] || "";
  }

  /** Le cube descend dans sa case, puis onDrop() ouvre la leçon. */
  function drop() {
    if (!ctx || !["attente", "tenu"].includes(ctx.mode)) return false;
    ctx.from = ctx.cubes[0].position.clone(); ctx.t0 = ctx.t || performance.now() / 1000;
    if (ctx.from.y < ctx.padTop + 1) ctx.from.y = ctx.padTop + 1;
    setMode("pose");
    setTimeout(() => ctx?.opts.onDrop?.(), ctx.still ? 0 : 1050);
    return true;
  }

  function destroy() {
    if (!ctx) return;
    cancelAnimationFrame(ctx.raf);
    ctx.io?.disconnect(); ctx.ro?.disconnect();
    ctx.renderer.dispose();
    ctx.renderer.forceContextLoss?.();
    ctx = null;
  }

  /**
   * Monte la machine dans `root`.
   * @param {HTMLElement} root
   * @param {{mode:string, day:number, done:number, title:string, onDrop?:Function, onLanded?:Function}} opts
   */
  function mount(root, opts) {
    destroy();
    T = window.THREE;
    root.classList.add("world");
    root.innerHTML = `
      <div class="w3-stage">
        ${opts.mode === "gain" ? "" : `<div class="w3-hud"><span class="w3-status"></span></div>`}
        ${opts.mode === "attente" ? `<button class="w3-grip" type="button" aria-label="Cube du jour ${opts.day + 1}. Entrée pour le déposer et ouvrir la leçon."></button>` : ""}
      </div>`;
    const stage = root.querySelector(".w3-stage");
    try {
      const test = document.createElement("canvas");
      if (!T || !(test.getContext("webgl2") || test.getContext("webgl"))) throw new Error("WebGL absent");
      ctx = build(stage, opts);
      Object.assign(ctx, { root, stage, opts, visible: true, landed: 0, grip: root.querySelector(".w3-grip"), aim: new T.Vector3() });
      ctx.still = !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      for (let i = 0; i < opts.done; i++) ctx.grow[i] = ctx.still || opts.mode === "gain" ? 1 : 0;
      setMode(opts.mode);
      if (opts.mode === "gain") { ctx.from = new T.Vector3(0, 6.5, 0); ctx.t0 = performance.now() / 1000 + 0.35; ctx.camX = 0; ctx.zoom = 1.2; }
      drawScreen(); document.fonts?.ready.then(() => ctx && drawScreen());
      resize();
      ctx.ro = new ResizeObserver(resize); ctx.ro.observe(stage);
      ctx.io = new IntersectionObserver(([en]) => { if (ctx) ctx.visible = en.isIntersecting; }); ctx.io.observe(stage);
      stage.addEventListener("pointermove", (e) => {
        if (!ctx || e.pointerType === "touch") return;
        const r = stage.getBoundingClientRect();
        ctx.mouse.x = ((e.clientX - r.left) / r.width) * 2 - 1; ctx.mouse.y = ((e.clientY - r.top) / r.height) * 2 - 1;
      });
      stage.addEventListener("pointerleave", () => { if (ctx) ctx.mouse.x = ctx.mouse.y = 0; });
      const grip = ctx.grip;
      if (grip) {
        grip.addEventListener("pointerdown", (e) => { if (!ctx || ctx.mode !== "attente") return; grip.setPointerCapture(e.pointerId); ctx.aim.copy(toWorld(e)); setMode("tenu"); });
        grip.addEventListener("pointermove", (e) => { if (ctx?.mode === "tenu") ctx.aim.copy(toWorld(e)); });
        const release = (e) => { if (ctx?.mode !== "tenu") return; if (e.type === "pointerup" && overPad(ctx.aim)) drop(); else setMode("attente"); };
        grip.addEventListener("pointerup", release); grip.addEventListener("pointercancel", release);
        grip.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); drop(); } });
      }
      ctx.raf = requestAnimationFrame(frame);
    } catch (err) {
      console.warn("Machine 3D indisponible :", err);
      ctx = null; stage.hidden = true;
    }
  }

  return { mount, drop, destroy };
})();
window.World = World;
