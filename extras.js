/* ---------- Life Harmony extras: tab filters, quick view, login/signup ---------- */
(function () {
    "use strict";
    var LH = window.LH;
    if (!LH) return;
    var esc = LH.esc;

    /* ---------- 1. New Arrivals tabs really filter ---------- */
    var cards = document.querySelectorAll("#arrivals .product-card");
    cards.forEach(function (c) {
        var n = (c.querySelector("h4") || {}).textContent || "";
        c.setAttribute("data-cat", /vitamin|omega/i.test(n) ? "vitamins" : "supplements");
    });
    document.querySelectorAll("#arrivals .tab").forEach(function (tab) {
        tab.addEventListener("click", function () {
            var f = tab.dataset.filter || "all";
            cards.forEach(function (c) {
                var show = f === "all" || c.dataset.cat === f;
                c.classList.toggle("is-hidden", !show);
                if (show) c.classList.add("in");        // make sure a card revealed late is visible
            });
        });
    });

    /* ---------- 2. Quick view ---------- */
    var INFO = [
        { key: "d3", desc: "A daily capsule pairing vitamin D3 with K2 to help your body use calcium where it counts: bones, teeth and immune support.",
          ing: ["Vitamin D3 62.5 mcg (2500 IU)", "Vitamin K2 100 mcg", "Coconut MCT oil"], how: "Take 1 capsule daily with a meal that contains some fat." },
        { key: "omega", desc: "Pure fish oil rich in EPA and DHA to support a healthy heart, sharp focus and comfortable joints.",
          ing: ["Fish oil", "EPA", "DHA", "Natural lemon flavour"], how: "Take 2 softgels daily with food." },
        { key: "marine", desc: "Hydrolysed marine collagen peptides that dissolve easily and support skin elasticity, hair, nails and joints.",
          ing: ["Hydrolysed marine collagen", "Vitamin C"], how: "Mix 1 scoop into water, coffee or a smoothie once a day." },
        { key: "organic", desc: "Organic collagen peptides with a rich chocolate taste: a simple daily habit for skin, hair and joint comfort.",
          ing: ["Organic collagen peptides", "Cocoa", "No added sugar"], how: "Stir 1 scoop into a warm or cold drink once a day." },
        { key: "hydrate", desc: "A cherry pomegranate electrolyte mix that replaces what you lose through sweat, so you can train and recover well.",
          ing: ["Sodium", "Potassium", "Magnesium", "Cherry pomegranate flavour"], how: "Mix 1 scoop with 300 ml of water during or after activity." },
        { key: "energy", desc: "A premium blend made for busy days: B vitamins and immune-supporting nutrients in one daily supplement.",
          ing: ["B-complex", "Vitamin C", "Zinc"], how: "Take 1 serving daily in the morning." },
        { key: "set", desc: "Our best-value bundle: pick the products that work together and save compared with buying them one by one.",
          ing: ["Vitamin D3+K2", "Collagen Peptides"], how: "Follow the directions on each product's label." },
    ];
    function infoFor(name) {
        var n = name.toLowerCase();
        return INFO.find(function (i) { return n.indexOf(i.key) > -1; }) ||
            { desc: "A science-backed supplement made to the highest standards, free from artificial additives.", ing: ["See label for details"], how: "Follow the directions on the label." };
    }

    function makeOverlay(extra) {
        var o = document.createElement("div"); o.className = "modal-overlay";
        o.innerHTML = '<div class="modal ' + (extra || "") + '" role="dialog" aria-modal="true"><button class="drawer-close" aria-label="Close"><i class="ri-close-line"></i></button><div class="modal-body"></div></div>';
        document.body.appendChild(o);
        var close = function () { o.classList.remove("on"); document.body.classList.remove("drawer-open"); };
        o.addEventListener("click", function (e) { if (e.target === o) close(); });
        o.querySelector(".drawer-close").addEventListener("click", close);
        document.addEventListener("keydown", function (e) { if (e.key === "Escape") close(); });
        return { el: o, body: o.querySelector(".modal-body"), open: function () { o.classList.add("on"); document.body.classList.add("drawer-open"); }, close: close };
    }

    var qv = makeOverlay();
    function openQuickView(id) {
        var p = LH.catalog[id]; if (!p) return;
        var info = infoFor(p.name);
        qv.body.innerHTML =
            '<div class="qv"><div class="qv-img"><img src="' + esc(p.img) + '" alt="' + esc(p.name) + '" /></div>' +
            '<div class="qv-body"><h3>' + esc(p.name) + '</h3><div class="qv-sub">' + esc(p.sub) + '</div>' +
            '<div class="qv-price">' + LH.money(p.price) + '</div>' +
            '<p class="qv-desc">' + info.desc + '</p>' +
            '<div><h5>Key ingredients</h5><div class="qv-tags">' + info.ing.map(function (t) { return "<span>" + esc(t) + "</span>"; }).join("") + '</div></div>' +
            '<div><h5>How to take</h5><p class="qv-how">' + info.how + '</p></div>' +
            '<div class="qv-actions"><button class="btn-dark" id="qv-add">Add to cart</button>' +
            '<button class="fav' + (LH.isFav(id) ? " on" : "") + '" id="qv-fav" aria-label="Add to wishlist"><i class="ri-poker-hearts-line"></i></button></div></div></div>';
        qv.body.querySelector("#qv-add").onclick = function () {
            var self = this; LH.addToCart(p); if (LH.fly) LH.fly(self); LH.toast(p.name + " added to cart"); qv.close(); LH.openDrawer("cart");
        };
        qv.body.querySelector("#qv-fav").onclick = function (e) {
            var on = LH.toggleFav(id); e.currentTarget.classList.toggle("on", on);
            LH.toast(p.name + (on ? " saved to wishlist" : " removed from wishlist"));
        };
        qv.open();
    }
    document.addEventListener("click", function (e) {
        var card = e.target.closest("#arrivals .product-card, #pick .product-card");
        if (!card || e.target.closest("button, a")) return;
        openQuickView(card.getAttribute("data-pid"));
    });

    LH.openQuickView = openQuickView;

    /* ---------- 3. Login / sign up (front-end demo: nothing is sent anywhere) ---------- */
    var LS_USER = "lh-user";
    var user = null; try { user = JSON.parse(localStorage.getItem(LS_USER)); } catch (e) {}
    var loginLabel = document.querySelector("#login-btn h6");
    var auth = makeOverlay("auth-modal"), mode = "in";

    function paintLabel() { if (loginLabel) loginLabel.textContent = user ? "Hi, " + user.name.split(" ")[0] : "Login"; }
    function renderAuth() {
        if (user) {
            var orders = []; try { orders = JSON.parse(localStorage.getItem("lh-orders")) || []; } catch (x) {}
            auth.body.innerHTML = '<div class="auth"><h3>Hi, ' + esc(user.name) + '</h3><p>' + esc(user.email) + '</p>' +
                '<h5 class="ord-h">Your orders</h5>' +
                (orders.length ? '<div class="ord-list">' + orders.slice(0, 5).map(function (o) {
                    return '<div class="ord"><div><b>' + esc(o.id) + '</b><span>' + esc(o.date) + ' · ' + o.count + ' item' + (o.count > 1 ? "s" : "") + '</span></div><b>' + LH.money(o.total) + '</b></div>';
                }).join("") + '</div>' : '<p class="ord-none">No orders yet.</p>') +
                '<button class="btn-dark" id="au-out">Log out</button></div>';
            auth.body.querySelector("#au-out").onclick = function () {
                user = null; try { localStorage.removeItem(LS_USER); } catch (e) {}
                paintLabel(); auth.close(); LH.toast("Logged out");
            };
            return;
        }
        var up = mode === "up";
        auth.body.innerHTML = '<div class="auth"><h3>' + (up ? "Create account" : "Welcome back") + '</h3>' +
            '<p>' + (up ? "Join Life Harmony for faster checkout." : "Log in to your Life Harmony account.") + '</p>' +
            '<form novalidate>' +
            (up ? '<label>Name<input name="name" autocomplete="name" /></label>' : "") +
            '<label>Email<input name="email" type="email" autocomplete="email" /></label>' +
            '<label>Password<input name="pw" type="password" autocomplete="' + (up ? "new-password" : "current-password") + '" /></label>' +
            '<div class="err" role="alert"></div><button class="btn-dark" type="submit">' + (up ? "Sign up" : "Log in") + '</button></form>' +
            '<div class="switch">' + (up ? "Already have an account? " : "New here? ") + '<button id="au-sw">' + (up ? "Log in" : "Create an account") + '</button></div>' +
            '<div class="note">Demo only: nothing is sent or stored except your name and email on this device.</div></div>';
        auth.body.querySelector("#au-sw").onclick = function () { mode = up ? "in" : "up"; renderAuth(); };
        auth.body.querySelector("form").onsubmit = function (e) {
            e.preventDefault();
            var f = e.target, err = f.querySelector(".err");
            var email = f.email.value.trim(), pw = f.pw.value, name = up ? f.name.value.trim() : "";
            if (up && !name) return (err.textContent = "Please enter your name.");
            if (!/^\S+@\S+\.\S+$/.test(email)) return (err.textContent = "Please enter a valid email.");
            if (pw.length < 6) return (err.textContent = "Password must be at least 6 characters.");
            user = { name: name || email.split("@")[0], email: email };
            try { localStorage.setItem(LS_USER, JSON.stringify(user)); } catch (x) {}
            paintLabel(); auth.close(); LH.toast("Welcome, " + user.name + "!");
        };
        setTimeout(function () { var i = auth.body.querySelector("input"); if (i) i.focus(); }, 50);
    }
    var loginBtn = document.getElementById("login-btn");
    if (loginBtn) {
        loginBtn.style.cursor = "pointer";
        loginBtn.addEventListener("click", function () { renderAuth(); auth.open(); });
    }
    paintLabel();
})();

/* ---------- Reviews & ratings (written by visitors, kept on this device) ----------
   Nothing is pre-filled: stars only appear once someone has left a review.
   To use a real backend later, replace getRevs()/saveRev() with fetch calls. */
(function () {
    "use strict";
    var LH = window.LH; if (!LH) return;
    var KEY = "lh-reviews", esc = LH.esc;
    function all() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
    function getRevs(id) { return all()[id] || []; }
    function saveRev(id, r) { var a = all(); (a[id] = a[id] || []).unshift(r); try { localStorage.setItem(KEY, JSON.stringify(a)); } catch (e) {} }
    function avg(rs) { return rs.reduce(function (n, r) { return n + r.rating; }, 0) / rs.length; }
    function starsHTML(a, n) {
        var f = Math.round(a), s = "";
        for (var i = 1; i <= 5; i++) s += '<span class="' + (i <= f ? "" : "off") + '">★</span>';
        return '<span class="stars" aria-label="' + a.toFixed(1) + ' out of 5">' + s + (n != null ? "<small>" + a.toFixed(1) + " (" + n + ")</small>" : "") + "</span>";
    }

    function paintCards() {
        document.querySelectorAll(".product-card[data-pid]").forEach(function (c) {
            var old = c.querySelector(".product-info .stars"); if (old) old.remove();
            var rs = getRevs(c.dataset.pid); if (!rs.length) return;
            c.querySelector(".product-info").insertAdjacentHTML("beforeend", starsHTML(avg(rs), rs.length));
        });
    }
    paintCards();

    /* hook into the quick-view modal: add a reviews block whenever it opens */
    var host = document.querySelector(".modal-overlay .modal-body");
    var qvBody = host;
    if (!qvBody) return;
    new MutationObserver(function () {
        var qv = qvBody.querySelector(".qv");
        if (!qv || qv.querySelector(".qv-rev")) return;
        var id = null, name = qv.querySelector("h3").textContent;
        Object.keys(LH.catalog).forEach(function (k) { if (LH.catalog[k].name === name && qv.querySelector(".qv-price").textContent === LH.money(LH.catalog[k].price)) id = k; });
        if (!id) return;
        var box = document.createElement("div"); box.className = "qv-rev"; qv.appendChild(box);
        var rating = 0;
        function draw() {
            var rs = getRevs(id);
            box.innerHTML = '<h4>Reviews' + (rs.length ? starsHTML(avg(rs), rs.length) : "") + "</h4>" +
                (rs.length ? rs.slice(0, 5).map(function (r) {
                    return '<div class="rev">' + starsHTML(r.rating) + '<div class="who">' + esc(r.name) + " · " + esc(r.date) + "</div>" + esc(r.text) + "</div>";
                }).join("") : '<div class="rev-empty">No reviews yet. Be the first to share your experience.</div>') +
                '<form class="rev-form" novalidate><div class="pick" role="radiogroup" aria-label="Your rating">' +
                [1, 2, 3, 4, 5].map(function (n) { return '<button type="button" data-n="' + n + '" aria-label="' + n + ' stars" class="' + (n <= rating ? "on" : "") + '">★</button>'; }).join("") +
                '</div><textarea name="t" placeholder="Write your review"></textarea><div class="err" role="alert"></div><button class="btn-dark" type="submit">Submit review</button></form>';
            box.querySelector(".pick").onclick = function (e) { var b = e.target.closest("button"); if (!b) return; rating = +b.dataset.n; draw(); };
            box.querySelector("form").onsubmit = function (e) {
                e.preventDefault();
                var t = e.target.t.value.trim(), err = e.target.querySelector(".err");
                if (!rating) return (err.textContent = "Please choose a star rating.");
                if (t.length < 5) return (err.textContent = "Please write a short review.");
                var u = null; try { u = JSON.parse(localStorage.getItem("lh-user")); } catch (x) {}
                saveRev(id, { rating: rating, text: t, name: u ? u.name : "Guest", date: new Date().toLocaleDateString() });
                rating = 0; draw(); paintCards(); LH.toast("Thanks for your review!");
            };
        }
        draw();
    }).observe(qvBody, { childList: true });
})();

/* ---------- Build your own set ---------- */
(function () {
    "use strict";
    var LH = window.LH; if (!LH) return;
    var esc = LH.esc, money = LH.money;
    var o = document.createElement("div"); o.className = "modal-overlay";
    o.innerHTML = '<div class="modal" role="dialog" aria-modal="true"><button class="drawer-close" aria-label="Close"><i class="ri-close-line"></i></button><div class="sb"></div></div>';
    document.body.appendChild(o);
    var box = o.querySelector(".sb"), chosen = [];
    var close = function () { o.classList.remove("on"); document.body.classList.remove("drawer-open"); };
    o.addEventListener("click", function (e) { if (e.target === o) close(); });
    o.querySelector(".drawer-close").addEventListener("click", close);
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") close(); });

    function draw() {
        var ids = Object.keys(LH.catalog).filter(function (id) { return LH.catalog[id].name.toLowerCase().indexOf("set of") === -1; });
        var sub = chosen.reduce(function (n, id) { return n + LH.catalog[id].price; }, 0);
        var rate = chosen.length >= 3 ? 0.10 : chosen.length === 2 ? 0.05 : 0, total = sub - Math.round(sub * rate);
        box.innerHTML = '<h3>Build your own set</h3><p>Choose 2 products for 5% off, or 3 or more for 10% off.</p><div class="sb-grid">' +
            ids.map(function (id) {
                var p = LH.catalog[id];
                return '<button class="sb-opt' + (chosen.indexOf(id) > -1 ? " sel" : "") + '" data-id="' + id + '"><img src="' + esc(p.img) + '" alt="" /><div><h4>' + esc(p.name) + "</h4><span>" + money(p.price) + "</span></div></button>";
            }).join("") + '</div><div class="sb-foot"><div class="sb-sum">' + chosen.length + " selected<br />" +
            (rate ? "<s>" + money(sub) + "</s>" : "") + "<b>" + money(total) + "</b></div>" +
            '<button class="btn-dark" id="sb-add"' + (chosen.length < 2 ? " disabled" : "") + ">Add set to cart</button></div>";
    }
    box.addEventListener("click", function (e) {
        var b = e.target.closest(".sb-opt");
        if (b) { var i = chosen.indexOf(b.dataset.id); i > -1 ? chosen.splice(i, 1) : chosen.push(b.dataset.id); draw(); return; }
        if (e.target.closest("#sb-add") && chosen.length >= 2) {
            chosen.forEach(function (id) { LH.addToCart(LH.catalog[id]); });
            chosen = []; close(); LH.toast("Set added to cart"); LH.openDrawer("cart");
        }
    });
    var link = document.getElementById("build-set");
    if (link) link.addEventListener("click", function (e) { e.preventDefault(); draw(); o.classList.add("on"); document.body.classList.add("drawer-open"); });
})();

/* ---------- Navigation bar + mobile menu ---------- */
(function () {
    "use strict";
    var header = document.getElementById("header"), logo = document.getElementById("logo");
    if (!header || !logo) return;
    var items = [["Shop", "#arrivals"], ["Offer", "#offer"], ["Best sellers", "#pick"], ["Find yours", "#quiz"], ["Blog", "#blog"], ["FAQ", "#faq"], ["Search", "#search"]];
    var nav = document.createElement("nav"); nav.id = "nav"; nav.setAttribute("aria-label", "Main");
    nav.innerHTML = items.map(function (i) { return '<a href="' + i[1] + '">' + i[0] + "</a>"; }).join("");
    logo.insertAdjacentElement("afterend", nav);
    var burger = document.createElement("button"); burger.id = "burger"; burger.setAttribute("aria-label", "Menu"); burger.setAttribute("aria-expanded", "false");
    burger.innerHTML = '<i class="ri-menu-line"></i>';
    header.insertBefore(burger, document.getElementById("login-btn"));
    function set(on) { nav.classList.toggle("on", on); burger.setAttribute("aria-expanded", on); burger.firstChild.className = on ? "ri-close-line" : "ri-menu-line"; }
    burger.addEventListener("click", function () { set(!nav.classList.contains("on")); });
    nav.addEventListener("click", function (e) {
        var a = e.target.closest("a"); if (!a) return;
        e.preventDefault(); set(false);
        if (a.getAttribute("href") === "#search") { if (LH.openSearch) LH.openSearch(); return; }
        document.querySelector(a.getAttribute("href")).scrollIntoView({ behavior: "smooth" });
    });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") set(false); });
    /* highlight the section being viewed */
    if ("IntersectionObserver" in window) {
        var links = {}; nav.querySelectorAll("a").forEach(function (a) { links[a.getAttribute("href")] = a; });
        var io = new IntersectionObserver(function (en) {
            en.forEach(function (x) { if (x.isIntersecting) { Object.keys(links).forEach(function (k) { links[k].classList.remove("on"); }); links["#" + x.target.id].classList.add("on"); } });
        }, { rootMargin: "-40% 0px -50% 0px" });
        Object.keys(links).forEach(function (k) { var s = document.querySelector(k); if (s) io.observe(s); });
    }
})();

/* ---------- Search (Ctrl/Cmd+K or the Search link in the menu) ---------- */
(function () {
    "use strict";
    var LH = window.LH; if (!LH) return;
    var esc = LH.esc, money = LH.money;
    var o = document.createElement("div"); o.className = "modal-overlay";
    o.innerHTML = '<div class="modal" role="dialog" aria-modal="true" aria-label="Search products"><button class="drawer-close" aria-label="Close"><i class="ri-close-line"></i></button>' +
        '<div class="search-box"><input type="search" placeholder="Search products, e.g. collagen" aria-label="Search products" autocomplete="off" />' +
        '<div class="search-hint">Press Esc to close</div><div class="search-res"></div></div></div>';
    document.body.appendChild(o);
    var input = o.querySelector("input"), res = o.querySelector(".search-res");
    function close() { o.classList.remove("on"); document.body.classList.remove("drawer-open"); }
    function open() { o.classList.add("on"); document.body.classList.add("drawer-open"); draw(""); setTimeout(function () { input.focus(); input.select(); }, 60); }
    LH.openSearch = open;
    o.addEventListener("click", function (e) { if (e.target === o) close(); });
    o.querySelector(".drawer-close").addEventListener("click", close);
    document.addEventListener("keydown", function (e) {
        if (e.key === "Escape") close();
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); open(); }
    });
    function draw(q) {
        q = q.trim().toLowerCase();
        var words = q.split(/\s+/).filter(Boolean);
        var list = Object.keys(LH.catalog).map(function (id) { return LH.catalog[id]; }).filter(function (p) {
            var t = (p.name + " " + p.sub).toLowerCase();
            return words.every(function (w) { return t.indexOf(w) > -1; });
        });
        res.innerHTML = list.length ? list.map(function (p) {
            return '<div class="s-row" role="button" tabindex="0" data-id="' + p.id + '"><img src="' + esc(p.img) + '" alt="" /><div><h4>' + esc(p.name) + "</h4><span>" + esc(p.sub) + '</span></div><span class="p">' + money(p.price) + '</span><button class="d-add" data-pid="' + p.id + '">Add</button></div>';
        }).join("") : '<div class="none">No products match "' + esc(q) + '".</div>';
    }
    input.addEventListener("input", function () { draw(input.value); });
    function pick(row) { close(); if (LH.openQuickView) LH.openQuickView(row.dataset.id); }
    res.addEventListener("click", function (e) { if (e.target.closest(".d-add")) return; var r = e.target.closest(".s-row"); if (r) pick(r); });
    res.addEventListener("keydown", function (e) { if (e.key === "Enter" && e.target.classList.contains("s-row")) pick(e.target); });
    input.addEventListener("keydown", function (e) { if (e.key === "Enter") { var r = res.querySelector(".s-row"); if (r) pick(r); } });
})();

/* ---------- Sort New Arrivals + make "Shop Now" scroll to the products ---------- */
(function () {
    "use strict";
    var grid = document.querySelector("#arrivals .product-grid"), side = document.querySelector("#arrivals .arrivals-side");
    if (grid && side) {
        var cards = Array.prototype.slice.call(grid.children), price = function (c) { return parseFloat(c.querySelector(".price").textContent.replace(/[^0-9.]/g, "")); };
        var wrap = document.createElement("div"); wrap.className = "sort-wrap";
        wrap.innerHTML = '<select aria-label="Sort products"><option value="">Sort: Featured</option><option value="lo">Price: low to high</option><option value="hi">Price: high to low</option></select>';
        grid.parentNode.insertBefore(wrap, grid);
        wrap.firstChild.addEventListener("change", function (e) {
            var v = e.target.value, list = cards.slice();
            if (v === "lo") list.sort(function (a, b) { return price(a) - price(b); });
            if (v === "hi") list.sort(function (a, b) { return price(b) - price(a); });
            list.forEach(function (c) { grid.appendChild(c); });
        });
    }
    var shop = document.getElementById("ShopBtn");
    if (shop) {
        shop.style.cursor = "pointer"; shop.setAttribute("role", "button"); shop.setAttribute("tabindex", "0");
        var go = function () { document.getElementById("arrivals").scrollIntoView({ behavior: "smooth" }); };
        shop.addEventListener("click", go);
        shop.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } });
    }
})();

/* ---------- Checkout (front-end demo: no payment is taken, no data leaves this device) ----------
   Orders are saved in localStorage under "lh-orders". To go live, send the `order` object in
   placeOrder() to your backend / payment gateway instead. */
(function () {
    "use strict";
    var LH = window.LH; if (!LH) return;
    var esc = LH.esc, money = LH.money;
    var o = document.createElement("div"); o.className = "modal-overlay";
    o.innerHTML = '<div class="modal co-modal" role="dialog" aria-modal="true" aria-label="Checkout"><button class="drawer-close" aria-label="Close"><i class="ri-close-line"></i></button><div class="co"></div></div>';
    document.body.appendChild(o);
    var box = o.querySelector(".co"), step = 1, addr = {}, pay = "cod", T = null;
    var STATES = ["Andhra Pradesh","Assam","Bihar","Chandigarh","Chhattisgarh","Delhi","Goa","Gujarat","Haryana","Himachal Pradesh","Jammu and Kashmir","Jharkhand","Karnataka","Kerala","Madhya Pradesh","Maharashtra","Odisha","Punjab","Rajasthan","Tamil Nadu","Telangana","Uttar Pradesh","Uttarakhand","West Bengal","Other"];
    function close() { o.classList.remove("on"); document.body.classList.remove("drawer-open"); }
    o.addEventListener("click", function (e) { if (e.target === o) close(); });
    o.querySelector(".drawer-close").addEventListener("click", close);
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") close(); });

    function lastAddr() {
        var a = {}; try { a = JSON.parse(localStorage.getItem("lh-addr")) || {}; } catch (x) {}
        var u = null; try { u = JSON.parse(localStorage.getItem("lh-user")); } catch (x) {}
        if (u) { a.name = a.name || u.name; a.email = a.email || u.email; }
        return a;
    }
    function steps() {
        return '<div class="co-steps">' + ["Delivery", "Payment", "Done"].map(function (s, i) {
            return '<span class="' + (i + 1 === step ? "on" : i + 1 < step ? "done" : "") + '">' + (i + 1) + ". " + s + "</span>";
        }).join("") + "</div>";
    }
    function summary() {
        return '<aside class="co-sum"><h4>Order summary</h4>' + T.lines.map(function (l) {
            return '<div class="co-line"><img src="' + esc(l.p.img) + '" alt="" /><div><b>' + esc(l.p.name) + '</b><span>Qty ' + l.qty + '</span></div><b>' + money(l.p.price * l.qty) + "</b></div>";
        }).join("") +
            '<div class="row"><span>Subtotal</span><span>' + money(T.sub) + "</span></div>" +
            (T.disc ? '<div class="row"><span>Bundle discount (' + Math.round(T.rate * 100) + '%)</span><span class="save">-' + money(T.disc) + "</span></div>" : "") +
            '<div class="row"><span>Shipping</span><span>' + (T.ship ? money(T.ship) : "Free") + "</span></div>" +
            '<div class="row total"><span>Total</span><span>' + money(T.total) + "</span></div></aside>";
    }

    function f(name, label, val, attrs) {
        return '<label>' + label + '<input name="' + name + '" value="' + esc(val || "") + '" ' + (attrs || "") + " /></label>";
    }
    function drawDelivery() {
        var a = addr;
        box.innerHTML = steps() + '<div class="co-grid"><form class="co-form" novalidate><h3>Delivery details</h3>' +
            '<div class="co-two">' + f("name", "Full name", a.name, 'autocomplete="name"') + f("phone", "Mobile number", a.phone, 'inputmode="numeric" maxlength="10" placeholder="10 digits" autocomplete="tel-national"') + "</div>" +
            f("email", "Email", a.email, 'type="email" autocomplete="email"') +
            f("line", "Address", a.line, 'autocomplete="street-address" placeholder="House no., street, area"') +
            '<div class="co-two">' + f("city", "City", a.city, 'autocomplete="address-level2"') + f("pin", "PIN code", a.pin, 'inputmode="numeric" maxlength="6" autocomplete="postal-code"') + "</div>" +
            '<label>State<select name="state"><option value="">Select state</option>' + STATES.map(function (s) { return '<option' + (a.state === s ? " selected" : "") + ">" + s + "</option>"; }).join("") + "</select></label>" +
            '<div class="err" role="alert"></div><button class="btn-dark" type="submit">Continue to payment</button></form>' + summary() + "</div>";
        box.querySelector("form").onsubmit = function (e) {
            e.preventDefault();
            var fm = e.target, v = {}, err = fm.querySelector(".err");
            ["name", "phone", "email", "line", "city", "pin", "state"].forEach(function (k) { v[k] = fm[k].value.trim(); });
            if (!v.name) return (err.textContent = "Please enter your name.");
            if (!/^[6-9]\d{9}$/.test(v.phone)) return (err.textContent = "Enter a valid 10-digit mobile number.");
            if (!/^\S+@\S+\.\S+$/.test(v.email)) return (err.textContent = "Please enter a valid email.");
            if (v.line.length < 5) return (err.textContent = "Please enter your full address.");
            if (!v.city) return (err.textContent = "Please enter your city.");
            if (!/^[1-9]\d{5}$/.test(v.pin)) return (err.textContent = "Enter a valid 6-digit PIN code.");
            if (!v.state) return (err.textContent = "Please select your state.");
            addr = v; try { localStorage.setItem("lh-addr", JSON.stringify(v)); } catch (x) {}
            step = 2; drawPayment();
        };
    }
    function drawPayment() {
        box.innerHTML = steps() + '<div class="co-grid"><div class="co-form"><h3>Payment</h3>' +
            '<div class="co-pay">' + [["cod", "Cash on delivery", "Pay when your order arrives"], ["online", "Pay online (UPI / card)", "Demo only: no payment is taken in this version"]].map(function (m) {
                return '<label class="pay-opt' + (pay === m[0] ? " sel" : "") + '"><input type="radio" name="pay" value="' + m[0] + '"' + (pay === m[0] ? " checked" : "") + " /><div><b>" + m[1] + "</b><span>" + m[2] + "</span></div></label>";
            }).join("") + "</div>" +
            '<div class="co-addr"><h5>Delivering to</h5><p>' + esc(addr.name) + "<br />" + esc(addr.line) + ", " + esc(addr.city) + ", " + esc(addr.state) + " " + esc(addr.pin) + "<br />" + esc(addr.phone) + '</p><button class="btn-ghost" id="co-edit">Edit</button></div>' +
            '<button class="btn-dark" id="co-place">Place order · ' + money(T.total) + "</button></div>" + summary() + "</div>";
        box.querySelectorAll('input[name="pay"]').forEach(function (r) {
            r.onchange = function () { pay = r.value; box.querySelectorAll(".pay-opt").forEach(function (l) { l.classList.toggle("sel", l.firstChild.checked); }); };
        });
        box.querySelector("#co-edit").onclick = function () { step = 1; drawDelivery(); };
        box.querySelector("#co-place").onclick = placeOrder;
    }
    function placeOrder() {
        var order = {
            id: "LH" + Date.now().toString().slice(-8), date: new Date().toLocaleDateString("en-IN"),
            count: T.count, total: T.total, pay: pay, address: addr,
            items: T.lines.map(function (l) { return { name: l.p.name, qty: l.qty, price: l.p.price }; }),
        };
        var all = []; try { all = JSON.parse(localStorage.getItem("lh-orders")) || []; } catch (x) {}
        all.unshift(order); try { localStorage.setItem("lh-orders", JSON.stringify(all.slice(0, 20))); } catch (x) {}
        LH.clearCart(); step = 3; drawDone(order);
    }
    function drawDone(order) {
        box.innerHTML = steps() + '<div class="co-done"><div class="tick">✓</div><h3>Thank you, ' + esc(addr.name.split(" ")[0]) + '!</h3>' +
            '<p>Your order <b>' + esc(order.id) + '</b> for <b>' + money(order.total) + '</b> has been placed.<br />We\'ll send updates to ' + esc(addr.email) + '.</p>' +
            '<p class="note">Demo store: this order is saved only on this device.</p><button class="btn-dark" id="co-close">Continue shopping</button></div>';
        box.querySelector("#co-close").onclick = close;
    }
    LH.openCheckout = function () {
        T = LH.totals();
        if (!T.lines.length) { LH.toast("Your cart is empty"); return; }
        addr = lastAddr(); step = 1; pay = "cod"; drawDelivery(); o.classList.add("on"); document.body.classList.add("drawer-open");
    };
})();