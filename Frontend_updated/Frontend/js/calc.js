// ========================================
// CALCULATIONS (no DOM, no storage)
// EMI = P x R x (1+R)^N / ((1+R)^N - 1)
// ========================================

const Calc = (function () {

    const PERIODS_PER_YEAR = {
        monthly: 12,
        weekly: 52,
        quarterly: 4,
        yearly: 1
    };

    const FREQUENCY_LABELS = {
        monthly: "Monthly",
        weekly: "Weekly",
        quarterly: "Quarterly",
        yearly: "Yearly"
    };

    function round2(n) {
        return Math.round((n + Number.EPSILON) * 100) / 100;
    }

    // ---- dates (stored as "YYYY-MM-DD", handled in local time) ----

    function parseISO(value) {
        const parts = String(value).split("-").map(Number);
        return new Date(parts[0], parts[1] - 1, parts[2]);
    }

    function toISO(date) {
        const m = String(date.getMonth() + 1).padStart(2, "0");
        const d = String(date.getDate()).padStart(2, "0");
        return date.getFullYear() + "-" + m + "-" + d;
    }

    // Adds whole months, keeping month-end dates inside the month
    // (31 Jan + 1 month = 28/29 Feb, not 3 Mar).
    function addMonths(date, months) {
        const result = new Date(date.getFullYear(), date.getMonth() + months, 1);
        const lastDay = new Date(result.getFullYear(), result.getMonth() + 1, 0).getDate();
        result.setDate(Math.min(date.getDate(), lastDay));
        return result;
    }

    function dueDate(startISO, frequency, number) {
        const start = parseISO(startISO);

        if (frequency === "weekly") {
            const d = new Date(start);
            d.setDate(d.getDate() + 7 * number);
            return toISO(d);
        }

        const step = { monthly: 1, quarterly: 3, yearly: 12 }[frequency];
        return toISO(addMonths(start, step * number));
    }

    // ---- installments ----

    function installmentCount(tenureMonths, frequency) {
        switch (frequency) {
            case "monthly":   return tenureMonths;
            case "weekly":    return Math.round(tenureMonths * 52 / 12);
            case "quarterly": return tenureMonths / 3;
            case "yearly":    return tenureMonths / 12;
            default:          return NaN;
        }
    }

    // Returns a list of problems (empty list = valid).
    function validateLoan(loan) {
        const errors = [];

        if (!(loan.principal >= 1)) {
            errors.push("Principal amount must be at least 1.");
        }

        if (!(loan.annualRate >= 0 && loan.annualRate <= 100)) {
            errors.push("Interest rate must be between 0 and 100.");
        }

        if (!Number.isInteger(loan.tenureMonths) || loan.tenureMonths < 1 || loan.tenureMonths > 600) {
            errors.push("Tenure must be a whole number of months between 1 and 600.");
        } else if (loan.frequency === "quarterly" && loan.tenureMonths % 3 !== 0) {
            errors.push("For quarterly installments, tenure must be a multiple of 3 months.");
        } else if (loan.frequency === "yearly" && loan.tenureMonths % 12 !== 0) {
            errors.push("For yearly installments, tenure must be a multiple of 12 months.");
        }

        if (!PERIODS_PER_YEAR[loan.frequency]) {
            errors.push("Choose an installment frequency.");
        }

        if (!loan.startDate || isNaN(parseISO(loan.startDate).getTime())) {
            errors.push("Choose a valid starting date.");
        }

        return errors;
    }

    // Builds the full schedule. The last installment absorbs rounding
    // so the balance always ends at exactly 0.00.
    function buildSchedule(loan) {
        const n = installmentCount(loan.tenureMonths, loan.frequency);
        const rate = loan.annualRate / PERIODS_PER_YEAR[loan.frequency] / 100;

        const emi = rate === 0
            ? round2(loan.principal / n)
            : round2(
                loan.principal * rate * Math.pow(1 + rate, n) /
                (Math.pow(1 + rate, n) - 1)
            );

        const rows = [];
        let balance = round2(loan.principal);
        let totalInterest = 0;
        let totalPayment = 0;

        for (let i = 1; i <= n; i++) {
            const interest = round2(balance * rate);
            let principalPaid = round2(emi - interest);

            if (i === n || principalPaid > balance) {
                principalPaid = balance;
            }

            const installment = round2(principalPaid + interest);
            balance = round2(balance - principalPaid);

            totalInterest = round2(totalInterest + interest);
            totalPayment = round2(totalPayment + installment);

            rows.push({
                no: i,
                dueDate: dueDate(loan.startDate, loan.frequency, i),
                installment: installment,
                principal: principalPaid,
                interest: interest,
                balance: balance
            });
        }

        return {
            emi: emi,
            count: n,
            rows: rows,
            totalInterest: totalInterest,
            totalPayment: totalPayment
        };
    }

    // ---- payment fees (change the numbers here to change the rules) ----

    const FEES = {
        graceDays: 3,            // no late charge up to this many days after the due date
        lateMinimum: 50,         // flat minimum once the grace period has passed
        lateRatePerMonth: 2,     // % of the installment per 30 days late (charged daily)
        gstPercent: 18           // GST on the convenience fee
    };

    // Convenience fee per payment method: flat amount + % of the amount paid.
    const PAYMENT_METHODS = {
        upi:        { label: "UPI",         flat: 0,  percent: 0 },
        netbanking: { label: "Net banking", flat: 10, percent: 0 },
        debit:      { label: "Debit card",  flat: 0,  percent: 0.9 },
        credit:     { label: "Credit card", flat: 0,  percent: 1.8 },
        wallet:     { label: "Wallet",      flat: 0,  percent: 1 }
    };

    function daysBetween(fromISO, toISO) {
        const a = parseISO(fromISO);
        const b = parseISO(toISO);
        return Math.round((b - a) / 86400000);
    }

    function daysLate(dueISO, todayISO) {
        return Math.max(0, daysBetween(dueISO, todayISO));
    }

    function lateFee(installment, dueISO, todayISO) {
        const late = daysLate(dueISO, todayISO);

        if (late <= FEES.graceDays) {
            return 0;
        }

        return Math.max(
            FEES.lateMinimum,
            round2(installment * (FEES.lateRatePerMonth / 100) * late / 30)
        );
    }

    // Convenience fee and GST on it, for a given method and amount.
    function convenienceFee(method, amount) {
        const rule = PAYMENT_METHODS[method];

        if (!rule) {
            return { fee: 0, gst: 0 };
        }

        const fee = round2(rule.flat + amount * rule.percent / 100);

        return { fee: fee, gst: round2(fee * FEES.gstPercent / 100) };
    }

    // Everything the user pays for one installment.
    function paymentBreakdown(installment, dueISO, todayISO, method) {
        const late = lateFee(installment, dueISO, todayISO);
        const conv = convenienceFee(method, round2(installment + late));

        return {
            installment: installment,
            daysLate: daysLate(dueISO, todayISO),
            lateFee: late,
            convenienceFee: conv.fee,
            gst: conv.gst,
            total: round2(installment + late + conv.fee + conv.gst)
        };
    }

    // Status of every installment: "paid", "overdue", "due" (today) or "upcoming".
    // payments = records for this loan, each with installmentNo.
    function installmentStatuses(plan, payments, todayISO) {
        const byNo = {};

        payments.forEach(function (p) { byNo[p.installmentNo] = p; });

        let nextFound = false;

        const rows = plan.rows.map(function (row) {
            const payment = byNo[row.no] || null;
            let status;

            if (payment) {
                status = "paid";
            } else if (row.dueDate < todayISO) {
                status = "overdue";
            } else if (row.dueDate === todayISO) {
                status = "due";
            } else {
                status = "upcoming";
            }

            const isNext = !payment && !nextFound;

            if (isNext) {
                nextFound = true;
            }

            return { row: row, payment: payment, status: status, isNext: isNext };
        });

        const paid = rows.filter(function (r) { return r.status === "paid"; }).length;
        const overdue = rows.filter(function (r) { return r.status === "overdue"; }).length;

        return {
            items: rows,
            paid: paid,
            overdue: overdue,
            total: rows.length,
            completed: paid === rows.length
        };
    }

    return {
        FEES: FEES,
        PAYMENT_METHODS: PAYMENT_METHODS,
        daysLate: daysLate,
        lateFee: lateFee,
        convenienceFee: convenienceFee,
        paymentBreakdown: paymentBreakdown,
        installmentStatuses: installmentStatuses,
        FREQUENCY_LABELS: FREQUENCY_LABELS,
        round2: round2,
        parseISO: parseISO,
        toISO: toISO,
        installmentCount: installmentCount,
        validateLoan: validateLoan,
        buildSchedule: buildSchedule
    };

})();

if (typeof module !== "undefined") {
    module.exports = Calc;
}
