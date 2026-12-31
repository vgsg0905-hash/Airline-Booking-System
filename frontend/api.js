/* SKYVERSE API: connects the website to server.js */
const API = (() => {
    const read = () => { try { return JSON.parse(localStorage.getItem("sky_user")); } catch { return null; } };

    return {
        token: localStorage.getItem("sky_token"),

        async request(path, body) {
            let res;
            try {
                res = await fetch(" https://skyverse-backend-1.onrender.com/api" + path, {
                    method: body ? "POST" : "GET",
                    headers: {
                        "Content-Type": "application/json",
                        ...(this.token ? { Authorization: "Bearer " + this.token } : {})
                    },
                    body: body ? JSON.stringify(body) : undefined
                });
            } catch { throw new Error("Cannot reach the server. Is it running?"); }
            const data = await res.json().catch(() => ({}));
            if (res.status === 401 && !path.startsWith("/auth/login")) this.logout(); /* session expired */
            if (!res.ok) throw new Error(data.message || "Open the site from http://localhost:4000");
            return data;
        },

        saveSession(data) {
            this.token = data.token;
            localStorage.setItem("sky_token", data.token);
            localStorage.setItem("sky_user", JSON.stringify(data.user));
            return data;
        },
        getUser() { return read(); },
        logout() {
            this.token = null;
            localStorage.removeItem("sky_token");
            localStorage.removeItem("sky_user");
        },

        async register(name, email, password) { return this.saveSession(await this.request("/auth/register", { name, email, password })); },
        async login(email, password) { return this.saveSession(await this.request("/auth/login", { email, password })); },
        me() { return this.request("/auth/me"); },
        createBooking(details) { return this.request("/bookings", details); },
        myBookings() { return this.request("/bookings/my"); }
    };
})();
