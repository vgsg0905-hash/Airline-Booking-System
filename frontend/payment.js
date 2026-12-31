/* SKYPAY: payment gateway PROTOTYPE. No real money moves; only test details are accepted.
   Use:  const receipt = await SkyPay.open({ amount: 4410, description: "DEL to BOM" });  */
const SkyPay = (() => {
    const CARDS = { "4111111111111111": true, "4000000000000002": false };
    const UPI = { "success@test": true, "fail@test": false };

    function check(method, v) {
        if (method === "upi") {
            const id = v.upi.trim().toLowerCase();
            if (!(id in UPI)) return { error: "Use success@test or fail@test." };
            return UPI[id] ? { detail: id } : { error: "Payment declined." };
        }
        const number = v.card.replace(/\s/g, "");
        if (!(number in CARDS)) return { error: "Use a test card only. Never type a real card." };
        const m = /^(0[1-9]|1[0-2])\/(\d{2})$/.exec(v.expiry.trim());
        if (!m || new Date(2000 + Number(m[2]), Number(m[1]), 1) <= new Date()) return { error: "Expiry is invalid (MM/YY)." };
        if (!/^\d{3}$/.test(v.cvv)) return { error: "CVV must be 3 digits." };
        return CARDS[number] ? { detail: "card ending " + number.slice(-4) } : { error: "Payment declined." };
    }

    function open({ amount, description = "" }) {
        return new Promise((resolve, reject) => {
            if (!(amount > 0)) return reject(new Error("Invalid amount."));
            const box = document.createElement("dialog");
            box.style.cssText = "border:0;border-radius:12px;padding:20px;width:min(320px,85vw);font-family:system-ui";
            const field = "display:block;width:100%;box-sizing:border-box;padding:10px;margin:6px 0";
            box.innerHTML = `
              <h3 style="margin:0">SkyPay <small>(test mode)</small></h3>
              <p data-desc></p><h2 data-amount></h2>
              <form autocomplete="off">
                <label><input type="radio" name="method" value="card" checked> Card</label>
                <label><input type="radio" name="method" value="upi"> UPI</label>
                <div data-card>
                  <input name="card" placeholder="4111 1111 1111 1111" style="${field}">
                  <input name="expiry" placeholder="MM/YY" style="${field}">
                  <input name="cvv" placeholder="CVV" maxlength="3" style="${field}">
                </div>
                <div data-upi hidden><input name="upi" placeholder="success@test" style="${field}"></div>
                <p data-error role="alert" style="color:#b91c1c;min-height:1.2em"></p>
                <button data-pay style="${field};background:#1d4ed8;color:#fff;border:0">Pay</button>
                <button type="button" data-cancel style="${field}">Cancel</button>
              </form>`;
            const q = s => box.querySelector(s);
            const form = q("form");
            q("[data-desc]").textContent = description;
            q("[data-amount]").textContent = "₹" + amount.toLocaleString("en-IN");
            form.onchange = () => {
                const upi = form.elements.method.value === "upi";
                q("[data-card]").hidden = upi;
                q("[data-upi]").hidden = !upi;
            };

            let timer;
            const close = () => { clearTimeout(timer); box.close(); box.remove(); };
            const cancel = () => { close(); reject(new Error("Payment cancelled.")); };
            q("[data-cancel]").onclick = cancel;
            box.oncancel = e => { e.preventDefault(); cancel(); }; /* Esc key */

            form.onsubmit = e => {
                e.preventDefault();
                const method = form.elements.method.value;
                const values = Object.fromEntries(new FormData(form));
                q("[data-pay]").disabled = true; /* stops double payment */
                q("[data-error]").textContent = "Processing…";
                timer = setTimeout(() => {
                    const result = check(method, values);
                    if (result.error) {
                        q("[data-error]").textContent = result.error;
                        q("[data-pay]").disabled = false;
                        return;
                    }
                    close();
                    resolve({ paymentId: "PAY_TEST_" + Date.now(), amount, method, detail: result.detail, status: "paid" });
                }, 1200);
            };
            document.body.appendChild(box);
            box.showModal();
        });
    }
    return { open };
})();