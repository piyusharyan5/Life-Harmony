/* ---------- 3D add-to-cart flight + floating cart button ----------
   Clicking "Add to cart" launches a glossy 3D capsule that arcs across the screen into the cart,
   leaving a sparkle trail and bursting on arrival. A floating cart button appears when the header
   cart has scrolled out of view, and the capsule flies to whichever one is visible. */
(function () {
    "use strict";
    var LH = window.LH; if (!LH) return;

    /* ----- floating cart button (works without WebGL) ----- */
    var cartIcon = document.getElementById("cart"), cartCount = document.getElementById("cart-count");
    var fab = document.createElement("button");
    fab.id = "fab-cart"; fab.setAttribute("aria-label", "Open cart");
    fab.innerHTML = '<i class="ri-shopping-cart-2-line"></i><span id="fab-count"></span>';
    document.body.appendChild(fab);
    var fabCount = fab.querySelector("#fab-count");
    function syncCount() {
        var n = cartCount ? parseInt(cartCount.textContent, 10) || 0 : 0;
        fabCount.textContent = n; fabCount.classList.toggle("show", n > 0);
    }
    if (cartCount) new MutationObserver(syncCount).observe(cartCount, { childList: true, characterData: true, subtree: true });
    syncCount();
    var headerCartVisible = true;
    if (cartIcon && "IntersectionObserver" in window) {
        new IntersectionObserver(function (en) { headerCartVisible = en[0].isIntersecting; fab.classList.toggle("on", !headerCartVisible); }).observe(cartIcon);
    }
    fab.addEventListener("click", function () { LH.openDrawer("cart"); });
    function targetEl() { return headerCartVisible || !cartIcon ? cartIcon : fab; }
    function bump(el) { if (!el) return; el.classList.remove("bump"); void el.offsetWidth; el.classList.add("bump"); }

    /* ----- 3D flight ----- */
    var reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (!window.THREE) return;
    var renderer;
    try { renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true }); } catch (err) { return; }
    var cv = renderer.domElement;
    cv.id = "fly-canvas"; cv.style.display = "none"; document.body.appendChild(cv);
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1;

    var scene = new THREE.Scene();
    var W = window.innerWidth, H = window.innerHeight;
    var camera = new THREE.OrthographicCamera(0, W, 0, -H, -1000, 1000);     // 1 unit = 1 screen pixel, y points up
    function resize() {
        W = window.innerWidth; H = window.innerHeight;
        renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
        renderer.setSize(W, H, false);
        camera.right = W; camera.bottom = -H; camera.updateProjectionMatrix();
    }
    resize(); window.addEventListener("resize", resize);

    /* soft studio reflections so the capsule looks glossy */
    (function () {
        var env = new THREE.Scene();
        env.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.7, 0.68, 0.74), side: THREE.BackSide })));
        [[16, 9, 0, 12, 4, 3.2], [5, 14, -11, 3, 6, 3.6], [4, 12, 12, 3, -1, 2.4]].forEach(function (b) {
            var m = new THREE.Mesh(new THREE.PlaneGeometry(b[0], b[1]), new THREE.MeshBasicMaterial({ color: new THREE.Color(b[5], b[5], b[5]), side: THREE.DoubleSide }));
            m.position.set(b[2], b[3], b[4]); m.lookAt(0, 0, 0); env.add(m);
        });
        var pm = new THREE.PMREMGenerator(renderer);
        scene.environment = pm.fromScene(env, 0.03).texture; pm.dispose();
    })();
    scene.add(new THREE.HemisphereLight(0xffffff, 0xe3cfe1, 0.6));
    var key = new THREE.DirectionalLight(0xfff4ea, 1.4); key.position.set(-200, 300, 400); scene.add(key);

    /* two-piece capsule, built in pixels */
    var R = 15, L = 54, N = 14;
    function half(top) {
        var pts = [], i, a;
        if (!top) {
            for (i = 0; i <= N; i++) { a = (i / N) * Math.PI / 2; pts.push(new THREE.Vector2(R * Math.sin(a), -L / 2 + R - R * Math.cos(a))); }
            pts.push(new THREE.Vector2(R, 0));
        } else {
            var rc = R * 1.03;
            pts.push(new THREE.Vector2(rc, 0), new THREE.Vector2(rc, L / 2 - rc));
            for (i = 0; i <= N; i++) { a = (i / N) * Math.PI / 2; pts.push(new THREE.Vector2(rc * Math.cos(a), L / 2 - rc + rc * Math.sin(a))); }
        }
        return new THREE.LatheGeometry(pts, 40);
    }
    var G_BODY = half(false), G_CAP = half(true);
    var PALETTES = [[0x5b97e6, 0xf4f2f6], [0xf4f2f6, 0xf27fb4], [0x58c98a, 0xf4f2f6], [0xf3a24f, 0xf4f2f6]], pal = 0;
    function mat(c) {
        return new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.5, emissive: new THREE.Color(c).multiplyScalar(0.16) });
    }
    function makeCapsule() {
        var p = PALETTES[pal++ % PALETTES.length], g = new THREE.Group();
        g.add(new THREE.Mesh(G_BODY, mat(p[0])), new THREE.Mesh(G_CAP, mat(p[1])));
        scene.add(g); return { g: g, c: p[0] === 0xf4f2f6 ? p[1] : p[0] };
    }

    /* sparkles */
    var glow = (function () {
        var c = document.createElement("canvas"); c.width = c.height = 64;
        var x = c.getContext("2d"), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
        gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.4, "rgba(255,255,255,0.5)"); gr.addColorStop(1, "rgba(255,255,255,0)");
        x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
        var t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
    })();
    var sparks = [];
    function spark(x, y, vx, vy, col, size, life) {
        var s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: col, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
        s.scale.set(size, size, 1); s.position.set(x, -y, 50); scene.add(s);
        sparks.push({ s: s, x: x, y: y, vx: vx, vy: vy, life: life, age: 0, size: size });
    }

    var flights = [], running = false, last = 0;
    function center(el) { var r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }
    var easeIn = function (u) { return u * u * (3 - 2 * u); };

    LH.fly = function (fromEl) {
        if (reduce.matches || !fromEl) return;
        var tgt = targetEl(); if (!tgt) return;
        var a = center(fromEl), cap = makeCapsule();
        var b = center(tgt), dist = Math.hypot(b.x - a.x, b.y - a.y);
        flights.push({
            cap: cap, a: a, tgt: tgt, age: 0, dur: Math.min(1.2, 0.7 + dist / 2200),
            lift: Math.min(220, 60 + dist * 0.35), side: (Math.random() - 0.5) * 120,
            spin: [4 + Math.random() * 3, 5 + Math.random() * 3, 3 + Math.random() * 2], trail: 0,
        });
        if (!running) { running = true; cv.style.display = "block"; last = performance.now(); requestAnimationFrame(tick); }
    };

    function burst(x, y, col) {
        for (var i = 0; i < 12; i++) {
            var ang = (i / 12) * Math.PI * 2 + Math.random() * 0.4, sp = 90 + Math.random() * 120;
            spark(x, y, Math.cos(ang) * sp, Math.sin(ang) * sp, i % 3 ? col : 0xffffff, 16 + Math.random() * 12, 0.55);
        }
    }

    function tick(now) {
        var dt = Math.min(0.05, (now - last) / 1000); last = now;

        for (var i = flights.length - 1; i >= 0; i--) {
            var f = flights[i]; f.age += dt;
            var u = Math.min(1, f.age / f.dur), e = easeIn(u), b = center(f.tgt);
            var cx = (f.a.x + b.x) / 2 + f.side, cy = Math.min(f.a.y, b.y) - f.lift;       // arc control point
            var x = (1 - e) * (1 - e) * f.a.x + 2 * (1 - e) * e * cx + e * e * b.x;
            var y = (1 - e) * (1 - e) * f.a.y + 2 * (1 - e) * e * cy + e * e * b.y;
            var sc = u < 0.15 ? 0.4 + (u / 0.15) * 0.9 : 1.3 - 0.95 * ((u - 0.15) / 0.85);   // pop in, then shrink into the cart
            f.cap.g.position.set(x, -y, 0);
            f.cap.g.scale.setScalar(Math.max(0.2, sc));
            f.cap.g.rotation.set(f.age * f.spin[0], f.age * f.spin[1], f.age * f.spin[2]);
            f.trail -= dt;
            if (f.trail <= 0) { f.trail = 0.018; spark(x + (Math.random() - 0.5) * 10, y + (Math.random() - 0.5) * 10, (Math.random() - 0.5) * 30, (Math.random() - 0.5) * 30, f.cap.c, 14 + Math.random() * 10, 0.45); }
            if (u >= 1) {
                burst(b.x, b.y, f.cap.c); bump(f.tgt);
                scene.remove(f.cap.g); flights.splice(i, 1);
            }
        }

        for (var j = sparks.length - 1; j >= 0; j--) {
            var p = sparks[j]; p.age += dt;
            if (p.age >= p.life) { scene.remove(p.s); p.s.material.dispose(); sparks.splice(j, 1); continue; }
            var k = p.age / p.life;
            p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.94; p.vy *= 0.94;
            p.s.position.set(p.x, -p.y, 50);
            p.s.material.opacity = 1 - k; p.s.scale.set(p.size * (1 - k * 0.5), p.size * (1 - k * 0.5), 1);
        }

        renderer.render(scene, camera);
        if (flights.length || sparks.length) requestAnimationFrame(tick);
        else { running = false; cv.style.display = "none"; }
    }
})();

/* ======================================================================
   Shared 3D helpers (studio reflections + clean-up)
   ====================================================================== */
(function () {
    "use strict";
    if (!window.THREE) return;
    window.LH3D = {
        env: function (renderer) {
            var env = new THREE.Scene();
            env.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.55, 0.53, 0.58), side: THREE.BackSide })));
            [[14, 8, 0, 12, 4, 3.0], [5, 14, -11, 2, 6, 4.0], [3, 14, 12, 2, -2, 2.6], [10, 4, 0, -3, 12, 1.0]].forEach(function (b) {
                var m = new THREE.Mesh(new THREE.PlaneGeometry(b[0], b[1]), new THREE.MeshBasicMaterial({ color: new THREE.Color(b[5], b[5], b[5]), side: THREE.DoubleSide }));
                m.position.set(b[2], b[3], b[4]); m.lookAt(0, 0, 0); env.add(m);
            });
            var pm = new THREE.PMREMGenerator(renderer), tex = pm.fromScene(env, 0.03).texture; pm.dispose();
            return tex;
        },
        dispose: function (obj) {
            obj.traverse(function (o) {
                if (o.geometry && !o.geometry.userData.keep) o.geometry.dispose();
                if (o.material) { [].concat(o.material).forEach(function (m) { if (m.map) m.map.dispose(); m.dispose(); }); }
            });
        },
    };
})();

/* ======================================================================
   3D bottle in the quick-view popup (drag to spin; toggle back to the photo)
   The label is painted from the product's name and a colour, so it is a stand-in,
   not your real label artwork. Use the "Photo" button to see the real picture.
   ====================================================================== */
(function () {
    "use strict";
    var LH = window.LH; if (!LH || !window.THREE || !window.LH3D) return;
    var overlay = document.querySelector(".modal-overlay"), host = overlay && overlay.querySelector(".modal-body");
    if (!host) return;
    var reduce = window.matchMedia("(prefers-reduced-motion: reduce)");

    var BODY_TOP = 2.727, SHOULDER_TOP = 3.117, NECK_LO = 3.225, NECK_HI = 3.32, CAP_LO = 3.355, CAP_HI = 3.788;
    var LABEL = { lo: 0.437, hi: 2.675 };
    var COLOURS = [["d3", "#8fb4f2", "#12195a"], ["omega", "#f3b36a", "#4a2a08"], ["marine", "#8ccfd6", "#0f3a40"], ["organic", "#c9a27e", "#3a2414"],
        ["hydrate", "#f5a3c7", "#5a1740"], ["energy", "#7fd4a0", "#0c3b22"], ["set", "#bcd0fb", "#12195a"]];

    function bodyProfile() {
        var p = [], f = 0.22, i, a;
        p.push(new THREE.Vector2(0, 0));
        for (a = Math.PI / 2; a >= 0; a -= Math.PI / 24) p.push(new THREE.Vector2(1 - f + f * Math.cos(a), f - f * Math.sin(a)));
        p.push(new THREE.Vector2(1, BODY_TOP));
        for (i = 1; i <= 16; i++) { var t = i / 16; p.push(new THREE.Vector2(0.714 + 0.286 * Math.pow(Math.cos(t * Math.PI / 2), 0.9), BODY_TOP + t * (SHOULDER_TOP - BODY_TOP))); }
        p.push(new THREE.Vector2(0.714, 3.16), new THREE.Vector2(0.66, 3.19), new THREE.Vector2(0.585, NECK_LO), new THREE.Vector2(0.585, NECK_HI));
        return p;
    }
    function capProfile() {
        var p = [], r = 0.665, f = 0.06;
        p.push(new THREE.Vector2(0.6, CAP_LO - 0.02), new THREE.Vector2(r, CAP_LO), new THREE.Vector2(r, CAP_HI - f));
        for (var a = 0; a <= Math.PI / 2; a += Math.PI / 12) p.push(new THREE.Vector2(r - f + f * Math.cos(a), CAP_HI - f + f * Math.sin(a)));
        p.push(new THREE.Vector2(0, CAP_HI));
        return p;
    }
    function ridge(geo, y0, y1, depth) {
        var pos = geo.attributes.position;
        for (var i = 0; i < pos.count; i++) {
            var x = pos.getX(i), z = pos.getZ(i), y = pos.getY(i), r = Math.hypot(x, z);
            if (r < 0.3 || y < y0 || y > y1) continue;
            var th = Math.atan2(x, z), edge = Math.min(1, (y - y0) / 0.05) * Math.min(1, (y1 - y) / 0.05), nr = r + depth * edge * Math.cos(90 * th);
            pos.setX(i, x * nr / r); pos.setZ(i, z * nr / r);
        }
        geo.computeVertexNormals();
    }

    function wrap(g, text, maxW) {
        var words = text.split(" "), lines = [], line = "";
        words.forEach(function (w) {
            var t = line ? line + " " + w : w;
            if (g.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t;
        });
        lines.push(line); return lines;
    }
    function paintLabel(name, sub, hex, dark) {
        var W = 2048, H = 1024, c = document.createElement("canvas"); c.width = W; c.height = H;
        var g = c.getContext("2d"), F = '"Schibsted Grotesk","Helvetica Neue",Arial,sans-serif';
        g.fillStyle = hex; g.fillRect(0, 0, W, H);
        g.fillStyle = "rgba(255,255,255,0.18)"; g.beginPath(); g.arc(W / 2, H * 0.98, 380, 0, 7); g.fill();
        g.textAlign = "center"; g.fillStyle = dark;
        g.font = "600 46px " + F; g.fillText("Life Harmony", W / 2, 150);
        var size = 112; g.font = "700 " + size + "px " + F;
        var lines = wrap(g, name, 760);
        if (lines.length > 2) { size = 88; g.font = "700 " + size + "px " + F; lines = wrap(g, name, 760); }
        lines.slice(0, 3).forEach(function (l, i) { g.fillText(l, W / 2, 340 + i * (size * 1.08)); });
        g.font = "500 44px " + F; g.fillText(sub, W / 2, 340 + Math.min(lines.length, 3) * (size * 1.08) + 40);
        g.font = "600 30px " + F; g.fillText("HEALTHCARE. REAL RESULTS.", W / 2, 920);
        var t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
    }

    var renderer, scene, camera, group, raf = 0, rotY = 0.4, vel = 0, dragging = false, lastX = 0, ready = false, stage = null;
    function init() {
        if (ready) return true;
        try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch (e) { return false; }
        renderer.setPixelRatio(Math.min(3, Math.max(2, window.devicePixelRatio || 1)));
        renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
        scene = new THREE.Scene(); scene.environment = LH3D.env(renderer);
        scene.add(new THREE.HemisphereLight(0xffffff, 0xe3cfe1, 0.4));
        var key = new THREE.DirectionalLight(0xfff4ea, 1.2); key.position.set(-5, 9, 10); scene.add(key);
        var rim = new THREE.DirectionalLight(0xffd6f0, 0.8); rim.position.set(4, 4, -9); scene.add(rim);
        camera = new THREE.PerspectiveCamera(26, 1, 0.1, 60); camera.position.set(0, 0.1, 10.5); camera.lookAt(0, 0, 0);
        var c = renderer.domElement; c.className = "qv-3d";
        c.addEventListener("pointerdown", function (e) { dragging = true; lastX = e.clientX; vel = 0; c.setPointerCapture(e.pointerId); c.style.cursor = "grabbing"; });
        c.addEventListener("pointermove", function (e) { if (!dragging) return; var dx = e.clientX - lastX; lastX = e.clientX; vel = dx * 0.012; rotY += vel; });
        var up = function () { dragging = false; c.style.cursor = "grab"; };
        c.addEventListener("pointerup", up); c.addEventListener("pointercancel", up);
        ready = true; return true;
    }

    function build(name, sub) {
        if (group) { scene.remove(group); LH3D.dispose(group); }
        var n = name.toLowerCase(), col = COLOURS.filter(function (c) { return n.indexOf(c[0]) > -1 || (c[0] === "d3" && n.indexOf("d3") > -1); })[0] || ["", "#bcd0fb", "#12195a"];
        if (n.indexOf("organic") > -1) col = COLOURS[3]; else if (n.indexOf("marine") > -1) col = COLOURS[2];
        group = new THREE.Group();
        var inner = new THREE.Group();
        var plastic = new THREE.MeshPhysicalMaterial({ color: 0xf3f3f5, roughness: 0.34, clearcoat: 0.6, clearcoatRoughness: 0.22, envMapIntensity: 1.15 });
        inner.add(new THREE.Mesh(new THREE.LatheGeometry(bodyProfile(), 96), plastic));
        var capGeo = new THREE.LatheGeometry(capProfile(), 240); ridge(capGeo, CAP_LO + 0.03, CAP_HI - 0.06, 0.014);
        inner.add(new THREE.Mesh(capGeo, new THREE.MeshPhysicalMaterial({ color: 0xdcdcde, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.3, envMapIntensity: 1.2 })));
        var tex = paintLabel(name, sub, col[1], col[2]);
        inner.add(Object.assign(new THREE.Mesh(
            new THREE.CylinderGeometry(1.004, 1.004, LABEL.hi - LABEL.lo, 128, 1, true, -Math.PI, Math.PI * 2),
            new THREE.MeshPhysicalMaterial({ map: tex, color: new THREE.Color(0.5, 0.5, 0.5), emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.6, roughness: 0.55, clearcoat: 0.08, envMapIntensity: 0.35, toneMapped: false })),
            { position: new THREE.Vector3(0, (LABEL.lo + LABEL.hi) / 2, 0) }));
        inner.position.y = -CAP_HI / 2;
        group.add(inner);
        /* soft contact shadow */
        var sc = document.createElement("canvas"); sc.width = sc.height = 128;
        var sg = sc.getContext("2d"), gr = sg.createRadialGradient(64, 64, 0, 64, 64, 64);
        gr.addColorStop(0, "rgba(54,30,60,0.55)"); gr.addColorStop(1, "rgba(54,30,60,0)"); sg.fillStyle = gr; sg.fillRect(0, 0, 128, 128);
        var sh = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false }));
        sh.rotation.x = -Math.PI / 2; sh.position.y = -CAP_HI / 2 - 0.01; group.add(sh);
        scene.add(group);
    }

    function loop() {
        if (!stage || !stage.isConnected || !overlay.classList.contains("on")) { raf = 0; return; }
        raf = requestAnimationFrame(loop);
        if (!dragging) { rotY += vel; vel *= 0.95; if (!reduce.matches) rotY += 0.007; }
        group.rotation.y = rotY; group.rotation.x = 0.08;
        renderer.render(scene, camera);
    }

    function mount(qv) {
        var box = qv.querySelector(".qv-img"), img = box && box.querySelector("img");
        if (!box || !img || box.querySelector(".qv-3d") || !init()) return;
        stage = box;
        build(qv.querySelector("h3").textContent.trim(), (qv.querySelector(".qv-sub") || { textContent: "" }).textContent.trim());
        var c = renderer.domElement;
        box.insertBefore(c, img); c.style.cursor = "grab"; img.style.display = "none";
        var w = Math.max(200, c.clientWidth), h = Math.max(240, c.clientHeight);
        renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
        var tg = document.createElement("div"); tg.className = "qv-toggle";
        tg.innerHTML = '<button class="on" data-m="3d">3D</button><button data-m="photo">Photo</button>';
        box.appendChild(tg);
        tg.addEventListener("click", function (e) {
            var b = e.target.closest("button"); if (!b) return;
            var three = b.dataset.m === "3d";
            c.style.display = three ? "block" : "none"; img.style.display = three ? "none" : "block";
            tg.querySelectorAll("button").forEach(function (x) { x.classList.toggle("on", x === b); });
            if (three && !raf) loop();
        });
        if (!raf) loop();
    }
    new MutationObserver(function () { var qv = host.querySelector(".qv"); if (qv) mount(qv); }).observe(host, { childList: true });
})();

/* ======================================================================
   "What's inside": floating 3D ingredients (hover to nudge, tap to inspect)
   The list and text work even without WebGL.
   ====================================================================== */
(function () {
    "use strict";
    var LH = window.LH, sec = document.getElementById("lab");
    if (!LH || !sec) return;
    var list = sec.querySelector(".lab-list"), info = sec.querySelector(".lab-info"), stageEl = sec.querySelector(".lab-stage");
    var esc = LH.esc;
    var DATA = [
        { name: "Vitamin D3", tag: "Sunshine vitamin", text: "Supports normal bone health and immune function, especially when you spend most of the day indoors.", prod: "vitamin d3" },
        { name: "Vitamin K2", tag: "Calcium partner", text: "Works alongside D3 to support normal use of calcium in your bones.", prod: "vitamin d3" },
        { name: "Omega-3", tag: "EPA and DHA", text: "Fatty acids that support heart and brain health.", prod: "omega" },
        { name: "Collagen peptides", tag: "Skin, hair and joints", text: "Hydrolysed collagen that supports skin elasticity, hair, nails and joint comfort.", prod: "marine" },
        { name: "Electrolytes", tag: "Hydration", text: "Sodium, potassium and magnesium to replace the minerals you lose through sweat.", prod: "hydrate" },
        { name: "B-vitamin complex", tag: "Everyday energy", text: "B vitamins that support normal energy-yielding metabolism.", prod: "energy" },
    ];
    var sel = 0, onSelect = function () {};

    function productFor(key) {
        var id = Object.keys(LH.catalog).filter(function (k) { return LH.catalog[k].name.toLowerCase().indexOf(key) > -1; })[0];
        return id ? LH.catalog[id] : null;
    }
    list.innerHTML = DATA.map(function (d, i) { return '<button data-i="' + i + '" role="tab"><b>' + esc(d.name) + "</b><span>" + esc(d.tag) + "</span></button>"; }).join("");
    function paint() {
        var d = DATA[sel], p = productFor(d.prod);
        list.querySelectorAll("button").forEach(function (b, i) { b.classList.toggle("on", i === sel); b.setAttribute("aria-selected", i === sel); });
        info.innerHTML = "<h3>" + esc(d.name) + "</h3><p>" + esc(d.text) + "</p>" +
            (p ? '<button class="btn-dark lab-add" data-pid="' + p.id + '">Find it in ' + esc(p.name) + " · " + LH.money(p.price) + "</button>" : "") +
            '<small>Always check the product label for full ingredients and directions.</small>';
    }
    function select(i) { sel = i; paint(); onSelect(i); }
    list.addEventListener("click", function (e) { var b = e.target.closest("button"); if (b) select(+b.dataset.i); });
    info.addEventListener("click", function (e) {
        var b = e.target.closest(".lab-add"); if (!b) return;
        var p = LH.catalog[b.dataset.pid]; LH.addToCart(p); if (LH.fly) LH.fly(b); LH.toast(p.name + " added to cart");
    });
    paint();

    /* ----- 3D ----- */
    if (!window.THREE || !window.LH3D) { sec.classList.add("no3d"); return; }
    var reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    var renderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch (e) { sec.classList.add("no3d"); return; }
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
    stageEl.appendChild(renderer.domElement);
    var scene = new THREE.Scene(); scene.environment = LH3D.env(renderer);
    scene.add(new THREE.HemisphereLight(0xffffff, 0xe3cfe1, 0.5));
    var key = new THREE.DirectionalLight(0xfff4ea, 1.2); key.position.set(-5, 8, 9); scene.add(key);
    var camera = new THREE.PerspectiveCamera(34, 16 / 10, 0.1, 80); camera.position.set(0, 0, 12);

    function glossy(c, extra) {
        return new THREE.MeshPhysicalMaterial(Object.assign({ color: c, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.5, emissive: new THREE.Color(c).multiplyScalar(0.18) }, extra || {}));
    }
    function softgel(c, s) {
        var m = new THREE.Mesh(new THREE.SphereGeometry(0.55, 40, 24), glossy(c, { roughness: 0.12 }));
        m.scale.set(1.55 * s, 0.95 * s, 0.95 * s); var g = new THREE.Group(); g.add(m); return g;
    }
    function capsule(c1, c2) {
        var R = 0.3, L = 1.3, N = 14, i, a, g = new THREE.Group(), lo = [], hi = [];
        for (i = 0; i <= N; i++) { a = (i / N) * Math.PI / 2; lo.push(new THREE.Vector2(R * Math.sin(a), -L / 2 + R - R * Math.cos(a))); }
        lo.push(new THREE.Vector2(R, 0));
        hi.push(new THREE.Vector2(R * 1.03, 0), new THREE.Vector2(R * 1.03, L / 2 - R));
        for (i = 0; i <= N; i++) { a = (i / N) * Math.PI / 2; hi.push(new THREE.Vector2(R * 1.03 * Math.cos(a), L / 2 - R + R * 1.03 * Math.sin(a))); }
        g.add(new THREE.Mesh(new THREE.LatheGeometry(lo, 40), glossy(c1)), new THREE.Mesh(new THREE.LatheGeometry(hi, 40), glossy(c2)));
        g.rotation.z = Math.PI / 2; var o = new THREE.Group(); o.add(g); return o;
    }
    function tablet(c) {
        var pts = [], r = 0.62, h = 0.16, f = 0.12, a, o = new THREE.Group();
        pts.push(new THREE.Vector2(0, -h));
        for (a = -Math.PI / 2; a <= Math.PI / 2; a += Math.PI / 12) pts.push(new THREE.Vector2(r - f + f * Math.cos(a), f * Math.sin(a) * (h / f)));
        pts.push(new THREE.Vector2(0, h));
        var m = new THREE.Mesh(new THREE.LatheGeometry(pts, 48), glossy(c, { roughness: 0.3 })); m.rotation.x = Math.PI / 2.6; o.add(m);
        var line = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.03, 0.03), new THREE.MeshStandardMaterial({ color: 0x00000, roughness: 0.6, transparent: true, opacity: 0.12 }));
        line.position.z = 0.17; m.add(line); return o;
    }
    function scoop() {
        var o = new THREE.Group(), cup = [], i;
        cup.push(new THREE.Vector2(0, -0.3), new THREE.Vector2(0.42, -0.3), new THREE.Vector2(0.56, 0.05), new THREE.Vector2(0.6, 0.3), new THREE.Vector2(0.54, 0.3), new THREE.Vector2(0.5, 0.05), new THREE.Vector2(0.4, -0.22), new THREE.Vector2(0, -0.22));
        o.add(new THREE.Mesh(new THREE.LatheGeometry(cup, 40), new THREE.MeshPhysicalMaterial({ color: 0xf4f2f6, roughness: 0.3, clearcoat: 0.6, side: THREE.DoubleSide, envMapIntensity: 1.2 })));
        var mound = new THREE.Mesh(new THREE.SphereGeometry(0.5, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xf2dcc4, roughness: 0.95 }));
        mound.position.y = 0.22; mound.scale.set(1, 0.7, 1); o.add(mound);
        var handle = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.9, 16), new THREE.MeshPhysicalMaterial({ color: 0xf4f2f6, roughness: 0.3, clearcoat: 0.6 }));
        handle.rotation.z = Math.PI / 2.2; handle.position.set(0.75, 0.12, 0); o.add(handle);
        o.rotation.x = 0.45; var w = new THREE.Group(); w.add(o); return w;
    }
    var items = [
        { g: softgel(0xf3b04a, 1.0), p: [-3.4, 1.0, 0.2] },        // D3
        { g: capsule(0x58c98a, 0xf4f2f6), p: [-1.5, -1.1, 1.0] },   // K2
        { g: softgel(0xf5c26b, 1.35), p: [0.2, 1.3, -0.6] },        // Omega-3
        { g: scoop(), p: [1.9, -1.0, 0.6] },                         // Collagen
        { g: tablet(0xf27fb4), p: [3.4, 0.9, 0.1] },                 // Electrolytes
        { g: capsule(0xf3a24f, 0xf4f2f6), p: [-0.3, -1.7, -0.8] },   // B-complex
    ].map(function (it, i) {
        var o = { g: it.g, base: new THREE.Vector3(it.p[0], it.p[1], it.p[2]), ph: i * 1.7, sc: 1, tsc: 1, spin: 0.25 + (i % 3) * 0.12 };
        it.g.userData.idx = i; it.g.position.copy(o.base); scene.add(it.g); return o;
    });

    var ray = new THREE.Raycaster(), ptr = new THREE.Vector2(9, 9), world = new THREE.Vector3(99, 99, 0), hover = -1, px = 0, py = 0;
    var rect = function () { return renderer.domElement.getBoundingClientRect(); };
    function setPointer(e) {
        var r = rect(); ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    }
    var cv = renderer.domElement; cv.style.touchAction = "pan-y"; cv.style.cursor = "default";
    cv.addEventListener("pointermove", function (e) { setPointer(e); });
    cv.addEventListener("pointerleave", function () { ptr.set(9, 9); hover = -1; cv.style.cursor = "default"; });
    cv.addEventListener("click", function (e) { setPointer(e); if (hover > -1) select(hover); });
    onSelect = function () {};

    function resize() {
        var w = stageEl.clientWidth, h = stageEl.clientHeight; if (!w || !h) return;
        renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w / h < 1 ? 48 : 34; camera.updateProjectionMatrix();
    }
    if ("ResizeObserver" in window) new ResizeObserver(resize).observe(stageEl); else window.addEventListener("resize", resize);
    resize();

    var visible = false, clock = new THREE.Clock(), k0 = reduce.matches ? 0 : 1;
    if ("IntersectionObserver" in window) new IntersectionObserver(function (en) { visible = en[0].isIntersecting; }, { threshold: 0.05 }).observe(stageEl); else visible = true;
    var plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), tmp = new THREE.Vector3();

    (function frame() {
        requestAnimationFrame(frame);
        if (!visible) return;
        var t = clock.getElapsedTime(), k = k0;
        px += (ptr.x - px) * 0.05; py += (ptr.y - py) * 0.05;
        camera.position.x = (ptr.x > 5 ? 0 : px) * 0.8; camera.position.y = (ptr.y > 5 ? 0 : py) * 0.5; camera.lookAt(0, 0, 0);

        /* what's under the pointer? */
        hover = -1;
        if (ptr.x < 5) {
            ray.setFromCamera(ptr, camera);
            var hits = ray.intersectObjects(items.map(function (o) { return o.g; }), true);
            if (hits.length) { var n = hits[0].object; while (n && n.userData.idx === undefined) n = n.parent; if (n) hover = n.userData.idx; }
            if (ray.ray.intersectPlane(plane, tmp)) world.copy(tmp);
        } else world.set(99, 99, 0);
        cv.style.cursor = hover > -1 ? "pointer" : "default";

        items.forEach(function (o, i) {
            var chosen = i === sel;
            var tx = o.base.x, ty = o.base.y + Math.sin(t * 0.9 + o.ph) * 0.18 * k, tz = o.base.z;
            if (chosen) { tx = 0; ty = 0.1; tz = 3.4; }
            else {                                           // gently pushed away from the pointer
                var dx = tx - world.x, dy = ty - world.y, d = Math.hypot(dx, dy);
                if (d < 2.0 && d > 0.001) { var f = (2.0 - d) * 0.55; tx += (dx / d) * f; ty += (dy / d) * f; }
            }
            o.tsc = chosen ? 1.9 : (i === hover ? 1.18 : 1);
            o.sc += (o.tsc - o.sc) * 0.1;
            o.g.position.x += (tx - o.g.position.x) * 0.08; o.g.position.y += (ty - o.g.position.y) * 0.08; o.g.position.z += (tz - o.g.position.z) * 0.08;
            o.g.scale.setScalar(o.sc);
            o.g.rotation.y += (chosen ? 0.012 : 0.004 + o.spin * 0.006) * k;
            o.g.rotation.x = Math.sin(t * 0.5 + o.ph) * 0.25 * k;
        });
        renderer.render(scene, camera);
    })();
})();