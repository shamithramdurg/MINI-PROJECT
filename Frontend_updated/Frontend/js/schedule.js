// ========================================
// SCHEDULE + REPORT (read-only view)
// Used by schedule.html and report.html: ?id=<loan id>
// A user can only open their own; an admin can open any.
// ========================================

function summaryHtml(loan, owner, plan, state) {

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
            <div>
                <dt>Installments paid</dt>
                <dd>${state.paid} of ${state.total}${state.completed ? " (completed)" : ""}</dd>
            </div>
            <div>
                <dt>Overdue</dt>
                <dd>${state.overdue}</dd>
            </div>
        </dl>
    `;
}

const STATUS_LABELS = {
    paid: "Paid",
    overdue: "Overdue",
    due: "Due today",
    upcoming: "Upcoming"
};

function statusBadge(item) {
    return `<span class="badge badge-${item.status}">${STATUS_LABELS[item.status]}</span>`;
}

// canPay: true for a user viewing their own schedule (not in the report).
function scheduleRowsHtml(loan, plan, state, canPay) {

    const rows = state.items.map(function (item) {

        const row = item.row;
        const p = item.payment;

        let action = "";

        if (canPay && item.isNext) {
            action = `<button type="button" class="btn btn-small" data-pay="${row.no}">Pay</button>`;
        } else if (p) {
            action = `<small class="muted">${escapeHtml(p.reference)}</small>`;
        }

        return `
            <tr class="row-${item.status}">
                <td>${row.no}</td>
                <td>${formatDate(row.dueDate)}</td>
                <td>${formatCurrency(row.installment)}</td>
                <td>${formatCurrency(row.principal)}</td>
                <td>${formatCurrency(row.interest)}</td>
                <td>${formatCurrency(row.balance)}</td>
                <td>${statusBadge(item)}</td>
                <td>${p ? formatDate(p.paidOn) : "-"}</td>
                <td>${p ? formatCurrency(p.lateFee) : "-"}</td>
                <td>${p ? formatCurrency(p.convenienceFee + p.gst) : "-"}</td>
                <td>${p ? formatCurrency(p.total) + " <small class=\"muted\">" + escapeHtml(Calc.PAYMENT_METHODS[p.method].label) + "</small>" : "-"}</td>
                ${canPay ? `<td>${action}</td>` : ""}
            </tr>
        `;
    }).join("");

    const paidRows = state.items.filter(function (i) { return i.payment; });
    const sum = function (key) {
        return paidRows.reduce(function (t, i) { return Calc.round2(t + i.payment[key]); }, 0);
    };

    const totals = `
        <tr>
            <th colspan="2">Total</th>
            <th>${formatCurrency(plan.totalPayment)}</th>
            <th>${formatCurrency(loan.principal)}</th>
            <th>${formatCurrency(plan.totalInterest)}</th>
            <th>${formatCurrency(0)}</th>
            <th colspan="2">${state.paid} of ${state.total} paid</th>
            <th>${formatCurrency(sum("lateFee"))}</th>
            <th>${formatCurrency(Calc.round2(sum("convenienceFee") + sum("gst")))}</th>
            <th>${formatCurrency(sum("total"))}</th>
            ${canPay ? "<th></th>" : ""}
        </tr>
    `;

    return rows + totals;
}

function tableHeadHtml(canPay) {
    return `
        <tr>
            <th>No.</th>
            <th>Due Date</th>
            <th>Installment</th>
            <th>Principal</th>
            <th>Interest</th>
            <th>Balance</th>
            <th>Status</th>
            <th>Paid On</th>
            <th>Late Fee</th>
            <th>Convenience + GST</th>
            <th>Amount Paid</th>
            ${canPay ? "<th>Pay</th>" : ""}
        </tr>
    `;
}

// ---- payment dialog ----

function openPayDialog(loan, item, onPaid) {

    const today = Calc.toISO(new Date());
    const overlay = document.createElement("div");

    overlay.className = "modal-overlay";

    const methods = Object.keys(Calc.PAYMENT_METHODS);

    overlay.innerHTML = `
        <div class="modal" role="dialog" aria-modal="true" aria-labelledby="payTitle">
            <h3 id="payTitle">Pay installment ${item.row.no}</h3>
            <p class="muted">Due ${formatDate(item.row.dueDate)}</p>

            <fieldset class="method-list">
                <legend>Payment method</legend>
                ${methods.map(function (key, i) {
                    const rule = Calc.PAYMENT_METHODS[key];
                    const note = rule.flat || rule.percent
                        ? "fee " + [rule.flat ? formatCurrency(rule.flat) : "", rule.percent ? rule.percent + "%" : ""].filter(Boolean).join(" + ")
                        : "no fee";
                    return `
                        <label class="method">
                            <input type="radio" name="method" value="${key}" ${i === 0 ? "checked" : ""}>
                            <span>${rule.label}</span>
                            <small class="muted">${note}</small>
                        </label>`;
                }).join("")}
            </fieldset>

            <dl class="bill" id="bill"></dl>

            <p class="muted small">Demo payment: no real money moves and no card details are collected.</p>
            <p class="form-message" id="payMessage" role="alert"></p>

            <div class="modal-actions">
                <button type="button" class="btn btn-secondary" id="payCancel">Cancel</button>
                <button type="button" class="btn" id="payConfirm">Pay now</button>
            </div>
        </div>
    `;

    document.body.appendChild(overlay);

    const bill = overlay.querySelector("#bill");

    function chosen() {
        return overlay.querySelector("input[name=method]:checked").value;
    }

    function renderBill() {

        const b = Calc.paymentBreakdown(item.row.installment, item.row.dueDate, today, chosen());

        const line = function (label, value, extra) {
            return `<div class="${extra || ""}"><dt>${label}</dt><dd>${formatCurrency(value)}</dd></div>`;
        };

        bill.innerHTML =
            line("Installment", b.installment) +
            (b.daysLate > 0
                ? line("Late charge (" + b.daysLate + " days late" + (b.lateFee === 0 ? ", within grace period" : "") + ")", b.lateFee, b.lateFee ? "bill-warn" : "")
                : "") +
            line("Convenience fee", b.convenienceFee) +
            line("GST on convenience fee (" + Calc.FEES.gstPercent + "%)", b.gst) +
            line("Total payable", b.total, "bill-total");

        overlay.querySelector("#payConfirm").textContent = "Pay " + formatCurrency(b.total);
    }

    overlay.addEventListener("change", renderBill);
    renderBill();

    function close() { overlay.remove(); }

    overlay.querySelector("#payCancel").addEventListener("click", close);

    overlay.addEventListener("click", function (e) {
        if (e.target === overlay) { close(); }
    });

    overlay.querySelector("#payConfirm").addEventListener("click", function () {

        const result = Store.payInstallment(loan.id, item.row.no, chosen());

        if (!result.ok) {
            overlay.querySelector("#payMessage").textContent = result.error;
            return;
        }

        close();
        onPaid(result.payment);
    });

    overlay.querySelector("input[name=method]").focus();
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

    // Only the user whose schedule it is can pay, and not on the printed report.
    const canPay = !!scheduleBody && user.role === "user";

    function render() {

        const state = Calc.installmentStatuses(
            plan, Store.listPayments(loan.id), Calc.toISO(new Date())
        );

        // ---- schedule page ----

        if (scheduleBody) {

            document.getElementById("content").hidden = false;
            document.getElementById("summary").innerHTML = summaryHtml(loan, owner, plan, state);
            document.getElementById("scheduleHead").innerHTML = tableHeadHtml(canPay);
            scheduleBody.innerHTML = scheduleRowsHtml(loan, plan, state, canPay);

            scheduleBody.querySelectorAll("[data-pay]").forEach(function (button) {

                button.addEventListener("click", function () {

                    const item = state.items.find(function (i) {
                        return i.row.no === Number(button.dataset.pay);
                    });

                    openPayDialog(loan, item, function (payment) {
                        render();
                        showPopup(
                            "Payment successful",
                            "Paid " + formatCurrency(payment.total) + ". Reference " + payment.reference + ".",
                            2500
                        );
                    });
                });
            });
        }

        // ---- report page ----

        if (reportDetails) {

            reportDetails.innerHTML = `
                <div class="summary">${summaryHtml(loan, owner, plan, state)}</div>

                <div class="table-container">
                    <table>
                        <thead>${tableHeadHtml(false)}</thead>
                        <tbody>${scheduleRowsHtml(loan, plan, state, false)}</tbody>
                    </table>
                </div>
            `;
        }
    }

    if (scheduleBody) {

        document.getElementById("reportLink").href =
            "report.html?id=" + encodeURIComponent(loan.id);

        // Only admins get an edit link; users have none.
        if (user.role === "admin") {

            const edit = document.getElementById("editLink");

            edit.href = "loan.html?id=" + encodeURIComponent(loan.id);
            edit.hidden = false;
        }
    }

    render();
});
