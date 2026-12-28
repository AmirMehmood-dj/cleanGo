(function () {
    "use strict";
    var $ = function (s, el) { return (el || document).querySelector(s); };
    var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };

    // Header and mobile menu
    var header = $(".header"), nav = $(".nav"), menu = $(".menu-btn");
    var onScroll = function () { header.classList.toggle("scrolled", window.scrollY > 40); };

    // Running strip under the header: moves by itself, and can be swiped with a finger
    var ticker = $(".ticker");
    if (ticker) {
        var group = $(".ticker-group", ticker);
        // enough copies to fill any screen, so the loop has no gap
        var copies = Math.ceil(window.screen.width / group.offsetWidth) + 1;
        for (var c = 0; c < copies; c++) {
            var copy = group.cloneNode(true);
            copy.setAttribute("aria-hidden", "true");
            $$("button", copy).forEach(function (b) { b.tabIndex = -1; });
            ticker.appendChild(copy);
        }
        if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            var pos = 0, last = 0, held = false, resume;
            var hold = function () { held = true; clearTimeout(resume); };
            var release = function () { clearTimeout(resume); resume = setTimeout(function () { pos = ticker.scrollLeft; held = false; }, 1200); };
            ["pointerenter", "touchstart", "focusin"].forEach(function (t) { ticker.addEventListener(t, hold, { passive: true }); });
            ["pointerleave", "touchend", "touchcancel", "focusout"].forEach(function (t) { ticker.addEventListener(t, release, { passive: true }); });
            var step = function (now) {
                var width = group.offsetWidth;
                if (!held && last && width) {
                    pos = (pos + Math.min(now - last, 100) * 0.04) % width; // 40px a second
                    ticker.scrollLeft = pos;
                }
                last = now;
                requestAnimationFrame(step);
            };
            requestAnimationFrame(step);
        }
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    var setMenu = function (open) {
        nav.classList.toggle("open", open);
        menu.setAttribute("aria-expanded", String(open));
    };
    menu.addEventListener("click", function () { setMenu(!nav.classList.contains("open")); });
    nav.addEventListener("click", function (e) { if (e.target.closest("a")) setMenu(false); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") setMenu(false); });

    var calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // Count numbers such as "500+" or "4.9/5" up from zero
    var countUp = function (el) {
        var node = el.firstChild, m = node && node.textContent.match(/^([\d.]+)(.*)$/);
        if (!m || calm) return;
        var end = parseFloat(m[1]), places = (m[1].split(".")[1] || "").length, start = null;
        var tick = function (t) {
            if (start === null) start = t;
            var p = Math.min((t - start) / 1400, 1);
            node.textContent = (end * (1 - Math.pow(1 - p, 3))).toFixed(places) + m[2];
            if (p < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
    };

    // Reveal on scroll, with items in the same row following one another
    if ("IntersectionObserver" in window) {
        document.documentElement.classList.add("js");
        var io = new IntersectionObserver(function (entries) {
            var order = 0;
            entries.forEach(function (en) {
                if (!en.isIntersecting) return;
                var el = en.target;
                el.style.setProperty("--d", Math.min(order++, 5) * 0.09 + "s");
                el.classList.add("in");
                var num = el.parentElement.classList.contains("stats") && $("b", el);
                if (num) countUp(num);
                io.unobserve(el);
            });
        }, { rootMargin: "0px 0px -40px" });
        $$(".reveal").forEach(function (el) { io.observe(el); });
    }

    // Scroll progress bar and a gentle parallax on the home banner (desktop only)
    var bar = document.createElement("div");
    bar.className = "progress";
    bar.setAttribute("aria-hidden", "true");
    document.body.appendChild(bar);
    var heroBg = $(".hero-bg"), wide = window.matchMedia("(min-width: 981px)"), waiting = false;
    var paint = function () {
        waiting = false;
        var y = window.scrollY, max = document.documentElement.scrollHeight - window.innerHeight;
        bar.style.transform = "scaleX(" + (max > 0 ? Math.min(y / max, 1) : 0) + ")";
        if (heroBg && !calm) heroBg.style.transform = wide.matches && y < window.innerHeight ? "translate3d(0," + y * 0.25 + "px,0)" : "";
    };
    var queue = function () { if (!waiting) { waiting = true; requestAnimationFrame(paint); } };
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    paint();

    // Booking dialog: every field is required and the request is sent on WhatsApp
    var dialog = $("#booking"), form = $("#bookingForm"), status = $(".status", form);
    var say = function (text, kind) { status.textContent = text; status.className = "status " + (kind || ""); };

    // PRICES (rupees): change the numbers here; the cards and booking form update by themselves.
    // Use null to show "Ask for price". The FAQ price answer in faq.html and index.html is typed separately.
    // Every price includes Rs. 200 for petrol / travel
    var PRICES = {
        hatchback: { wash: 1200, wax: 2000, compound: 3200 },
        sedan:     { wash: 1400, wax: 2400, compound: 3700 },
        compact:   { wash: 1700, wax: 2800, compound: 4200 },
        large:     { wash: 2000, wax: 3200, compound: 4700 }
    };
    var INCLUDED = {
        wash: ["Exterior wash", "Interior blower", "Engine dry clean", "Dashboard shine", "Tyre shine"],
        wax: ["Complete car wash", "Body wax polish"],
        compound: ["Complete car wash", "Compound polishing", "Body wax polish"]
    };
    var priceText = function (size, plan) {
        var n = PRICES[size][plan];
        return n === null ? "Ask for price" : "Rs. " + n.toLocaleString("en-US");
    };
    var sizeBox = form.elements.car_category, planBox = form.elements["package"];
    var key = function (select) { return select.options[select.selectedIndex].getAttribute("data-key"); };
    var pickKey = function (select, k) {
        Array.prototype.forEach.call(select.options, function (o, i) { if (o.getAttribute("data-key") === k) select.selectedIndex = i; });
    };
    var quote = function () {
        var text = priceText(key(sizeBox), key(planBox));
        var plan = key(planBox);
        form.elements.price.value = text;
        $(".quote strong", form).textContent = text;
        $(".included", form).innerHTML = INCLUDED[plan].map(function (t) { return "<li>" + t + "</li>"; }).join("");
    };
    var showSize = function (size) {
        $$(".size").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-size") === size)); });
        $$("[data-price]").forEach(function (el) { el.textContent = priceText(size, el.getAttribute("data-price")); });
        pickKey(sizeBox, size);
        quote();
    };
    $$(".size").forEach(function (b) { b.addEventListener("click", function () { showSize(b.getAttribute("data-size")); }); });
    sizeBox.addEventListener("change", function () { showSize(key(sizeBox)); });
    planBox.addEventListener("change", quote);
    form.addEventListener("reset", function () { setTimeout(function () { showSize(key(sizeBox)); }); });
    showSize(key(sizeBox));

    $$("[data-book]").forEach(function (b) {
        b.addEventListener("click", function (e) {
            e.preventDefault();
            setMenu(false);
            say("");
            showForm();
            buildDays();
            if (b.getAttribute("data-package")) { pickKey(planBox, b.getAttribute("data-package")); quote(); }
            dialog.showModal();
            $(".booking-body", form).scrollTop = 0;
        });
    });
    var done = $(".done", dialog);
    var showForm = function () { done.hidden = true; form.hidden = false; };
    var showDone = function (title, text) {
        $("h3", done).textContent = title;
        $(".done-text", done).textContent = text;
        $(".done-summary", done).textContent = [planBox.value, sizeBox.value, form.elements.price.value, chosen("day"), chosen("slot")].join(" · ");
        form.hidden = true;
        done.hidden = false;
        $("[data-close]", done).focus();
    };
    $(".close", dialog).addEventListener("click", function () { dialog.close(); });
    $("[data-close]", dialog).addEventListener("click", function () { dialog.close(); });

    // Clearing an error as soon as the person fixes it
    var clearError = function (el) {
        var field = el.closest(".field"), msg = field && $(".err", field);
        if (field) field.classList.remove("invalid");
        if (msg) msg.remove();
    };
    form.addEventListener("input", function (e) { clearError(e.target); });

    // Visit date and time slot. Slot times are [start hour, label] in Lahore time.
    var SLOTS = [[8, "8 – 10 AM"], [10, "10 AM – 12 PM"], [12, "12 – 2 PM"], [14, "2 – 4 PM"], [16, "4 – 6 PM"], [18, "6 – 8 PM"]];
    var DAYS_AHEAD = 14;   // how many days customers can book in advance
    var NOTICE_HOURS = 1;  // today's slots must start at least this many hours from now
    var lahoreNow = function () { return new Date(Date.now() + 5 * 3600000); }; // Pakistan is UTC+5; read with getUTC*
    var isOpen = function (start, today) { return !today || start >= lahoreNow().getUTCHours() + NOTICE_HOURS + 1; };
    var option = function (name, value, html, off, on) {
        return '<label class="pick"><input type="radio" name="' + name + '" value="' + value + '"' +
            (off ? " disabled" : "") + (on && !off ? " checked" : "") + "><span>" + html + "</span></label>";
    };
    var chosen = function (name) { var el = $("input[name='" + name + "']:checked", form); return el ? el.value : ""; };
    var buildSlots = function () {
        var picked = chosen("slot"), day = $("input[name='day']:checked", form);
        var today = !!day && day.closest(".pick").hasAttribute("data-today");
        $(".slots", form).innerHTML = SLOTS.map(function (s) {
            return option("slot", s[1], s[1], !isOpen(s[0], today), picked === s[1]);
        }).join("");
    };
    var buildDays = function () {
        var picked = chosen("day"), html = "", now = lahoreNow();
        for (var i = 0; i < DAYS_AHEAD; i++) {
            var d = new Date(now.getTime() + i * 86400000);
            var part = function (o) { o.timeZone = "UTC"; return d.toLocaleDateString("en-GB", o); };
            var value = part({ weekday: "short" }) + ", " + part({ day: "numeric" }) + " " + part({ month: "short" }) + " " + d.getUTCFullYear();
            var full = i === 0 && !SLOTS.some(function (s) { return isOpen(s[0], true); });
            var top = i === 0 ? "Today" : i === 1 ? "Tomorrow" : part({ weekday: "short" });
            var item = option("day", value, "<small>" + top + "</small><b>" + part({ day: "numeric" }) + "</b><small>" + part({ month: "short" }) + "</small>", full, picked === value);
            html += i === 0 ? item.replace('class="pick"', 'class="pick" data-today') : item;
        }
        $(".days", form).innerHTML = html;
        buildSlots();
    };
    form.addEventListener("change", function (e) { if (e.target.name === "day") buildSlots(); });
    form.addEventListener("reset", function () { setTimeout(buildSlots); });

    // Returns true when the required fields are filled and the phone number looks real
    var validate = function (required) {
        var bad = [];
        $$("input, textarea", form).forEach(function (el) {
            if (el.type === "radio" || el.type === "hidden") return;
            var v = el.value.trim();
            var wrong = (required.indexOf(el.name) > -1 && (el.type === "checkbox" ? !el.checked : !v)) ||
                (v && el.name === "phone" && !/^\+?[\d\s()-]{10,17}$/.test(v));
            clearError(el);
            if (wrong) {
                var field = el.closest(".field"), msg = document.createElement("em");
                msg.className = "err";
                msg.textContent = el.getAttribute("data-error");
                field.classList.add("invalid");
                field.appendChild(msg);
                bad.push(el);
            }
        });
        $$("fieldset.field", form).forEach(function (set) {
            var name = set.querySelector(".slots") ? "slot" : "day";
            clearError(set);
            if (chosen(name)) return;
            var msg = document.createElement("em");
            msg.className = "err";
            msg.textContent = set.getAttribute("data-error");
            set.classList.add("invalid");
            set.appendChild(msg);
            bad.push(set.querySelector("input:not(:disabled)"));
        });
        if (bad.length) {
            // bring the first problem on screen, in the order the form reads
            var first = $(".field.invalid", form);
            say("Please check the highlighted fields.", "error");
            first.scrollIntoView({ block: "center" });
            $("input:not(:disabled), textarea", first).focus({ preventScroll: true });
        }
        return !bad.length;
    };

    form.addEventListener("submit", function (e) {
        e.preventDefault();
        if (chosen("day")) buildSlots(); // drops a slot that has passed while the form was open
        if (!validate(["car_model", "comments", "name", "phone", "utilities"])) return;
        var f = form.elements;
        var lines = [
            "🚗 *Booking Request*", "",
            "📦 *Package:* " + planBox.value,
            "📏 *Car size:* " + sizeBox.value,
            "🚙 *Car:* " + f.car_model.value.trim(),
            "📅 *Date:* " + chosen("day"),
            "⏰ *Time:* " + chosen("slot"),
            "📍 *Address:* " + f.comments.value.trim(),
            "👤 *Name:* " + f.name.value.trim(),
            "📞 *Phone:* " + f.phone.value.trim(),
            "💧 *Water & electricity:* Available near the car",
            "", "💰 *Price:* " + f.price.value + " (petrol included)", "",
            "I would like to confirm this booking. Thank you!"
        ];
        window.open("https://api.whatsapp.com/send?phone=923227614339&text=" + encodeURIComponent(lines.join("\n")), "_blank");
        say("");
        showDone("Almost done!", "WhatsApp has opened. Press send there to confirm your booking.");
    });

    // Service area search
    var search = $("#areaSearch");
    if (search) {
        search.addEventListener("input", function () {
            var q = search.value.trim().toLowerCase(), found = 0;
            $$(".region").forEach(function (region) {
                var title = $("h2", region).textContent.toLowerCase(), visible = 0;
                $$(".card", region).forEach(function (card) {
                    var hit = !q || title.indexOf(q) > -1 || card.textContent.toLowerCase().indexOf(q) > -1;
                    card.hidden = !hit;
                    if (hit) { visible++; card.classList.add("in"); }
                });
                region.hidden = !visible;
                found += visible;
            });
            $("#noArea").hidden = found > 0;
        });
    }
})();
