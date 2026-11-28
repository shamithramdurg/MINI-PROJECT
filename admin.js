// ========================================
// ADMIN DASHBOARD
// Lists every user's schedule, with View and Edit.
// ========================================

App.ready(function () {

    const body = document.getElementById("loanList");
    const empty = document.getElementById("emptyState");
    const tableBox = document.querySelector(".list-table");
    const search = document.getElementById("search");
    const stats = document.getElementById("stats");

    const loans = Store.listLoans().sort(function (a, b) {
        return b.createdAt.localeCompare(a.createdAt);
    });

    const customers = Store.listCustomers();

    // ---- summary numbers ----

    const totalPrincipal = loans.reduce(function (sum, loan) {
        return sum + loan.principal;
    }, 0);

    stats.innerHTML = `
        <div class="stat">
            <span class="stat-value">${customers.length}</span>
            <span class="stat-label">Registered users</span>
        </div>
        <div class="stat">
            <span class="stat-value">${loans.length}</span>
            <span class="stat-label">Schedules</span>
        </div>
        <div class="stat">
            <span class="stat-value">${formatCurrency(totalPrincipal)}</span>
            <span class="stat-label">Total principal</span>
        </div>
    `;

    // ---- table ----

    function render() {

        const term = search.value.trim().toLowerCase();

        body.innerHTML = "";

        const shown = loans.filter(function (loan) {

            const owner = Store.findUser(loan.userId);

            if (!term) {
                return true;
            }

            return owner &&
                (owner.name.toLowerCase().includes(term) ||
                 owner.email.toLowerCase().includes(term));
        });

        if (shown.length === 0) {

            tableBox.hidden = true;
            empty.hidden = false;

            empty.textContent = loans.length === 0
                ? "No schedules yet. Use Create Schedule to add the first one."
                : "No schedules match that search.";

            return;
        }

        tableBox.hidden = false;
        empty.hidden = true;

        shown.forEach(function (loan, index) {

            const owner = Store.findUser(loan.userId);
            const id = encodeURIComponent(loan.id);

            const row = document.createElement("tr");

            row.innerHTML = `
                <td>${index + 1}</td>
                <td class="user-cell">
                    <strong>${owner ? escapeHtml(owner.name) : "Removed user"}</strong>
                    <small>${owner ? escapeHtml(owner.email) : ""}</small>
                </td>
                <td>${formatCurrency(loan.principal)}</td>
                <td>${loan.annualRate}%</td>
                <td>${loan.tenureMonths} months</td>
                <td>${frequencyLabel(loan.frequency)}</td>
                <td>${formatCurrency(loan.emi)}</td>
                <td>${formatDate(loan.startDate)}</td>
                <td class="actions-cell">
                    <a class="btn btn-small btn-secondary"
                       href="schedule.html?id=${id}">View</a>
                    <a class="btn btn-small"
                       href="loan.html?id=${id}">Edit</a>
                </td>
            `;

            body.appendChild(row);
        });
    }

    search.addEventListener("input", render);

    render();
});
