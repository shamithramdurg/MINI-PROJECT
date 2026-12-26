// ========================================
// STORE: users, session and loan schedules
//
// Everything is kept in this browser (localStorage), so users and the
// admin must use the same browser. All data access goes through this
// file, so it can later be swapped for fetch() calls to the Node API.
// ========================================

const Store = (function () {

    // Anyone registering as admin must enter this code.
    // Change it here before sharing the project.
    const ADMIN_ACCESS_CODE = "ADMIN-2026";

    const USERS_KEY = "isg_users";
    const LOANS_KEY = "isg_loans";
    const SESSION_KEY = "isg_session";
    const PAYMENTS_KEY = "isg_payments";

    // ---- small helpers ----

    function read(key) {
        try {
            const value = JSON.parse(localStorage.getItem(key));
            return Array.isArray(value) ? value : [];
        } catch (error) {
            return [];
        }
    }

    function write(key, value) {
        localStorage.setItem(key, JSON.stringify(value));
    }

    function uid() {
        return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    }

    // ---- SHA-256 (passwords are stored as salted hashes, never as text) ----

    function sha256(text) {
        const K = [
            0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
            0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
            0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
            0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
            0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
            0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
            0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
            0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
        ];

        const H = [
            0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
            0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
        ];

        const bytes = Array.from(new TextEncoder().encode(text));
        const bitLength = bytes.length * 8;

        bytes.push(0x80);
        while (bytes.length % 64 !== 56) {
            bytes.push(0);
        }
        for (let i = 7; i >= 0; i--) {
            bytes.push(i >= 4 ? 0 : (bitLength >>> (i * 8)) & 0xff);
        }

        const rotr = function (x, n) { return (x >>> n) | (x << (32 - n)); };

        for (let offset = 0; offset < bytes.length; offset += 64) {
            const w = new Array(64);

            for (let i = 0; i < 16; i++) {
                w[i] = (bytes[offset + i * 4] << 24) |
                       (bytes[offset + i * 4 + 1] << 16) |
                       (bytes[offset + i * 4 + 2] << 8) |
                        bytes[offset + i * 4 + 3];
            }

            for (let i = 16; i < 64; i++) {
                const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
                const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
                w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
            }

            let a = H[0], b = H[1], c = H[2], d = H[3];
            let e = H[4], f = H[5], g = H[6], h = H[7];

            for (let i = 0; i < 64; i++) {
                const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
                const ch = (e & f) ^ (~e & g);
                const t1 = (h + S1 + ch + K[i] + w[i]) | 0;
                const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
                const maj = (a & b) ^ (a & c) ^ (b & c);
                const t2 = (S0 + maj) | 0;

                h = g; g = f; f = e;
                e = (d + t1) | 0;
                d = c; c = b; b = a;
                a = (t1 + t2) | 0;
            }

            H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0;
            H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0;
            H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0;
            H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
        }

        return H.map(function (x) {
            return (x >>> 0).toString(16).padStart(8, "0");
        }).join("");
    }

    function hashPassword(password, salt) {
        return sha256(salt + ":" + password);
    }

    // ---- password rules ----

    // Returns which rules a password meets, e.g. { length: true, ... }
    function passwordChecks(password) {
        return {
            length: password.length >= 8,
            letter: /[A-Za-z]/.test(password),
            number: /[0-9]/.test(password),
            special: /[^A-Za-z0-9\s]/.test(password),
            noSpace: !/\s/.test(password)
        };
    }

    function passwordIsValid(password) {
        const checks = passwordChecks(password);
        return Object.keys(checks).every(function (key) { return checks[key]; });
    }

    // ---- session (per tab, so admin and a user can be open side by side) ----

    function currentUser() {
        const id = sessionStorage.getItem(SESSION_KEY);

        if (!id) {
            return null;
        }

        return read(USERS_KEY).find(function (u) { return u.id === id; }) || null;
    }

    function logout() {
        sessionStorage.removeItem(SESSION_KEY);
    }

    // ---- accounts ----

    function register(details) {
        const name = String(details.name || "").trim();
        const email = String(details.email || "").trim().toLowerCase();
        const password = String(details.password || "");
        const role = details.role === "admin" ? "admin" : "user";

        if (name.length < 2) {
            return { ok: false, error: "Enter your full name." };
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            return { ok: false, error: "Enter a valid email address." };
        }

        if (!passwordIsValid(password)) {
            return {
                ok: false,
                error: "Password needs 8+ characters with letters, numbers and a special character, and no spaces."
            };
        }

        if (role === "admin" && details.adminCode !== ADMIN_ACCESS_CODE) {
            return { ok: false, error: "The admin access code is not correct." };
        }

        const users = read(USERS_KEY);

        if (users.some(function (u) { return u.email === email; })) {
            return { ok: false, error: "An account with this email already exists." };
        }

        const salt = uid();

        users.push({
            id: uid(),
            name: name,
            email: email,
            role: role,
            salt: salt,
            passHash: hashPassword(password, salt),
            createdAt: new Date().toISOString()
        });

        write(USERS_KEY, users);

        return { ok: true };
    }

    function login(email, password, role) {
        const cleanEmail = String(email || "").trim().toLowerCase();
        const user = read(USERS_KEY).find(function (u) { return u.email === cleanEmail; });

        if (!user || user.passHash !== hashPassword(String(password || ""), user.salt)) {
            return { ok: false, error: "Invalid email or password." };
        }

        if (user.role !== role) {
            return {
                ok: false,
                error: user.role === "admin"
                    ? "This is an admin account. Use the admin login."
                    : "This is a user account. Use the user login."
            };
        }

        sessionStorage.setItem(SESSION_KEY, user.id);

        return { ok: true, user: user };
    }

    // Customers an admin can create schedules for.
    function listCustomers() {
        const me = currentUser();

        if (!me || me.role !== "admin") {
            return [];
        }

        return read(USERS_KEY).filter(function (u) { return u.role === "user"; });
    }

    function findUser(id) {
        return read(USERS_KEY).find(function (u) { return u.id === id; }) || null;
    }

    // ---- loan schedules (role rules live here) ----

    // Admin: every schedule. User: only their own.
    function listLoans() {
        const me = currentUser();

        if (!me) {
            return [];
        }

        const loans = read(LOANS_KEY);

        return me.role === "admin"
            ? loans
            : loans.filter(function (l) { return l.userId === me.id; });
    }

    function getLoan(id) {
        return listLoans().find(function (l) { return l.id === id; }) || null;
    }

    // Only admins can create or edit. Pass an id to edit, omit it to create.
    function saveLoan(loan) {
        const me = currentUser();

        if (!me || me.role !== "admin") {
            return { ok: false, error: "Only an admin can create or edit schedules." };
        }

        if (!findUser(loan.userId)) {
            return { ok: false, error: "Choose a customer for this schedule." };
        }

        const loans = read(LOANS_KEY);
        const now = new Date().toISOString();
        let saved;

        if (loan.id) {
            const index = loans.findIndex(function (l) { return l.id === loan.id; });

            if (index === -1) {
                return { ok: false, error: "That schedule no longer exists." };
            }

            // Payments are tied to installment numbers and dates, so the
            // terms cannot change once any installment has been paid.
            const old = loans[index];
            const hasPayments = read(PAYMENTS_KEY).some(function (p) { return p.loanId === old.id; });
            const termsChanged = ["userId", "principal", "annualRate", "tenureMonths", "frequency", "startDate"]
                .some(function (k) { return old[k] !== loan[k]; });

            if (hasPayments && termsChanged) {
                return {
                    ok: false,
                    error: "Installments have already been paid on this schedule, so its terms can no longer be changed. Delete the schedule and create a new one instead."
                };
            }

            saved = Object.assign({}, loans[index], loan, { updatedAt: now });
            loans[index] = saved;
        } else {
            saved = Object.assign({}, loan, {
                id: uid(),
                createdBy: me.id,
                createdAt: now,
                updatedAt: now
            });
            loans.push(saved);
        }

        write(LOANS_KEY, loans);

        return { ok: true, loan: saved };
    }

    // Admin only. Removes the schedule and every payment recorded on it.
    function deleteLoan(id) {
        const me = currentUser();

        if (!me || me.role !== "admin") {
            return { ok: false, error: "Only an admin can delete schedules." };
        }

        const loans = read(LOANS_KEY);

        if (!loans.some(function (l) { return l.id === id; })) {
            return { ok: false, error: "That schedule no longer exists." };
        }

        write(LOANS_KEY, loans.filter(function (l) { return l.id !== id; }));
        write(PAYMENTS_KEY, read(PAYMENTS_KEY).filter(function (p) { return p.loanId !== id; }));

        return { ok: true };
    }

    // ---- payments ----

    // Payments on one schedule (only if this person may see the schedule).
    function listPayments(loanId) {
        if (!getLoan(loanId)) {
            return [];
        }

        return read(PAYMENTS_KEY).filter(function (p) { return p.loanId === loanId; });
    }

    // Payments on every schedule this person may see, keyed by loan id.
    function paymentsByLoan() {
        const allowed = {};

        listLoans().forEach(function (l) { allowed[l.id] = true; });

        const result = {};

        read(PAYMENTS_KEY).forEach(function (p) {
            if (allowed[p.loanId]) {
                (result[p.loanId] = result[p.loanId] || []).push(p);
            }
        });

        return result;
    }

    // A user pays their own next unpaid installment. This is a simulated
    // payment: no gateway is called, the record is just saved.
    function payInstallment(loanId, installmentNo, method) {
        const me = currentUser();

        if (!me || me.role !== "user") {
            return { ok: false, error: "Only the schedule's user can make payments." };
        }

        const loan = getLoan(loanId);

        if (!loan) {
            return { ok: false, error: "That schedule was not found." };
        }

        if (!Calc.PAYMENT_METHODS[method]) {
            return { ok: false, error: "Choose a payment method." };
        }

        const plan = Calc.buildSchedule(loan);
        const today = Calc.toISO(new Date());
        const payments = read(PAYMENTS_KEY).filter(function (p) { return p.loanId === loanId; });
        const state = Calc.installmentStatuses(plan, payments, today);
        const item = state.items.find(function (i) { return i.row.no === installmentNo; });

        if (!item) {
            return { ok: false, error: "That installment does not exist." };
        }

        if (item.status === "paid") {
            return { ok: false, error: "This installment is already paid." };
        }

        if (!item.isNext) {
            return { ok: false, error: "Pay the earlier installments first." };
        }

        const bill = Calc.paymentBreakdown(item.row.installment, item.row.dueDate, today, method);

        const record = Object.assign({
            id: uid(),
            loanId: loanId,
            userId: me.id,
            installmentNo: installmentNo,
            method: method,
            paidOn: today,
            paidAt: new Date().toISOString(),
            reference: "PAY" + Date.now().toString(36).toUpperCase()
        }, bill);

        const all = read(PAYMENTS_KEY);

        all.push(record);
        write(PAYMENTS_KEY, all);

        return { ok: true, payment: record };
    }

    return {
        deleteLoan: deleteLoan,
        listPayments: listPayments,
        paymentsByLoan: paymentsByLoan,
        payInstallment: payInstallment,
        passwordChecks: passwordChecks,
        passwordIsValid: passwordIsValid,
        currentUser: currentUser,
        logout: logout,
        register: register,
        login: login,
        listCustomers: listCustomers,
        findUser: findUser,
        listLoans: listLoans,
        getLoan: getLoan,
        saveLoan: saveLoan,
        _sha256: sha256
    };

})();

if (typeof module !== "undefined") {
    module.exports = Store;
}
