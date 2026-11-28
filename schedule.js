// ========================================
// SCHEDULE + REPORT (read-only view)
// Used by schedule.html and report.html: ?id=<loan id>
// A user can only open their own; an admin can open any.
// ========================================

function summaryHtml(loan, owner, plan) {

    return `
        <dl>
            <div>
                <dt>User</dt>
                <dd>
                    ${owner ? escapeHtml(owner.name) : "Removed user"}
                    <small>${owner ? escapeHtml(owner.email) : ""}</small>
                </dd>
            </div>
            <div>
                <dt>Principal</dt>
                <dd>${formatCurrency(loan.principal)}</dd>
            </div>
            <div>
                <dt>Interest rate</dt>
                <dd>${loan.annualRate}% a year</dd>
            </div>
            <div>
                <dt>Tenure</dt>
                <dd>${loan.tenureMonths} months</dd>
            </div>
            <div>
                <dt>Frequency</dt>
                <dd>${frequencyLabel(loan.frequency)} (${plan.count} installments)</dd>
            </div>
            <div>
                <dt>Starts on</dt>
                <dd>${formatDate(loan.startDate)}</dd>
            </div>
            <div>
                <dt>Installment</dt>
                <dd>${formatCurrency(plan.emi)}</dd>
            </div>
            <div>
                <dt>Total interest</dt>
                <dd>${formatCurrency(plan.totalInterest)}</dd>
            </div>
            <div>
                <dt>Total payment</dt>
                <dd>${formatCurrency(plan.totalPayment)}</dd>
            </div>
        </dl>
    `;
}

function scheduleRowsHtml(loan, plan) {

    const rows = plan.rows.map(function (row) {

        return `
            <tr>
                <td>${row.no}</td>
                <td>${formatDate(row.dueDate)}</td>
                <td>${formatCurrency(row.installment)}</td>
                <td>${formatCurrency(row.principal)}</td>
                <td>${formatCurrency(row.interest)}</td>
                <td>${formatCurrency(row.balance)}</td>
            </tr>
        `;
    }).join("");

    const totals = `
        <tr>
            <th colspan="2">Total</th>
            <th>${formatCurrency(plan.totalPayment)}</th>
            <th>${formatCurrency(loan.principal)}</th>
            <th>${formatCurrency(plan.totalInterest)}</th>
            <th>${formatCurrency(0)}</th>
        </tr>
    `;

    return rows + totals;
}

App.ready(function () {

    const id = new URLSearchParams(window.location.search).get("id");

    // Store.getLoan() returns null for a schedule this person may not see.
    const loan = id ? Store.getLoan(id) : null;

    const scheduleBody = document.getElementById("scheduleBody");
    const reportDetails = document.getElementById("reportDetails");
    const notFound = document.getElementById("notFound");

    if (!loan) {

        notFound.hidden = false;

        if (reportDetails) {
            document.querySelector(".report .btn").hidden = true;
        }

        return;
    }

    const owner = Store.findUser(loan.userId);
    const plan = Calc.buildSchedule(loan);
    const user = Store.currentUser();

    // ---- schedule page ----

    if (scheduleBody) {

        document.getElementById("content").hidden = false;
        document.getElementById("summary").innerHTML = summaryHtml(loan, owner, plan);
        scheduleBody.innerHTML = scheduleRowsHtml(loan, plan);

        document.getElementById("reportLink").href =
            "report.html?id=" + encodeURIComponent(loan.id);

        // Only admins get an edit link; users have none.
        if (user.role === "admin") {

            const edit = document.getElementById("editLink");

            edit.href = "loan.html?id=" + encodeURIComponent(loan.id);
            edit.hidden = false;
        }
    }

    // ---- report page ----

    if (reportDetails) {

        reportDetails.innerHTML = `
            <div class="summary">${summaryHtml(loan, owner, plan)}</div>

            <div class="table-container">
                <table>
                    <thead>
                        <tr>
                            <th>No.</th>
                            <th>Due Date</th>
                            <th>Installment</th>
                            <th>Principal</th>
                            <th>Interest</th>
                            <th>Balance</th>
                        </tr>
                    </thead>
                    <tbody>${scheduleRowsHtml(loan, plan)}</tbody>
                </table>
            </div>
        `;
    }
});
