/* SKYVERSE Plus: checkout, sign-in, per-user trips, help button.
   Load AFTER api.js and after each page's own script. */
(() => {
'use strict';
const q = (s, r = document) => r.querySelector(s);
const qa = (s, r = document) => [...r.querySelectorAll(s)];
const h = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const read = (k, f) => { try { return JSON.parse(localStorage.getItem('sky_' + k)) ?? f; } catch { return f; } };
const write = (k, v) => localStorage.setItem('sky_' + k, JSON.stringify(v));
const money = n => '₹' + Math.round(n).toLocaleString('en-IN');
const isApp = !!q('[data-view="book"]');
const signedIn = () => !!API.token;
const me = () => API.getUser() || {};

/* ---------- 1. Each user gets their own data ---------- */
const PERSONAL = ['saved','memories','profile','coupon','alerts','bookings','guest_trips','lastfrom'];
const owner = localStorage.getItem('sky_owner') || '';
const now = signedIn() ? me().email || '' : '';
if (owner !== now) {
  if (owner) PERSONAL.forEach(k => {
    const v = localStorage.getItem('sky_' + k), box = `sky_u_${owner}_${k}`;
    v === null ? localStorage.removeItem(box) : localStorage.setItem(box, v);
    localStorage.removeItem('sky_' + k);
  });
  if (now) {
    PERSONAL.forEach(k => { const v = localStorage.getItem(`sky_u_${now}_${k}`); if (v !== null) localStorage.setItem('sky_' + k, v); });
    write('profile', me().name);
  }
  localStorage.setItem('sky_owner', now);
  location.reload();
  return;
}

/* ---------- styles + dialog ---------- */
document.head.insertAdjacentHTML('beforeend', `<style>
.sp{width:min(560px,calc(100% - 24px));max-height:90vh;padding:26px;border-radius:22px;border:1px solid #f0bd6666;background:#0b1838;color:#eef2fc;font:15px/1.5 'DM Sans',system-ui,sans-serif}
.sp::backdrop{background:#030a1ccc}
.sp h2{margin:0 0 14px;font-size:26px}
.sp label{display:block;margin:10px 0;font-size:13px;color:#a9b5d1}
.sp input:not([type=checkbox]){display:block;width:100%;box-sizing:border-box;margin-top:4px;padding:12px;border-radius:12px;border:1px solid #f0bd6644;background:#061027;color:#fff;font:inherit}
.sp button,.sp-btn{font:inherit;cursor:pointer;border:1px solid #f0bd66;border-radius:999px;padding:11px 18px;background:transparent;color:#f0bd66}
.sp button.go{background:#f0bd66;color:#14100a;font-weight:700}
.sp .row{display:flex;gap:10px;flex-wrap:wrap;justify-content:space-between;margin-top:16px}
.sp .seats{display:grid;grid-template-columns:repeat(6,1fr);gap:6px;margin:12px 0}
.sp .seats button{padding:8px 0;border-radius:8px}
.sp .seats button[aria-pressed=true]{background:#f0bd66;color:#14100a}
.sp .seats button:disabled{opacity:.25;cursor:not-allowed}
.sp .err{color:#ff9c9c;min-height:20px;margin:8px 0 0}
.sp-fab{position:fixed;right:18px;bottom:20px;z-index:60;width:56px;height:56px;border-radius:50%;border:0;background:#f0bd66;color:#14100a;font-size:24px;cursor:pointer;box-shadow:0 8px 24px #0006}
.sp-chat{position:fixed;right:18px;bottom:86px;z-index:60;width:min(320px,calc(100% - 36px));padding:14px;border-radius:18px;background:#0b1838;color:#eef2fc;border:1px solid #f0bd6666;font:14px/1.5 'DM Sans',system-ui,sans-serif}
.sp-chat[hidden]{display:none}
.sp-chat .log{max-height:220px;overflow:auto}
.sp-chat p{margin:6px 0}.sp-chat .u{text-align:right;color:#f0bd66}
.sp-chat input{width:100%;box-sizing:border-box;padding:10px;border-radius:10px;border:1px solid #f0bd6644;background:#061027;color:#fff}
.sp-chat .sp-btn{padding:5px 10px;margin:6px 4px 6px 0;font-size:13px}
.sp-hello{max-width:1140px;margin:14px auto;padding:14px 20px;border:1px solid #f0bd6666;border-radius:16px}
@media(max-width:860px){.sp-fab{bottom:100px}.sp-chat{bottom:166px}}
</style>`);
const dlg = document.body.appendChild(document.createElement('dialog'));
dlg.className = 'sp';
const show = html => { dlg.innerHTML = html; if (!dlg.open) dlg.showModal(); };
dlg.addEventListener('click', e => { if (e.target.closest('[data-x]')) { sessionStorage.removeItem('sky_pending'); dlg.close(); } });

/* ---------- 2. Sign in / create account ---------- */
function auth(mode = 'in', note = '') {
  if (signedIn()) {
    show(`<h2>${h(me().name)}</h2><p>${h(me().email)}</p><div class="row"><button data-x>Close</button><button id="spTrips">My trips</button><button class="go" id="spOut">Sign out</button></div>`);
    q('#spTrips').onclick = () => { dlg.close(); location.hash = 'trips'; };
    q('#spOut').onclick = () => { API.logout(); location.reload(); };
    return;
  }
  const up = mode === 'up';
  show(`<h2>${up ? 'Create your account' : 'Sign in'}</h2><p>${h(note)}</p><form id="spAuth">
    ${up ? '<label>Full name<input name="n" required autocomplete="name"></label>' : ''}
    <label>Email<input name="e" type="email" required autocomplete="email"></label>
    <label>Password<input name="p" type="password" required minlength="8" autocomplete="${up ? 'new' : 'current'}-password"></label>
    <p class="err"></p><div class="row"><button type="button" data-x>Cancel</button><button type="button" id="spSwap">${up ? 'I have an account' : 'Create account'}</button><button class="go">${up ? 'Create account' : 'Sign in'}</button></div></form>`);
  q('#spSwap').onclick = () => auth(up ? 'in' : 'up', note);
  q('#spAuth').onsubmit = async e => {
    e.preventDefault();
    const f = e.target.elements;
    try {
      up ? await API.register(f.n.value, f.e.value, f.p.value) : await API.login(f.e.value, f.p.value);
      location.reload();
    } catch (err) { q('.err', dlg).textContent = err.message; }
  };
}

/* ---------- 3. Read the chosen flight from either page ---------- */
const CODES = { Delhi:'DEL', Mumbai:'BOM', Bengaluru:'BLR', Goa:'GOI', Dubai:'DXB', Singapore:'SIN', London:'LHR', Paris:'CDG', Tokyo:'HND', Bali:'DPS', Maldives:'MLE' };
function fromIndex(btn) {
  const f = flights.find(x => x.id === btn.dataset.flight);
  const from = q('#from').value, to = q('#to').value;
  return { id:f.id, carrier:f.airline, from, to, fromCode:CODES[from], toCode:CODES[to], dateISO:q('#departDate').value,
    depart:f.depart, arrive:f.arrive, dur:f.mins, stops:f.stops, price:Math.round(f.price * getDestinationMultiplier(to)),
    pax:+q('#passengers').value, cls:q('#travelClass').value, round:tripType === 'round', retISO:tripType === 'round' ? q('#returnDate').value : null, retDepart:'' };
}
function fromApp(btn) {
  const c = btn.closest('.flight'), ends = qa('.f-route small', c).map(x => x.textContent.split(' · '));
  const times = qa('.f-route .tm', c), line = qa('.f-line span', c), d = line[0].textContent.match(/(\d+)h (\d+)m/);
  const round = q('[data-trip="round"]').getAttribute('aria-pressed') === 'true';
  return { id:q('.f-car small', c).textContent.split(' · ')[0], carrier:q('.f-car b', c).textContent,
    from:ends[0][1], to:ends[1][1], fromCode:ends[0][0], toCode:ends[1][0], dateISO:q('#dep').value,
    depart:times[0].firstChild.textContent, arrive:times[1].firstChild.textContent, dayShift:+(q('sup', times[1])?.textContent || 0),
    dur:+d[1] * 60 + +d[2], stops:/Non/.test(line[1].textContent) ? 0 : 1, price:+q('.f-price b', c).textContent.replace(/\D/g, ''),
    pax:+q('#pax').value, cls:q('#cls').value, round, retISO:round ? q('#ret').value : null, retDepart:'' };
}

/* ---------- 4. Checkout: travellers > seats > payment > ticket ---------- */
const COUPONS = {
  SKYFIRST:(f, base) => Math.min(base * .08, 1500), DESERT500:f => f.toCode === 'DXB' ? 500 : 0,
  TWOGO:f => f.pax > 1 ? 1000 : 0, SUNRISE:(f, base) => f.depart < '08:00' ? Math.min(base * .05, 800) : 0
};
let B;
function start(flight) {
  if (!signedIn()) {
    sessionStorage.setItem('sky_pending', JSON.stringify(flight));
    return auth('in', 'Sign in to continue your booking. Your flight is held on this screen.');
  }
  B = { f:flight, names:[me().name], email:me().email, phone:'', seats:[], bag:false, meal:false, code:read('coupon', '') || '' };
  travellers();
}
const head = (n, title) => `<small>Step ${n} of 3. ${h(B.f.from)} to ${h(B.f.to)}, ${h(B.f.id)}</small><h2>${title}</h2>`;
function total() {
  const base = B.f.price * B.f.pax;
  const extra = (B.bag * 1200 + B.meal * 450) * B.f.pax + B.seats.filter(s => parseInt(s) < 3).length * 800;
  const off = Math.round(COUPONS[B.code]?.(B.f, base) || 0);
  const tax = Math.round((base + extra) * .08);
  return { base, extra, tax, off, sum:base + extra + tax - off };
}
function travellers() {
  const names = Array.from({ length:B.f.pax }, (_, i) => `<label>Traveller ${i + 1}, full name as on ID<input name="n" required minlength="2" value="${h(B.names[i])}"></label>`).join('');
  show(`${head(1, 'Who is flying?')}<form id="s1">${names}
    <label>Email for the ticket<input name="email" type="email" required value="${h(B.email)}"></label>
    <label>Phone<input name="phone" type="tel" required pattern="[+0-9 ]{10,15}" value="${h(B.phone)}"></label>
    <div class="row"><button type="button" data-x>Cancel</button><button class="go">Choose seats</button></div></form>`);
  q('#s1').onsubmit = e => {
    e.preventDefault();
    B.names = qa('[name=n]', dlg).map(i => i.value.trim());
    B.email = e.target.elements.email.value; B.phone = e.target.elements.phone.value;
    seats();
  };
}
function seats() {
  const grid = Array.from({ length:36 }, (_, i) => {
    const s = (Math.floor(i / 6) + 1) + 'ABCDEF'[i % 6];
    return `<button type="button" data-s="${s}" aria-pressed="${B.seats.includes(s)}" ${[3,7,12,18,24,29].includes(i) ? 'disabled' : ''}>${s}</button>`;
  }).join('');
  show(`${head(2, `Pick ${B.f.pax} seat(s)`)}<p>Rows 1 and 2 have extra legroom, ₹800 each.</p><div class="seats">${grid}</div>
    <label><input type="checkbox" id="bag" ${B.bag ? 'checked' : ''}> Extra 10 kg bag, ₹1,200 per traveller</label>
    <label><input type="checkbox" id="meal" ${B.meal ? 'checked' : ''}> Meal, ₹450 per traveller</label>
    <p class="err"></p><div class="row"><button id="back">Back</button><button class="go" id="next">Review and pay</button></div>`);
  qa('[data-s]', dlg).forEach(b => b.onclick = () => {
    const s = b.dataset.s;
    B.seats = B.seats.includes(s) ? B.seats.filter(x => x !== s) : [...B.seats, s].slice(-B.f.pax);
    qa('[data-s]', dlg).forEach(x => x.setAttribute('aria-pressed', B.seats.includes(x.dataset.s)));
  });
  q('#bag').onchange = e => B.bag = e.target.checked;
  q('#meal').onchange = e => B.meal = e.target.checked;
  q('#back').onclick = travellers;
  q('#next').onclick = () => B.seats.length === B.f.pax ? pay() : q('.err', dlg).textContent = `Select ${B.f.pax} seat(s) to continue.`;
}
function pay() {
  const t = total();
  show(`${head(3, 'Review and pay')}
    <p>${h(B.f.dateISO)}, ${h(B.f.depart)} to ${h(B.f.arrive)}<br>${h(B.names.join(', '))}<br>Seats ${h(B.seats.join(', '))}</p>
    <p>Fare ${money(t.base)}<br>Seats and extras ${money(t.extra)}<br>Taxes (estimated 8%) ${money(t.tax)}<br>Discount ${money(t.off)}<br><b>Total ${money(t.sum)}</b></p>
    <label>Coupon<input id="code" value="${h(B.code)}"></label><button id="apply">Apply coupon</button>
    <form id="s3"><p>Demo payment. Do not enter a real card. Test number: 4242 4242 4242 4242.</p>
    <label>Card number<input name="card" required inputmode="numeric" autocomplete="off" value="4242 4242 4242 4242"></label>
    <p class="err"></p><div class="row"><button type="button" id="back">Back</button><button class="go" id="buy">Pay ${money(t.sum)}</button></div></form>`);
  q('#apply').onclick = () => { B.code = q('#code').value.trim().toUpperCase(); pay(); };
  q('#back').onclick = seats;
  q('#s3').onsubmit = async e => {
    e.preventDefault();
    if (e.target.elements.card.value.replace(/\s/g, '') !== '4242424242424242') return q('.err', dlg).textContent = 'Use the test card 4242 4242 4242 4242.';
    const btn = q('#buy'); btn.disabled = true; btn.textContent = 'Processing';
    try {
      const { booking } = await API.createBooking({ passengerName:B.names[0], passengerEmail:B.email, seat:B.seats.join(', '), total:t.sum,
        flight:{ ...B.f, passengers:B.names, phone:B.phone, coupon:t.off ? B.code : null } });
      write('lastfrom', B.f.from);
      show(`<h2>Booking confirmed</h2><p>Reference <b>${h(booking.bookingId)}</b><br>${h(B.f.from)} to ${h(B.f.to)}, ${h(B.f.dateISO)}<br>Seats ${h(booking.seat)}<br>Paid ${money(booking.total)} (demo)</p><div class="row"><button class="go" id="done">View my trips</button></div>`);
      q('#done').onclick = () => { location.hash = 'trips'; location.reload(); };
    } catch (err) {
      if (!signedIn()) return auth('in', 'Your session expired. Sign in and select the flight again.');
      q('.err', dlg).textContent = err.message; btn.disabled = false; btn.textContent = 'Try again';
    }
  };
}

/* Take over Select and Sign-in buttons on both pages */
document.addEventListener('click', e => {
  const pick = e.target.closest(isApp ? '#results [data-sel]' : '#flightList [data-flight]');
  const login = e.target.closest('#loginBtn,#profileBtn,#me,#bsign');
  if (!pick && !login) return;
  e.preventDefault(); e.stopPropagation();
  login ? auth() : start(isApp ? fromApp(pick) : fromIndex(pick));
}, true);

/* ---------- 5. Personalise for the signed-in user ---------- */
let trips = [];
async function personalise() {
  if (!signedIn()) return;
  try {
    const guest = read('guest_trips', []);
    if (guest.length) { for (const g of guest) await API.createBooking(g); write('guest_trips', []); return location.reload(); }
    trips = (await API.myBookings()).bookings;
  } catch { return; }
  const today = new Date().toLocaleDateString('en-CA');
  const next = trips.filter(b => b.flight.dateISO >= today).sort((a, b) => a.flight.dateISO.localeCompare(b.flight.dateISO))[0];
  const first = h((me().name || '').split(' ')[0]);
  (q('#trips.section') || q('main')).insertAdjacentHTML('afterbegin', `<div class="sp-hello">Welcome back, <b>${first}</b>. ${next ? `Next trip: ${h(next.flight.from)} to ${h(next.flight.to)} on ${h(next.flight.dateISO)}, seats ${h(next.seat)}.` : 'No upcoming trips yet.'}</div>`);
  const title = q('#trips .section-heading h2');
  if (title) title.innerHTML = `Welcome aboard, ${first}.`;
  const from = read('lastfrom', ''), sel = q('#from');
  const opt = from && [...sel.options].find(o => o.text.includes(from));
  if (opt) sel.value = opt.value;
}
personalise();
const pending = sessionStorage.getItem('sky_pending');
if (pending && signedIn()) { sessionStorage.removeItem('sky_pending'); start(JSON.parse(pending)); }

/* ---------- 6. Corner help button ---------- */
document.body.insertAdjacentHTML('beforeend', `<div class="sp-chat" hidden><b>SKYVERSE help</b><div class="log" aria-live="polite"><p>Hi! Ask about your trips, baggage, offers or flight status.</p></div>
  ${['My next trip','Baggage','Offers','Flight status'].map(t => `<button class="sp-btn" data-ask="${t}">${t}</button>`).join('')}<form><input aria-label="Your question" placeholder="Type a question"></form></div>
  <button class="sp-fab" aria-label="Open help chat">💬</button>`);
const chat = q('.sp-chat');
q('.sp-fab').onclick = () => chat.hidden = !chat.hidden;
function answer(t) {
  if (/trip|booking/i.test(t)) {
    if (!signedIn()) return 'Sign in to see your trips.';
    return trips.length ? trips.slice(0, 3).map(b => `${b.bookingId}: ${b.flight.from} to ${b.flight.to}, ${b.flight.dateISO || 'date not saved'}`).join('; ') : 'You have no bookings yet.';
  }
  if (/bag/i.test(t)) return 'You can add an extra 10 kg bag in step 2 of booking for ₹1,200 per traveller.';
  if (/offer|coupon/i.test(t)) return 'Codes: SKYFIRST, DESERT500, TWOGO, SUNRISE. Apply one in step 3.';
  if (/status|track/i.test(t)) { location.hash = isApp ? 'status' : 'tracking'; return 'Opened flight status. The data there is simulated.'; }
  if (/cancel|refund/i.test(t)) return 'Cancellation is not available in this prototype yet.';
  return 'I can help with trips, baggage, offers and flight status.';
}
function ask(t) {
  if (!t.trim()) return;
  const log = q('.log', chat);
  [['u', t], ['', answer(t)]].forEach(([c, text]) => { const p = document.createElement('p'); p.className = c; p.textContent = text; log.appendChild(p); });
  log.scrollTop = log.scrollHeight;
}
chat.onclick = e => { if (e.target.dataset.ask) ask(e.target.dataset.ask); };
q('form', chat).onsubmit = e => { e.preventDefault(); const i = q('input', chat); ask(i.value); i.value = ''; };
})();