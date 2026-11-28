// ========================================
// INSTALLMENT SCHEDULE GENERATOR
// Shared page helpers (load after calc.js and store.js)
// ========================================

// ----------------------------------------
// FORMATTING
// ----------------------------------------

function escapeHtml(value) {
    return String(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function formatCurrency(amount) {
    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        minimumFractionDigits: 2
    }).format(amount);
}

// Takes "YYYY-MM-DD" and returns dd/mm/yyyy
function formatDate(iso) {
    return Calc.parseISO(iso).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric"
    });
}

function frequencyLabel(frequency) {
    return Calc.FREQUENCY_LABELS[frequency] || frequency;
}


// ----------------------------------------
// POPUP (auto-closing message)
// ----------------------------------------

function showPopup(title, message, milliseconds, onClose) {

    const overlay = document.createElement("div");
    overlay.className = "popup-overlay";

    overlay.innerHTML = `
        <div class="popup" role="status" aria-live="assertive">
            <div class="popup-icon" aria-hidden="true">&#10003;</div>
            <h3>${escapeHtml(title)}</h3>
            <p>${escapeHtml(message)}</p>
            <div class="popup-timer" aria-hidden="true">
                <span style="animation-duration: ${milliseconds}ms"></span>
            </div>
        </div>
    `;

    document.body.appendChild(overlay);

    window.setTimeout(function () {

        overlay.remove();

        if (onClose) {
            onClose();
        }

    }, milliseconds);
}


// ----------------------------------------
// SHOW / HIDE PASSWORD
// ----------------------------------------

function initPasswordToggles() {

    document.querySelectorAll(".password-field").forEach(function (field) {

        const input = field.querySelector("input");
        const button = field.querySelector(".toggle-password");

        if (!input || !button) {
            return;
        }

        button.addEventListener("click", function () {

            const show = input.type === "password";

            input.type = show ? "text" : "password";

            button.textContent = show ? "Hide" : "Show";
            button.setAttribute("aria-pressed", String(show));
            button.setAttribute(
                "aria-label",
                show ? "Hide password" : "Show password"
            );
        });
    });
}


// ----------------------------------------
// PAGE ACCESS (set data-require on <body>)
//   "user"  -> only user accounts
//   "admin" -> only admin accounts
//   "any"   -> any signed-in account
// ----------------------------------------

function pageAccessAllowed() {

    const required = document.body.dataset.require;

    if (!required) {
        return true;
    }

    const user = Store.currentUser();

    if (!user) {
        window.location.replace(
            required === "admin" ? "admin-login.html" : "login.html"
        );
        return false;
    }

    if (required === "admin" && user.role !== "admin") {
        window.location.replace("dashboard.html");
        return false;
    }

    if (required === "user" && user.role !== "user") {
        window.location.replace("admin-dashboard.html");
        return false;
    }

    return true;
}

function dashboardFor(user) {
    return user && user.role === "admin"
        ? "admin-dashboard.html"
        : "dashboard.html";
}

// Fills <nav data-app-nav> with links for the signed-in role.
function renderNav() {

    const nav = document.querySelector("nav[data-app-nav]");
    const user = Store.currentUser();

    if (!nav || !user) {
        return;
    }

    const links = [
        { href: dashboardFor(user), text: "Dashboard" }
    ];

    if (user.role === "admin") {
        links.push({ href: "loan.html", text: "New Schedule" });
    }

    links.push({ href: "index.html", text: "Logout", logout: true });

    const fragment = document.createDocumentFragment();

    links.forEach(function (item) {

        const link = document.createElement("a");

        link.href = item.href;
        link.textContent = item.text;

        if (item.logout) {
            link.addEventListener("click", function () {
                Store.logout();
            });
        }

        fragment.appendChild(link);
    });

    nav.prepend(fragment);
}

function displayUserName() {

    const element = document.getElementById("userName");
    const user = Store.currentUser();

    if (element && user) {
        element.textContent = user.name;
    }
}

// Pages call App.ready(fn). fn only runs if the person may see the page.
const App = {

    ready: function (fn) {

        const start = function () {

            initPasswordToggles();

            if (!pageAccessAllowed()) {
                return;
            }

            renderNav();
            displayUserName();

            if (fn) {
                fn();
            }
        };

        if (document.readyState === "loading") {
            document.addEventListener("DOMContentLoaded", start);
        } else {
            start();
        }
    }
};

// Back button after logout must not show a cached private page.
window.addEventListener("pageshow", function (event) {

    if (event.persisted) {
        pageAccessAllowed();
    }
});
