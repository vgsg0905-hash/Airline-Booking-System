const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const fs = require("fs");
const path = require("path");
require("dotenv").config();

const app = express();
const PORT = process.env.PORT || 4000;
const SECRET = process.env.JWT_SECRET;

if (!SECRET || SECRET.length < 32) {
    throw new Error("Please set a JWT_SECRET of at least 32 characters in .env");
}

app.use(express.json());
app.use(express.static(path.join(__dirname, "..", "frontend")));

const dataFolder = path.join(__dirname, "data");
const dataFile = path.join(dataFolder, "database.json");

if (!fs.existsSync(dataFolder)) {
    fs.mkdirSync(dataFolder);
}

if (!fs.existsSync(dataFile)) {
    fs.writeFileSync(
        dataFile,
        JSON.stringify({ users: [], bookings: [] }, null, 2)
    );
}

function readDB() {
    return JSON.parse(fs.readFileSync(dataFile, "utf8"));
}

function saveDB(data) {
    fs.writeFileSync(dataFile, JSON.stringify(data, null, 2));
}

function makeToken(user) {
    return jwt.sign(
        { id: user.id, email: user.email },
        SECRET,
        { expiresIn: "2h" }
    );
}

function authenticate(req, res, next) {
    const header = req.headers.authorization;

    if (!header || !header.startsWith("Bearer ")) {
        return res.status(401).json({
            message: "Please log in first."
        });
    }

    try {
        req.user = jwt.verify(header.split(" ")[1], SECRET);
        next();
    } catch {
        return res.status(401).json({
            message: "Your session expired. Please log in again."
        });
    }
}

/* HOME */

app.get("/api/health", (req, res) => {
    res.json({
        status: "success",
        message: "SKYVERSE backend is running!"
    });
});

/* REGISTER */

app.post("/api/auth/register", async (req, res) => {
    try {
        const { name, email, password } = req.body;

        if (!name || !email || !password || password.length < 8) {
            return res.status(400).json({
                message: "Enter your name, email and a password of at least 8 characters."
            });
        }

        const db = readDB();
        const cleanEmail = email.trim().toLowerCase();

        if (db.users.some(user => user.email === cleanEmail)) {
            return res.status(409).json({
                message: "This email is already registered."
            });
        }

        const user = {
            id: Date.now().toString(),
            name: name.trim(),
            email: cleanEmail,
            password: await bcrypt.hash(password, 12)
        };

        db.users.push(user);
        saveDB(db);

        res.status(201).json({
            message: "Account created successfully.",
            token: makeToken(user),
            user: {
                id: user.id,
                name: user.name,
                email: user.email
            }
        });
    } catch (error) {
        res.status(500).json({ message: "Registration failed." });
    }
});

/* LOGIN */

app.post("/api/auth/login", async (req, res) => {
    try {
        const { email, password } = req.body;
        const db = readDB();

        const user = db.users.find(
            item => item.email === String(email || "").trim().toLowerCase()
        );

        if (!user || !(await bcrypt.compare(password || "", user.password))) {
            return res.status(401).json({
                message: "Incorrect email or password."
            });
        }

        res.json({
            message: "Login successful.",
            token: makeToken(user),
            user: {
                id: user.id,
                name: user.name,
                email: user.email
            }
        });
    } catch {
        res.status(500).json({ message: "Login failed." });
    }
});

/* CURRENT USER */

app.get("/api/auth/me", authenticate, (req, res) => {
    const db = readDB();
    const user = db.users.find(item => item.id === req.user.id);

    if (!user) {
        return res.status(404).json({ message: "User not found." });
    }

    res.json({
        id: user.id,
        name: user.name,
        email: user.email
    });
});

/* SAMPLE FLIGHT SEARCH */

const flights = [
    {
        id: "SV 204",
        airline: "SKYVERSE AIR",
        from: "Delhi",
        to: "Dubai",
        depart: "09:35",
        arrive: "12:10",
        price: 12490,
        stops: 0,
        baggage: true
    },
    {
        id: "AI 887",
        airline: "AIR INDIA",
        from: "Delhi",
        to: "Dubai",
        depart: "06:20",
        arrive: "09:15",
        price: 13980,
        stops: 0,
        baggage: true
    },
    {
        id: "6E 1421",
        airline: "INDIGO",
        from: "Delhi",
        to: "Dubai",
        depart: "14:10",
        arrive: "17:25",
        price: 10850,
        stops: 0,
        baggage: false
    },
    {
        id: "SV 511",
        airline: "SKYVERSE AIR",
        from: "Delhi",
        to: "Dubai",
        depart: "19:40",
        arrive: "23:00",
        price: 9850,
        stops: 1,
        baggage: true
    }
];

app.get("/api/flights/search", (req, res) => {
    const from = req.query.from;
    const to = req.query.to;

    if (!from || !to || from === to) {
        return res.status(400).json({
            message: "Choose two different cities."
        });
    }

    const results = flights.map(flight => ({
        ...flight,
        from,
        to
    }));

    res.json({
        message: "Flight search successful.",
        flights: results
    });
});

/* CREATE BOOKING */

app.post("/api/bookings", authenticate, (req, res) => {
    const {
        passengerName,
        passengerEmail,
        flight,
        seat,
        total
    } = req.body;

    if (
        !passengerName ||
        !passengerEmail ||
        !flight ||
        !flight.id ||
        !Number.isFinite(Number(total)) ||
        Number(total) <= 0
    ) {
        return res.status(400).json({
            message: "Please provide valid booking details."
        });
    }

    const db = readDB();

    const booking = {
        bookingId: "SKY" + Date.now().toString().slice(-8),
        userId: req.user.id,
        passengerName,
        passengerEmail,
        flight,
        seat: seat || "Not selected",
        total: Number(total),
        status: "Demo booking confirmed",
        createdAt: new Date().toISOString()
    };

    db.bookings.unshift(booking);
    saveDB(db);

    res.status(201).json({
        message: "Booking saved successfully.",
        booking
    });
});

/* MY BOOKINGS */

app.get("/api/bookings/my", authenticate, (req, res) => {
    const db = readDB();

    const bookings = db.bookings.filter(
        booking => booking.userId === req.user.id
    );

    res.json({ bookings });
});

/* GET BOOKING */

app.get("/api/bookings/:id", authenticate, (req, res) => {
    const db = readDB();

    const booking = db.bookings.find(
        item =>
            item.bookingId === req.params.id &&
            item.userId === req.user.id
    );

    if (!booking) {
        return res.status(404).json({
            message: "Booking not found."
        });
    }

    res.json({ booking });
});

/* SAMPLE FLIGHT STATUS */

app.get("/api/flights/:id/status", (req, res) => {
    res.json({
        flight: req.params.id,
        status: "On time",
        departure: "09:35",
        arrival: "12:10",
        information: "Illustrative flight status, not live aviation data."
    });
});

/* START SERVER */

app.listen(PORT, () => {
    console.log("--------------------------------");
    console.log("SKYVERSE SERVER STARTED");
    console.log("--------------------------------");
    console.log(`Website: http://localhost:${PORT}`);
    console.log(`Backend: http://localhost:${PORT}/api/health`);
});