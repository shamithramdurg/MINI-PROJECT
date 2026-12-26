# Test Plan — Installment Schedule Generator

| Document information | Details |
|---|---|
| Document | Test Plan |
| Project | Installment Schedule Generator |
| Version | 1.1 |
| Status | Draft — confirm against the current build before execution |

## 1. Purpose

This document defines the testing approach for the Installment Schedule Generator. Testing focuses on the application's available user and administrator workflows, loan input validation, installment calculations, repayment schedule generation, record handling, and API behavior.

## 2. Functional coverage

The table links each requirement to its manual test cases. A feature is tested only when it is available in the current build.

| ID | Functional area | Main testing coverage | Manual cases |
|---|---|---|---|
| FR1 | User Registration | Required fields, field rules, duplicate accounts, admin access code | 58 |
| FR2 | User Login | Valid and invalid login, sessions, logout | 28 |
| FR3 | Loan Input | Principal, interest rate, tenure, frequency, and start date | 1 |
| FR4 | Input Validation | Missing, invalid, and boundary values | 115 |
| FR5 | Installment Calculation | Installment amount and total interest | 29 |
| FR6 | Schedule Generation | Row count, numbering, due dates, principal and interest trend | 46 |
| FR7 | Balance Calculation | Remaining and final balance | 1 |
| FR8 | Schedule Viewing | Schedule columns and displayed values | 1 |
| FR9/FR10 | Record Storage and Retrieval | Saving, listing, opening, privacy, and deletion | 13 |
| FR11 | Report Generation | Display, print, and download | 11 |
| FR12 | Administration | Statistics, user and loan management, access control | 14 |
| NFR | Non-functional | Page loading, small screens, Edge and Chrome, keyboard use, labels | 35 |
| | **Total** | | **352** |

There are also 10 API test cases covering bootstrap, login, profile, loan retrieval, admin requests, and negative scenarios.

### 2.1 Input rules under test

These rules are taken from the manual test cases. Confirm them against the current build.

| Input | Accepted values |
|---|---|
| Name | 2 to 100 characters |
| Email | Valid format, unique regardless of letter case, up to 150 characters |
| Password | At least 8 characters with a letter, a digit, and a special character; no spaces |
| Principal | 100 to 1,000,000,000 |
| Annual interest rate | 0 to 100 percent |
| Tenure | Whole months from 1 to 600 |
| Payment frequency | Weekly, monthly, quarterly (tenure a multiple of 3), or yearly (multiple of 12) |

## 3. Scope

### 3.1 In scope

- Registration and login workflows, where available.
- Authentication and authorization for user and administrator roles.
- Loan input and validation.
- Installment/EMI calculation and schedule generation.
- Schedule and balance display.
- User profile and loan retrieval APIs included in the available API collection.
- Administrator dashboard and user-view API requests included in the available API collection.
- Negative API scenarios included in the available API collection.
- Existing automated tests in the project repository.
- Basic usability and browser checks for available screens.

### 3.2 Out of scope unless implemented and approved

- Production performance and load testing.
- Formal penetration testing or security certification.
- Third-party integrations that are not part of the current build.
- Proposed enhancements that are not available in the current build, such as SMS/email reminders, a mobile application, cloud synchronization, prepayment, late fees, or additional export formats.

## 4. Test approach

| Test level/type | Approach |
|---|---|
| Manual functional testing | Execute documented scenarios and record actual results. |
| API testing | Execute the available API requests and validate response status, response body, authentication, and data protection. |
| Negative testing | Check invalid credentials, invalid loan values, missing inputs, and unauthenticated requests where covered. |
| Calculation testing | Compare application results with independently calculated expected values and confirmed rounding rules. |
| Regression testing | Re-run relevant test cases after changes to the application. |
| Automated testing | Run the existing project test scripts and record the command, environment, and result. |

## 5. Test data and safety

- Use dedicated test accounts and non-production data.
- Use unique email addresses for registration tests.
- Do not include real passwords, authentication tokens, session cookies, or personal data in screenshots, reports, or version-control commits.
- Reset or seed test data only with approval from the project team.
- For calculation tests, record the principal, annual interest rate, tenure, payment frequency, and start date used.
- Confirm the application's rounding, due-date, and payment-frequency rules before reporting a calculation defect.

## 6. Test environment

Record the actual environment used for each test cycle.

| Item | Value to record |
|---|---|
| Operating system | Actual operating system and version |
| Browser | Browser name and version |
| Frontend build | Build or commit identifier |
| Backend | Actual application build/version |
| Database | Configured database and version |
| API testing tool | Tool name and version |
| Test data | Test dataset identifier; do not record secrets |

## 7. Entry criteria

- A testable application build is available.
- Required application services and database are configured.
- Test accounts and safe test data are available.
- The Postman `baseUrl` and login variables are set for the test environment.
- Expected behavior and API response codes have been confirmed against the current implementation.

## 8. Exit criteria

- Every planned test case is marked Pass, Fail, Blocked, or Not Applicable.
- All Critical and High priority test cases pass.
- No Critical or High severity defect remains open.
- Failed cases include actual results and have a defect report that names the test case ID.
- Blocked and Not Applicable cases include a reason in Actual Result.
- The execution summary has been reviewed, and known limitations are documented.

## 9. Defect management

Each reproducible defect should include a unique defect ID, title, affected module, related test case, environment/build, severity, priority, preconditions, reproduction steps, expected result, actual result, evidence, status, and retest outcome.

Severity describes the impact of the defect. Priority describes the urgency of fixing it. A defect should be closed only after a successful retest.

## 10. Test deliverables

The repository's `testing` folder contains:

1. Test Plan
2. Manual Test Cases
3. API Test Cases

The Postman collection (API request collection) is in `testing/03_API_Testing/Postman_Collection`. Bug reports, the test execution report, and test evidence are not uploaded to the repository.

## 11. Responsibilities

Testing activities include preparing and maintaining test cases, executing tests, recording actual results, reporting defects, performing retesting, and preparing the execution summary. Project development activities include providing testable builds, clarifying expected behavior, and investigating reported defects.

## 12. Risks and assumptions

- All manual test cases are currently marked Medium priority. Review priorities for login, security, and calculation cases before execution, because the exit criteria depend on them.
- The available requirements and the current implementation may differ. Confirm feature availability before including a feature in execution.
- API endpoint URLs and expected HTTP status codes must be checked against the current API request definitions and backend configuration before execution.
- Test data may affect shared records; use a dedicated test environment wherever possible.
- Calculation results depend on the confirmed interest, rounding, date, and payment-frequency rules.

---

**Execution note:** Test cases must remain marked as `Not Run` until they have actually been executed. Record `Pass`, `Fail`, `Blocked`, or `Not Applicable` only when supported by the test result. Do not report assumed results.
