/* SKYVERSE booking flow. Load after api.js. Demo only: no real money moves. */

/* 1. Fill these in from emailjs.com to send real emails. */
const EMAIL_CONFIG = { publicKey: "", serviceId: "", templateId: "" };

const AIRPORTS = { DEL: "Delhi", BOM: "Mumbai", BLR: "Bengaluru", MAA: "Chennai", CCU: "Kolkata", HYD: "Hyderabad" };
const FARES = { Economy: 1, "Premium Economy": 1.6, Business: 3 };
const TEST_CARDS = { "4111111111111111": true, "4000000000000002": false };

const $ = id => document.getElementById(id);
const esc = v => String(v).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const inr = n => "₹" + n.toLocaleString("en-IN");
const state = { search: null, flight: null, passengers: [], seats: [] };

function show(step) {
    document.querySelectorAll("section").forEach(s => s.hidden = s.id !== step);
    $("msg").textContent = "";
}
const fail = text => { $("msg").textContent = text; };

/* ---------- sign in ---------- */
async function auth(mode) {
    try {
        if (mode === "register") await API.register($("aName").value, $("aEmail").value, $("aPass").value);
        else await API.login($("aEmail").value, $("aPass").value);
        start();
    } catch (e) { fail(e.message); }
}
function start() {
    const user = API.getUser();
    $("who").textContent = user ? "Signed in as " + user.name : "";
    $("logout").hidden = !user;
    show(user && API.token ? "search" : "auth");
}

/* ---------- search ---------- */
function searchFlights() {
    const from = $("from").value, to = $("to").value, date = $("date").value, count = Number($("count").value);
    if (from === to) return fail("Choose two different cities.");
    if (!date || date < $("date").min) return fail("Choose a travel date from today onwards.");
    if (!Number.isInteger(count) || count < 1 || count > 6) return fail("You can book 1 to 6 passengers.");
    state.search = { from, to, date, count, cabin: $("cabin").value };
    /* Sample schedule. A real site gets this from a flight supplier's API. */
    const flights = [["SV101", "06:15", "08:30", 4200], ["SV245", "13:40", "15:55", 3650], ["SV388", "20:05", "22:20", 4900]]
        .map(([no, dep, arr, base]) => ({ no, dep, arr, price: Math.round(base * FARES[state.search.cabin]) }));
    show("results");
    $("list").innerHTML = flights.map((f, i) =>
        `<div class="row"><b>${f.no}</b> ${from} ${f.dep} → ${to} ${f.arr} <span>${inr(f.price)} per person</span>
         <button data-i="${i}">Select</button></div>`).join("");
    $("list").querySelectorAll("button").forEach(b => b.onclick = () => { state.flight = flights[b.dataset.i]; passengerForm(); });
}

/* ---------- passengers ---------- */
function passengerForm() {
    show("passengers");
    $("pax").innerHTML = Array.from({ length: state.search.count }, (_, i) =>
        `<fieldset><legend>Passenger ${i + 1}</legend>
         <input class="pName" placeholder="Full name (as on ID)" required>
         <input class="pAge" type="number" min="0" max="120" placeholder="Age" required>
         <input class="pEmail" type="email" placeholder="Email${i ? " (optional)" : ""}" ${i ? "" : "required"}></fieldset>`).join("");
}
function savePassengers(event) {
    event.preventDefault();
    const names = [...document.querySelectorAll(".pName")].map(e => e.value.trim());
    if (names.some(n => !n)) return fail("Enter every passenger's name.");
    state.passengers = names.map((name, i) => ({
        name,
        age: Number(document.querySelectorAll(".pAge")[i].value),
        email: document.querySelectorAll(".pEmail")[i].value.trim().toLowerCase()
    }));
    seatMap();
}

/* ---------- seats ---------- */
async function takenSeats() {
    /* Only sees bookings in this browser. A real system locks seats on the server. */
    const all = JSON.parse(localStorage.getItem("sky_all_bookings") || "[]");
    return all.filter(b => b.flight?.no === state.flight.no && b.date === state.search.date &&
                           b.from === state.search.from && b.to === state.search.to).flatMap(b => b.seats || []);
}
async function seatMap() {
    show("seats");
    state.seats = [];
    const taken = await takenSeats();
    const rows = { Business: [1, 3], "Premium Economy": [4, 6], Economy: [7, 16] }[state.search.cabin];
    let html = "";
    for (let r = rows[0]; r <= rows[1]; r++) {
        html += "<div>" + [..."ABCDEF"].map(c => {
            const s = r + c;
            return `<button class="seat${c === "C" ? " aisle" : ""}" data-s="${s}" ${taken.includes(s) ? "disabled" : ""}>${s}</button>`;
        }).join("") + "</div>";
    }
    $("map").innerHTML = html;
    $("map").querySelectorAll(".seat").forEach(b => b.onclick = () => {
        const s = b.dataset.s;
        if (state.seats.includes(s)) state.seats = state.seats.filter(x => x !== s);
        else if (state.seats.length < state.search.count) state.seats.push(s);
        b.classList.toggle("on", state.seats.includes(s));
    });
}
function fare() {
    const base = state.flight.price * state.search.count;
    const tax = Math.round(base * 0.05); /* sample rate, not tax advice */
    return { base, tax, total: base + tax };
}
function toPayment() {
    if (state.seats.length !== state.search.count) return fail(`Select ${state.search.count} seat(s).`);
    show("payment");
    const f = fare();
    $("summary").innerHTML = `Fare ${inr(f.base)} + taxes ${inr(f.tax)} = <b>${inr(f.total)}</b>`;
    $("payBtn").textContent = "Pay " + inr(f.total) + " (test)";
}

/* ---------- 2. payment gateway prototype ---------- */
function mockGateway({ card, expiry, cvv, amount }) {
    return new Promise((resolve, reject) => setTimeout(() => {
        const number = card.replace(/\s/g, "");
        if (!(number in TEST_CARDS)) return reject(new Error("Test mode: use only the test cards shown. Never type a real card."));
        const m = /^(0[1-9]|1[0-2])\/(\d{2})$/.exec(expiry);
        if (!m || new Date(2000 + Number(m[2]), Number(m[1]), 1) <= new Date()) return reject(new Error("Card expiry is invalid."));
        if (!/^\d{3}$/.test(cvv)) return reject(new Error("CVV must be 3 digits."));
        if (!TEST_CARDS[number]) return reject(new Error("Payment declined by bank."));
        resolve({ paymentId: "PAY_TEST_" + Date.now(), amount, last4: number.slice(-4), status: "paid" });
    }, 1200));
}
async function pay(event) {
    event.preventDefault();
    const btn = $("payBtn");
    btn.disabled = true; /* stops double payment */
    fail("Processing payment…");
    try {
        const taken = await takenSeats();
        if (state.seats.some(s => taken.includes(s))) { seatMap(); throw new Error("A seat was just taken. Choose again."); }
        const payment = await mockGateway({ card: $("card").value, expiry: $("expiry").value.trim(), cvv: $("cvv").value, amount: fare().total });
        const { from, to, date, cabin } = state.search;
        const { booking } = await API.createBooking({
            pnr: Math.random().toString(36).slice(2, 8).toUpperCase(),
            from, to, date, cabin, flight: state.flight, passengers: state.passengers, seats: state.seats, fare: fare(), payment
        });
        event.target.reset();
        showTicket(booking);
        await emailTicket(booking);
    } catch (e) { fail(e.message); }
    finally { btn.disabled = false; }
}

/* ---------- ticket ---------- */
function ticketText(b) {
    return [
        `Booking ID: ${b.bookingId}    PNR: ${b.pnr}`,
        `Flight ${b.flight.no} (${b.cabin})`,
        `From: ${AIRPORTS[b.from]} (${b.from}) at ${b.flight.dep}`,
        `To:   ${AIRPORTS[b.to]} (${b.to}) at ${b.flight.arr}`,
        `Date: ${b.date}`,
        "",
        "Passengers:",
        ...b.passengers.map((p, i) => `  ${i + 1}. ${p.name}, age ${p.age}, seat ${b.seats[i]}`),
        "",
        `Total paid: ${inr(b.fare.total)} (${b.payment.paymentId}, card ending ${b.payment.last4})`,
        "",
        "DEMO BOOKING - not a valid ticket for travel."
    ].join("\n");
}
function showTicket(b) {
    show("ticket");
    $("ticketBody").innerHTML = `<pre>${esc(ticketText(b))}</pre>`;
}

/* ---------- 3. email ---------- */
async function emailTicket(b) {
    const { publicKey, serviceId, templateId } = EMAIL_CONFIG;
    const status = $("mailStatus");
    if (!publicKey || !serviceId || !templateId) { status.textContent = "Email not sent: fill in EMAIL_CONFIG in booking.js."; return; }
    const list = [...new Set(b.passengers.map(p => p.email).filter(Boolean))];
    const failed = [];
    for (const [i, to] of list.entries()) {
        status.textContent = `Sending email ${i + 1} of ${list.length}…`;
        if (i) await new Promise(r => setTimeout(r, 1100)); /* EmailJS rate limit */
        try {
            const res = await fetch("https://api.emailjs.com/api/v1.0/email/send", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    service_id: serviceId, template_id: templateId, user_id: publicKey,
                    template_params: {
                        to_email: to,
                        passenger_name: b.passengers.find(p => p.email === to).name,
                        booking_id: b.bookingId,
                        ticket: ticketText(b)
                    }
                })
            });
            if (!res.ok) throw new Error(await res.text());
        } catch (e) { console.error(e); failed.push(to); }
    }
    status.textContent = failed.length ? "Could not email: " + failed.join(", ") : "Ticket emailed to " + list.join(", ");
    if (!failed.length) {
        const all = JSON.parse(localStorage.getItem("sky_all_bookings") || "[]");
        all.forEach(x => { if (x.bookingId === b.bookingId) x.emailSent = true; });
        localStorage.setItem("sky_all_bookings", JSON.stringify(all));
    }
}

/* ---------- setup ---------- */
for (const id of ["from", "to"])
    $(id).innerHTML = Object.entries(AIRPORTS).map(([c, n]) => `<option value="${c}">${n} (${c})</option>`).join("");
$("to").value = "BOM";
$("cabin").innerHTML = Object.keys(FARES).map(c => `<option>${c}</option>`).join("");
$("date").min = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
$("paxForm").onsubmit = savePassengers;
$("payForm").onsubmit = pay;
$("logout").onclick = () => { API.logout(); start(); };
start();