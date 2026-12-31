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
    const hint = '30 demo flights. Drag to rotate, tap a plane for its route.';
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