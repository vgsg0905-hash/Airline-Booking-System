npm install cors
const cors = require("cors");
const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const nodemailer = require("nodemailer");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

/* ---------- settings ---------- */
const envFile = path.join(__dirname, ".env");
require("dotenv").config({ path: envFile });
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    process.env.JWT_SECRET = crypto.randomBytes(32).toString("hex");
    fs.appendFileSync(envFile, `\nJWT_SECRET=${process.env.JWT_SECRET}\n`);
}
const SECRET = process.env.JWT_SECRET;
const PORT = process.env.PORT || 4000;

/* ---------- find the website files ---------- */
const SITE = ["../frontend", "frontend", "../../frontend", "public", "..", "."]
    .map(p => path.resolve(__dirname, p))
    .find(p => fs.existsSync(path.join(p, "index.html")));
if (!SITE) {
    console.log("Cannot find index.html. Keep it in a folder named frontend.");
    process.exit(1);
}

/* ---------- database ---------- */
const dataDir = path.join(__dirname, "data");
const dataFile = path.join(dataDir, "database.json");
fs.mkdirSync(dataDir, { recursive: true });
function readDB() {
    if (!fs.existsSync(dataFile)) return { users: [], bookings: [] };
    try {
        const db = JSON.parse(fs.readFileSync(dataFile, "utf8"));
        return { users: db.users || [], bookings: db.bookings || [] };
    } catch {
        fs.renameSync(dataFile, dataFile + ".broken-" + Date.now());
        return { users: [], bookings: [] };
    }
}
const saveDB = db => fs.writeFileSync(dataFile, JSON.stringify(db, null, 2));

/* ---------- email ---------- */
const { EMAIL_USER, EMAIL_PASS } = process.env;
const mailer = EMAIL_USER && EMAIL_PASS
    ? nodemailer.createTransport({
        service: "gmail",
        auth: { user: EMAIL_USER, pass: EMAIL_PASS.replace(/\s/g, "") },
        connectionTimeout: 8000
    })
    : null;

async function sendTicket(b) {
    if (!mailer) return false;
    const f = b.flight;
    try {
        await mailer.sendMail({
            from: `"SKYVERSE" <${EMAIL_USER}>`,
            to: b.passengerEmail,
            subject: `SKYVERSE ticket ${b.bookingId}: ${f.from} to ${f.to}`,
            text: [
                `Hello ${b.passengerName},`,
                "",
                `Booking reference: ${b.bookingId}`,
                `Flight: ${f.id}`,
                `Route: ${f.from} to ${f.to}`,
                `Date: ${f.dateISO || "-"}`,
                `Departure: ${f.depart || "-"}   Arrival: ${f.arrive || "-"}`,
                f.round ? `Return date: ${f.retISO}` : "",
                `Passengers: ${[].concat(f.passengers || b.passengerName).join(", ")}`,
                `Seats: ${b.seat}`,
                `Total: Rs ${b.total}`,
                "",
                "This is a demo booking. It is not a real airline ticket."
            ].join("\n")
        });
        return true;
    } catch (error) {
        console.log("Email not sent:", error.message);
        return false;
    }
}

/* ---------- app ---------- */
const app = express();
app.use(cors({
    origin: "https://YOUR-FRONTEND.vercel.app"
}));

app.use(express.json());

const publicUser = u => ({ id: u.id, name: u.name, email: u.email });
const session = u => ({
    token: jwt.sign({ id: u.id, email: u.email }, SECRET, { expiresIn: "2h" }),
    user: publicUser(u)
});
const fail = (res, code, message) => res.status(code).json({ message });

function authenticate(req, res, next) {
    try {
        req.user = jwt.verify((req.headers.authorization || "").split(" ")[1], SECRET);
        next();
    } catch {
        fail(res, 401, "Please log in again.");
    }
}

app.get("/api/health", (req, res) => res.json({ message: "SKYVERSE backend is running!", email: !!mailer }));

app.post("/api/auth/register", async (req, res) => {
    const name = String(req.body.name || "").trim();
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");
    if (!name || !email.includes("@") || password.length < 8)
        return fail(res, 400, "Enter your name, email and a password of 8 or more characters.");
    const hash = await bcrypt.hash(password, 10);
    const db = readDB();
    if (db.users.some(u => u.email === email)) return fail(res, 409, "This email is already registered. Sign in instead.");
    const user = { id: Date.now().toString(), name, email, password: hash };
    db.users.push(user);
    saveDB(db);
    res.status(201).json(session(user));
});

app.post("/api/auth/login", async (req, res) => {
    const email = String(req.body.email || "").trim().toLowerCase();
    const user = readDB().users.find(u => u.email === email);
    if (!user || !(await bcrypt.compare(String(req.body.password || ""), user.password)))
        return fail(res, 401, "Incorrect email or password.");
    res.json(session(user));
});

app.get("/api/auth/me", authenticate, (req, res) => {
    const user = readDB().users.find(u => u.id === req.user.id);
    user ? res.json(publicUser(user)) : fail(res, 404, "User not found.");
});

app.post("/api/bookings", authenticate, async (req, res) => {
    const { passengerName, passengerEmail, flight, seat, total } = req.body;
    if (!passengerName || !passengerEmail || !flight?.id || !(Number(total) > 0))
        return fail(res, 400, "Please provide valid booking details.");
    const booking = {
        bookingId: "SKY" + crypto.randomBytes(4).toString("hex").toUpperCase(),
        userId: req.user.id,
        passengerName, passengerEmail, flight,
        seat: seat || "Not selected",
        total: Number(total),
        createdAt: new Date().toISOString()
    };
    const db = readDB();
    db.bookings.unshift(booking);
    saveDB(db);
    res.status(201).json({ booking: { ...booking, emailSent: await sendTicket(booking) } });
});

app.get("/api/bookings/my", authenticate, (req, res) => {
    res.json({ bookings: readDB().bookings.filter(b => b.userId === req.user.id) });
});

app.use("/api", (req, res) => fail(res, 404, "This server has no such action."));

/* ---------- website ---------- */
app.get("/api.js", (req, res) => {
    const file = [path.join(SITE, "api.js"), path.join(__dirname, "api.js")].find(fs.existsSync);
    file ? res.sendFile(file) : res.status(404).end();
});
/* only web files are served, never server code, data or passwords */
app.use((req, res, next) => {
    const p = req.path.toLowerCase();
    const webFile = p === "/" || /\.(html|css|js|png|jpe?g|webp|gif|svg|ico)$/.test(p);
    webFile && !/server\.js|node_modules/.test(p) ? next() : res.status(404).end();
});
app.use(express.static(SITE));

app.use((error, req, res, next) => {
    console.log(error);
    fail(res, 500, "Server error: " + error.message);
});

app.listen(PORT, () => {
    console.log("SKYVERSE SERVER STARTED");
    console.log(`Open: http://localhost:${PORT}`);
    console.log(`Website folder: ${SITE}`);
    console.log(mailer ? "Email: on" : "Email: off (add EMAIL_USER and EMAIL_PASS to .env)");
}).on("error", e => console.log(e.code === "EADDRINUSE" ? "Already running. Close the other terminal first." : e.message));
