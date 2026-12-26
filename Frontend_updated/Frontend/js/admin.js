// ========================================
// ADMIN DASHBOARD
// Lists every user's schedule with installment status, plus View, Edit and Delete.
// ========================================

App.ready(function () {

    const body = document.getElementById("loanList");
    const empty = document.getElementById("emptyState");
    const tableBox = document.querySelector(".list-table");
    const search = document.getElementById("search");
    const stats = document.getElementById("stats");

    const statusFilter = document.getElementById("statusFilter");

    let loans = [];
    let infoById = {};

    const customers = Store.listCustomers();

    // Reads loans and payments fresh, and works out each schedule's status.
    function load() {

        loans = Store.listLoans().sort(function (a, b) {
            return b.createdAt.localeCompare(a.createdAt);
        });

        const payments = Store.paymentsByLoan();
        const today = Calc.toISO(new Date());

        infoById = {};

        loans.forEach(function (loan) {

            const paid = payments[loan.id] || [];
            const state = Calc.installmentStatuses(Calc.buildSchedule(loan), paid, today);
            const next = state.items.find(function (i) { return i.isNext; });

            infoById[loan.id] = {
                state: state,
                next: next || null,
                collected: paid.reduce(function (t, p) { return Calc.round2(t + p.total); }, 0),
                fees: paid.reduce(function (t, p) {
                    return Calc.round2(t + p.lateFee + p.convenienceFee + p.gst);
                }, 0)
            };
        });
    }

    function category(info) {
        if (info.state.completed) { return "completed"; }
        if (info.state.overdue > 0) { return "overdue"; }
        if (info.state.paid === 0) { return "notstarted"; }
        return "progress";
    }

    // ---- summary numbers ----

    function renderStats() {

        const totalPrincipal = loans.reduce(function (sum, loan) {
            return sum + loan.principal;
        }, 0);

        const ids = Object.keys(infoById);
        const overdue = ids.reduce(function (t, id) { return t + infoById[id].state.overdue; }, 0);
        const collected = ids.reduce(function (t, id) { return Calc.round2(t + infoById[id].collected); }, 0);
        const fees = ids.reduce(function (t, id) { return Calc.round2(t + infoById[id].fees); }, 0);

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
            <div class="stat stat-warn">
                <span class="stat-value">${overdue}</span>
                <span class="stat-label">Overdue installments</span>
            </div>
            <div class="stat">
                <span class="stat-value">${formatCurrency(collected)}</span>
                <span class="stat-label">Collected (incl. ${formatCurrency(fees)} fees)</span>
            </div>
        `;
    }

    // ---- delete (confirmation dialog) ----

    function confirmDelete(loan) {

        const owner = Store.findUser(loan.userId);
        const paid = infoById[loan.id].state.paid;
        const overlay = document.createElement("div");

        overlay.className = "modal-overlay";

        overlay.innerHTML = `
            <div class="modal" role="alertdialog" aria-modal="true" aria-labelledby="delTitle">
                <h3 id="delTitle">Delete this schedule?</h3>
                <p>
                    ${formatCurrency(loan.principal)} for
                    <strong>${owner ? escapeHtml(owner.name) : "a removed user"}</strong>.
                    ${paid > 0
                        ? "<strong>" + paid + " paid installment(s) and their payment records will be deleted too.</strong>"
                        : "No payments have been made on it."}
                    This cannot be undone.
                </p>
                <p class="form-message" id="delMessage" role="alert"></p>
                <div class="modal-actions">
                    <button type="button" class="btn btn-secondary" id="delCancel">Cancel</button>
                    <button type="button" class="btn btn-danger" id="delConfirm">Delete schedule</button>
                </div>
            </div>
        `;

        document.body.appendChild(overlay);

        const close = function () { overlay.remove(); };

        overlay.querySelector("#delCancel").addEventListener("click", close);
        overlay.addEventListener("click", function (e) { if (e.target === overlay) { close(); } });

        overlay.querySelector("#delConfirm").addEventListener("click", function () {

            const result = Store.deleteLoan(loan.id);

            if (!result.ok) {
                overlay.querySelector("#delMessage").textContent = result.error;
                return;
            }

            close();
            refresh();
        });

        overlay.querySelector("#delCancel").focus();
    }

    // ---- table ----

    function render() {

        const term = search.value.trim().toLowerCase();

        body.innerHTML = "";

        const shown = loans.filter(function (loan) {

            const owner = Store.findUser(loan.userId);

            if (statusFilter.value !== "all" && category(infoById[loan.id]) !== statusFilter.value) {
                return false;
            }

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
                : "No schedules match that search or filter.";

            return;
        }

        tableBox.hidden = false;
        empty.hidden = true;

        shown.forEach(function (loan, index) {

            const owner = Store.findUser(loan.userId);
            const id = encodeURIComponent(loan.id);
            const info = infoById[loan.id];
            const cat = category(info);

            const badge = {
                completed: '<span class="badge badge-paid">Fully paid</span>',
                overdue: '<span class="badge badge-overdue">' + info.state.overdue + ' overdue</span>',
                progress: '<span class="badge badge-due">In progress</span>',
                notstarted: '<span class="badge badge-upcoming">No payment yet</span>'
            }[cat];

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
                <td>${info.state.paid} / ${info.state.total}</td>
                <td>${info.next
                    ? formatDate(info.next.row.dueDate) + "<small class=\"muted block\">#" + info.next.row.no + " &middot; " + formatCurrency(info.next.row.installment) + "</small>"
                    : "-"}</td>
                <td>${badge}</td>
                <td>${formatCurrency(info.collected)}</td>
                <td class="actions-cell">
                    <a class="btn btn-small btn-secondary"
                       href="schedule.html?id=${id}">Installments</a>
                    <a class="btn btn-small"
                       href="loan.html?id=${id}">Edit</a>
                    <button type="button" class="btn btn-small btn-danger">Delete</button>
                </td>
            `;

            row.querySelector(".btn-danger").addEventListener("click", function () {
                confirmDelete(loan);
            });

            body.appendChild(row);
        });
    }

    function refresh() {
        load();
        renderStats();
        render();
    }

    search.addEventListener("input", render);
    statusFilter.addEventListener("change", render);

    refresh();
});
