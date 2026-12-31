/* SKYVERSE suite: sign in, checkout, per-user data, help button.
   Load LAST on index.html and app.html (needs api.js). */
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const money = n => '₹' + Math.round(n).toLocaleString('en-IN');
const get = (k, f) => { try { return JSON.parse(localStorage.getItem('sky_' + k)) ?? f; } catch { return f; } };
const set = (k, v) => localStorage.setItem('sky_' + k, JSON.stringify(v));
const user = () => API.token ? API.getUser() : null;
const isHome = !!$('#searchForm');
let APP = 'sky.html';
fetch('app.html', { method: 'HEAD' }).then(r => {
  if (!r.ok) return; APP = 'app.html';
  $$('a[href^="sky.html"]').forEach(a => a.setAttribute('href', a.getAttribute('href').replace('sky', 'app')));
}).catch(() => {});

/* ---------- per-user data: each account gets its own saved items ---------- */
const PRIVATE = ['bookings', 'guest_trips', 'saved', 'memories', 'alerts', 'coupon', 'profile'];
function useOwner(owner) {
  const prev = get('owner', 'guest');
  if (prev === owner) return;
  for (const k of PRIVATE) {
    const now = localStorage.getItem('sky_' + k), next = localStorage.getItem(`sky_u_${owner}_${k}`);
    if (now === null) localStorage.removeItem(`sky_u_${prev}_${k}`); else localStorage.setItem(`sky_u_${prev}_${k}`, now);
    if (next === null) localStorage.removeItem('sky_' + k); else localStorage.setItem('sky_' + k, next);
  }
  set('owner', owner);
}
const before = get('owner', 'guest');
useOwner(user()?.email || 'guest');
if (before !== get('owner', 'guest')) return location.reload();

/* ---------- styles and dialog ---------- */
document.head.insertAdjacentHTML('beforeend', `<style>
.sx{border:1px solid #f0bd6666;border-radius:20px;padding:26px;width:min(560px,calc(100% - 24px));max-height:90vh;background:#0b1838;color:#eef2fc;font:15px/1.5 'DM Sans',sans-serif}
.sx::backdrop{background:#030a1ccc}.sx h2{margin:0 0 12px;font:600 26px 'Playfair Display',serif;color:#eef2fc}
.sx label{display:block;margin:10px 0;font-size:13px}
.sx input,.sx select{width:100%;box-sizing:border-box;margin-top:4px;padding:11px;border-radius:10px;border:1px solid #f0bd6655;background:#061027;color:#eef2fc;font:inherit}
.sx input[type=checkbox],.sx input[type=radio]{width:auto;margin-right:8px}
.sx button,#sxHelp button{font:inherit;cursor:pointer;border:1px solid #f0bd6666;background:none;color:#eef2fc;border-radius:99px;padding:10px 16px}
.sx button.go{background:#f0bd66;color:#14100a;font-weight:700}.sx button:disabled{opacity:.3}
.sx .row{display:flex;gap:10px;justify-content:space-between;flex-wrap:wrap;margin-top:14px}
.sx .steps{display:flex;gap:6px;font-size:12px;margin-bottom:16px;color:#a9b5d1}.sx .steps span{flex:1;border-top:3px solid #ffffff22;padding-top:6px}.sx .steps .on{border-color:#f0bd66;color:#f0bd66}
.sx .seats{display:grid;grid-template-columns:repeat(3,1fr) 16px repeat(3,1fr);gap:6px}.sx .seats button{padding:8px 0;border-radius:8px}
.sx .err{color:#ff8a8a;min-height:20px;margin:8px 0 0}
#sxFab{position:fixed;right:18px;bottom:22px;z-index:60;width:56px;height:56px;border-radius:50%;border:0;background:#f0bd66;color:#14100a;font-size:24px;box-shadow:0 8px 24px #0008;cursor:pointer}
#sxHelp{position:fixed;right:18px;bottom:88px;z-index:60;display:grid;gap:8px;background:#0b1838;border:1px solid #f0bd6666;border-radius:18px;padding:12px}#sxHelp[hidden]{display:none}
@media(max-width:860px){#sxFab{bottom:92px}#sxHelp{bottom:158px}}
</style>`);
const dlg = document.body.appendChild(document.createElement('dialog'));
dlg.className = 'sx';
function show(html) {
  dlg.innerHTML = `<div style="text-align:right"><button type="button" data-x aria-label="Close">✕</button></div>${html}`;
  $('[data-x]', dlg).onclick = () => dlg.close();
  if (!dlg.open) dlg.showModal();
}

/* ---------- sign in / create account ---------- */
function auth(then, mode = 'in') {
  const u = user();
  if (u) {
    show(`<h2>${esc(u.name)}</h2><p>${esc(u.email)}<br>Home city: ${esc(get('home_' + u.email, 'Delhi'))}</p>
      <div class="row"><button type="button" class="go" id="sxTrips">My Trips</button><button type="button" id="sxOut">Sign out</button></div>`);
    $('#sxTrips').onclick = () => { dlg.close(); location.href = APP + '#trips'; };
    $('#sxOut').onclick = () => { API.logout(); useOwner('guest'); location.reload(); };
    return;
  }
  const up = mode === 'up';
  show(`<h2>${up ? 'Create your account' : 'Sign in to SKYVERSE'}</h2><form>
    ${up ? '<label>Full name<input name="name" autocomplete="name" required minlength="2"></label><label>Home city<select name="home"><option>Delhi</option><option>Mumbai</option><option>Bengaluru</option></select></label>' : ''}
    <label>Email<input name="email" type="email" autocomplete="email" required></label>
    <label>Password<input name="pw" type="password" minlength="8" required autocomplete="${up ? 'new' : 'current'}-password" placeholder="At least 8 characters"></label>
    ${up ? '<label>Confirm password<input name="pw2" type="password" required autocomplete="new-password"></label>' : ''}
    <label><input type="checkbox" id="sxEye">Show password</label><p class="err" role="alert"></p>
    <div class="row"><button type="button" id="sxSwap">${up ? 'I have an account' : 'Create account'}</button><button class="go">${up ? 'Create account' : 'Sign in'}</button></div></form>`);
  const form = $('form', dlg);
  $('#sxEye').onchange = e => $$('[name^=pw]', form).forEach(i => i.type = e.target.checked ? 'text' : 'password');
  $('#sxSwap').onclick = () => auth(then, up ? 'in' : 'up');
  form.onsubmit = async e => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(form)), btn = $('.go', form);
    if (up && d.pw !== d.pw2) return $('.err', form).textContent = 'Passwords do not match.';
    btn.disabled = true;
    try {
      const guest = user() ? [] : get('guest_trips', []);
      const res = up ? await API.register(d.name, d.email, d.pw) : await API.login(d.email, d.pw);
      if (up) set('home_' + res.user.email, d.home);
      for (const t of guest) await API.createBooking(t).catch(() => {});
      set('guest_trips', []);
      useOwner(res.user.email);
      if (then) sessionStorage.setItem('sx_resume', JSON.stringify(then));
      location.reload();
    } catch (err) { $('.err', form).textContent = err.message; btn.disabled = false; }
  };
}

/* ---------- checkout: travellers, seat, extras, payment ---------- */
const EXTRAS = [['Extra 10 kg baggage', 1200], ['Meal', 450], ['Priority boarding', 650], ['Lounge access', 900]];
const CODES = { SKYFIRST: b => Math.min(b * .08, 1500), DESERT500: (b, f) => f.toCode === 'DXB' ? 500 : 0,
  TWOGO: (b, f) => f.pax > 1 ? 1000 : 0, SUNRISE: (b, f) => f.depart < '08:00' ? Math.min(b * .05, 800) : 0 };
function checkout(flight, unit) {
  if (!user()) return auth({ flight, unit });
  const s = { step: 0, names: [], phone: '', seats: [], extras: [], code: get('coupon', '') || '' };
  const n = flight.pax, u = user();
  const bill = () => {
    const base = unit * n, ex = s.extras.reduce((t, i) => t + EXTRAS[i][1] * n, 0) + s.seats.reduce((t, x) => t + (parseInt(x) <= 2 ? 800 : 0), 0);
    const tax = (base + ex) * .05, off = Math.round(CODES[s.code]?.(base, flight) || 0);
    return { base, ex, tax, off, total: Math.round(base + ex + tax - off) };
  };
  const draw = () => {
    const b = bill();
    const body = [
      () => Array.from({ length: n }, (_, i) => `<label>Traveller ${i + 1}, name as on ID<input name="n${i}" required minlength="2" value="${esc(s.names[i] ?? (i ? '' : u.name))}"></label>`).join('') +
        `<label>Mobile number<input name="phone" type="tel" required pattern="[0-9+ ]{10,15}" value="${esc(s.phone)}"></label>`,
      () => `<p>Pick ${n} seat${n > 1 ? 's' : ''}. Rows 1 and 2 add ₹800.</p><div class="seats">${Array.from({ length: 36 }, (_, i) => {
        const name = (Math.floor(i / 6) + 1) + 'ABCDEF'[i % 6];
        return (i % 6 === 3 ? '<i></i>' : '') + `<button type="button" data-seat="${name}" class="${s.seats.includes(name) ? 'go' : ''}" ${[3, 7, 12, 18, 24, 29].includes(i) ? 'disabled' : ''}>${name}</button>`;
      }).join('')}</div>`,
      () => EXTRAS.map((x, i) => `<label><input type="checkbox" data-ex="${i}" ${s.extras.includes(i) ? 'checked' : ''}>${x[0]}, ${money(x[1])} per traveller</label>`).join(''),
      () => `<p>Fare ${money(b.base)}<br>Seats and extras ${money(b.ex)}<br>Taxes (est.) ${money(b.tax)}<br>Discount −${money(b.off)}<br><b>Total ${money(b.total)}</b></p>
        <label>Coupon code<input name="code" value="${esc(s.code)}" placeholder="SKYFIRST"></label><button type="button" id="sxApply">Apply code</button>
        <label><input type="radio" name="pay" checked>Test card ending 4242</label><label><input type="radio" name="pay">Test UPI (demo@upi)</label>
        <label><input type="checkbox" required>I understand this is a demo: no money is taken and no ticket is issued.</label>`
    ][s.step]();
    show(`<div class="steps">${['Travellers', 'Seats', 'Extras', 'Payment'].map((t, i) => `<span class="${i <= s.step ? 'on' : ''}">${t}</span>`).join('')}</div>
      <h2>${esc(flight.from)} to ${esc(flight.to)}</h2><p>${esc(flight.id)}, ${esc(flight.dateISO)}, ${esc(flight.depart)} to ${esc(flight.arrive)}, ${esc(flight.cls)}</p>
      <form>${body}<p class="err" role="alert"></p><div class="row">${s.step ? '<button type="button" id="sxBack">Back</button>' : '<span></span>'}<button class="go">${s.step === 3 ? 'Pay ' + money(b.total) : 'Continue'}</button></div></form>`);
    const form = $('form', dlg);
    const keep = () => {
      if (s.step === 0) { s.names = Array.from({ length: n }, (_, i) => form['n' + i].value.trim()); s.phone = form.phone.value; }
    };
    $$('[data-seat]', dlg).forEach(el => el.onclick = () => {
      const x = el.dataset.seat;
      s.seats = s.seats.includes(x) ? s.seats.filter(y => y !== x) : [...s.seats, x].slice(-n);
      draw();
    });
    $$('[data-ex]', dlg).forEach(el => el.onchange = () => s.extras = $$('[data-ex]:checked', dlg).map(c => +c.dataset.ex));
    if ($('#sxBack')) $('#sxBack').onclick = () => { keep(); s.step--; draw(); };
    if ($('#sxApply')) $('#sxApply').onclick = () => { s.code = form.code.value.trim().toUpperCase(); draw(); if (!bill().off) $('.err', dlg).textContent = 'That code does not apply to this booking.'; };
    form.onsubmit = async e => {
      e.preventDefault(); keep();
      if (s.step === 1 && s.seats.length < n) return $('.err', dlg).textContent = `Select ${n - s.seats.length} more to continue.`;
      if (s.step < 3) { s.step++; return draw(); }
      const btn = $('.go', form); btn.disabled = true; btn.textContent = 'Processing…';
      try {
        const { booking } = await API.createBooking({ passengerName: s.names[0], passengerEmail: u.email, seat: s.seats.join(', '), total: bill().total,
          flight: { ...flight, travellers: s.names, phone: s.phone, extras: s.extras.map(i => EXTRAS[i][0]) } });
        show(`<h2>Booking confirmed</h2><p>Reference <b>${esc(booking.bookingId)}</b><br>${esc(s.names.join(', '))}<br>Seats ${esc(booking.seat)}<br>Total ${money(booking.total)}</p>
          <button type="button" class="go" id="sxTrips">View My Trips</button>`);
        $('#sxTrips').onclick = () => { dlg.close(); location.href = APP + '#trips'; if (!isHome) location.reload(); };
        if (isHome) loadBackendBookings();
      } catch (err) {
        if (!API.token) return auth({ flight, unit });
        $('.err', dlg).textContent = err.message; btn.disabled = false; btn.textContent = 'Try again';
      }
    };
  };
  draw();
}

/* ---------- connect both pages ---------- */
const code = c => ({ Delhi: 'DEL', Mumbai: 'BOM', Bengaluru: 'BLR', Goa: 'GOI', Dubai: 'DXB', Singapore: 'SIN', London: 'LHR', Paris: 'CDG', Tokyo: 'HND' })[c];
if (isHome) {
  window.seatModal = () => {
    const f = selectedFlight, cls = $('#travelClass').value;
    const rate = { Economy: 1, 'Premium Economy': 1.45, Business: 2.6, First: 4 }[cls];
    checkout({ id: f.id, carrier: f.airline, from: f.from, to: f.to, fromCode: code(f.from), toCode: code(f.to), dateISO: $('#departDate').value,
      depart: f.depart, arrive: f.arrive, dur: f.mins, stops: f.stops, cls, pax: +$('#passengers').value }, Math.round(f.price * rate));
  };
  $('#loginBtn').onclick = $('#profileBtn').onclick = () => auth();
} else {
  document.addEventListener('click', e => {
    if (e.target.closest('#me,#bsign')) { e.stopPropagation(); return auth(); }
    const btn = e.target.closest('#results [data-sel]');
    if (!btn) return;
    e.stopPropagation();
    const card = btn.closest('.flight'), tm = $$('.tm', card), pl = $$('.f-route small', card).map(x => x.textContent.split(' · '));
    const [id] = $('.f-car small', card).textContent.split(' · '), line = $$('.f-line span', card).map(x => x.textContent);
    const info = $('#results .sech p').textContent.split(' · '), [h, m] = line[0].match(/\d+/g);
    checkout({ id, carrier: $('.f-car b', card).textContent, from: pl[0][1], to: pl[1][1], fromCode: pl[0][0], toCode: pl[1][0],
      dateISO: $('#results [data-fare][aria-pressed=true]').dataset.fare, depart: tm[0].textContent, arrive: tm[1].textContent.slice(0, 5),
      dur: h * 60 + +m, stops: line[1] === 'Non-stop' ? 0 : 1, pax: parseInt(info[1]), cls: info[2],
      round: $('[data-trip=round]').getAttribute('aria-pressed') === 'true', retISO: $('#ret').value, retDepart: $('.dg', card).textContent.match(/(\d\d:\d\d) →/)?.[1] || '' },
      +$('.f-price b', card).textContent.replace(/\D/g, ''));
  }, true);
}

/* ---------- make the site the signed-in user's ---------- */
const me = user();
if (me) {
  const first = me.name.split(' ')[0], home = get('home_' + me.email, 'Delhi');
  set('profile', me.name);
  if (isHome) {
    $('#trips h2').textContent = `Welcome back, ${first}.`;
    $('#profileBtn').textContent = first[0].toUpperCase();
    $('#from').value = home;
    $('#chatMessages .ai').textContent = `Hello, ${first}. Where to next from ${home}?`;
  } else {
    $('[data-view=book] h1').textContent = `${first}, where to next?`;
    $('#from').value = code(home);
  }
  API.myBookings().then(({ bookings }) => {
    const points = $('#pointsCount');
    if (points) points.textContent = Math.floor(bookings.reduce((t, b) => t + b.total, 0) / 100).toLocaleString('en-IN');
  }).catch(() => { if (!API.token) location.reload(); });
} else if (isHome) {
  set('bookings', []); renderBookings();
}

/* ---------- bottom-right help button ---------- */
document.body.insertAdjacentHTML('beforeend', `<div id="sxHelp" hidden>
  ${[['book', 'Book a flight'], ['trips', 'My Trips'], ['status', 'Flight status'], ['offers', 'Offers']].map(([v, l]) => `<button data-go="${v}">${l}</button>`).join('')}
  <button data-go="top">Back to top</button></div><button id="sxFab" aria-label="Help and shortcuts" aria-expanded="false">💬</button>`);
const help = $('#sxHelp'), fab = $('#sxFab');
const toggle = open => { help.hidden = !open; fab.setAttribute('aria-expanded', open); };
fab.onclick = () => toggle(help.hidden);
help.onclick = e => {
  const v = e.target.dataset.go; if (!v) return;
  toggle(false);
  if (v === 'top') window.scrollTo({ top: 0, behavior: 'smooth' });
  else location.href = APP + '#' + v;
};

/* continue a booking that was waiting for sign-in */
const resume = JSON.parse(sessionStorage.getItem('sx_resume') || 'null');
sessionStorage.removeItem('sx_resume');
if (resume && me) checkout(resume.flight, resume.unit);
})();