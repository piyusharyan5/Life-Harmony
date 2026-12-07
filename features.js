/* ---------- Life Harmony features: cart drawer, wishlist, "find your supplement" quiz ----------
   Products are read straight from the page (name, subtitle, price, image), so new product
   cards you add to index.html work automatically. Cart and wishlist survive page reloads. */
(function () {
    "use strict";

    var FREE_SHIP = 4999;                     // free-shipping threshold in ₹
    var SHIP_FEE = 99;                        // flat shipping fee in ₹
    var LS_CART = "lh-cart", LS_FAV = "lh-fav";

    /* ---------- helpers ---------- */
    function load(key, fallback) { try { var v = JSON.parse(localStorage.getItem(key)); return v == null ? fallback : v; } catch (e) { return fallback; } }
    function save(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {} }
    var money = function (n) { return "₹" + Math.round(n).toLocaleString("en-IN"); };
    var slug = function (s) { return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); };
    var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };

    /* ---------- read a product out of its card ---------- */
    function readProduct(el) {
        var card = el.closest(".product-card, .offer-info");
        if (!card) return null;
        var nameEl = card.querySelector("h4, h3");
        var priceEl = card.querySelector(".price, .new-price");
        if (!nameEl || !priceEl) return null;
        var name = nameEl.textContent.trim();
        var price = parseFloat(priceEl.textContent.replace(/[^0-9.]/g, ""));
        var subEl = card.querySelector(".product-info p, .offer-sub");
        var img = card.querySelector(":scope > img");
        var p = {
            id: slug(name) + "-" + String(price).replace(".", "_"),
            name: name,
            sub: subEl ? subEl.textContent.trim() : "",
            price: price,
            img: img ? img.getAttribute("src") : "Images/Cart04.png",    // the offer set has no card image: reuse the set photo
        };
        var old = card.querySelector(".old-price");
        if (old) p.was = parseFloat(old.textContent.replace(/[^0-9.]/g, ""));
        return p;
    }

    /* catalogue: every product card on the page, de-duplicated */
    var catalog = {};
    function buildCatalog() {
        document.querySelectorAll(".product-card, .offer-info").forEach(function (c) {
            var p = readProduct(c.querySelector("h4, h3") || c);
            if (p && !catalog[p.id]) catalog[p.id] = p;
            if (p) c.setAttribute("data-pid", p.id);
        });
    }
    buildCatalog();

    /* ---------- state ---------- */
    var cart = load(LS_CART, []).filter(function (i) { return i && i.id && i.qty > 0; });
    var favs = load(LS_FAV, []);
    cart = cart.filter(function (i) { return catalog[i.id]; });      // drop items saved under old prices
    favs = favs.filter(function (id) { return catalog[id]; });

    /* ---------- toast ---------- */
    var toastEl = document.getElementById("toast"), toastT;
    function toast(msg) {
        if (!toastEl) return;
        toastEl.textContent = msg; toastEl.classList.add("on");
        clearTimeout(toastT); toastT = setTimeout(function () { toastEl.classList.remove("on"); }, 1900);
    }
    function bump(el) { if (!el) return; el.classList.remove("bump"); void el.offsetWidth; el.classList.add("bump"); }

    /* ---------- drawer markup ---------- */
    var overlay = document.createElement("div"); overlay.id = "drawer-overlay";
    var drawer = document.createElement("aside");
    drawer.id = "drawer"; drawer.setAttribute("role", "dialog"); drawer.setAttribute("aria-label", "Cart and wishlist"); drawer.setAttribute("aria-hidden", "true");
    drawer.innerHTML =
        '<div class="drawer-head">' +
          '<div class="drawer-tabs" role="tablist">' +
            '<button class="drawer-tab" data-view="cart" role="tab">Cart<b id="tab-cart-n">0</b></button>' +
            '<button class="drawer-tab" data-view="wish" role="tab">Wishlist<b id="tab-wish-n">0</b></button>' +
          '</div>' +
          '<button class="drawer-close" aria-label="Close"><i class="ri-close-line"></i></button>' +
        '</div>' +
        '<div class="drawer-pane" data-pane="cart">' +
          '<div class="ship-bar"><span id="ship-msg"></span><div class="track"><div class="fill" id="ship-fill"></div></div></div>' +
          '<div class="drawer-list" id="cart-list"></div>' +
          '<div class="bundle-hint" id="bundle-hint"></div>' +
          '<div class="drawer-foot" id="cart-foot">' +
            '<div class="row"><span>Subtotal</span><span id="cart-sub">₹0</span></div>' +
            '<div class="row" id="disc-row" style="display:none"><span id="disc-label">Bundle discount</span><span class="save" id="cart-disc"></span></div>' +
            '<div class="row"><span>Shipping</span><span id="cart-ship">₹0</span></div>' +
            '<div class="row total"><span>Total</span><span id="cart-total">₹0</span></div>' +
            '<button class="btn-dark" id="checkout">Checkout</button>' +
            '<button class="btn-ghost" id="clear-cart">Clear cart</button>' +
          '</div>' +
        '</div>' +
        '<div class="drawer-pane" data-pane="wish"><div class="drawer-list" id="wish-list"></div></div>';
    document.body.appendChild(overlay);
    document.body.appendChild(drawer);

    function openDrawer(view) {
        setView(view || "cart");
        drawer.classList.add("on"); overlay.classList.add("on");
        drawer.setAttribute("aria-hidden", "false"); document.body.classList.add("drawer-open");
    }
    function closeDrawer() {
        drawer.classList.remove("on"); overlay.classList.remove("on");
        drawer.setAttribute("aria-hidden", "true"); document.body.classList.remove("drawer-open");
    }
    function setView(v) {
        drawer.querySelectorAll(".drawer-tab").forEach(function (t) {
            var on = t.dataset.view === v; t.classList.toggle("active", on); t.setAttribute("aria-selected", on);
        });
        drawer.querySelectorAll(".drawer-pane").forEach(function (p) { p.classList.toggle("active", p.dataset.pane === v); });
    }
    overlay.addEventListener("click", closeDrawer);
    drawer.querySelector(".drawer-close").addEventListener("click", closeDrawer);
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeDrawer(); });
    drawer.querySelectorAll(".drawer-tab").forEach(function (t) { t.addEventListener("click", function () { setView(t.dataset.view); }); });

    /* ---------- header icons ---------- */
    var cartIcon = document.getElementById("cart"), heartIcon = document.getElementById("heart");
    var cartCount = document.getElementById("cart-count");
    var heartCount = document.createElement("span"); heartCount.id = "heart-count";
    if (heartIcon) heartIcon.appendChild(heartCount);
    [cartIcon, heartIcon].forEach(function (el, i) {
        if (!el) return;
        el.setAttribute("role", "button"); el.setAttribute("tabindex", "0");
        el.setAttribute("aria-label", i ? "Open wishlist" : "Open cart");
        var go = function () { openDrawer(i ? "wish" : "cart"); };
        el.addEventListener("click", go);
        el.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } });
    });

    /* ---------- cart logic ---------- */
    var cartQty = function () { return cart.reduce(function (n, i) { return n + i.qty; }, 0); };
    function addToCart(p, qty) {
        var ex = cart.find(function (i) { return i.id === p.id; });
        if (ex) ex.qty += qty || 1; else cart.push({ id: p.id, qty: qty || 1 });
        catalog[p.id] = catalog[p.id] || p;
        save(LS_CART, cart); renderCart(); bump(cartIcon);
    }
    function setQty(id, q) {
        var ex = cart.find(function (i) { return i.id === id; });
        if (!ex) return;
        ex.qty = q;
        if (ex.qty <= 0) cart = cart.filter(function (i) { return i.id !== id; });
        save(LS_CART, cart); renderCart();
    }

    function itemHTML(p, side) {
        return '<div class="d-item" data-id="' + p.id + '">' +
            '<img src="' + esc(p.img) + '" alt="" />' +
            '<div><h4>' + esc(p.name) + '</h4><div class="sub">' + esc(p.sub) + '</div><span class="price">' + money(p.price) + '</span></div>' +
            '<div class="d-side">' + side + '</div></div>';
    }

    function renderCart() {
        var list = document.getElementById("cart-list");
        var sub = 0, count = cartQty();
        cart.forEach(function (i) { var p = catalog[i.id]; if (p) sub += p.price * i.qty; });

        if (!cart.length) {
            list.innerHTML = '<div class="drawer-empty"><i class="ri-shopping-cart-2-line"></i>Your cart is empty.<br />Add something your body will thank you for.</div>';
        } else {
            list.innerHTML = cart.map(function (i) {
                var p = catalog[i.id]; if (!p) return "";
                return itemHTML(p,
                    '<div class="qty"><button data-act="dec" aria-label="Decrease">&minus;</button><span>' + i.qty + '</span><button data-act="inc" aria-label="Increase">+</button></div>' +
                    '<button class="d-remove" data-act="rm">Remove</button>');
            }).join("");
        }

        var kinds = cart.filter(function (i) { return catalog[i.id]; }).length;
        var rate = kinds >= 3 ? 0.10 : kinds === 2 ? 0.05 : 0;
        var disc = Math.round(sub * rate), net = sub - disc;
        var ship = !cart.length || net >= FREE_SHIP ? 0 : SHIP_FEE;
        document.getElementById("cart-sub").textContent = money(sub);
        document.getElementById("disc-row").style.display = disc ? "" : "none";
        document.getElementById("disc-label").textContent = "Bundle discount (" + Math.round(rate * 100) + "%)";
        document.getElementById("cart-disc").textContent = "-" + money(disc);
        document.getElementById("cart-ship").textContent = !cart.length ? "—" : (ship ? money(ship) : "Free");
        document.getElementById("cart-total").textContent = money(net + ship);
        document.getElementById("cart-foot").style.display = cart.length ? "" : "none";

        var left = FREE_SHIP - net;
        document.getElementById("ship-msg").innerHTML = !cart.length || left > 0
            ? "Add <b>" + money(Math.max(left, 0)) + "</b> more for free shipping"
            : "You've unlocked <b>free shipping</b> 🎉";
        document.getElementById("ship-fill").style.width = Math.min(100, (net / FREE_SHIP) * 100) + "%";

        var hint = document.getElementById("bundle-hint");
        hint.textContent = kinds >= 3 ? "10% bundle discount applied" : kinds === 2 ? "Add 1 more different product for 10% off" : cart.length ? "Add 2 different products for 5% off, 3 for 10%" : "";
        hint.style.display = cart.length ? "" : "none";
        document.getElementById("tab-cart-n").textContent = count;
        if (cartCount) { cartCount.textContent = count; cartCount.classList.toggle("show", count > 0); }
    }

    document.getElementById("cart-list").addEventListener("click", function (e) {
        var b = e.target.closest("[data-act]"); if (!b) return;
        var id = b.closest(".d-item").dataset.id, it = cart.find(function (i) { return i.id === id; });
        if (!it) return;
        if (b.dataset.act === "inc") setQty(id, it.qty + 1);
        else if (b.dataset.act === "dec") setQty(id, it.qty - 1);
        else setQty(id, 0);
    });
    document.getElementById("clear-cart").addEventListener("click", function () { cart = []; save(LS_CART, cart); renderCart(); });
    document.getElementById("checkout").addEventListener("click", function () {
        if (window.LH && LH.openCheckout) { closeDrawer(); LH.openCheckout(); }
        else toast("Checkout isn't available");
    });

    /* add-to-cart buttons everywhere (cards, offer, quiz results) */
    document.addEventListener("click", function (e) {
        var btn = e.target.closest(".add-cart, .d-add");
        if (!btn) return;
        var p = btn.dataset.pid ? catalog[btn.dataset.pid] : readProduct(btn);
        if (!p) return;
        addToCart(p);
        if (window.LH && LH.fly) LH.fly(btn);
        toast(p.name + " added to cart");
        if (btn.classList.contains("add-cart")) {
            btn.textContent = "Added ✓";
            setTimeout(function () { btn.textContent = "Add to cart"; }, 1400);
        }
    });

    /* ---------- wishlist logic ---------- */
    function renderFavs() {
        document.querySelectorAll(".fav").forEach(function (b) {
            var c = b.closest(".product-card, .offer-info, .offer-body");
            var holder = b.closest(".product-card") || document.querySelector(".offer-info");
            var id = holder && holder.getAttribute("data-pid");
            var on = !!id && favs.indexOf(id) > -1;
            b.classList.toggle("on", on); b.setAttribute("aria-pressed", on);
        });
        var list = document.getElementById("wish-list");
        var items = favs.map(function (id) { return catalog[id]; }).filter(Boolean);
        list.innerHTML = items.length
            ? items.map(function (p) {
                return itemHTML(p, '<button class="d-add" data-pid="' + p.id + '">Add to cart</button><button class="d-remove" data-act="unfav">Remove</button>');
            }).join("")
            : '<div class="drawer-empty"><i class="ri-poker-hearts-line"></i>Nothing saved yet.<br />Tap the heart on any product to keep it here.</div>';
        document.getElementById("tab-wish-n").textContent = items.length;
        heartCount.textContent = items.length; heartCount.classList.toggle("show", items.length > 0);
    }
    function toggleFav(id) {
        var i = favs.indexOf(id);
        if (i > -1) favs.splice(i, 1); else favs.push(id);
        save(LS_FAV, favs); renderFavs(); bump(heartIcon);
        return i === -1;
    }
    document.addEventListener("click", function (e) {
        var b = e.target.closest(".fav");
        if (!b || b.closest(".modal")) return;
        var holder = b.closest(".product-card") || document.querySelector(".offer-info");
        var id = holder && holder.getAttribute("data-pid"); if (!id) return;
        var added = toggleFav(id);
        toast(catalog[id].name + (added ? " saved to wishlist" : " removed from wishlist"));
    });
    document.getElementById("wish-list").addEventListener("click", function (e) {
        var b = e.target.closest('[data-act="unfav"]'); if (!b) return;
        toggleFav(b.closest(".d-item").dataset.id);
    });

    /* ---------- quiz ---------- */
    var host = document.getElementById("quiz-app");
    if (host) {
        /* score each product by keyword in its name; answers add points */
        var STEPS = [
            { q: "What do you want to improve most?", opts: [
                ["More energy", { energy: 3 }],
                ["Stronger immunity", { immune: 3 }],
                ["Skin, hair and joints", { beauty: 3 }],
                ["Heart and focus", { heart: 3 }],
            ]},
            { q: "What does a typical day look like?", opts: [
                ["Very active or sporty", { active: 2, energy: 1, beauty: 1 }],
                ["Mostly at a desk", { desk: 2, immune: 1, heart: 1 }],
                ["On my feet, always busy", { energy: 2, active: 1 }],
                ["A bit of everything", { energy: 1, immune: 1 }],
            ]},
            { q: "How would you describe your diet?", opts: [
                ["Balanced, with fish", { fish: 1 }],
                ["Vegetarian or plant-based", { veg: 1 }],
                ["Lots of processed food", { immune: 1, heart: 1, energy: 1 }],
                ["I skip meals often", { energy: 2 }],
            ]},
        ];
        /* what each product is good for (matched by keyword in the product name) */
        var PROFILES = [
            { key: "vitamin d3",   tags: { immune: 3, desk: 2, beauty: 1 },          why: "Supports immunity and bone health, especially if you're indoors a lot" },
            { key: "omega",        tags: { heart: 3, desk: 1, fish: 1 },             why: "Supports heart and brain health", noVeg: true },
            { key: "marine",       tags: { beauty: 3, active: 2 },                   why: "Collagen for skin, hair and joint recovery", noVeg: true },
            { key: "organic collagen", tags: { beauty: 3, active: 1 },               why: "Collagen for skin, hair and joints" },
            { key: "hydrate",      tags: { energy: 2, active: 3 },                   why: "Electrolytes to keep you hydrated when you move" },
            { key: "energy",       tags: { energy: 3, immune: 2, desk: 1 },          why: "A daily boost for energy and immune defence" },
        ];

        var answers = [], step = 0;

        function recommend() {
            var score = {};
            answers.forEach(function (a) { Object.keys(a).forEach(function (k) { score[k] = (score[k] || 0) + a[k]; }); });
            var veg = (score.veg || 0) > 0;
            var out = [];
            Object.keys(catalog).forEach(function (id) {
                var p = catalog[id], n = p.name.toLowerCase();
                if (n.indexOf("set of") > -1) return;                          // sets are offered as the bundle
                var prof = PROFILES.find(function (pr) { return n.indexOf(pr.key) > -1; });
                if (!prof) return;
                if (out.some(function (o) { return o.prof === prof; })) return; // one per profile
                var s = 0;
                Object.keys(prof.tags).forEach(function (t) { s += prof.tags[t] * (score[t] || 0); });
                if (veg && prof.noVeg) s -= 6;
                out.push({ p: p, s: s, prof: prof });
            });
            out.sort(function (a, b) { return b.s - a.s; });
            return out.slice(0, 3);
        }

        function paintProgress() {
            return '<div class="quiz-progress">' + STEPS.map(function (_, i) { return '<i class="' + (i < step ? "done" : "") + '"></i>'; }).join("") + "</div>";
        }
        function renderStep() {
            var s = STEPS[step];
            host.innerHTML = paintProgress() +
                '<div class="quiz-step">Question ' + (step + 1) + " of " + STEPS.length + "</div>" +
                '<div class="quiz-q">' + s.q + "</div>" +
                '<div class="quiz-opts">' + s.opts.map(function (o, i) { return '<button class="quiz-opt" data-i="' + i + '">' + o[0] + "</button>"; }).join("") + "</div>" +
                '<button class="quiz-back' + (step ? " show" : "") + '">&larr; Back</button>';
        }
        function renderResult() {
            var recs = recommend(), total = recs.reduce(function (n, r) { return n + r.p.price; }, 0);
            host.innerHTML =
                '<div class="quiz-progress">' + STEPS.map(function () { return '<i class="done"></i>'; }).join("") + "</div>" +
                '<div class="quiz-q">Your Life Harmony picks</div>' +
                '<div class="quiz-results"><p class="why">Based on your answers, these three work best together.</p>' +
                recs.map(function (r, i) {
                    return '<div class="q-res"><img src="' + esc(r.p.img) + '" alt="" /><div><h4>' + esc(r.p.name) + "</h4><p>" + r.prof.why + "</p>" +
                        (i === 0 ? '<span class="tag">Best match</span>' : "") + '</div><button class="d-add" data-pid="' + r.p.id + '">Add</button></div>';
                }).join("") +
                '<div class="quiz-actions"><button class="btn-dark" id="quiz-all">Add all 3 · ' + money(total) + '</button><button class="btn-ghost" id="quiz-redo">Retake quiz</button></div></div>';
            host._recs = recs;
        }
        host.addEventListener("click", function (e) {
            var opt = e.target.closest(".quiz-opt");
            if (opt) {
                answers[step] = STEPS[step].opts[+opt.dataset.i][1];
                opt.classList.add("sel");
                setTimeout(function () { step++; step < STEPS.length ? renderStep() : renderResult(); }, 220);
                return;
            }
            if (e.target.closest(".quiz-back")) { step = Math.max(0, step - 1); renderStep(); return; }
            if (e.target.closest("#quiz-redo")) { answers = []; step = 0; renderStep(); return; }
            if (e.target.closest("#quiz-all")) {
                (host._recs || []).forEach(function (r) { addToCart(r.p); });
                toast("3 products added to cart"); openDrawer("cart");
            }
        });
        renderStep();

        /* the hero's "Learn more" link jumps to the quiz */
        var learn = document.querySelector("#learn p");
        if (learn) {
            learn.style.cursor = "pointer";
            learn.addEventListener("click", function () { document.getElementById("quiz").scrollIntoView({ behavior: "smooth" }); });
        }
    }

    renderCart();
    renderFavs();
    function totals() {
        var lines = cart.filter(function (i) { return catalog[i.id]; }).map(function (i) { return { p: catalog[i.id], qty: i.qty }; });
        var sub = lines.reduce(function (n, l) { return n + l.p.price * l.qty; }, 0);
        var rate = lines.length >= 3 ? 0.10 : lines.length === 2 ? 0.05 : 0;
        var disc = Math.round(sub * rate), net = sub - disc, ship = !lines.length || net >= FREE_SHIP ? 0 : SHIP_FEE;
        return { lines: lines, sub: sub, rate: rate, disc: disc, ship: ship, total: net + ship, count: cartQty() };
    }
    function clearCart() { cart = []; save(LS_CART, cart); renderCart(); }
    window.LH = { totals: totals, clearCart: clearCart, closeDrawer: closeDrawer, catalog: catalog, addToCart: addToCart, toast: toast, toggleFav: toggleFav, isFav: function (id) { return favs.indexOf(id) > -1; }, openDrawer: openDrawer, money: money, esc: esc };
})();