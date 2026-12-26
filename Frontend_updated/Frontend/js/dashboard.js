// ========================================
// USER DASHBOARD (read-only)
// Shows only the signed-in user's own schedules.
// ========================================

App.ready(function () {

    const body = document.getElementById("loanList");
    const empty = document.getElementById("emptyState");
    const tableBox = document.querySelector(".list-table");

    // Store.listLoans() already limits a user to their own schedules.
    const loans = Store.listLoans().sort(function (a, b) {
        return b.createdAt.localeCompare(a.createdAt);
    });

    if (loans.length === 0) {
        empty.hidden = false;
        tableBox.hidden = true;
        return;
    }

    loans.forEach(function (loan, index) {

        const row = document.createElement("tr");

        row.innerHTML = `
            <td>${index + 1}</td>
            <td>${formatCurrency(loan.principal)}</td>
            <td>${loan.annualRate}%</td>
            <td>${loan.tenureMonths} months</td>
            <td>${frequencyLabel(loan.frequency)}</td>
            <td>${formatCurrency(loan.emi)}</td>
            <td>${formatDate(loan.startDate)}</td>
            <td>
                <a class="btn btn-small"
                   href="schedule.html?id=${encodeURIComponent(loan.id)}">
                    View
                </a>
            </td>
        `;

        body.appendChild(row);
    });
});
