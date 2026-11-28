// ========================================
// CREATE / EDIT A SCHEDULE (admin only)
// loan.html            -> create
// loan.html?id=<id>    -> edit that schedule
// ========================================

App.ready(function () {

    const form = document.getElementById("loanForm");
    const message = document.getElementById("formMessage");
    const title = document.getElementById("formTitle");
    const saveButton = document.getElementById("saveButton");
    const customerSelect = document.getElementById("customer");

    const editId = new URLSearchParams(window.location.search).get("id");
    const existing = editId ? Store.getLoan(editId) : null;

    function lockForm(text) {

        message.textContent = text;

        form.querySelectorAll("input, select, button").forEach(function (field) {
            field.disabled = true;
        });
    }

    // ---- fill the user list ----

    const customers = Store.listCustomers();

    customers.forEach(function (customer) {

        const option = document.createElement("option");

        option.value = customer.id;
        option.textContent = customer.name + " (" + customer.email + ")";

        customerSelect.appendChild(option);
    });

    // ---- create or edit mode ----

    if (editId && !existing) {
        title.textContent = "Edit Schedule";
        lockForm("That schedule was not found.");
        return;
    }

    if (existing) {

        title.textContent = "Edit Schedule";
        saveButton.textContent = "Save changes";

        customerSelect.value = existing.userId;
        document.getElementById("principal").value = existing.principal;
        document.getElementById("interest").value = existing.annualRate;
        document.getElementById("tenure").value = existing.tenureMonths;
        document.getElementById("frequency").value = existing.frequency;
        document.getElementById("startDate").value = existing.startDate;

    } else if (customers.length === 0) {

        lockForm("No users have registered yet. Ask users to register first, then create their schedules here.");
        return;
    }

    // ---- save ----

    form.addEventListener("submit", function (event) {

        event.preventDefault();

        message.textContent = "";

        const loan = {
            userId: customerSelect.value,
            principal: parseFloat(document.getElementById("principal").value),
            annualRate: parseFloat(document.getElementById("interest").value),
            tenureMonths: Number(document.getElementById("tenure").value),
            frequency: document.getElementById("frequency").value,
            startDate: document.getElementById("startDate").value
        };

        if (!loan.userId) {
            message.textContent = "Choose a user for this schedule.";
            customerSelect.focus();
            return;
        }

        const problems = Calc.validateLoan(loan);

        if (problems.length > 0) {
            message.textContent = problems.join(" ");
            return;
        }

        loan.emi = Calc.buildSchedule(loan).emi;

        if (existing) {
            loan.id = existing.id;
        }

        const result = Store.saveLoan(loan);

        if (!result.ok) {
            message.textContent = result.error;
            return;
        }

        window.location.href =
            "schedule.html?id=" + encodeURIComponent(result.loan.id);
    });
});
