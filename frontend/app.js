window.escapeHtml = window.escapeHtml || (value =>
    String(value ?? '').replace(/[&<>"']/g, c =>
        ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])));
const $ = selector => document.querySelector(selector) || document.createElement('div');
const $$ = selector => [...document.querySelectorAll(selector)];

const money = value =>
    '₹' + Math.round(value).toLocaleString('en-IN');

const store = {
    get(key, fallback) {
        try {
            return JSON.parse(localStorage.getItem('sky_' + key)) ?? fallback;
        } catch {
            return fallback;
        }
    },
    set(key, value) {
        localStorage.setItem('sky_' + key, JSON.stringify(value));
    }
};

/* ===== SKYVERSE NAVIGATION BAR (same bar as sky.html) =====
   Replaces the old header with the new one. The IDs themeToggle, loginBtn,
   profileBtn, menuBtn and mainNav are kept, so the rest of this file works unchanged. */
window.SkyNav = window.SkyNav || {};   /* stops the old sky-nav.js from adding a second bar */

(() => {
    if (document.querySelector('.sk-top')) return;

    const APP = 'sky.html';   /* your app page */
    const icon = path => `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
    const ICONS = {
        home:    '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
        book:    '<path d="M22 2 11 13M22 2l-7 20-4-9-9-4z"/>',
        explore: '<circle cx="12" cy="12" r="10"/><path d="m16.24 7.76-2.12 6.36-6.36 2.12 2.12-6.36z"/>',
        status:  '<circle cx="12" cy="12" r="2"/><path d="M16.24 7.76a6 6 0 0 1 0 8.49m-8.48-.01a6 6 0 0 1 0-8.49m11.31-2.82a10 10 0 0 1 0 14.14m-14.14 0a10 10 0 0 1 0-14.14"/>',
        trips:   '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
        offers:  '<path d="M20.59 13.41 13.42 20.58a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><circle cx="7" cy="7" r="1"/>'
    };
    const LINKS = [
        ['home', 'Home', 'Home'],
        ['book', 'Book Flights', 'Book'],
        ['explore', 'Explore', 'Explore'],
        ['status', 'Flight Status', 'Status'],
        ['trips', 'My Trips', 'My Trips'],
        ['offers', 'Offers', 'Offers']
    ];
   const link = (id, long, short, mobile) => {
    const href = id === 'home' ? 'index.html' : `${APP}#${id}`;
    const cur  = id === 'home' ? ' aria-current="page"' : '';
    return `<a href="${href}"${cur}>${icon(ICONS[id])}<span>${mobile ? short : long}</span></a>`;
};
    const header = document.createElement('header');
    header.className = 'sk-top';
    header.innerHTML = `
        <div class="sk-in">
            <a class="sk-brand" href="index.html" aria-label="SKYVERSE home"><i>✦</i>SKYVERSE</a>
            <nav class="sk-nav" id="mainNav" aria-label="Primary">
                ${LINKS.map(l => link(l[0], l[1], l[2], false)).join('')}
            </nav>
            <div class="sk-tools">
                <button class="sk-icon" id="themeToggle" type="button" aria-label="Switch light or dark theme">☾</button>
                <button class="sk-me" id="loginBtn" type="button">Sign in</button>
                <button class="sk-me has" id="profileBtn" type="button" aria-label="Account" hidden>E</button>
                <button id="menuBtn" type="button" hidden aria-hidden="true"></button>
            </div>
        </div>`;

    const tabbar = document.createElement('nav');
    tabbar.className = 'sk-tabbar';
    tabbar.setAttribute('aria-label', 'Primary mobile');
    tabbar.innerHTML = LINKS.map(l => link(l[0], l[1], l[2], true)).join('');

    const old = document.querySelector('.topbar');
    if (old) old.replaceWith(header); else document.body.prepend(header);
    document.body.appendChild(tabbar);
    document.body.classList.add('sk-on');
})();

/* One account button: "Sign in" when logged out, your initial when logged in */
function syncAccountBtn() {
    let signedIn = false;
    try { signedIn = !!(typeof API !== 'undefined' && API.token) || !!localStorage.getItem('sky_token'); } catch (e) {}
    $('#loginBtn').hidden = signedIn;
    $('#profileBtn').hidden = !signedIn;
}
syncAccountBtn();

let tripType = 'round';
let selectedFlight = null;
let selectedSeat = null;
let selectedAddons = [];
let currentBooking = null;

const flights = [
    {
        id: 'SV 204',
        airline: 'SKYVERSE AIR',
        from: 'Delhi',
        to: 'Dubai',
        depart: '09:35',
        arrive: '12:10',
        duration: '2h 35m',
        mins: 155,
        stops: 0,
        price: 12490,
        baggage: true,
        experience: 96,
        refund: 'Flexible change'
    },
    {
        id: 'AI 887',
        airline: 'AIR INDIA',
        depart: '06:20',
        arrive: '09:15',
        duration: '2h 55m',
        mins: 175,
        stops: 0,
        price: 13980,
        baggage: true,
        experience: 89,
        refund: 'Partial refund'
    },
    {
        id: '6E 1421',
        airline: 'INDIGO',
        depart: '14:10',
        arrive: '17:25',
        duration: '3h 15m',
        mins: 195,
        stops: 0,
        price: 10850,
        baggage: false,
        experience: 82,
        refund: 'Non-refundable'
    },
    {
        id: 'SV 511',
        airline: 'SKYVERSE AIR',
        depart: '19:40',
        arrive: '23:00',
        duration: '3h 20m',
        mins: 200,
        stops: 1,
        price: 9850,
        baggage: true,
        experience: 86,
        refund: 'Flexible change'
    },
    {
        id: 'UK 955',
        airline: 'VISTARA',
        depart: '11:00',
        arrive: '13:50',
        duration: '2h 50m',
        mins: 170,
        stops: 0,
        price: 15800,
        baggage: true,
        experience: 94,
        refund: 'Refundable'
    }
];

const destinations = [
    {
        city: 'Dubai',
        moods: ['Luxury Experience', 'Business Journey', 'Romantic Getaway']
    },
    {
        city: 'Goa',
        moods: ['Relaxing Escape', 'Family Adventure', 'Budget Explorer']
    },
    {
        city: 'Singapore',
        moods: ['Family Adventure', 'Business Journey']
    },
    {
        city: 'Paris',
        moods: ['Romantic Getaway', 'Luxury Experience']
    },
    {
        city: 'Tokyo',
        moods: ['Family Adventure', 'Budget Explorer']
    },
    {
        city: 'London',
        moods: ['Business Journey', 'Luxury Experience']
    }
];

function toast(message) {
    const element = $('#toast');
    element.textContent = message;
    element.classList.add('show');

    clearTimeout(toast.timer);

    toast.timer = setTimeout(() => {
        element.classList.remove('show');
    }, 2600);
}

function openModal(html) {
    $('#modalContent').innerHTML = html;
    $('#modalBackdrop').classList.remove('hidden');
    $('#modal').scrollTop = 0;
}

function closeModal() {
    $('#modalBackdrop').classList.add('hidden');
}

$('#modalClose').onclick = closeModal;

$('#modalBackdrop').addEventListener('click', event => {
    if (event.target.id === 'modalBackdrop') closeModal();
});

$('#announcementClose').onclick = () =>{
    $('.announcement').remove();
};

$('#menuBtn').onclick = () => {
    $('#mainNav').classList.toggle('open');
};

$$('#mainNav a').forEach(link => {
    link.onclick = () => $('#mainNav').classList.remove('open');
});

/* DARK MODE */

$('#themeToggle').onclick = () => {
    document.body.classList.toggle('dark');

    const dark = document.body.classList.contains('dark');

    $('#themeToggle').textContent = dark ? '☀' : '☾';

    store.set('dark', dark);
};

if (store.get('dark', false)) {
    document.body.classList.add('dark');
    $('#themeToggle').textContent = '☀';
}

/* DATE SETUP */

const today = new Date();

function isoDate(date) {
    const copy = new Date(date);
    return new Date(copy.getTime() - copy.getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 10);
}

$('#departDate').min = isoDate(today);
$('#departDate').value = isoDate(
    new Date(today.getTime() + 7 * 86400000)
);

$('#returnDate').min = $('#departDate').value;
$('#returnDate').value = isoDate(
    new Date(today.getTime() + 14 * 86400000)
);

$('#departDate').onchange = () => {
    $('#returnDate').min = $('#departDate').value;

    if ($('#returnDate').value < $('#departDate').value) {
        $('#returnDate').value = $('#departDate').value;
    }
};

/* TRIP TYPE */

$$('#tripTabs button').forEach(button => {
    button.onclick = () => {
        tripType = button.dataset.trip;

        $$('#tripTabs button').forEach(item => {
            item.classList.toggle('selected', item === button);
        });

        $('#returnField').style.display =
            tripType === 'round' ? 'block' : 'none';

        $('#multiNote').style.display =
            tripType === 'multi' ? 'block' : 'none';
    };
});

$('#returnField').style.display = 'block';

$('#swapCities').onclick = () => {
    const from = $('#from').value;
    $('#from').value = $('#to').value;
    $('#to').value = from;
};

/* FLIGHT SEARCH */

function getDestinationMultiplier(destination) {
    const multipliers = {
        Dubai: 1,
        Goa: .42,
        Singapore: 1.3,
        London: 2.3,
        Paris: 2.1,
        Tokyo: 1.65
    };

    return multipliers[destination] || 1;
}

function renderFlights() {
    const from = $('#from').value;
    const to = $('#to').value;

    let list = flights.map(flight => ({
        ...flight,
        from,
        to,
        price: Math.round(
            flight.price * getDestinationMultiplier(to)
        )
    }));

    if ($('#nonstop').checked) {
        list = list.filter(flight => flight.stops === 0);
    }

    if ($('#baggage').checked) {
        list = list.filter(flight => flight.baggage);
    }

    list = list.filter(
        flight => flight.price <= Number($('#priceRange').value)
    );

    const timeFilter = $('#timeFilter').value;

    if (timeFilter !== 'any') {
        list = list.filter(flight => {
            const hour = Number(flight.depart.split(':')[0]);

            if (timeFilter === 'morning') return hour >= 6 && hour < 12;
            if (timeFilter === 'afternoon') return hour >= 12 && hour < 18;

            return hour >= 18;
        });
    }

    const sort = $('#sortFlights').value;

    if (sort === 'price') {
        list.sort((a, b) => a.price - b.price);
    } else if (sort === 'duration') {
        list.sort((a, b) => a.mins - b.mins);
    } else if (sort === 'experience') {
        list.sort((a, b) => b.experience - a.experience);
    } else {
        list.sort((a, b) => b.experience - a.experience);
    }

    $('#flightList').innerHTML = list.length
        ? list.map(flight => `
            <article class="flight-card">
                <div class="airline-name">
                    ✦ ${flight.airline}
                    <small>${flight.id} · ${flight.refund}</small>
                    <div class="flight-tags">
                        <span>${flight.stops ? '1 stop' : 'Non-stop'}</span>
                        <span>${flight.baggage ? 'Checked bag' : 'Cabin bag'}</span>
                    </div>
                </div>

                <div class="flight-times">
                    <div>
                        <b>${flight.depart}</b>
                        <small>${flight.from}</small>
                    </div>

                    <div class="flight-line"></div>

                    <div>
                        <b>${flight.arrive}</b>
                        <small>${flight.to}</small>
                    </div>

                    <small>${flight.duration}</small>
                </div>

                <div class="flight-price">
                    <b>${money(flight.price)}</b>
                    <small>per traveller</small>
                </div>

                <button class="btn btn-primary" data-flight="${flight.id}">
                    Select Flight →
                </button>
            </article>
        `).join('')
        : '<div class="dash-card">No flights match these filters. Try adjusting your search.</div>';
}

$('#searchForm').onsubmit = event => {
    event.preventDefault();

    if ($('#from').value === $('#to').value) {
        return toast('Choose two different cities.');
    }

    if (
        tripType === 'round' &&
        $('#returnDate').value < $('#departDate').value
    ) {
        return toast('Return date must be after departure.');
    }

    $('#results').classList.remove('hidden');

    $('#searchSummary').textContent =
        `${$('#from').value} → ${$('#to').value} · ` +
        `${$('#departDate').value} · ` +
        `${$('#passengers').value} traveller(s) · ` +
        `${$('#travelClass').value}`;

    renderFlights();

    $('#results').scrollIntoView({ behavior: 'smooth' });
};

[
    'sortFlights',
    'nonstop',
    'baggage',
    'priceRange',
    'timeFilter'
].forEach(id => {
    $('#' + id).addEventListener('input', () => {
        if (id === 'priceRange') {
            $('#priceValue').textContent = money($('#priceRange').value);
        }

        renderFlights();
    });
});

$('#filterToggle').onclick = () => {
    $('#filters').classList.toggle('show');
};

$('#resetFilters').onclick = () => {
    $('#nonstop').checked = false;
    $('#baggage').checked = false;
    $('#priceRange').value = 50000;
    $('#timeFilter').value = 'any';
    $('#priceValue').textContent = money(50000);
    renderFlights();
};

/* FLIGHT SELECTION */

$('#flightList').addEventListener('click', event => {
    const button = event.target.closest('[data-flight]');

    if (!button) return;

    const flight = flights.find(
        item => item.id === button.dataset.flight
    );

    selectedFlight = {
        ...flight,
        from: $('#from').value,
        to: $('#to').value,
        price: Math.round(
            flight.price * getDestinationMultiplier($('#to').value)
        )
    };

    selectedSeat = null;
    selectedAddons = [];

    seatModal();
});

/* SEAT SELECTION */

function seatModal() {
    const seats = Array.from({ length: 36 }, (_, index) => {
        const row = Math.floor(index / 6) + 1;
        const column = 'ABCDEF'[index % 6];
        const name = row + column;

        const occupied = [3, 7, 12, 18, 24, 29].includes(index);

        return `
            <button
                class="seat ${occupied ? 'occupied' : ''} ${row <= 2 ? 'premium' : ''}"
                data-seat="${name}"
                ${occupied ? 'disabled' : ''}
            >
                ${name}
            </button>
        `;
    }).join('');

    openModal(`
        <div class="eyebrow">STEP 04 · MAKE IT YOURS</div>
        <h2>Choose your seat.</h2>
        <p>Pick the spot that makes the journey yours. Gold outline seats offer extra legroom.</p>

        <div class="seat-legend">
            <span><i></i> Available</span>
            <span><i></i> Selected</span>
            <span><i></i> Occupied</span>
        </div>

        <div class="seat-map">${seats}</div>

        <div id="seatInfo" class="booking-summary">
            Select a seat to see its details and price.
        </div>

        <button class="btn btn-primary" id="seatContinue">
            Continue to Extras →
        </button>
    `);

    $('#modalContent').addEventListener('click', event => {
        const button = event.target.closest('[data-seat]');

        if (!button || button.disabled) return;

        selectedSeat = button.dataset.seat;

        $$('.seat').forEach(seat => {
            seat.classList.toggle(
                'selected',
                seat.dataset.seat === selectedSeat
            );
        });

        const premium = Number(selectedSeat.slice(0, -1)) <= 2;

        $('#seatInfo').innerHTML = `
            <b>Seat ${selectedSeat}</b> ·
            ${'ABCDEF'.indexOf(selectedSeat.slice(-1)) % 3 === 0
                ? 'Window seat'
                : 'Middle / aisle seat'}
            · ${premium ? 'Extra legroom' : 'Standard comfort'}
            <br>
            Seat fee: <b>${money(premium ? 800 : 0)}</b>
        `;
    });

    $('#seatContinue').onclick = extrasModal;
}

/* ADD-ONS */

function extrasModal() {
    openModal(`
        <div class="eyebrow">STEP 05 · THE LITTLE EXTRAS</div>
        <h2>Make it a better journey.</h2>
        <p>Choose the extras that suit your trip. All optional.</p>

        <div class="modal-grid">
            <label>
                <input type="checkbox" value="1200" data-addon="Extra 10kg baggage">
                Extra 10kg baggage · ₹1,200
            </label>

            <label>
                <input type="checkbox" value="450" data-addon="Vegetarian meal">
                Vegetarian meal · ₹450
            </label>

            <label>
                <input type="checkbox" value="650" data-addon="Priority boarding">
                Priority boarding · ₹650
            </label>

            <label>
                <input type="checkbox" value="900" data-addon="Lounge access">
                Lounge access · ₹900
            </label>
        </div>

        <div class="booking-summary" id="extrasTotal">
            Selected flight: ${money(selectedFlight.price)}
        </div>

        <button class="btn btn-primary" id="extrasContinue">
            Passenger Details →
        </button>
    `);

    $$('[data-addon]').forEach(input => {
        input.onchange = () => {
            selectedAddons = $$('[data-addon]:checked').map(item => ({
                name: item.dataset.addon,
                price: Number(item.value)
            }));

            $('#extrasTotal').textContent =
                'Current total: ' + money(calcTotal());
        };
    });

    $('#extrasContinue').onclick = passengerModal;
}

function calcTotal() {
    const passengers = Number($('#passengers').value);

    const addons = selectedAddons.reduce(
        (sum, addon) => sum + addon.price,
        0
    );

    const seatFee = selectedSeat
        ? Number(selectedSeat.slice(0, -1)) <= 2 ? 800 : 0
        : 0;

    const subtotal = selectedFlight.price * passengers + addons + seatFee;

    return subtotal + subtotal * 0.05;
}

/* PASSENGER DETAILS */

function passengerModal() {
    openModal(`
        <div class="eyebrow">STEP 06 · WHO'S FLYING?</div>
        <h2>Passenger details.</h2>
        <p>Enter the lead traveller's details to prepare your demo booking.</p>

        <form id="passengerForm">
            <div class="modal-grid">
                <label>
                    Full Name
                    <input id="pName" required placeholder="As shown on ID">
                </label>

                <label>
                    Email Address
                    <input id="pEmail" type="email" required placeholder="you@example.com">
                </label>

                <label>
                    Phone Number
                    <input id="pPhone" type="tel" required placeholder="+91">
                </label>

                <label>
                    Passport / ID
                    <input id="pId" required placeholder="ID number">
                </label>
            </div>

            <div class="booking-summary">
                <b>Booking summary</b><br>
                ${selectedFlight.from} → ${selectedFlight.to}<br>
                Flight: ${selectedFlight.id}<br>
                Seat: ${selectedSeat || 'Not selected'}<br>
                Travellers: ${$('#passengers').value}<br>
                Total including estimated tax: <b>${money(calcTotal())}</b>
            </div>

            <button class="btn btn-primary" type="submit">
                Continue to Payment →
            </button>
        </form>
    `);

    $('#passengerForm').onsubmit = event => {
        event.preventDefault();

        currentBooking = {
            name: $('#pName').value,
            email: $('#pEmail').value,
            phone: $('#pPhone').value,
            id: $('#pId').value
        };

        paymentModal();
    };
}

/* PAYMENT */

function paymentModal() {
    openModal(`
        <div class="eyebrow">STEP 07 · SECURE CHECKOUT DEMO</div>
        <h2>Complete your journey.</h2>
        <p>This is a simulated payment screen. No real payment will be taken.</p>

        <div class="booking-summary">
            Amount payable: <b>${money(calcTotal())}</b>
        </div>

        <form id="paymentForm">
            <label>
                Cardholder Name
                <input id="cardName" required placeholder="Name on card">
            </label>

            <label>
                Card Number
                <input id="cardNumber" required maxlength="19" placeholder="4242 4242 4242 4242">
            </label>

            <div class="modal-grid">
                <label>
                    Expiry
                    <input id="cardExpiry" required placeholder="MM/YY">
                </label>

                <label>
                    CVV
                    <input id="cardCvv" required maxlength="4" placeholder="123">
                </label>
            </div>

            <button class="btn btn-primary" type="submit">
                Pay ${money(calcTotal())} →
            </button>
        </form>
    `);

    $('#paymentForm').onsubmit = event => {
        event.preventDefault();

        const number = $('#cardNumber').value.replace(/\s/g, '');

        if (number.length < 12) {
            return toast('Enter a valid demo card number.');
        }

        if ($('#cardCvv').value.length < 3) {
            return toast('Enter a valid CVV.');
        }

        finishBooking();
    };
}

/* BOOKING CONFIRMATION */

async function finishBooking() {
    if (!API.token) {
        toast('Please sign in before confirming your booking.');
        closeModal();
        $('#loginBtn').click();
        return;
    }

    const booking = {
        passengerName: currentBooking.name,
        passengerEmail: currentBooking.email,
        flight: selectedFlight,
        seat: selectedSeat,
        total: calcTotal()
    };

    try {
        const result = await API.createBooking(booking);

        const savedBooking = result.booking;

        const localBooking = {
            bookingId: savedBooking.bookingId,
            name: savedBooking.passengerName,
            email: savedBooking.passengerEmail,
            flight: savedBooking.flight,
            seat: savedBooking.seat,
            addons: selectedAddons,
            total: savedBooking.total,
            date: new Date(savedBooking.createdAt).toLocaleDateString()
        };

        const bookings = store.get('bookings', []);

        bookings.unshift(localBooking);
        store.set('bookings', bookings);

        renderBookings();

        openModal(`
            <div class="eyebrow">JOURNEY CONFIRMED</div>

            <h2>Your booking is saved!</h2>

            <p>Your SKYVERSE demo booking was successfully saved to the backend.</p>

            <div class="ticket">
                <div class="ticket-head">
                    <b>✦ SKYVERSE</b>
                    <span>BOOKING CONFIRMATION</span>
                </div>

                <div class="ticket-body">
                    <h2>${escapeHtml(savedBooking.bookingId)}</h2>

                    <div class="ticket-route">
                        <div>
                            <small>${escapeHtml(savedBooking.flight.from)}</small>
                            <b>${escapeHtml(savedBooking.flight.from.slice(0,3).toUpperCase())}</b>
                        </div>

                        <div>✈ ───── ✈</div>

                        <div>
                            <small>${escapeHtml(savedBooking.flight.to)}</small>
                            <b>${escapeHtml(savedBooking.flight.to.slice(0,3).toUpperCase())}</b>
                        </div>
                    </div>

                    <div class="ticket-meta">
                        <div>
                            <small>PASSENGER</small>
                            <b>${escapeHtml(savedBooking.passengerName)}</b>
                        </div>

                        <div>
                            <small>FLIGHT</small>
                            <b>${escapeHtml(savedBooking.flight.id)}</b>
                        </div>

                        <div>
                            <small>SEAT</small>
                            <b>${escapeHtml(savedBooking.seat)}</b>
                        </div>

                        <div>
                            <small>TOTAL</small>
                            <b>${money(savedBooking.total)}</b>
                        </div>
                    </div>
                </div>
            </div>

            <button class="btn btn-primary" id="doneBooking">
                Done
            </button>
        `);

        $('#doneBooking').onclick = () => {
            closeModal();
            $('#trips').scrollIntoView({ behavior: 'smooth' });
        };

        toast('Booking successfully saved!');

    } catch (error) {
        toast(error.message);
    }
}
/* BOOKING HISTORY */

function renderBookings() {
    const bookings = store.get('bookings', []);

    $('#tripCount').textContent = bookings.length;

    $('#bookingHistory').innerHTML = bookings.length
        ? bookings.map(booking => `
            <div class="booking-summary">
                <b>${booking.bookingId}</b><br>
                ${booking.flight.from} → ${booking.flight.to}<br>
                ${booking.flight.id} · ${money(booking.total)}
            </div>
        `).join('')
        : '<div class="empty-state">Your next great journey starts with a search.</div>';
}

renderBookings();

$('#viewAllBookings').onclick = event => {
    event.preventDefault();

    const bookings = store.get('bookings', []);

    openModal(`
        <div class="eyebrow">YOUR JOURNEY HISTORY</div>
        <h2>My Bookings</h2>
        ${
            bookings.length
                ? bookings.map(booking => `
                    <div class="booking-summary">
                        <b>${booking.bookingId}</b><br>
                        ${booking.name}<br>
                        ${booking.flight.from} → ${booking.flight.to}<br>
                        ${booking.flight.id} · ${money(booking.total)}
                    </div>
                `).join('')
                : '<p>No bookings yet. Start exploring!</p>'
        }
    `);
};

/* DESTINATION MOOD SELECTOR */

$$('[data-mood]').forEach(button => {
    button.onclick = () => {
        const mood = button.dataset.mood;

        $$('.mood-card').forEach(card => {
            card.classList.toggle('active', card === button);
        });

        const matches = destinations.filter(destination =>
            destination.moods.includes(mood)
        );

        $('#moodResult').classList.remove('hidden');

        $('#moodResult').innerHTML = `
            <b>Your ${mood} destinations:</b><br><br>
            ${matches.map(item => `
                <button class="text-link" data-mood-destination="${item.city}">
                    ${item.city} →
                </button>
            `).join(' ')}
        `;
    };
});

$('#moodResult').onclick = event => {
    const button = event.target.closest('[data-mood-destination]');

    if (!button) return;

    $('#to').value = button.dataset.moodDestination;
    $('#book').scrollIntoView({ behavior: 'smooth' });

    toast('Destination selected: ' + button.dataset.moodDestination);
};

/* DESTINATION CARDS */

$$('[data-destination]').forEach(button => {
    button.onclick = () => {
        $('#to').value = button.dataset.destination;
        $('#book').scrollIntoView({ behavior: 'smooth' });
        toast('Destination selected: ' + button.dataset.destination);
    };
});

/* BUDGET PLANNER */

$('#budgetCalc').onclick = () => {
    const budget = Math.max(1000, Number($('#budgetAmount').value) || 0);

    const categories = [
        ['Flights', .34],
        ['Stay', .27],
        ['Food', .17],
        ['Transport', .10],
        ['Experiences', .12]
    ];

    $('#budgetResult').innerHTML = categories
        .map(([name, percentage]) =>
            `${name}: <b>${money(budget * percentage)}</b>`
        )
        .join('<br>') +
        '<br><b>Total: ' + money(budget) + '</b>';
};

/* CARBON ESTIMATOR */

$('#carbonCalc').onclick = () => {
    const values = {
        'Delhi-Mumbai': 145,
        'Delhi-Dubai': 510,
        'Mumbai-Singapore': 920
    };

    const value = values[$('#carbonRoute').value];

    $('#carbonResult').innerHTML =
        `Estimated economy-class footprint: <b>${value} kg CO₂e</b> per passenger, one way. Estimates only.`;
};

/* PACKING ASSISTANT */

$('#packingMake').onclick = () => {
    const city = $('#packingDestination').value;

    const items = [
        'Passport / ID and travel documents',
        'Phone, charger and power bank',
        'Wallet, cards and local currency',
        'Medication and basic toiletries',
        'Comfortable walking shoes',
        'Weather-appropriate clothing'
    ];

    if (['London', 'Tokyo'].includes(city)) {
        items.push('Light rain jacket', 'Universal travel adapter');
    }

    if (city === 'Goa') {
        items.push('Swimwear', 'Sunscreen and sunglasses');
    }

    if (city === 'Dubai') {
        items.push('Light breathable clothing', 'Modest outfit for cultural sites');
    }

    $('#packingResult').innerHTML = items.map(item => `
        <label style="display:block;margin:7px 0">
            <input type="checkbox"> ${item}
        </label>
    `).join('');
};

/* FLIGHT TRACKING DEMO */

$('#trackBtn').onclick = () => {
    const flight = $('#trackInput').value.trim().toUpperCase() || 'SV 204';

    $('#trackingInfo').innerHTML = `
        <div class="status-pill"><i></i> DEMO FLIGHT DATA</div>
        <h3>${escapeHtml(flight)} <span>· SKYVERSE SAMPLE</span></h3>
        <p>Delhi <b>→</b> Dubai</p>

        <div class="track-times">
            <div>
                <small>DEPARTURE</small>
                <b>09:35</b>
                <span>DEL · Terminal 3</span>
            </div>
            <div>
                <small>ARRIVAL</small>
                <b>12:10</b>
                <span>DXB · Terminal 1</span>
            </div>
        </div>

        <div class="progress-track"><span></span></div>

        <div class="track-foot">
            <span>In the air · Sample status</span>
            <b>68% complete</b>
        </div>

        <p>Estimated arrival 12:10 local time. Live flight data is not connected.</p>
    `;

    toast('Showing sample tracking for ' + flight);
};

$('#trackDetails').onclick = () => {
    toast('Sample flight details. Live aviation data is not connected.');
};

/* SKY AI DEMO */

function aiReply(question) {
    const text = question.toLowerCase();

    if (text.includes('weekend') || text.includes('suggest')) {
        return 'For a quick escape from Delhi, consider Goa for beaches, Jaipur for culture, or Rishikesh for nature. Tell me your budget and dates to narrow it down.';
    }

    if (text.includes('5-day') || text.includes('dubai')) {
        return 'A lovely 5-day Dubai plan: Day 1 Downtown and Burj Khalifa, Day 2 Old Dubai, Day 3 desert experience, Day 4 beaches and Marina, Day 5 shopping and brunch.';
    }

    if (text.includes('budget')) {
        return 'Try travelling midweek, compare nearby airports, set fare alerts, and keep some flexibility around departure dates.';
    }

    if (text.includes('flight') || text.includes('cheapest')) {
        return 'Enter your route in the booking panel and sort by lowest price to compare our sample flight options.';
    }

    if (text.includes('family')) {
        return 'For family-friendly trips, Singapore, Goa and Dubai are great starting points. Consider convenient flight times and baggage allowance.';
    }

    return 'I can help with destination inspiration, sample itineraries, packing ideas and budget tips. Try asking me to suggest a weekend destination or plan a 5-day trip!';
}

function sendChat(question) {
    if (!question.trim()) return;

    const box = $('#chatMessages');

    const userBubble = document.createElement('div');
    userBubble.className = 'chat-bubble user';
    userBubble.textContent = question;

    box.appendChild(userBubble);

    setTimeout(() => {
        const reply = document.createElement('div');
        reply.className = 'chat-bubble ai';
        reply.textContent = aiReply(question);

        box.appendChild(reply);
        box.scrollTop = box.scrollHeight;
    }, 350);

    box.scrollTop = box.scrollHeight;
}

$('#chatForm').onsubmit = event => {
    event.preventDefault();

    sendChat($('#chatInput').value);
    $('#chatInput').value = '';
};

$$('[data-prompt]').forEach(button => {
    button.onclick = () => sendChat(button.dataset.prompt);
});

/* COUPON */

$('#copyCoupon').onclick = async () => {
    try {
        await navigator.clipboard.writeText('SKYFIRST');
        toast('Coupon SKYFIRST copied!');
    } catch {
        toast('Use coupon code SKYFIRST at checkout.');
    }
};

/* TRAVEL MEMORIES */

$('#saveMemory').onclick = () => {
    const text = $('#memoryText').value.trim();

    if (!text) return toast('Write a memory first.');

    const memories = store.get('memories', []);

    memories.unshift({
        text,
        date: new Date().toLocaleDateString()
    });

    store.set('memories', memories);

    $('#memoryText').value = '';

    renderMemories();

    toast('Memory saved.');
};

function renderMemories() {
    const memories = store.get('memories', []);

    $('#memoryList').innerHTML = memories.map(memory => `
        <div class="memory-item">
            ${escapeHtml(memory.text)}
            <small>${memory.date}</small>
        </div>
    `).join('');
}

renderMemories();

/* FLEXIBLE DATE PRICE CALENDAR */

$('#priceCalendarOpen').onclick = () => {
    const start = new Date($('#departDate').value + 'T00:00:00');

    const rows = Array.from({ length: 7 }, (_, index) => {
        const date = new Date(start);
        date.setDate(date.getDate() + index);

        const price = 7600 + (
            (index * 1743 + Math.floor(index / 2) * 613) % 6800
        );

        return `
            <div class="booking-summary">
                ${date.toLocaleDateString('en-IN', {
                    weekday: 'short',
                    day: 'numeric',
                    month: 'short'
                })}
                <b>${money(price)}</b>
                <button class="text-link" data-date="${isoDate(date)}">
                    Choose
                </button>
            </div>
        `;
    }).join('');

    openModal(`
        <div class="eyebrow">FLEXIBLE DATE FARES · SAMPLE</div>
        <h2>Find your best day to fly.</h2>
        <p>Illustrative fare calendar, not live prices.</p>
        ${rows}
    `);

    $('#modalContent').onclick = event => {
        const button = event.target.closest('[data-date]');

        if (!button) return;

        $('#departDate').value = button.dataset.date;

        closeModal();
        toast('Departure date updated.');
    };
};

/* LOGIN DEMO */

/* SKYVERSE BACKEND LOGIN */

$('#loginBtn').onclick = $('#profileBtn').onclick = () => {
    openModal(`
        <div class="eyebrow">YOUR SKYVERSE ACCOUNT</div>
        <h2>Welcome to SKYVERSE.</h2>

        <form id="realLoginForm">
            <label>
                Email Address
                <input id="loginEmail" type="email" required placeholder="you@example.com">
            </label>

            <label>
                Password
                <input id="loginPassword" type="password" required minlength="8" placeholder="Your password">
            </label>

            <button class="btn btn-primary" type="submit">
                Sign In →
            </button>
        </form>

        <hr>

        <h3>Create a new account</h3>

        <form id="registerForm">
            <label>
                Full Name
                <input id="registerName" required placeholder="Your name">
            </label>

            <label>
                Email
                <input id="registerEmail" type="email" required placeholder="Email address">
            </label>

            <label>
                Password
                <input id="registerPassword" type="password" required minlength="8" placeholder="At least 8 characters">
            </label>

            <button class="btn btn-outline" type="submit">
                Create Account
            </button>
        </form>
    `);

    $('#realLoginForm').onsubmit = async event => {
        event.preventDefault();

        try {
            const result = await API.login(
                $('#loginEmail').value,
                $('#loginPassword').value
            );

            store.set('profile', result.user.name);
            $('#profileBtn').textContent = result.user.name.charAt(0).toUpperCase();
            syncAccountBtn();

            closeModal();
            toast('Welcome back, ' + result.user.name + '!');
        } catch (error) {
            toast(error.message);
        }
    };

    $('#registerForm').onsubmit = async event => {
        event.preventDefault();

        try {
            const result = await API.register(
                $('#registerName').value,
                $('#registerEmail').value,
                $('#registerPassword').value
            );

            store.set('profile', result.user.name);
            $('#profileBtn').textContent = result.user.name.charAt(0).toUpperCase();
            syncAccountBtn();

            closeModal();
            toast('Your account was created successfully!');
        } catch (error) {
            toast(error.message);
        }
    };
};
/* PROFILE */

$('#editProfile').onclick = () => {
    openModal(`
        <div class="eyebrow">PROFILE SETTINGS</div>
        <h2>Your traveller profile.</h2>

        <label>
            Display Name
            <input id="profileName" value="${escapeHtml(store.get('profile', 'Explorer'))}">
        </label>

        <button class="btn btn-primary" id="saveProfile">
            Save Profile
        </button>

        <p>Profile details are saved only in this browser.</p>
    `);

    $('#saveProfile').onclick = () => {
        const name = $('#profileName').value.trim() || 'Explorer';

        store.set('profile', name);

        $('#profileBtn').textContent = name.charAt(0).toUpperCase();

        closeModal();

        toast('Profile updated.');
    };
};

$('#walletDetails').onclick = () => {
    toast('Demo wallet: ₹2,500 travel credits. No monetary value.');
};

/* ADMIN DASHBOARD */

$('#adminOpen').onclick = adminModal;

function adminModal() {
    openModal(`
        <div class="eyebrow">SKYVERSE CONTROL CENTRE</div>
        <h2>Admin Dashboard</h2>
        <p>Illustrative administration console with local demo data.</p>

        <div class="admin-tabs">
            <button class="active" data-admin="overview">Overview</button>
            <button data-admin="flights">Flight Management</button>
            <button data-admin="bookings">Bookings</button>
            <button data-admin="analytics">Analytics</button>
        </div>

        <div id="adminContent"></div>
    `);

    adminRender('overview');

    $('#modalContent').onclick = event => {
        const tab = event.target.closest('[data-admin]');

        if (tab) {
            $$('.admin-tabs button').forEach(button => {
                button.classList.toggle('active', button === tab);
            });

            adminRender(tab.dataset.admin);
        }

        if (event.target.id === 'addDemoFlight') {
            const list = store.get('adminFlights', []);

            list.push({
                id: 'SV ' + (600 + list.length),
                route: 'Delhi → Goa',
                status: 'Scheduled'
            });

            store.set('adminFlights', list);

            adminRender('flights');
        }

        const remove = event.target.closest('[data-deleteflight]');

        if (remove) {
            const list = store.get('adminFlights', []);

            list.splice(Number(remove.dataset.deleteflight), 1);

            store.set('adminFlights', list);

            adminRender('flights');
        }
    };
}

function adminRender(tab) {
    const bookings = store.get('bookings', []);

    const flightsList = store.get('adminFlights', [
        { id: 'SV 204', route: 'Delhi → Dubai', status: 'On time' },
        { id: 'SV 511', route: 'Delhi → Dubai', status: 'Scheduled' },
        { id: 'SV 310', route: 'Mumbai → Singapore', status: 'Scheduled' }
    ]);

    let html = '';

    if (tab === 'overview') {
        html = `
            <div class="admin-metrics">
                <div><b>${bookings.length + 1284}</b><span>TOTAL BOOKINGS</span></div>
                <div><b>${money(bookings.reduce((sum, item) => sum + item.total, 28450000))}</b><span>DEMO REVENUE</span></div>
                <div><b>${flightsList.length + 18}</b><span>ACTIVE FLIGHTS</span></div>
                <div><b>${bookings.length + 860}</b><span>PASSENGERS</span></div>
                <div><b>12</b><span>CANCELLED</span></div>
                <div><b>98.4%</b><span>ON-TIME RATE</span></div>
            </div>

            <p class="disclaimer">
                Dashboard figures are illustrative.
            </p>
        `;
    }

    if (tab === 'flights') {
        html = `
            <button class="btn btn-primary" id="addDemoFlight">
                + Add Demo Flight
            </button>

            ${flightsList.map((flight, index) => `
                <div class="booking-summary">
                    <b>${escapeHtml(flight.id)}</b>
                    ${escapeHtml(flight.route)}
                    · ${escapeHtml(flight.status)}

                    <button class="text-link" data-deleteflight="${index}">
                        Remove
                    </button>
                </div>
            `).join('')}
        `;
    }

    if (tab === 'bookings') {
        html = bookings.length
            ? bookings.map(booking => `
                <div class="booking-summary">
                    <b>${booking.bookingId}</b> · ${escapeHtml(booking.name)}
                    <br>
                    ${escapeHtml(booking.flight.from)} →
                    ${escapeHtml(booking.flight.to)}
                    · ${money(booking.total)}
                </div>
            `).join('')
            : '<p>No locally recorded bookings yet.</p>';
    }

    if (tab === 'analytics') {
        html = `
            <div class="admin-metrics">
                <div><b>Delhi–Dubai</b><span>TOP SAMPLE ROUTE</span></div>
                <div><b>+12.8%</b><span>MONTHLY TREND</span></div>
                <div><b>Economy</b><span>POPULAR CLASS</span></div>
            </div>

            <p>Charts and forecasts are illustrative.</p>
        `;
    }

    $('#adminContent').innerHTML = html;
}

/* BACK TO TOP */

$('#backTop').onclick = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
};

$('#profileBtn').textContent =
    String(store.get('profile', 'Explorer')).charAt(0).toUpperCase();
/* LOAD BOOKINGS FROM BACKEND */

async function loadBackendBookings() {
    if (!API.token) return;

    try {
        const result = await API.myBookings();

        const bookings = result.bookings.map(item => ({
            bookingId: item.bookingId,
            name: item.passengerName,
            email: item.passengerEmail,
            flight: item.flight,
            seat: item.seat,
            total: item.total,
            date: new Date(item.createdAt).toLocaleDateString()
        }));

        store.set('bookings', bookings);
        renderBookings();

    } catch (error) {
        console.log('Could not load bookings:', error.message);
    }
}

loadBackendBookings();
/* ===== SKYVERSE AURORA UPGRADE ===== */
(() => {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

    /* Dark by default */
    if (store.get('dark', true)) {
        document.body.classList.add('dark');
        $('#themeToggle').textContent = '☀';
    }

    /* Scroll progress */
    const bar = document.body.appendChild(document.createElement('div'));
    bar.id = 'progress';
    addEventListener('scroll', () => {
        const max = document.documentElement.scrollHeight - innerHeight;
        bar.style.transform = `scaleX(${max ? scrollY / max : 0})`;
    }, { passive: true });

    /* Warp-speed hero */
    if (!calm) {
        const canvas = document.createElement('canvas');
        canvas.id = 'warp';
        $('.hero').insertBefore(canvas, $('.hero-content'));
        const ctx = canvas.getContext('2d');
        const resize = () => {
            canvas.width = canvas.clientWidth;
            canvas.height = canvas.clientHeight;
        };
        resize();
        addEventListener('resize', resize);
        const stars = Array.from({ length: 140 }, () => ({
            a: Math.random() * Math.PI * 2, d: Math.random() * 600
        }));
        (function draw() {
            const { width: w, height: h } = canvas;
            ctx.clearRect(0, 0, w, h);
            stars.forEach(s => {
                s.d = s.d > w ? 10 : s.d * 1.012 + .2;
                const x = w * .7 + Math.cos(s.a) * s.d;
                const y = h * .45 + Math.sin(s.a) * s.d;
                ctx.strokeStyle = `rgba(150,225,255,${Math.min(s.d / 500, .8)})`;
                ctx.beginPath();
                ctx.moveTo(x, y);
                ctx.lineTo(x + Math.cos(s.a) * s.d * .05, y + Math.sin(s.a) * s.d * .05);
                ctx.stroke();
            });
            requestAnimationFrame(draw);
        })();
    }

    /* Cursor glow */
    document.addEventListener('pointermove', e => {
        const card = e.target.closest('.tool-card,.mood-card,.flight-card,.dash-card');
        if (!card) return;
        const box = card.getBoundingClientRect();
        card.classList.add('glow');
        card.style.setProperty('--x', e.clientX - box.left + 'px');
        card.style.setProperty('--y', e.clientY - box.top + 'px');
    });

    /* Saved destinations */
    function renderSaved() {
        const saved = store.get('saved', []);
        $('#savedCount').textContent = saved.length;
        $('#savedDestinations').innerHTML = saved.length
            ? saved.map(c => `<div class="booking-summary">♥ ${escapeHtml(c)}</div>`).join('')
            : '<p>Tap a heart on a destination to save it.</p>';
        $$('.heart').forEach(h => {
            const on = saved.includes(h.dataset.city);
            h.classList.toggle('on', on);
            h.textContent = on ? '♥' : '♡';
            h.setAttribute('aria-pressed', on);
        });
    }
    $$('.destination-card').forEach(card => {
        const heart = document.createElement('button');
        heart.className = 'heart';
        heart.dataset.city = card.querySelector('h3').textContent;
        heart.setAttribute('aria-label', 'Save ' + heart.dataset.city);
        heart.onclick = () => {
            const city = heart.dataset.city;
            const saved = store.get('saved', []);
            store.set('saved', saved.includes(city)
                ? saved.filter(c => c !== city) : [...saved, city]);
            renderSaved();
        };
        card.appendChild(heart);
    });
    renderSaved();

    /* Cheapest and fastest badges */
    const list = $('#flightList');
    new MutationObserver(() => {
        const cards = [...list.querySelectorAll('.flight-card')];
        if (!cards.length || list.querySelector('.badge')) return;
        const num = text => Number(text.replace(/\D/g, ''));
        const mins = card => {
            const [, h, m] = card.textContent.match(/(\d+)h (\d+)m/);
            return +h * 60 + +m;
        };
        const tag = (score, label) => {
            const best = cards.reduce((a, b) => score(b) < score(a) ? b : a);
            best.querySelector('.airline-name').insertAdjacentHTML(
                'afterbegin', `<span class="badge">${label}</span> `);
        };
        tag(c => num(c.querySelector('.flight-price b').textContent), 'Cheapest');
        tag(mins, 'Fastest');
    }).observe(list, { childList: true });

    /* Command menu: Ctrl+K / Cmd+K */
    const go = id => () => $(id).scrollIntoView({ behavior: 'smooth' });
    const commands = [
        ['Book a flight', go('#book')],
        ['Track a flight', go('#tracking')],
        ['My trips', go('#trips')],
        ['Ask SKY AI', go('#assistant')],
        ['Toggle light or dark', () => $('#themeToggle').click()],
        ['Flexible-date prices', () => $('#priceCalendarOpen').click()],
        ...['Dubai', 'Goa', 'Singapore', 'Paris', 'Tokyo', 'London'].map(city =>
            ['Fly to ' + city, () => { $('#to').value = city; go('#book')(); }])
    ];
    const pal = document.body.appendChild(document.createElement('div'));
    pal.id = 'palette';
    pal.hidden = true;
    pal.innerHTML = '<div class="pal-box"><input placeholder="Where to? Type a command" aria-label="Command"><div></div></div>';
    const input = pal.querySelector('input');
    const results = input.nextElementSibling;
    function show() {
        results.innerHTML = '';
        commands
            .filter(([name]) => name.toLowerCase().includes(input.value.toLowerCase()))
            .slice(0, 7)
            .forEach(([name, run]) => {
                const button = document.createElement('button');
                button.textContent = name;
                button.onclick = () => { pal.hidden = true; run(); };
                results.appendChild(button);
            });
    }
    input.oninput = show;
    input.onkeydown = e => { if (e.key === 'Enter') results.firstChild?.click(); };
    pal.onclick = e => { if (e.target === pal) pal.hidden = true; };
    addEventListener('keydown', e => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
            e.preventDefault();
            pal.hidden = !pal.hidden;
            input.value = '';
            show();
            input.focus();
        }
        if (e.key === 'Escape') { pal.hidden = true; closeModal(); }
    });

    /* Security fix: escape booking data before showing it */
    const row = b => `<div class="booking-summary">
        <b>${escapeHtml(b.bookingId)}</b><br>${escapeHtml(b.name)}<br>
        ${escapeHtml(b.flight.from)} → ${escapeHtml(b.flight.to)}<br>
        ${escapeHtml(b.flight.id)} · ${money(b.total)}</div>`;
    renderBookings = () => {
        const all = store.get('bookings', []);
        $('#tripCount').textContent = all.length;
        $('#bookingHistory').innerHTML = all.map(row).join('')
            || '<div class="empty-state">Search for a flight to start your first trip.</div>';
    };
    $('#viewAllBookings').onclick = e => {
        e.preventDefault();
        openModal('<h2>My bookings</h2>' +
            (store.get('bookings', []).map(row).join('') || '<p>No bookings yet.</p>'));
    };
    renderBookings();
})();

/* SKYVERSE live globe: 30 demo flights, drag to rotate */
(() => {
    const box = document.querySelector('.globe-art');
    if (!box) return;

    const cities = {
        DEL: [28.6, 77.1], BOM: [19.1, 72.9], DXB: [25.2, 55.4], SIN: [1.4, 104], HND: [35.5, 139.8],
        LHR: [51.5, -0.5], CDG: [49, 2.5], JFK: [40.6, -73.8], LAX: [33.9, -118.4], SYD: [-33.9, 151.2],
        HKG: [22.3, 113.9], GRU: [-23.4, -46.5], JNB: [-26.1, 28.2], CAI: [30.1, 31.4], SVO: [56, 37.4],
        PEK: [40.1, 116.6], YYZ: [43.7, -79.6], MEX: [19.4, -99.1], NBO: [-1.3, 36.9], IST: [41.3, 28.7]
    };
    const routes = ('DEL-DXB DEL-LHR DEL-SIN DEL-HND BOM-DXB BOM-JNB BOM-SIN DXB-JFK DXB-SYD DXB-CDG ' +
        'SIN-SYD SIN-HKG HND-LAX HND-SYD HKG-LHR PEK-SVO PEK-LAX LHR-JFK LHR-JNB CDG-GRU ' +
        'CDG-YYZ JFK-GRU JFK-CAI LAX-SYD LAX-MEX MEX-GRU YYZ-DEL IST-NBO SVO-DEL CAI-NBO').split(' ');

    /* Rough continent outlines as [longitude, latitude] */
    const land = [
        [[-168,66],[-130,70],[-95,72],[-60,60],[-55,50],[-80,30],[-82,9],[-105,20],[-125,40],[-135,58],[-165,55]],
        [[-80,9],[-50,0],[-35,-7],[-48,-28],[-68,-55],[-75,-45],[-70,-18],[-81,-5]],
        [[-10,36],[-9,44],[0,50],[10,58],[25,71],[60,70],[100,76],[180,68],[160,60],[140,50],[122,38],[121,25],[105,10],[98,8],[90,22],[80,8],[72,20],[57,25],[48,30],[35,36],[27,38],[15,38],[3,43]],
        [[-17,15],[-10,35],[10,37],[32,31],[43,12],[51,12],[40,-5],[35,-25],[20,-35],[12,-17],[9,4],[-8,5]],
        [[35,30],[48,30],[60,23],[43,13]],
        [[114,-22],[130,-12],[142,-11],[153,-28],[146,-39],[132,-32],[115,-35]],
        [[-55,60],[-45,60],[-20,70],[-25,83],[-60,82],[-72,77]]
    ];
    const inside = (x, y, poly) => poly.reduce((hit, [ax, ay], i) => {
        const [bx, by] = poly[(i + 1) % poly.length];
        return (ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax ? !hit : hit;
    }, false);

    const rad = d => d * Math.PI / 180;
    const vec = (lat, lon) => [Math.cos(rad(lat)) * Math.sin(rad(lon)), Math.sin(rad(lat)), Math.cos(rad(lat)) * Math.cos(rad(lon))];

    const dots = [];
    for (let lat = -56; lat <= 80; lat += 3) {
        const step = 3 / Math.max(Math.cos(rad(lat)), .2);
        for (let lon = -180; lon < 180; lon += step) {
            if (land.some(p => inside(lon, lat, p))) dots.push(vec(lat, lon));
        }
    }

    const planes = routes.map((route, i) => {
        const [from, to] = route.split('-');
        const a = vec(...cities[from]), b = vec(...cities[to]);
        const angle = Math.acos(a[0] * b[0] + a[1] * b[1] + a[2] * b[2]);
        return { id: 'SV ' + (201 + i), from, to, a, b, angle, t: (i * .37) % 1 };
    });
    const at = (p, t) => {
        const m = Math.sin((1 - t) * p.angle), n = Math.sin(t * p.angle);
        const lift = (1 + .12 * Math.sin(Math.PI * t)) / Math.sin(p.angle);
        return [0, 1, 2].map(k => (p.a[k] * m + p.b[k] * n) * lift);
    };

    box.innerHTML = '';
    box.style.cssText = 'height:auto;display:block;transform:none;margin:0;min-width:0';
    const canvas = box.appendChild(document.createElement('canvas'));
    canvas.style.cssText = 'display:block;width:100%;height:460px;cursor:grab;touch-action:pan-y';
    canvas.setAttribute('aria-label', 'Rotating globe showing 30 demo flights. Drag or use arrow keys to rotate.');
    canvas.tabIndex = 0;
    const info = box.appendChild(document.createElement('p'));
    info.style.cssText = 'text-align:center;margin:8px 0;font-size:13px';
    const hint = ' Drag to rotate, tap a plane for its route.';
    info.textContent = hint;
    const ctx = canvas.getContext('2d');

    let yaw = rad(-70), pitch = rad(20), drag = null, chosen = null, w, h, R, last = 0;

    function resize() {
        const ratio = devicePixelRatio || 1;
        w = canvas.clientWidth; h = canvas.clientHeight;
        canvas.width = w * ratio; canvas.height = h * ratio;
        ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
        R = Math.min(w, h) * .41;
    }
    addEventListener('resize', resize);
    resize();

    function project([x, y, z]) {
        const x1 = x * Math.cos(yaw) + z * Math.sin(yaw);
        const z1 = z * Math.cos(yaw) - x * Math.sin(yaw);
        const y2 = y * Math.cos(pitch) - z1 * Math.sin(pitch);
        const z2 = y * Math.sin(pitch) + z1 * Math.cos(pitch);
        return { x: w / 2 + x1 * R, y: h / 2 - y2 * R, z: z2, show: z2 > 0 || x1 * x1 + y2 * y2 > 1 };
    }

    function draw(now) {
        const dt = Math.min((now - last) / 1000, .05);
        last = now;
        if (!drag && !chosen) yaw += dt * .08;
        ctx.clearRect(0, 0, w, h);

        const sea = ctx.createRadialGradient(w / 2 - R * .4, h / 2 - R * .4, R * .1, w / 2, h / 2, R);
        sea.addColorStop(0, '#3d7bd9');
        sea.addColorStop(1, '#06162f');
        ctx.save();
        ctx.shadowColor = '#2878ff'; ctx.shadowBlur = 40;
        ctx.fillStyle = sea;
        ctx.beginPath(); ctx.arc(w / 2, h / 2, R, 0, Math.PI * 2); ctx.fill();
        ctx.restore();

        ctx.fillStyle = '#9fd0ff';
        dots.forEach(d => {
            const p = project(d);
            if (p.z > 0) { ctx.globalAlpha = .25 + p.z * .6; ctx.fillRect(p.x - 1.2, p.y - 1.2, 2.4, 2.4); }
        });
        ctx.globalAlpha = 1;

        planes.forEach(plane => {
            plane.t = (plane.t + dt * .09 / plane.angle) % 1;
            const active = plane === chosen;
            ctx.strokeStyle = active ? '#ffdc98' : '#f0bd6655';
            ctx.lineWidth = active ? 2.5 : 1;
            ctx.beginPath();
            let drawing = false;
            for (let i = 0; i <= 40; i++) {
                const p = project(at(plane, i / 40));
                if (p.show) drawing ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y);
                drawing = p.show;
            }
            ctx.stroke();

            const here = project(at(plane, plane.t));
            const next = project(at(plane, Math.min(plane.t + .01, 1)));
            plane.screen = here;
            if (!here.show) return;
            ctx.save();
            ctx.translate(here.x, here.y);
            ctx.rotate(Math.atan2(next.y - here.y, next.x - here.x));
            if (active) ctx.scale(1.6, 1.6);
            ctx.fillStyle = active ? '#ffdc98' : '#fff';
            ctx.beginPath();
            [[8,0],[2,-1.5],[-1,-7],[-3,-7],[-2,-1.5],[-6,-1],[-8,-3.5],[-8,3.5],[-6,1],[-2,1.5],[-3,7],[-1,7],[2,1.5]]
                .forEach(([x, y]) => ctx.lineTo(x, y));
            ctx.fill();
            ctx.restore();
        });

        ctx.font = '600 11px sans-serif';
        Object.entries(cities).forEach(([code, c]) => {
            const p = project(vec(...c));
            if (p.z < .25) return;
            ctx.fillStyle = '#f0bd66';
            ctx.beginPath(); ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#fff';
            ctx.fillText(code, p.x + 5, p.y - 4);
        });
        requestAnimationFrame(draw);
    }

    const tilt = value => Math.max(-1.3, Math.min(1.3, value));
    canvas.onpointerdown = e => {
        drag = { x: e.clientX, y: e.clientY, moved: 0 };
        canvas.setPointerCapture(e.pointerId);
    };
    canvas.onpointermove = e => {
        if (!drag) return;
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        yaw += dx * .006;
        pitch = tilt(pitch + dy * .006);
        drag = { x: e.clientX, y: e.clientY, moved: drag.moved + Math.abs(dx) + Math.abs(dy) };
    };
    canvas.onpointerup = e => {
        if (drag && drag.moved < 6) {
            const r = canvas.getBoundingClientRect();
            chosen = planes.find(p => p.screen && p.screen.show &&
                Math.hypot(p.screen.x - (e.clientX - r.left), p.screen.y - (e.clientY - r.top)) < 14) || null;
            info.textContent = chosen ? `${chosen.id}: ${chosen.from} to ${chosen.to} (demo flight)` : hint;
        }
        drag = null;
    };
    canvas.onpointercancel = () => { drag = null; };
    canvas.onkeydown = e => {
        const move = { ArrowLeft: [-.15, 0], ArrowRight: [.15, 0], ArrowUp: [0, -.1], ArrowDown: [0, .1] }[e.key];
        if (!move) return;
        e.preventDefault();
        yaw += move[0];
        pitch = tilt(pitch + move[1]);
    };

    requestAnimationFrame(draw);
})();

/* ===== MOVING PLANE on the flight tracker: paste at the END of script.js ===== */
(() => {
    const map = document.querySelector('.tracking-map');
    if (!map) return;
    const from = map.querySelector('.city-a');
    const to = map.querySelector('.city-b');

    /* Hide the old fixed line, dot and plane */
    map.querySelectorAll('.route-line, .map-point, .map-plane')
        .forEach(el => el.style.display = 'none');

    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('style', 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none');
    const add = (tag, attrs) => {
        const el = document.createElementNS(NS, tag);
        Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
        return svg.appendChild(el);
    };

    const route = add('path', { fill: 'none', stroke: '#f0bd66', 'stroke-width': 2, 'stroke-dasharray': '6 7', opacity: .5 });
    const flown = add('path', { fill: 'none', stroke: '#ffdc98', 'stroke-width': 3, 'stroke-linecap': 'round' });
    const start = add('circle', { r: 5, fill: '#f0bd66' });
    const end = add('circle', { r: 5, fill: '#f0bd66' });
    const plane = add('path', {
        d: 'M18 0 L4 -3 L-4 -17 L-9 -17 L-5 -3 L-13 -2 L-17 -8 L-20 -8 L-18 0 L-20 8 L-17 8 L-13 2 L-5 3 L-9 17 L-4 17 L4 3 Z',
        fill: '#fff', style: 'filter:drop-shadow(0 0 8px #f0bd66)'
    });
    map.appendChild(svg);

    const FLIGHT_SECONDS = 40;   /* smaller number = faster plane */
    let progress = .68, last = null;

    document.querySelector('#trackBtn').addEventListener('click', () => progress = 0);

    function fly(now) {
        if (last !== null) progress += Math.min((now - last) / 1000, .1) / FLIGHT_SECONDS;
        last = now;
        if (progress > 1) progress = 0;

        const x1 = from.offsetLeft + from.offsetWidth / 2, y1 = from.offsetTop - 12;
        const x2 = to.offsetLeft + to.offsetWidth / 2, y2 = to.offsetTop + to.offsetHeight + 12;
        const d = `M${x1} ${y1} Q${(x1 + x2) / 2} ${Math.min(y1, y2) - 60} ${x2} ${y2}`;
        route.setAttribute('d', d);
        flown.setAttribute('d', d);

        const length = route.getTotalLength();
        const done = length * progress;
        const here = route.getPointAtLength(done);
        const before = route.getPointAtLength(Math.max(done - 1, 0));
        const after = route.getPointAtLength(Math.min(done + 1, length));
        const angle = Math.atan2(after.y - before.y, after.x - before.x) * 180 / Math.PI;

        flown.setAttribute('stroke-dasharray', `${done} ${length}`);
        plane.setAttribute('transform', `translate(${here.x} ${here.y}) rotate(${angle})`);
        start.setAttribute('cx', x1); start.setAttribute('cy', y1);
        end.setAttribute('cx', x2); end.setAttribute('cy', y2);

        const bar = document.querySelector('#trackingInfo .progress-track span');
        const label = document.querySelector('#trackingInfo .track-foot b');
        if (bar) bar.style.width = progress * 100 + '%';
        if (label) label.textContent = Math.round(progress * 100) + '% complete';
        requestAnimationFrame(fly);
    }
    requestAnimationFrame(fly);
})();