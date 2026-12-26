// ========================================
// REGISTER + LOGIN (user and admin pages)
// The form's data-role attribute decides which one it is.
// ========================================

App.ready(function () {

    setupRegister();
    setupLogin();

});


// ----------------------------------------
// REGISTER
// ----------------------------------------

function setupRegister() {

    const form = document.getElementById("registerForm");

    if (!form) {
        return;
    }

    const role = form.dataset.role;
    const message = document.getElementById("registerMessage");
    const passwordInput = document.getElementById("password");
    const rules = document.querySelectorAll("#pwRules li");

    // Tick off each password rule as it is met.
    function updateRules() {

        const checks = Store.passwordChecks(passwordInput.value);

        rules.forEach(function (item) {
            item.classList.toggle("ok", Boolean(checks[item.dataset.rule]));
        });
    }

    passwordInput.addEventListener("input", updateRules);
    updateRules();

    form.addEventListener("submit", function (event) {

        event.preventDefault();

        message.textContent = "";

        const confirmPassword =
            document.getElementById("confirmPassword").value;

        if (!Store.passwordIsValid(passwordInput.value)) {
            message.textContent =
                "Password needs 8+ characters with letters, numbers and a special character, and no spaces.";
            passwordInput.focus();
            return;
        }

        if (passwordInput.value !== confirmPassword) {
            message.textContent = "Passwords do not match.";
            document.getElementById("confirmPassword").focus();
            return;
        }

        const codeInput = document.getElementById("adminCode");

        const result = Store.register({
            name: document.getElementById("name").value,
            email: document.getElementById("email").value,
            password: passwordInput.value,
            role: role,
            adminCode: codeInput ? codeInput.value : ""
        });

        if (!result.ok) {
            message.textContent = result.error;
            return;
        }

        // Lock the form while the popup is on screen.
        form.querySelectorAll("input, button").forEach(function (field) {
            field.disabled = true;
        });

        showPopup(
            "Registration successful",
            "Taking you to the login page.",
            3000,
            function () {
                window.location.href =
                    role === "admin" ? "admin-login.html" : "login.html";
            }
        );
    });
}


// ----------------------------------------
// LOGIN
// ----------------------------------------

function setupLogin() {

    const form = document.getElementById("loginForm");

    if (!form) {
        return;
    }

    const role = form.dataset.role;
    const message = document.getElementById("loginMessage");

    form.addEventListener("submit", function (event) {

        event.preventDefault();

        message.textContent = "";

        const result = Store.login(
            document.getElementById("loginEmail").value,
            document.getElementById("loginPassword").value,
            role
        );

        if (!result.ok) {
            message.textContent = result.error;
            return;
        }

        window.location.href = dashboardFor(result.user);
    });
}
