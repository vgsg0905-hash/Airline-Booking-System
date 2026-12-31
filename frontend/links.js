/* links.js: payment options screen between "Review and pay" and "Booking confirmed".
   Prototype only: all payment details are fixed test values. Load after sky-plus.js. */
(() => {
    const field = (label, control) => `<label style="display:block;margin:10px 0;font-size:13px">${label}${control}</label>`;
    const style = 'style="display:block;width:100%;box-sizing:border-box;margin-top:4px;padding:12px;border-radius:10px;border:1px solid #f0bd6655;background:#061027;color:#eef2fc;font:inherit"';
    const text = value => `<input ${style} value="${value}" readonly>`;
    const list = (...items) => `<select ${style}>${items.map(i => `<option>${i}</option>`).join("")}</select>`;

    const METHODS = {
        "UPI": field("Pay using", list("Google Pay", "PhonePe", "Paytm", "BHIM")) + field("Test UPI ID", text("demo@upi")),
        "Card": field("Test card number", text("4242 4242 4242 4242")) + field("Expiry", text("12/30")) + field("CVV", text("123")),
        "Net banking": field("Demo bank", list("State Bank", "HDFC Bank", "ICICI Bank", "Axis Bank")),
        "Wallet": field("Demo wallet", list("Paytm Wallet", "Amazon Pay", "MobiKwik"))
    };

    function gateway(amount, onContinue) {
        const box = document.createElement("dialog");
        box.style.cssText = "border:1px solid #f0bd6666;border-radius:20px;padding:26px;width:min(480px,calc(100% - 24px));max-height:90vh;background:#0b1838;color:#eef2fc;font:15px/1.5 'DM Sans',system-ui,sans-serif";
        box.innerHTML = `
            <small style="color:#a9b5d1">SECURE CHECKOUT (DEMO)</small>
            <h2 style="margin:4px 0">Choose how to pay</h2>
            <p style="margin:0 0 14px">Amount: <b style="font-size:22px;color:#f0bd66">${amount}</b></p>
            <div data-tabs style="display:grid;grid-template-columns:1fr 1fr;gap:8px"></div>
            <div data-body style="min-height:230px"></div>
            <p style="font-size:12px;color:#a9b5d1">Test mode. No real money is taken.</p>
            <div style="display:flex;justify-content:space-between;gap:10px">
                <button type="button" data-back style="padding:12px 20px;border-radius:99px;border:1px solid #f0bd6666;background:none;color:#eef2fc;cursor:pointer">Back</button>
                <button type="button" data-go style="padding:12px 30px;border-radius:99px;border:0;background:#f0bd66;color:#14100a;font-weight:700;cursor:pointer">Continue</button>
            </div>`;
        const tabs = box.querySelector("[data-tabs]");
        const pick = name => {
            box.querySelector("[data-body]").innerHTML = METHODS[name];
            [...tabs.children].forEach(b => {
                const on = b.textContent === name;
                b.style.background = on ? "#f0bd66" : "transparent";
                b.style.color = on ? "#14100a" : "#eef2fc";
            });
        };
        Object.keys(METHODS).forEach(name => {
            const b = document.createElement("button");
            b.type = "button";
            b.textContent = name;
            b.style.cssText = "padding:12px;border-radius:12px;border:1px solid #f0bd6666;cursor:pointer;font:inherit";
            b.onclick = () => pick(name);
            tabs.appendChild(b);
        });

        let timer;
        const close = () => { clearTimeout(timer); box.close(); box.remove(); };
        box.querySelector("[data-back]").onclick = close;
        box.oncancel = e => { e.preventDefault(); close(); };
        box.querySelector("[data-go]").onclick = e => {
            e.target.disabled = true;
            e.target.textContent = "Processing…";
            timer = setTimeout(() => { close(); onContinue(); }, 1200);
        };
        document.body.appendChild(box);
        pick("UPI");
        box.showModal();
    }

    /* Catch the "Pay ₹..." button, show the gateway, then let the booking continue */
    let approved = null;
    document.addEventListener("click", e => {
        const button = e.target.closest("button");
        if (!button || !/^\s*Pay\s*₹/.test(button.textContent)) return;
        if (button === approved) { approved = null; return; }
        e.preventDefault();
        e.stopImmediatePropagation();
        if (button.form && !button.form.reportValidity()) return;
        gateway(button.textContent.replace(/^\s*Pay\s*/, "").trim(), () => {
            approved = button;
            button.click();
        });
    }, true);
})();

/* Home page "Search Flights" opens the Book Flights page with the same search */
(() => {
    const byId = id => document.getElementById(id);
    const home = byId("searchForm"), book = byId("sform");

    if (home) {
        const depart = byId("departDate");
        if (!depart.value) depart.value = new Date(Date.now() + 10 * 864e5).toISOString().slice(0, 10);
        document.addEventListener("submit", e => {
            if (e.target !== home) return;
            e.preventDefault();
            e.stopImmediatePropagation(); /* skips the old results on the home page */
            const tab = document.querySelector("#tripTabs .selected");
            const query = new URLSearchParams({
                from: byId("from").value, to: byId("to").value,
                dep: depart.value, ret: byId("returnDate").value,
                pax: byId("passengers").value, cls: byId("travelClass").value,
                trip: tab && tab.dataset.trip === "one" ? "one" : "round"
            });
            location.href = "sky.html?" + query + "#book";
        }, true);
    }

    const query = new URLSearchParams(location.search);
    if (book && query.has("from")) {
        document.querySelector(`[data-trip="${query.get("trip") === "one" ? "one" : "round"}"]`).click();
        for (const id of ["from", "to"]) {
            const option = [...byId(id).options].find(o => o.text.startsWith(query.get(id) + " ("));
            if (option) byId(id).value = option.value;
        }
        for (const key of ["dep", "ret", "pax", "cls"])
            if (query.get(key)) byId(key).value = query.get(key);
        history.replaceState(null, "", location.pathname + "#book"); /* no repeat on refresh */
        book.requestSubmit();
    }
})();

/* Airline-style seat map. Opens over the "Pick N seat(s)" screen. */
(() => {
    const CABINS = [
        { name: "First", rows: [1, 2], cols: "AC|DF", level: 8000 },
        { name: "Business", rows: [3, 4, 5, 6], cols: "AC|DF", level: 5000 },
        { name: "Premium Economy", rows: [8, 9, 10, 11], cols: "ABC|DEF", level: 2000 },
        { name: "Economy", rows: [14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25], cols: "ABC|DEF", level: 0 }
    ];
    const LEGROOM = [1, 3, 8, 14, 20];
    const money = n => "₹" + Math.round(n).toLocaleString("en-IN");
    const num = t => Number(t.replace(/\D/g, ""));
    const wait = () => new Promise(r => setTimeout(r, 30));
    let picks = [], extra = 0, flightKey = "", finalTotal = 0, map = null, leaving = false;

    const buttons = root => [...root.querySelectorAll("button")];
    const seatScreen = () => [...document.querySelectorAll("dialog[open], [role=dialog]")]
        .find(d => d !== map && /Pick \d+ seat/.test(d.textContent));
    const taken = seat => [...(flightKey + seat)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % 4 === 0;

    function chosenClass() {
        const select = document.getElementById("cls") || document.getElementById("travelClass");
        return CABINS.find(c => c.name === select?.value) || CABINS[3];
    }
    function priceOf(cabin, row, letter) {
        const upgrade = cabin.level - chosenClass().level;
        const type = LEGROOM.includes(row) ? 800 : /[AF]/.test(letter) || (cabin.cols.length === 7 && /[CD]/.test(letter)) ? 300 : 0;
        return upgrade + type;
    }

    /* Pass the choice back to the original seat screen */
    async function apply(count, extras) {
        const seats = () => buttons(seatScreen()).filter(b => /^\d+[A-F]$/.test(b.textContent.trim()) && !b.disabled);
        const colours = seats().map(b => getComputedStyle(b).backgroundColor);
        const usual = colours.sort((a, b) => colours.filter(x => x === b).length - colours.filter(x => x === a).length)[0];
        const selected = seats().filter(b => getComputedStyle(b).backgroundColor !== usual).map(b => b.textContent);
        for (const name of selected) { seats().find(b => b.textContent === name)?.click(); await wait(); }
        const spare = seats().map(b => b.textContent).filter(n => parseInt(n) > 2).slice(0, count);
        for (const name of spare) { seats().find(b => b.textContent === name)?.click(); await wait(); }
        for (let i = 0; i < extras.length; i++) {
            const box = seatScreen().querySelectorAll("input[type=checkbox]")[i];
            if (box && box.checked !== extras[i]) { box.click(); await wait(); }
        }
    }

    function openMap(screen) {
        const count = Number(screen.textContent.match(/Pick (\d+) seat/)[1]);
        const key = screen.textContent.match(/Step \d of \d\.\s*(.*?)Pick/)?.[1] || "";
        if (key !== flightKey) { flightKey = key; picks = []; }
        picks = picks.slice(0, count);
        const own = chosenClass();
        const extras = [...screen.querySelectorAll("input[type=checkbox]")].map(b => ({ on: b.checked, label: b.parentElement.textContent.trim() }));

        map = document.createElement("dialog");
        map.style.cssText = "border:1px solid #f0bd6666;border-radius:20px;padding:20px;width:min(520px,calc(100% - 16px));max-height:94vh;background:#0b1838;color:#eef2fc;font:14px/1.45 'DM Sans',system-ui,sans-serif";
        const rows = CABINS.map(c => {
            const locked = c.level < own.level;
            return `<h4 style="margin:18px 0 6px;text-align:center;color:#f0bd66">${c.name.toUpperCase()}
                <small style="color:#a9b5d1">${locked ? "below your class" : c === own ? "your class" : "upgrade +" + money(c.level - own.level)}</small></h4>` +
                c.rows.map(row => `<div style="display:flex;justify-content:center;gap:5px;margin:5px 0;align-items:center">` +
                    [...c.cols].map(letter => {
                        if (letter === "|") return `<span style="width:30px;text-align:center;color:#a9b5d1">${row}</span>`;
                        const seat = row + letter, off = locked || taken(seat);
                        return `<button type="button" data-seat="${seat}" data-price="${priceOf(c, row, letter)}" ${off ? "disabled" : ""}
                            aria-label="Seat ${seat}${off ? " unavailable" : ", extra " + money(priceOf(c, row, letter))}"
                            style="width:${c.cols.length === 5 ? 50 : 38}px;height:40px;border-radius:10px 10px 4px 4px;border:1px solid #f0bd66;cursor:${off ? "not-allowed" : "pointer"};font:12px system-ui;${LEGROOM.includes(row) ? "border-width:1px 1px 4px;" : ""}">${off ? "✕" : letter}</button>`;
                    }).join("") + "</div>").join("");
        }).join("");

        map.innerHTML = `
            <h2 style="margin:0">Choose your seat${count > 1 ? "s" : ""}</h2>
            <p style="margin:4px 0;color:#a9b5d1">A and F are window seats. Thick base means extra legroom (+₹800). Window or aisle +₹300. ✕ is unavailable.</p>
            <div style="max-height:46vh;overflow:auto;border:2px solid #ffffff22;border-radius:120px 120px 20px 20px;padding:34px 6px 14px">${rows}</div>
            ${extras.map((x, i) => `<label style="display:block;margin:8px 0"><input type="checkbox" data-extra="${i}" ${x.on ? "checked" : ""}> ${x.label}</label>`).join("")}
            <p data-info role="status" style="font-weight:700;margin:10px 0"></p>
            <div style="display:flex;justify-content:space-between">
                <button type="button" data-back style="padding:11px 20px;border-radius:99px;border:1px solid #f0bd66;background:none;color:#eef2fc;cursor:pointer">Back</button>
                <button type="button" data-next style="padding:11px 24px;border-radius:99px;border:0;background:#f0bd66;color:#14100a;font-weight:700;cursor:pointer">Review and pay</button>
            </div>`;

        const q = s => map.querySelector(s);
        const paint = () => {
            map.querySelectorAll("[data-seat]").forEach(b => {
                const on = picks.some(p => p.seat === b.dataset.seat);
                b.style.background = on ? "#f0bd66" : b.disabled ? "#1b2747" : "#061027";
                b.style.color = on ? "#14100a" : b.disabled ? "#66708c" : "#eef2fc";
            });
            const sum = picks.reduce((t, p) => t + p.price, 0);
            q("[data-info]").textContent = `Selected ${picks.length}/${count}: ${picks.map(p => p.seat + " (+" + money(p.price) + ")").join(", ") || "none"} · Seat charges ${money(sum)}`;
            q("[data-next]").disabled = picks.length !== count;
            q("[data-next]").style.opacity = picks.length === count ? 1 : .4;
        };
        map.querySelectorAll("[data-seat]").forEach(b => b.onclick = () => {
            const seat = b.dataset.seat;
            if (picks.some(p => p.seat === seat)) picks = picks.filter(p => p.seat !== seat);
            else picks = [...picks, { seat, price: Number(b.dataset.price) }].slice(-count);
            paint();
        });
        const finish = () => { map.close(); map.remove(); map = null; };
        const back = () => {
            const button = buttons(screen).find(b => b.textContent.trim() === "Back");
            finish();
            button?.click();
        };
        q("[data-back]").onclick = back;
        map.oncancel = e => { e.preventDefault(); back(); };
        q("[data-next]").onclick = async () => {
            q("[data-next]").disabled = true;
            extra = picks.reduce((t, p) => t + p.price, 0);
            leaving = true;
            await apply(count, [...map.querySelectorAll("[data-extra]")].map(b => b.checked));
            buttons(seatScreen()).find(b => /Review and pay/i.test(b.textContent))?.click();
            finish();
            leaving = false;
        };
        document.body.appendChild(map);
        paint();
        map.showModal();
    }

    /* Show the chosen seats and their charges on the review and confirmation screens */
    const done = new WeakSet();
    function patch() {
        const seats = picks.map(p => p.seat).join(", "), tax = Math.round(extra * .08);
        document.querySelectorAll("dialog[open]").forEach(d => {
            const review = /Review and pay/.test(d.textContent) && /Total\s*₹/.test(d.textContent);
            const confirmed = /Booking confirmed/.test(d.textContent);
            if (!review && !confirmed) return;
            const walker = document.createTreeWalker(d, NodeFilter.SHOW_TEXT);
            for (let node; (node = walker.nextNode());) {
                if (done.has(node)) continue;
                let t = node.nodeValue;
                if (/^\s*Seats \d/.test(t)) t = "Seats " + seats;
                else if (review && /Seats and extras/.test(t)) t = "Seats and extras " + money(num(t) + extra);
                else if (review && /Taxes/.test(t)) t = t.replace(/₹[\d,]+/, money(num(t.split("₹")[1]) + tax));
                else if (review && /^\s*(Total|Pay)\s*₹/.test(t)) {
                    finalTotal = num(t) + extra + tax;
                    t = t.replace(/₹[\d,]+/, money(finalTotal));
                }
                else if (confirmed && /Paid\s*₹/.test(t)) t = t.replace(/₹[\d,]+/, money(finalTotal));
                else continue;
                node.nodeValue = t;
                done.add(node);
            }
        });
    }

    const save = API.createBooking.bind(API);
    API.createBooking = details => picks.length && details.flight
        ? save({ ...details, seat: picks.map(p => p.seat).join(", "), total: finalTotal || details.total })
        : save(details);

    new MutationObserver(() => {
        if (map || leaving) return;
        const screen = seatScreen();
        if (screen) openMap(screen); else if (picks.length) patch();
    }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["open"] });
})();

/* Real photos on the Explore page destination cards */
(() => {
    const grid = document.getElementById("dgrid");
    if (!grid) return;
    const unsplash = id => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=800&q=80`;
    const PHOTOS = { /* same photos as your home page */
        Dubai: unsplash("1512453979798-5ea266f8880c"),
        Goa: unsplash("1512343879784-a960bf40e7f2"),
        Singapore: unsplash("1525625293386-3f8f99389edd"),
        Paris: unsplash("1502602898657-3e91760cbb34")
    };
    const WIKI = { Tokyo: "Tokyo_Tower", London: "Tower_Bridge", Bali: "Tanah_Lot", Maldives: "Maafushi" };
    const found = {};

    function photo(city) {
        return found[city] ||= PHOTOS[city] ? Promise.resolve(PHOTOS[city]) :
            fetch("https://en.wikipedia.org/api/rest_v1/page/summary/" + WIKI[city])
                .then(r => r.json()).then(d => d.thumbnail?.source).catch(() => null);
    }

    function addPhotos() {
        grid.querySelectorAll(".dest").forEach(async card => {
            const city = card.dataset.city;
            const url = await photo(city);
            const drawing = card.querySelector("svg.art");
            if (!url || !drawing) return;
            const img = new Image();
            img.alt = city;
            img.style.cssText = "display:block;width:100%;height:172px;object-fit:cover";
            img.onload = () => drawing.isConnected && drawing.replaceWith(img); /* drawing stays if photo fails */
            img.src = url;
        });
    }
    new MutationObserver(addPhotos).observe(grid, { childList: true });
    addPhotos();
})();

/* Explore page: real photos on the destination cards.
   Your own photo in images/<city>.jpg is used first, for example images/tokyo.jpg */
(() => {
    const grid = document.getElementById("dgrid");
    if (!grid) return;
    const web = id => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=800&q=85`;
    const ONLINE = {
        Dubai: web("1512453979798-5ea266f8880c"),
        Singapore: web("1525625293386-3f8f99389edd"),
        Paris: web("1502602898657-3e91760cbb34"),
        Goa: web("1512343879784-a960bf40e7f2")
    };
    /* Wikimedia Commons photos */
    const COMMONS = {
        London: "Tower_Bridge_London_Dusk_Feb_2006.jpg",
        Tokyo: "Tokyo_Tower,_Minato_City.jpg",
        Bali: "Brantan_Bali_Pura-Ulun-Danu-Bratan-01.jpg",
        Maldives: "Diamonds_Thudufushi_Beach_and_Water_Villas,_May_2017_-04.jpg"
    };
    for (const [city, file] of Object.entries(COMMONS))
        ONLINE[city] = "https://commons.wikimedia.org/wiki/Special:FilePath/" + encodeURIComponent(file) + "?width=960";

    /* Photo credits (required by the photo licences) */
    const credits = document.createElement("p");
    credits.style.cssText = "font-size:12px;opacity:.7;margin-top:14px";
    credits.innerHTML = "Photo credits and licences: " + Object.entries(COMMONS).map(([city, file]) =>
        `<a href="https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file)}" target="_blank" rel="noopener" style="text-decoration:underline">${city}</a>`
    ).join(", ") + " (Wikimedia Commons)";
    grid.after(credits);

    const addPhotos = () => grid.querySelectorAll(".dest").forEach(card => {
        const art = card.querySelector("svg.art"), city = card.dataset.city;
        if (!art || card.dataset.photo) return;
        card.dataset.photo = "yes";
        const sources = [`images/${city.toLowerCase()}.jpg`, ONLINE[city]].filter(Boolean);
        const img = new Image();
        img.alt = city;
        img.style.cssText = "display:block;width:100%;height:220px;object-fit:cover";
        img.onload = () => art.replaceWith(img);
        img.onerror = () => { if (sources.length) img.src = sources.shift(); }; /* else keep the drawing */
        img.src = sources.shift();
    });

    new MutationObserver(addPhotos).observe(grid, { childList: true });
    addPhotos();
})();

/* "Skye": original 3D helper robot that replaces the bottom-right help button */
(() => {
    const start = () => {
        const T = window.THREE;
        let fab = document.getElementById("sxFab") ||
            [...document.querySelectorAll("button")].find(b => b.textContent.trim() === "💬");
        if (!fab) {
            fab = document.body.appendChild(document.createElement("button"));
            fab.onclick = () => { location.href = "sky.html#trips"; };
        }

        let renderer;
        try { renderer = new T.WebGLRenderer({ alpha: true, antialias: true }); }
        catch { return; } /* no WebGL: keep the normal button */
        renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
        renderer.setSize(130, 150);

        document.head.insertAdjacentHTML("beforeend", `<style>
            .skye{position:fixed!important;right:10px!important;bottom:10px!important;width:130px!important;height:150px!important;padding:0!important;border:0!important;border-radius:24px!important;background:none!important;box-shadow:none!important;cursor:pointer;z-index:60}
            #sxHelp{bottom:165px!important}
            #skyeSay{position:fixed;right:135px;bottom:105px;z-index:61;max-width:190px;background:#fff;color:#0c1c44;padding:9px 13px;border-radius:14px 14px 2px 14px;font:600 13px/1.4 system-ui;box-shadow:0 8px 24px #0006;pointer-events:none;opacity:0;transition:opacity .25s}
            @media(max-width:860px){.skye{bottom:88px!important}#sxHelp{bottom:243px!important}#skyeSay{bottom:183px}}
        </style>`);
        fab.classList.add("skye");
        fab.textContent = "";
        fab.setAttribute("aria-label", "Ask Skye for help");
        fab.appendChild(renderer.domElement);

        const scene = new T.Scene(), camera = new T.PerspectiveCamera(30, 130 / 150, 0.1, 100);
        camera.position.set(0, 0.25, 9);
        scene.add(new T.HemisphereLight(0xffffff, 0x334477, 0.9));
        const sun = new T.DirectionalLight(0xffffff, 0.7);
        sun.position.set(3, 4, 5);
        scene.add(sun);

        const mat = (color, glow) => new T.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.2, emissive: glow ? color : 0 });
        const white = mat(0xf4f6fb), navy = mat(0x14295a), gold = mat(0xf0bd66), screen = mat(0x07122b), eyeMat = mat(0x6fe3e0, true);
        const add = (parent, geometry, material, x = 0, y = 0, z = 0) => {
            const mesh = new T.Mesh(geometry, material);
            mesh.position.set(x, y, z);
            parent.add(mesh);
            return mesh;
        };
        const ball = r => new T.SphereGeometry(r, 32, 24);
        const tube = (a, b, h) => new T.CylinderGeometry(a, b, h, 32);

        const bot = new T.Group();
        scene.add(bot);
        add(bot, ball(0.72), white, 0, -0.75, 0).scale.set(1, 1.05, 0.9);          /* body */
        add(bot, new T.TorusGeometry(0.55, 0.09, 16, 40), gold, 0, -0.22, 0).rotation.x = Math.PI / 2;
        add(bot, ball(0.13), gold, 0, -0.7, 0.66).scale.z = 0.4;                    /* badge */
        [-1, 1].forEach(s => add(bot, ball(0.28), navy, s * 0.36, -1.52, 0.1).scale.set(1, 0.65, 1.3));
        const arms = [-1, 1].map(s => {
            const arm = new T.Group();
            arm.position.set(s * 0.72, -0.45, 0);
            add(arm, tube(0.11, 0.11, 0.55), navy, 0, -0.27, 0);
            add(arm, ball(0.18), white, 0, -0.6, 0);
            arm.rotation.z = s * 0.35;
            bot.add(arm);
            return arm;
        });

        const head = new T.Group();
        head.position.y = 0.55;
        bot.add(head);
        add(head, ball(0.95), white).scale.set(1.08, 0.92, 0.95);
        add(head, ball(0.72), screen, 0, -0.02, 0.36).scale.set(1.12, 0.8, 0.86);   /* face screen */
        const eyes = [-1, 1].map(s => add(head, ball(0.14), eyeMat, s * 0.23, 0.02, 0.98));
        const smile = add(head, new T.TorusGeometry(0.14, 0.025, 8, 24, Math.PI), eyeMat, 0, -0.2, 0.96);
        smile.rotation.z = Math.PI;
        [-1, 1].forEach(s => add(head, tube(0.24, 0.24, 0.16), gold, s * 1.03, 0, 0).rotation.z = Math.PI / 2);
        add(head, tube(0.5, 0.62, 0.24), navy, 0, 0.86, 0);                          /* pilot cap */
        add(head, tube(0.63, 0.63, 0.07), gold, 0, 0.75, 0);
        add(head, ball(0.1), gold, 0, 0.88, 0.57);

        const say = document.body.appendChild(document.createElement("div"));
        say.id = "skyeSay";
        say.setAttribute("role", "status");
        let sayTimer, jumpAt = -9, waveAt = -9;
        const clock = new T.Clock();
        const talk = text => {
            say.textContent = text;
            say.style.opacity = 1;
            clearTimeout(sayTimer);
            sayTimer = setTimeout(() => { say.style.opacity = 0; }, 2800);
        };

        const LINES = {
            home: "Welcome aboard!", book: "Where shall we fly?", explore: "Ooh, let's explore!",
            status: "Checking the skies…", trips: "Here are your journeys.", offers: "I love a good deal!"
        };
        const pageName = () => location.hash.slice(1) || (document.getElementById("searchForm") ? "home" : "book");
        const react = name => { jumpAt = clock.getElapsedTime(); talk(LINES[name] || "Got it!"); };

        document.addEventListener("click", e => {
            if (fab.contains(e.target)) { waveAt = clock.getElapsedTime(); talk("Hi, I'm Skye! How can I help?"); return; }
            const tab = e.target.closest("[data-nav], nav a, [data-trip], [data-tab], [data-mood], [data-sort], [data-f]");
            if (!tab) return;
            const name = tab.dataset.nav || (tab.getAttribute("href") || "").split("#")[1];
            react(name);
        }, true);
        addEventListener("hashchange", () => react(pageName()));

        /* follow the cursor or finger */
        let lookX = 0, lookY = 0;
        const follow = e => {
            const r = fab.getBoundingClientRect();
            lookX = Math.max(-1, Math.min(1, (e.clientX - r.left - r.width / 2) / 500));
            lookY = Math.max(-1, Math.min(1, (e.clientY - r.top - r.height / 3) / 400));
        };
        addEventListener("pointermove", follow);
        addEventListener("pointerdown", follow);

        const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
        (function frame() {
            requestAnimationFrame(frame);
            const t = clock.getElapsedTime(), jump = t - jumpAt, wave = t - waveAt;
            head.rotation.y += (lookX * 0.85 - head.rotation.y) * 0.12;
            head.rotation.x += (lookY * 0.5 - head.rotation.x) * 0.12;
            bot.rotation.y += (lookX * 0.25 - bot.rotation.y) * 0.06;
            const blink = t % 4 > 3.85 ? 0.12 : 1;
            eyes.forEach((eye, i) => {
                eye.position.x = (i ? 0.23 : -0.23) + lookX * 0.07;
                eye.position.y = 0.02 - lookY * 0.07;
                eye.scale.set(1, 1.15 * blink, 0.5);
            });
            bot.position.y = calm ? 0 : Math.sin(t * 2) * 0.05 + (jump < 0.6 ? Math.sin(jump / 0.6 * Math.PI) * 0.35 : 0);
            arms[1].rotation.z = wave < 1.6 ? 2.4 + Math.sin(wave * 12) * 0.35 : 0.35;
            renderer.render(scene, camera);
        })();

        setTimeout(() => react(pageName()), 700);
    };

    if (window.THREE) return start();
    const script = document.createElement("script");
    script.src = "https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js";
    script.onload = start; /* if it cannot load, the normal button stays */
    document.body.appendChild(script);
})();