# HustleHub+

> **Part 3 video demonstration:** <https://youtu.be/6Wg993XNdbE>

HustleHub+ is a secure freelance marketplace built on the MERN stack (MongoDB, Express, React and Node.js). Freelancers sell services as gigs, clients book them, and a booking is only confirmed, and its payment recorded, once the freelancer accepts it. It is the Portfolio of Evidence for INSY7314 (Information Systems 3D) and APDS7311 (Application Development Security).

This README covers **Part 3**, the final part of the POE. Each Part 3 requirement and where to find it:

| Requirement | What HustleHub+ has | Section |
| --- | --- | --- |
| Tax estimation | A SARS-based tax estimate and an income dashboard for freelancers | [Tax Estimate and Income Dashboard](#tax-estimate-and-income-dashboard) |
| Two more security features | A per-account login lockout and a breached-password check | [Own Security Features](#own-security-features) |
| CI/CD pipeline | GitHub Actions running the tests, builds, dependency audits, scans and the Postman collection against the containers, with all four jobs green on run #27 | [CI/CD Pipeline](#cicd-pipeline) |
| Static code analysis | Semgrep and Gitleaks, with no unresolved high-severity finding or secret | [Static Code Analysis](#static-code-analysis) |
| Docker | The backend, the frontend and MongoDB in three containers, with nginx serving HTTPS | [Docker](#docker) |
| Logging and monitoring | Structured Pino logs with a request ID on every line, forwarded to Axiom when its token is configured, with a dashboard and a failed-login alert | [Logging and Monitoring](#logging-and-monitoring) |
| Final security review | Injection, XSS, authentication weaknesses and access control first, mapped to the OWASP Top 10 | [Security Review](#security-review) |
| Evidence | 87 backend and 59 frontend tests, and the 92-request Postman collection (95 requests executed, because the rate-limit test repeats one) with 202 assertions, all passing, plus the screenshots | [Testing](#testing), [Screenshots](#screenshots) |

Part 3 also fixes the booking flow from the Part 2 feedback: a freelancer now accepts or rejects every booking, and a client can no longer confirm their own ([Responding to the Part 2 Feedback](#responding-to-the-part-2-feedback)).

---

## Group Members

| Name | Student Number | GitHub | Part 3 responsibility |
| --- | --- | --- | --- |
| Arlo Staples | ST10404431 | `StaplesArlo` | Own security features: the per-account login lockout, the breached-password check with the new password rules, their tests, and the Register page messages |
| Atlegang Seboge | ST10443510 | `seboge-Atlegang` | Docker and logging: the backend and frontend containers, Docker Compose with MongoDB, the nginx HTTPS proxy, structured logging with Pino and Axiom, the MongoDB persistence check, the booking fix from the Part 2 feedback, the show/hide password control and the demonstration video |
| Khumo Machoga | ST10396677 | `MachogaKhumo` | CI/CD pipeline and static analysis: the GitHub Actions workflow with linting, tests, builds, dependency audits, Semgrep, Gitleaks, the Docker and Newman job, and Trivy |
| Mamaphale Tema (Leago) | ST10443515 | `Tema-Mamaphale` | Tax estimate and income dashboard: the SARS tax calculator and endpoint, the Income and tax page with its charts, their tests and Postman folder, the combined Postman collection, the fixes that made the pipeline pass, and this README with the final security review |

Each member's Part 3 and Part 2 work is described in more detail under [Team Contributions](#team-contributions).

---

## Table of Contents

* [About HustleHub+](#about-hustlehub)
* [Video Demonstration](#video-demonstration)
* [Features](#features)
* [What Changed Since Part 2](#what-changed-since-part-2)
  * [Responding to the Part 2 Feedback](#responding-to-the-part-2-feedback)
* [What Changed Since Part 1](#what-changed-since-part-1)
  * [Responding to the Part 1 Feedback](#responding-to-the-part-1-feedback)
* [Team Contributions](#team-contributions)
* [Technologies Used](#technologies-used)
* [Project Structure](#project-structure)
* [System Architecture](#system-architecture)
* [Data Model](#data-model)
* [Data Flow Diagrams](#data-flow-diagrams): [Registration](#registration), [Login](#login), [Booking](#requesting-a-booking-and-freelancer-approval), [Income](#income-summary) and [Tax estimate](#tax-estimate)
* [Roles and Access Control](#roles-and-access-control)
* [Tax Estimate and Income Dashboard](#tax-estimate-and-income-dashboard)
* [API Endpoints](#api-endpoints)
* [Security Measures](#security-measures)
* [Own Security Features](#own-security-features)
* [Security Review](#security-review)
* [CI/CD Pipeline](#cicd-pipeline)
* [Static Code Analysis](#static-code-analysis)
* [Docker](#docker)
* [Logging and Monitoring](#logging-and-monitoring)
* [Running the Application](#running-the-application)
* [Testing](#testing): [Backend](#backend-tests-jest), [Frontend](#frontend-tests-vitest-and-testing-library), [API (Postman and Newman)](#api-tests-postman-and-newman) and [Test Evidence](#test-evidence)
* [Screenshots](#screenshots)
* [Troubleshooting](#troubleshooting)
* [Known Limitations](#known-limitations)
* [AI Declaration](#ai-declaration)
* [References](#references)

---

## About HustleHub+

HustleHub+ connects people who need work done with freelancers who sell it. A freelancer lists a service as a **gig**, for example a logo design for R850 delivered in three days. A client browses or searches the gigs and submits a booking request. The request stays `pending` until the freelancer who owns the gig accepts or rejects it. Only acceptance confirms the booking and creates a simulated-payment **transaction** linking the client, freelancer, gig and amount. The freelancer's **income** is calculated from accepted bookings' transactions, in total, per gig and per month, and the **Income and tax** page turns it into an estimate of the income tax the freelancer will owe for the current SARS tax year.

Because the platform handles accounts and money, the main design question throughout was *who is allowed to do this?* The API answers it on every request. It verifies the JSON Web Token, loads the user from the database, checks the user's role and, for any record a user owns, checks that the record really belongs to them. The React frontend hides pages and buttons that a role cannot use, but only for convenience. The server never trusts the browser.

The system has three kinds of users:

* **Clients** browse and search gigs, book them, see their own bookings and payments, and can cancel a booking, which marks its payment as refunded.
* **Freelancers** create, edit and delete their own gigs, accept or reject the booking requests for them, see the payments they have received, and see their income and a tax estimate.
* **Administrators** see every user, booking and payment, and can deactivate or reactivate accounts. The administrator account is created from the server configuration. Nobody can register as an administrator.

Part 2 adds the **M** and the **R** of MERN to the Part 1 API. Users, gigs, bookings and transactions are stored in MongoDB Atlas through Mongoose, and a React single-page app (built with Vite) gives each role its own pages. The React app is served over HTTPS too: by the Vite development server while coding, and by Express itself once it is built, so the pages receive the same Helmet headers and Content Security Policy as the API.

Part 3 makes the system easier to run, check and watch. The whole stack runs in Docker containers behind an nginx HTTPS proxy, every push and pull request to `main` goes through a GitHub Actions pipeline that tests, builds and scans it, and the API writes structured JSON logs with a request ID on every line, which can be forwarded to Axiom.

---

## Video Demonstration

**Part 3:** <https://youtu.be/6Wg993XNdbE>

**Part 2:** <https://youtu.be/i2YO5C0L46U> (one gig from listing to payment, with the Part 2 booking flow).

**Part 1:** <https://www.youtube.com/watch?v=tyIrBvnCqpY> (registration, login and the JWT-protected route).

---

## Features

### Everyone

* Registration as a client or a freelancer, with a unique username and a unique email address.
* Login with email and password, a one-hour JWT, and a logout that revokes the token on the server.
* Clear messages for invalid input. The registration and gig forms show each message next to the field that caused it.
* Passwords of 15 to 64 characters with no forced mix of character types. A password that has appeared in a known data breach is refused.
* Five failed logins for the same email lock it for 15 minutes.
* A show/hide button on password fields.

### Clients

* Browse active gigs, search by text and filter by category. The API also supports price filters and paging.
* Open a gig, submit a booking request with an optional note, and see it marked pending while the freelancer decides.
* See their own bookings and cancel a pending or confirmed one. A confirmed booking's payment is then marked as refunded.
* See their payments and the freelancer each one went to.

### Freelancers

* Create, edit and delete their own gigs. A deleted gig disappears from browsing but stays in the database, so old bookings and payments still point to it.
* See all their gigs, including deleted ones, on **My gigs**.
* See pending requests for their gigs and accept or reject them. Accepting records the simulated payment; rejecting does not.
* See the confirmed bookings and payments received for their gigs.
* See their income: total earned, number of paid bookings, and totals per gig and per month.
* See a tax estimate for the current SARS tax year: what they have earned, what that comes to over the full year, the income tax on it and how much of every R100 to put aside, with a chart per month and a chart of the tax brackets.

### Administrators

* See all users and deactivate or reactivate accounts. The API can also filter users by role, status or a search term.
* See every booking and every payment on the platform.

### Security at a glance

* [HTTPS with HSTS](#https-and-hsts), Helmet security headers and a strict same-origin [Content Security Policy](#security-headers-and-content-security-policy).
* A [valid JWT](#json-web-tokens-and-sessions) on every route except registration, login and the health check, with the user and role loaded from the database on each request.
* [Role checks](#roles-and-access-control) on every route that only some roles may use, ownership checks on every gig, booking and payment, and lists filtered to the user's own records.
* [Allow-list validation](#input-validation), and [removal of MongoDB operators, HTML stripping and protection against parameter pollution](#sanitisation-and-injection-prevention).
* [Rate limits](#rate-limiting) on the whole API, on login and registration, and on booking.
* One central [error handler](#error-handling) that never returns stack traces or the values that were submitted.
* An [account lockout and a breached-password check](#own-security-features) on top of the rate limits.
* [Containers](#docker) that run as non-root users, with only the nginx HTTPS proxy reachable from outside.
* A [CI/CD pipeline](#cicd-pipeline) that tests, builds and scans every push and pull request to `main`.
* [Structured security logs](#logging-and-monitoring) with request IDs and no passwords or tokens.

Each control reduces a risk rather than removing it. The risk that remains for each one is listed under [Security Review](#security-review) and [Known Limitations](#known-limitations).

---

## What Changed Since Part 2

| Area | Part 2 | Part 3 |
| --- | --- | --- |
| Bookings | A booking was confirmed straight away and its payment recorded at once, so the client in effect confirmed their own booking | A booking stays `pending` until the freelancer who owns the gig accepts or rejects it. The payment is only recorded on acceptance, and a client who tries to accept gets `403` |
| Tax estimate | `Transaction.taxEstimate` was always 0 and nothing used it | `GET /api/v1/income/tax` works out the income tax on a freelancer's HustleHub+ income for the current tax year from the SARS 2026/27 tables, on top of any other income, and the unused field is removed |
| Income page | Totals per gig and per month in two tables | The Income and tax dashboard: four figures, a monthly chart, a tax bracket chart, provisional tax and VAT notes, and the method worked out with the freelancer's own numbers |
| Income months | Counted in UTC, so a payment just after midnight on the 1st landed in the previous month | Counted in South African time |
| Password rules | At least 12 characters with an upper-case letter, a lower-case letter, a number and a special character | 15 to 64 characters and at most 72 bytes, with no required mix of characters, and refused if it appears in the Have I Been Pwned breach data |
| Failed logins | Only the limit of 20 login and registration requests per 15 minutes per IP address | Also a per-account lockout: five failures for one email lock it for 15 minutes (`429 LOGIN_LOCKED` with `Retry-After`) |
| Running the system | `npm run dev` for the API and the frontend on each laptop. Docker files were prepared but not used | Also `docker compose up`: MongoDB, the API and an nginx HTTPS frontend in three containers, running as non-root users with health checks |
| Logging | `morgan` request lines and a file logger | Pino JSON logs with a request ID on every line, named events for security-relevant actions, secrets removed, and optional forwarding to Axiom |
| CI/CD | No workflow that GitHub could run | A GitHub Actions pipeline on every push and pull request to `main`: lint, tests, build, `npm audit`, Semgrep, Gitleaks, the whole stack in Docker with the Postman tests, and Trivy |
| Password fields | Always hidden | A show/hide button |
| MongoDB evidence | Screenshots of the app | `npm run verify:persistence` prints what is saved, shown in Figure 11 |
| Backend tests | 28 Jest tests in 6 suites | 87 Jest tests in 10 suites |
| Frontend tests | 41 Vitest tests in 11 files | 59 Vitest tests in 13 files |
| API tests | 79 requests and 169 assertions | 92 requests and 202 assertions |

### Responding to the Part 2 Feedback

| Part 2 feedback | What Part 3 does | Where to find it |
| --- | --- | --- |
| "A gig created by a client should not be automatically confirmed without the Freelancer accepting or rejecting the booking. Client must not be able to confirm their own booking. Fix this!" | Every booking now starts `pending`. Only the freelancer who owns the gig can accept or reject it, through `PATCH /bookings/:id/accept` and `PATCH /bookings/:id/reject`, which check the role, that the booking is theirs and that it is still pending. The payment is only recorded on acceptance. Jest tests show that a client gets `403` when they try to accept their own booking and that a different freelancer is refused too, and the Postman collection repeats the client check against the running API | [Booking data flow](#requesting-a-booking-and-freelancer-approval), [Bookings endpoints](#bookings), [Figure 4](#figure-4-pending-request-and-freelancer-decision) |
| "It is important to show that data are saved in the MongoDB database." | Figure 11 shows `npm run verify:persistence` reading straight from the database: the collection counts and the newest bookings, with the booking from Figure 4 confirmed. That accepted booking is the payment the tax estimate in Figure 8 is worked out from | [Figure 11](#figure-11-the-saved-records-in-mongodb), [Showing That Data Is Saved in MongoDB](#showing-that-data-is-saved-in-mongodb) |

---

## What Changed Since Part 1

| Area | Part 1 | Part 2 |
| --- | --- | --- |
| Data storage | In-memory array, emptied on every restart | MongoDB Atlas through Mongoose models for users, gigs, bookings and transactions |
| Registration | Username and password | Username, **email** and password. A taken email or username returns `409` |
| Login | Username and password. Response timing could show whether a username existed | Email and password. Unknown emails get the same `401`, and a bcrypt comparison against a dummy hash reduces the timing difference that could show whether an account exists |
| Sessions | Seven-day token in the example configuration and no logout | One-hour token, `GET /auth/me`, and a logout that revokes every older token through `tokenVersion` |
| Authorisation | Role stored in the token but never used | Role checks on every route that only some roles may use, ownership checks on records, and the role read from the database on each request |
| Marketplace | Not implemented | Gigs (create, read, update, soft delete, search), bookings with a simulated payment, transactions, income summary and admin user management |
| Frontend | None | React 19 single-page app with role-based navigation, route guards and a page for every feature |
| Rate limiting | General 100 and login 20 per 15 minutes | Login and registration share the limit of 20, a new booking limit of 10, and `RateLimit-*` and `Retry-After` headers |
| Security headers | Helmet with a CSP covering scripts, styles and images (other directives from Helmet's defaults) | Ten CSP directives set explicitly, including framing blocked completely (`frame-ancestors 'none'`) and requests limited to the same origin (`connect-src 'self'`), and the React build served under the same policy |
| CORS | Allow-list | Allow-list, and a disallowed origin is refused with `403 CORS_ORIGIN_NOT_ALLOWED` |
| Request size | 10 MB body limit | 100 KB body limit |
| Sanitisation | Validation only | Validation plus `express-mongo-sanitize`, `xss-clean`, `hpp`, HTML stripping on gig text and escaping of search terms |
| Error handling | Safe JSON errors | Also handles MongoDB errors (bad ID `400`, schema failure `422`, duplicate `409`), and validation and `404` replies now carry an error code |
| Backend tests | 2 Jest tests | 28 Jest tests in 6 suites |
| API tests | 23 requests and 95 assertions | 79 requests and 169 assertions, run with Newman and saved as an HTML report |
| Frontend tests | None | 41 Vitest tests in 11 files |
| Dependencies | Three moderate `npm audit` advisories (`qs`) | `npm audit --omit=dev` reports no vulnerabilities in the packages the API runs with |

### Responding to the Part 1 Feedback

| Part 1 feedback | What Part 2 does | Where to find it |
| --- | --- | --- |
| The overview needed more detail | Describes the system, its three roles and every feature by role, and compares each area with Part 1 | [About HustleHub+](#about-hustlehub), [Features](#features) |
| Registration and login needed data flow diagrams with step-by-step explanations | Adds a context diagram and diagrams for registration, login, booking and income, each followed by numbered steps | [Data Flow Diagrams](#data-flow-diagrams) |
| The architecture, risks, mitigations and reasons for each choice needed more depth | Adds an architecture diagram with trust zones, the job of each component, the alternatives weighed for each design decision, and a threat table mapped to the OWASP Top 10 | [System Architecture](#system-architecture), [Security Review](#security-review) |
| Registration needed to handle duplicate emails | Every account now has an email, and a taken email or username is refused with `409` | [Registration](#registration) |
| The Postman collection needed enough positive and negative tests | 79 requests in 11 folders, each split into positive and negative tests, with 169 assertions run by Newman | [API Tests (Postman and Newman)](#api-tests-postman-and-newman) |

---

## Team Contributions

### Part 3

Part 3 followed the same idea as Part 2: each member owned one part of the work from the code to its section of this README. The Part 2 entries are kept below.

#### Arlo Staples: Login Lockout and Breached-Password Check

Arlo added the two security features of our own, both on the registration and login code from Arlo's Part 2 work.

* **Login lockout** (`models/loginAttemptModel.js`, `controllers/authController.js`): failed logins are counted per email, stored as a SHA-256 hash rather than the address, with an atomic `$inc` so failures sent at the same moment are all counted. The fifth failure locks the email for 15 minutes, and a locked email gets `429 LOGIN_LOCKED` with a `Retry-After` header whether or not an account exists for it. The record's `expiresAt` time moves to the end of the lock, so a TTL index never removes it early.
* **Breached-password check** (`utils/pwnedApi.js`): at registration only the first five characters of the password's SHA-1 hash are sent to the Have I Been Pwned range API, and a password found in breach data is refused with `422 PASSWORD_BREACHED`.
* **Login and registration logging** (`controllers/authController.js`): the `auth.login.failed`, `auth.login.locked`, `auth.login.succeeded` and `auth.register.succeeded` events through the shared `logEvent`, with the email only as a hash.
* **New password rules** (`validation/validationSchemas.js`): 15 to 64 characters and at most 72 bytes, with no required mix of character types, as NIST SP 800-63B-4 recommends.
* **Pages and tests:** the Register page shows the 15 to 64 character rule and explains a breached password, Jest tests cover the `422` for a breached password and the `429` after five failures, and Postman requests for both are in `postman/parts/auth.postman_collection.json`.

Details: [Own Security Features](#own-security-features) and the [Registration](#registration) and [Login](#login) data flows.

#### Atlegang Seboge: Docker, Logging and the Booking Fix

Atlegang put the whole system into containers, replaced the request logging with structured security logs, fixed the booking flow from the Part 2 feedback and recorded the demonstration video.

* **Containers** (`backend/Dockerfile`, `frontend/Dockerfile`, `frontend/nginx.conf`, `docker-compose.yml`, `.env.docker.example` and the `.dockerignore` files): the API on Node.js 26 as the non-root `node` user, the React build served by an unprivileged nginx that ends HTTPS on port 8443, and MongoDB 8 on a private network with a named volume. Every container has a health check.
* **Logging** (`utils/logger.js`): Pino and pino-http with a request ID on every line, `logEvent` for security-relevant events, removal of secrets, an HMAC `hashEmail` helper, and forwarding to Axiom when a token is configured.
* **Booking fix** (`controllers/bookingController.js`, `routes/bookingRoutes.js`, `pages/Bookings.jsx`, `pages/BookGig.jsx`): bookings start `pending`, only the freelancer who owns the gig can accept or reject them, and the payment is only created on acceptance, with Jest, Vitest and Postman tests.
* **Evidence and usability:** `npm run verify:persistence` (`scripts/verifyPersistence.js`) to show what is saved in MongoDB, the show/hide password control (`components/PasswordField.jsx`), the check script `scripts/verify-atlegang-part3.ps1`, the setup notes in `documents/ATLEGANG_PART3.md`, and the [demonstration video](#video-demonstration).

Details: [Docker](#docker), [Logging and Monitoring](#logging-and-monitoring) and the [booking data flow](#requesting-a-booking-and-freelancer-approval).

#### Khumo Machoga: CI/CD Pipeline and Static Analysis

Khumo built the GitHub Actions pipeline that checks every change before it reaches `main`.

* **Pipeline** (`.github/workflows/ci.yml`): four jobs on every push and pull request to `main`. The backend job installs, lints, tests and audits the production packages, and the frontend job tests, builds and audits.
* **Static analysis and secret scanning:** Semgrep over the whole repository and Gitleaks for committed secrets, with the findings and fixes in [Static Code Analysis](#static-code-analysis).
* **Docker and end-to-end job:** builds and starts the whole stack with Docker Compose, runs the Postman collection against it over HTTPS with Newman, and scans the backend image with Trivy.
* **Dependency fixes:** `npm audit fix` for the `body-parser` and `qs` advisories in the API's production packages.

Details: [CI/CD Pipeline](#cicd-pipeline) and [Static Code Analysis](#static-code-analysis).

#### Mamaphale Tema (Leago): Tax Estimate, Income Dashboard, Testing and Integration

Leago built the tax estimate from the SARS tables to the screen, turned the Income page into the Income and tax dashboard, wrote its tests, and compiled this README.

* **Tax calculator** (`utils/taxCalculator.js`, `config/taxTables.js`): the SARS 2025/26 and 2026/27 tables, the projection to a full year, tax on top of other income, provisional tax dates and the VAT position, all in South African time.
* **Endpoint** (`GET /api/v1/income/tax`, `validation/taxValidation.js`, `controllers/incomeController.js`): freelancers only, inputs checked before anything is read, and income months now counted in South African time.
* **Dashboard** (`pages/IncomePage.jsx`, `components/charts/`, `styles/dashboard.css`): the four figures, the monthly and tax bracket charts drawn as SVG, the provisional tax and VAT notes, and the explanation of the method.
* **Testing:** `taxCalculator.test.js`, `taxRoute.test.js` and the new `incomeController.test.js` cases; the dashboard, chart and format tests; and the Tax estimate Postman folder.
* **Pipeline fixes:** the secrets generated at run time, the Semgrep gate on high-severity findings with the full report kept, Trivy pinned after the March 2026 compromise, the MongoDB start-up fix for the runners' new Linux kernel, and npm removed from the API image, which made all four jobs pass (run #27).
* **Integration and documentation:** the combined Postman collection and the Newman report, removing code nothing used any more (the `taxEstimate` field and the `PlaceholderPage` component), and this README, including the final security review.

Details: [Tax Estimate and Income Dashboard](#tax-estimate-and-income-dashboard), the [Tax Estimate](#tax-estimate) data flow, and Figures [8](#figure-8-the-freelancers-income-and-tax), [10](#figure-10-other-income-and-the-tax-brackets) and [11](#figure-11-the-saved-records-in-mongodb).

### Part 2

Each member owned one part of the system from the database to the screen, and the parts were joined in [pull request #18](https://github.com/EMGPRS/insy7314-2026-insy7314-poe-classroom-staplesarlo/pull/18). The sections below summarise each part, and the links lead to the full detail.

#### Arlo Staples: Accounts and Administration

Arlo moved user accounts out of the Part 1 in-memory array and into MongoDB, and built everything an account needs, from registration to an administrator switching an account off.

* **User model** (`models/userModel.js`): a unique, lower-cased email and username, a role limited to `client`, `freelancer` or `admin`, an active flag, a token version, and a password hash that queries never return unless it is asked for.
* **Registration and login** (`controllers/authController.js`, `routes/authRoutes.js`): a taken email or username is refused with `409`, the role allow-list means nobody can register as an administrator, and an unknown email and a wrong password get the same `401`. `GET /auth/me` returns the logged-in user, and logout revokes every token the user already holds.
* **The administrator account** (`scripts/seedAdmin.js`): created from `ADMIN_USERNAME`, `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env`, never through the public API.
* **User management** (`controllers/adminController.js`, `routes/adminRoutes.js`): the administrator lists, filters and searches users, and deactivates or reactivates accounts, but cannot deactivate their own.
* **Pages and tests:** the Register and Admin pages (`pages/Register.jsx`, `pages/Admin.jsx`), Vitest tests for the Register and Login forms, and the auth and admin Postman tests.

Details: the [Registration](#registration) and [Login](#login) data flows, the [Authentication](#authentication) and [Administration](#administration) endpoints, and Figures [1](#figure-1-registration) and [9](#figure-9-administrator-user-management).

#### Atlegang Seboge: Gigs

Atlegang built the gig catalogue that the rest of the marketplace depends on, and recorded the demonstration video.

* **Gig model** (`models/gigModel.js`): limits on every field, the owner stored as a reference to the user, `isActive` and `deletedAt` for soft delete, and indexes for browsing, each freelancer's list and text search.
* **Gig API** (`controllers/gigController.js`, `routes/gigRoutes.js`): browsing with search, category and price filters and pages of results, **My gigs**, creating a gig with the owner taken from the token, and updating or deleting only after the owner check, which answers `403 NOT_GIG_OWNER` to anyone else (see the [example](#example-requests)).
* **Validation and sanitising** (`validation/gigValidation.js`, `utils/sanitizeText.js`): allow-listed fields and limits, HTML and script blocks removed before validation and again by the schema, and search text escaped before it reaches a regular expression.
* **Soft delete:** a deleted gig is hidden from browsing but stays in the database, so bookings and payments still point to it.
* **Tests and video:** 8 Jest tests (`tests/gigController.test.js`, `tests/gigValidation.test.js`), the gig Postman tests, and the [demonstration video](#video-demonstration).

Details: the [Gigs](#gigs) endpoints, [Permissions by Role](#permissions-by-role), [Input Validation](#input-validation), [Sanitisation and Injection Prevention](#sanitisation-and-injection-prevention), and Figures [2](#figure-2-a-freelancers-new-gig) and [3](#figure-3-browsing-and-searching-gigs).

#### Khumo Machoga: Bookings, Payments and Security Middleware

Khumo built what happens when a client books a gig, and most of the security that wraps every request.

* **Database connection** (`config/db.js`): the server connects before it accepts any request, and `scripts/test-connection.js` (`npm run test:db`) tests a connection string on its own, with the password masked.
* **Booking and Transaction models** (`models/bookingModel.js`, `models/transactionModel.js`): a booking keeps its own copy of the gig's title and price, so a later price change, say from R500 to R650, never changes an earlier request. An accepted booking has exactly one transaction, enforced by a unique index, with a reference such as `TXN-MGKZ3Q1A-8F2KQ1`.
* **Freelancer approval and simulated payment** (`controllers/bookingController.js`, `routes/bookingRoutes.js`, `validation/bookingValidation.js`): only clients can request bookings, every request starts pending, and only the freelancer assigned to the gig can accept or reject it. Acceptance creates the transaction; rejection does not. A client can cancel a pending or confirmed booking, and a confirmed booking's payment then becomes `refunded`.
* **Role-scoped bookings and payments** (`controllers/transactionController.js`, `routes/transactionRoutes.js`): clients see what they paid, freelancers what they received, and the administrator everything. Opening someone else's booking or payment returns `403`.
* **Security middleware** (`middleware/rateLimiter.js`, `app.js`): the general, authentication and booking rate limits, Helmet with the Content Security Policy and HSTS, and `express-mongo-sanitize`, `xss-clean` and `hpp`.
* **Pages and tests:** the Book this gig and My Bookings pages (`pages/BookGig.jsx`, `pages/Bookings.jsx`), a Vitest test for the booking page (`pages/__tests__/BookGig.test.jsx`), and the booking Postman tests.

Details: the [booking data flow](#requesting-a-booking-and-freelancer-approval), the [Bookings](#bookings) and [Transactions and Income](#transactions-and-income) endpoints, [Rate Limiting](#rate-limiting), and [showing MongoDB persistence](#showing-that-data-is-saved-in-mongodb).

#### Mamaphale Tema (Leago): Frontend Foundation, Income, Testing and Integration

Leago built the shared frontend that every page runs on, the income feature and most of the frontend tests, joined everyone's branches into one working application, and compiled this README.

* **React foundation** (`frontend/src`): the Vite setup with HTTPS and the API proxy, routing, the layout and role-based navigation (`components/NavBar.jsx`), the route guards (`components/ProtectedRoute.jsx`, `components/RoleRoute.jsx`), shared form and message components, and the styling (`styles/app.css`).
* **API client and login state** (`api/client.js`, `context/AuthContext.jsx`): the one place the app calls the API, which adds the token and reads errors safely, plus an axios-style adapter (`api/api.js`) so every teammate's page could use it unchanged. The token lives in memory with a copy in `sessionStorage`, never in `localStorage`, and a page refresh restores the user through `GET /auth/me`.
* **MongoDB error handler** (`middleware/errorHandler.js`): a malformed ID becomes `400 INVALID_ID`, a schema failure `422` without the submitted values, a duplicate `409`, an oversized body `413`, and anything unexpected a general `500`, with the details kept in the server log.
* **Income** (`GET /api/v1/income/summary`, `controllers/incomeController.js`, `routes/incomeRoutes.js`): the freelancer's total, per-gig and per-month earnings, worked out from their completed transactions only and always for the user in the token.
* **Pages:** the Income and Payments pages (`pages/IncomePage.jsx`, `pages/TransactionsPage.jsx`) and the gig pages (`GigListPage`, `GigDetailPage`, `MyGigsPage` and `GigFormPage`).
* **Testing:** the Vitest setup and 8 of the 11 frontend test files (the API client, navigation, route guards, login page, gig pages, income, payments and formatting), the error handler and income Jest tests, the setup, income and security Postman folders, `postman/combine-parts.js`, and the Newman run and its HTML report.
* **Integration:** joined everyone's branches into one application that runs end to end in [pull request #18](https://github.com/EMGPRS/insy7314-2026-insy7314-poe-classroom-staplesarlo/pull/18), and fixed what stopped them working together. The pull request lists each fix.
* **Documentation:** this README and `documents/architecture.md`.

Details: the [Income Summary](#income-summary) data flow, [Error Handling](#error-handling), [Frontend Security](#frontend-security), [Testing](#testing), and Figures [7](#figure-7-role-restriction-in-the-frontend) and [8](#figure-8-the-freelancers-income-and-tax).

---

## Technologies Used

| Technology | Purpose |
| --- | --- |
| Node.js | JavaScript runtime for the API and the build tools |
| Express 4 | API framework, and the static server for the built frontend |
| MongoDB Atlas and MongoDB 8 | Cloud database, and the database container in Docker |
| Mongoose 9 | Schemas, validation and queries |
| React 19 | Frontend user interface |
| React Router 7 | Page routing and route guards |
| Vite 8 | Frontend development server (HTTPS and API proxy) and production build |
| bcrypt | Password hashing |
| jsonwebtoken | JWT signing and verification |
| express-validator | Request validation |
| Helmet | Security headers and the Content Security Policy |
| express-rate-limit | Rate limiting |
| cors | Cross-origin allow-list |
| express-mongo-sanitize | Removes MongoDB operators from input |
| xss-clean | Escapes HTML in request input |
| hpp | HTTP parameter pollution protection |
| dotenv | Loads configuration from `.env` |
| Jest and Supertest | Backend tests |
| Vitest, Testing Library and jsdom | Frontend component tests |
| Postman and Newman | API test collection and command-line test runs |
| newman-reporter-htmlextra | HTML report of the Newman run |
| ESLint and Prettier | Linting and formatting |
| Docker and Docker Compose | Containers for MongoDB, the API and the frontend, started together |
| nginx (nginx-unprivileged) | HTTPS, security headers and the proxy to the API in the containers |
| Pino and pino-http | Structured JSON logs with request IDs |
| Axiom (`@axiomhq/pino`) | Cloud log storage, dashboards and alerts |
| Have I Been Pwned Pwned Passwords API | The breached-password check at registration |
| GitHub Actions | The CI/CD pipeline |
| Semgrep | Static code analysis |
| Gitleaks | Secret scanning |
| Trivy | Container image scanning |

---

## Project Structure

```text
.
├── .github/workflows/
│   └── ci.yml                  The CI/CD pipeline
├── backend/
│   ├── Dockerfile              API image, runs as the non-root node user
│   ├── server.js               Connects to MongoDB, creates the admin, starts HTTPS (HTTP behind nginx)
│   ├── app.js                  Middleware chain, routes, serves the built frontend
│   ├── generate-cert.js        Creates the local certificate in config/ssl
│   ├── config/
│   │   ├── db.js               MongoDB connection
│   │   ├── jwtConfig.js        JWT settings, refuses a short secret
│   │   └── taxTables.js        SARS tax tables and the VAT threshold
│   ├── controllers/            auth, admin, gig, booking, transaction, income
│   ├── middleware/
│   │   ├── authMiddleware.js   JWT check, user lookup, authorize(...roles)
│   │   ├── errorHandler.js     One safe JSON error format
│   │   ├── rateLimiter.js      General, auth and booking limits
│   │   └── validation.js       Auth validation and the shared 422 reply
│   ├── models/                 User, Gig, Booking, Transaction, LoginAttempt (Mongoose)
│   ├── routes/                 One router per resource
│   ├── scripts/
│   │   ├── seedAdmin.js        Creates the admin account from .env
│   │   ├── test-connection.js  Tests the MongoDB connection on its own (npm run test:db)
│   │   └── verifyPersistence.js  Prints what is saved in MongoDB (npm run verify:persistence)
│   ├── tests/                  Jest tests
│   ├── utils/                  logger.js, password.js, pwnedApi.js, sanitizeText.js,
│   │                           taxCalculator.js, token.js
│   ├── validation/             Field rules for auth, gigs, bookings and the tax query
│   └── .env.example            Every setting, without secrets
├── frontend/
│   ├── Dockerfile              Builds the app, then serves it with unprivileged nginx
│   ├── nginx.conf              HTTPS on 8443, redirect from 8080, security headers, /api proxy
│   ├── vite.config.js          HTTPS dev server, /api proxy, test settings
│   └── src/
│       ├── api/                client.js (fetch wrapper), api.js (axios-style adapter)
│       ├── components/         NavBar, ProtectedRoute, RoleRoute, FormField, PasswordField,
│       │                       Alert, Spinner, charts/
│       ├── context/            AuthContext (login state)
│       ├── pages/              One file per page, with tests
│       ├── styles/             app.css, dashboard.css
│       └── utils/              Formatting and gig helpers
├── postman/
│   ├── parts/                  setup, auth, gigs, bookings, income, security
│   ├── combine-parts.js        Builds the combined collection
│   ├── HustleHubPlus.postman_collection.json
│   └── HustleHubPlus.local.postman_environment.json
├── documents/
│   ├── ATLEGANG_PART3.md       Docker and logging setup notes
│   ├── architecture.md
│   ├── screenshots/
│   └── testing-evidence/
├── scripts/
│   └── verify-atlegang-part3.ps1  Atlegang's Part 3 check script (PowerShell)
├── docker-compose.yml          MongoDB, the API and the frontend
├── .env.docker.example         Settings for Docker Compose, without secrets
└── devops/                     GitHub Classroom settings
```

---

## System Architecture

### Architecture Diagram

The diagram shows the components, the security controls and the three trust zones: the user's device (untrusted), the Express server (trusted) and the managed MongoDB Atlas database, plus the two outside services the API calls. Every arrow into the server crosses the trust boundary over HTTPS. The Vite server (dashed) is only used during development. The Part 2 version of the diagram is kept in `documents/architecture.md`, and the Docker setup is drawn under [Docker](#docker).

```mermaid
flowchart TB
    subgraph zClient["Untrusted: user devices"]
        Browser["Web browser<br/>React single-page app"]
        Tester["Postman / Newman<br/>API test client"]
    end

    Vite["Vite dev server, port 5173<br/>development only<br/>forwards /api to the API"]

    subgraph zServer["Trusted: Express API"]
        TLS["HTTPS listener, port 5000<br/>server.js, local certificate"]
        subgraph zMw["Middleware, in order"]
            Helmet["Helmet<br/>CSP, HSTS and other headers"]
            Cors["CORS allow-list<br/>403 for other origins"]
            Log["Request logging<br/>pino-http, request IDs"]
            Body["JSON body parser<br/>100 KB limit"]
            Clean["Sanitisers<br/>mongoSanitize, xss-clean, hpp"]
        end
        Limits["Rate limits per 15 min<br/>100 for all /api requests<br/>20 for login and register<br/>10 for new bookings"]
        Routes["Routers<br/>auth, admin, gigs, bookings,<br/>transactions, income"]
        Jwt["JWT check and user lookup<br/>authMiddleware"]
        Role["Role check<br/>authorize(...roles)"]
        Validate["Validation and sanitising<br/>express-validator rules"]
        Ctrl["Controllers<br/>ownership checks,<br/>queries scoped to the user"]
        Models["Mongoose models<br/>User, Gig, Booking,<br/>Transaction, LoginAttempt"]
        Static["Built React app<br/>frontend/dist"]
        Err["Central error handler<br/>safe JSON, no stack traces"]
    end

    subgraph zData["Managed: MongoDB Atlas"]
        Mongo[("hustlehub database")]
    end

    subgraph zExt["Outside services"]
        HIBP["Have I Been Pwned<br/>Pwned Passwords range API"]
        AxiomLogs["Axiom<br/>cloud logs, when configured"]
    end

    Browser -->|HTTPS| Vite
    Vite -->|HTTPS| TLS
    Browser -->|"HTTPS, built app"| TLS
    Tester -->|HTTPS| TLS
    TLS --> Helmet --> Cors --> Log --> Body --> Clean
    Clean -->|"/api requests"| Limits
    Clean -->|"other paths"| Static
    Limits --> Routes
    Routes -->|"register, login"| Validate
    Routes -->|"every other route"| Jwt
    Jwt --> Role --> Validate --> Ctrl
    Ctrl --> Models
    Models -->|"TLS, credentials from .env"| Mongo
    Ctrl -->|"HTTPS, first 5 characters<br/>of a SHA-1 hash"| HIBP
    Log -.->|"JSON logs"| AxiomLogs
    Cors -.->|"origin refused"| Err
    Body -.->|"bad JSON, too large"| Err
    Ctrl -.->|"thrown errors"| Err

    classDef untrusted fill:#fbdcdc,stroke:#a32b2b,color:#000
    classDef boundary fill:#cfdcea,stroke:#0f4c75,color:#000
    classDef middleware fill:#d9ecdf,stroke:#276749,color:#000
    classDef guard fill:#cdeceb,stroke:#0b7a70,color:#000
    classDef logic fill:#e2dcf2,stroke:#4a3f9c,color:#000
    classDef data fill:#dde5ed,stroke:#46566b,color:#000
    classDef errors fill:#f2dcdc,stroke:#8f3134,color:#000
    classDef dev fill:#f4f4f4,stroke:#8a8a8a,color:#000,stroke-dasharray: 5 5
    classDef external fill:#fdf0d5,stroke:#9a6700,color:#000

    class Browser,Tester untrusted
    class TLS boundary
    class Helmet,Cors,Log,Body,Clean,Limits middleware
    class Jwt,Role,Validate guard
    class Routes,Ctrl,Static logic
    class Models,Mongo data
    class Err errors
    class Vite dev
    class HIBP,AxiomLogs external
```

### Component Responsibilities

| File | Responsibility |
| --- | --- |
| `server.js` | Connects to MongoDB, creates the admin account if it does not exist, then starts the HTTPS listener, or plain HTTP behind nginx in Docker. Closes the database connection on shutdown |
| `app.js` | Security headers, CORS, request logging, body limits, sanitisers, rate limits, routes, the health check, the built frontend and the JSON `404` |
| `config/db.js` | Connects with `MONGODB_URI` and stops the server with a clear message if the value is missing or wrong |
| `config/jwtConfig.js` | Loads the JWT settings and refuses a secret shorter than 32 characters |
| `scripts/seedAdmin.js` | Creates the admin account from `ADMIN_USERNAME`, `ADMIN_EMAIL` and `ADMIN_PASSWORD`, once |
| `scripts/verifyPersistence.js` | Prints the database, the collection counts and the newest bookings, without any secrets |
| `middleware/authMiddleware.js` | Verifies the token, loads the user, checks `isActive` and `tokenVersion`, and provides `authorize(...roles)` |
| `middleware/rateLimiter.js` | The general, authentication and booking limits |
| `middleware/validation.js` | Registration and login rules, and the shared `422` reply used by every validator |
| `validation/` | Field rules for auth, gigs (including the browse query), bookings and the tax estimate query |
| `utils/sanitizeText.js` | Removes HTML from gig text before validation and before storage |
| `utils/password.js` and `utils/token.js` | bcrypt hashing and comparison, JWT signing and verification with HS256 pinned |
| `utils/pwnedApi.js` | The Have I Been Pwned range query, with padding and a 3-second timeout |
| `models/loginAttemptModel.js` | Failed logins per hashed email and the lock time, removed by a TTL index |
| `utils/logger.js` | The Pino logger, request IDs, `logEvent`, redaction and the Axiom transport |
| `config/taxTables.js` | The SARS tax tables for each tax year and the VAT registration threshold, with the SARS pages they come from |
| `utils/taxCalculator.js` | The tax estimate: tax years and months in South African time, the projection, tax on top of other income, provisional tax dates and the VAT position. It has no database code, so every rule is unit tested |
| `controllers/` | Business rules: ownership checks, prices from the database, the freelancer's decision on a booking, income totals and the tax estimate |
| `models/` | Mongoose schemas with limits, allowed values, unique indexes and query indexes |
| `middleware/errorHandler.js` | Turns every error into the same safe JSON format |
| `frontend/src/api/client.js` | The only place the React app calls the API. Adds the token and reads errors safely |
| `frontend/src/context/AuthContext.jsx` | Login state, token storage, logout, and signing out after any `401` |
| `frontend/src/components/ProtectedRoute.jsx` and `RoleRoute.jsx` | Send visitors to Log in, and show "Access denied" to the wrong role |
| `frontend/src/components/charts/` | The monthly and tax bracket charts, drawn as SVG at the width of their box so they stay readable on a phone |
| `frontend/nginx.conf` | HTTPS, the redirect from port 8080, the security headers and the `/api` proxy in the Docker setup |
| `docker-compose.yml` | The three containers, their private network, health checks and start-up order |
| `.github/workflows/ci.yml` | The CI/CD pipeline |

### Request Flow

Every request crosses the trust boundary over HTTPS. In development the browser talks to the Vite server on port 5173, which forwards `/api` requests to the API over HTTPS. Once the frontend is built, Express serves it directly on port 5000. Either way the browser only talks to one origin.

Inside Express the middleware runs in the order set in `app.js`. Helmet adds the security headers, CORS checks the origin, the request is logged, the body is parsed (anything over 100 KB is refused with `413`), and the sanitisers remove MongoDB operators, escape HTML and collapse repeated query parameters. Requests to `/api` then pass the general rate limit, and login, registration and new bookings also pass their stricter limits. The limits are mounted before the routes, so failed attempts are counted too.

Registration and login go straight to validation, because nobody can hold a token before logging in. Every other API route runs `authMiddleware` first, then `authorize(...)` where only some roles may use the route, then validation where the route accepts input. Only then does the controller run, and the controller still checks ownership and filters its queries by the user ID from the token.

A guard that refuses a request replies directly in the standard error format. Anything thrown further down, such as a malformed ID, a schema failure or a duplicate key, goes to the central error handler, which picks the status code and returns a safe message. Unknown API URLs get a JSON `404`. When the frontend has been built, other paths return the React app so that refreshing a page in the browser works.

### Design Decisions and Alternatives

| Decision | Alternatives considered | Why this choice | Trade-off accepted |
| --- | --- | --- | --- |
| MongoDB Atlas with Mongoose | A relational database, or MongoDB installed on each laptop | The brief requires MERN. Gigs, bookings and transactions map naturally to documents, Mongoose adds schema rules, and one shared Atlas cluster gives the whole group the same data | MongoDB has no foreign keys or cascades, so references and soft deletes are handled in code, and queries built from user input need protection against operator injection |
| JWT in the `Authorization` header | Server-side sessions with a cookie | The same mechanism works for the React app and for Postman, and the browser never attaches the token by itself, so classic cross-site request forgery does not apply | A JWT cannot be revoked on its own (Bucko et al., 2023), which `tokenVersion` works around by checking a version number on every request |
| User loaded from the database on every request | Trusting the role and ID inside the token | Deactivation, logout and role changes take effect on the next request instead of when the token expires | One extra database read per request |
| `tokenVersion` for logout and deactivation | A denylist of token IDs (OWASP, 2026d) | One number per user, no extra collection to clean up, and logout and deactivation share the same mechanism | Logging out on one device logs the user out on every device |
| Token kept in memory and `sessionStorage` | `localStorage`, or an `httpOnly` cookie | `sessionStorage` is cleared when the tab closes, and OWASP advises against keeping session tokens in `localStorage` (OWASP, 2026c). An `httpOnly` cookie would hide the token from scripts but would need CSRF protection | A script injected into the page could read `sessionStorage`, so the strict CSP and React's output escaping carry that risk |
| bcrypt with a cost of 12 | Argon2id, or SHA-256 | Already used and tested in Part 1, salted and deliberately slow. SHA-256 is far too fast for passwords | OWASP now prefers Argon2id and limits bcrypt to 72 bytes of input (OWASP, 2026e). Moving to Argon2id is listed under Known Limitations |
| Roles plus ownership checks | Role checks only, or attribute or relationship-based access control | The brief asks for RBAC, but roles alone cannot say who owns a record. Ownership checks add that per-record decision, as OWASP recommends (OWASP, 2026a) | Every new endpoint needs its own ownership check |
| Price and owner always taken from the database | Accepting them from the request | A client cannot change what they pay and a freelancer cannot create a gig for someone else (OWASP, 2023) | None |
| Soft delete for gigs | Removing the document | Bookings and payments keep pointing at a real gig, and the income page keeps the gig's title | Deleted gigs stay in the database |
| Income calculated on each request | Storing a running total | The figure can never drift away from the payments that were recorded | The totals are recalculated every time, which is fine at this scale |
| On acceptance, the transaction is saved first and the booking is then confirmed, with the transaction deleted again if confirming fails | A MongoDB multi-document transaction | Simple to follow and test, and a failed second save never leaves a payment for a booking that is still pending | A server crash between the two saves could still leave a payment record for a pending booking (see Known Limitations) |
| Rate limits per IP address, plus a per-account lockout from Part 3 | A limiter backed by Redis, or a lockout only | The IP limits slow down one machine, and the lockout stops guessing against one account from many machines. The lock is short and the reply is the same for every email, which limits how much a lockout can be abused | Anyone who knows a user's email can lock them out for 15 minutes, and the IP limits live in memory and reset on restart |
| Frontend on the same origin as the API (Vite proxy, Express serving the build) | Frontend and API on different origins | `connect-src 'self'` works without exceptions, and the CSP protects the pages as well as the API | The Vite dev server does not send the CSP, so the policy is checked on the built app |
| Strict same-origin CSP | Allowing CDNs and inline code | Vite bundles everything into files on the same origin, so the policy needs no exceptions. Roth et al. (2021) found that inline scripts and inline event handlers are the usual roadblocks, often "solved" with `'unsafe-inline'`, which defeats the policy | Any future third-party script, style or font must be added to the policy deliberately |
| Admin account created from `.env` at start-up | An admin registration route, or a manual database insert | Registration can never create an admin, and every member's setup creates the account the same way | The first server start against the shared database decides the admin password |
| Breached passwords checked with the Have I Been Pwned range API | Downloading the breach list, or no check | Only five characters of a SHA-1 hash leave the server, the list stays current, and padding hides how many matches came back (Have I Been Pwned, 2026) | Registration depends on an outside service, so the check lets the registration through after 3 seconds without an answer |
| TLS ended at nginx in Docker | HTTPS inside every container | One certificate in one place, the API and the database stay on a private network, and nginx adds the security headers to the pages | Traffic between nginx and the API is plain HTTP inside the Docker network |
| Pino JSON logs, optionally sent to Axiom | `morgan` text lines, or log files in the container | Every field can be searched, request IDs tie a request's lines together, and a cloud platform keeps the logs when containers are replaced | Logs only reach Axiom when the private token is in `.env` |
| Checks run in GitHub Actions on every push and pull request | Running the tools by hand before a merge | Problems show up on the pull request before a change is merged, and every run keeps its results | Every run uses GitHub Actions minutes |
| Tax worked out on the projected year | A flat percentage of each payment, or tax on only what has been earned so far | Income tax depends on the year's total, so a single payment has no tax of its own. This is also why the unused `taxEstimate` field was removed from transactions | The projection assumes the freelancer keeps earning at the same pace |
| Side income taxed on top of other income, T(O + H) − T(O) | Taxing the HustleHub+ income on its own | Side income is taxed from the rate the salary has already reached, so taxing it on its own would understate the tax for anyone with a job | The freelancer types in their other income each time, because it is not saved |
| SARS tables in a config file | Rates written into the calculator, or an online tax service | A new tax year is a data change, every number can be checked against the SARS page, and no outside service ever sees anyone's income | Someone has to add the new tables each year after the February budget |
| Charts drawn as SVG by React | A chart library | No new dependency, colours only from our own stylesheet so the CSP needs no exceptions, and full control over the screen reader text | Only two simple chart types, written and tested by us |

---

## Data Model

```mermaid
erDiagram
    USER ||--o{ GIG : "offers (freelancer)"
    USER ||--o{ BOOKING : "makes (client)"
    USER ||--o{ BOOKING : "receives (freelancer)"
    GIG ||--o{ BOOKING : "is booked in"
    BOOKING ||--o| TRANSACTION : "creates when accepted"
    USER ||--o{ TRANSACTION : "pays (client)"
    USER ||--o{ TRANSACTION : "earns (freelancer)"
    GIG ||--o{ TRANSACTION : "is paid for in"

    USER {
        ObjectId _id
        string username "unique, lower case"
        string email "unique, lower case"
        string password "bcrypt hash, hidden by default"
        string role "client, freelancer or admin"
        boolean isActive
        number tokenVersion "raised on logout or deactivation"
    }
    GIG {
        ObjectId _id
        ObjectId freelancer "owner, from the token"
        string title "3 to 100 characters, no HTML"
        string description "20 to 2000 characters, no HTML"
        string category "fixed list of 9"
        number price "R1 to R1 000 000"
        number deliveryTime "1 to 365 days"
        boolean isActive "false after a soft delete"
        date deletedAt
    }
    BOOKING {
        ObjectId _id
        ObjectId client
        ObjectId freelancer
        ObjectId gig
        string gigTitle "copied when booked"
        number price "copied from the gig"
        string status "pending, confirmed, rejected, cancelled or completed"
        string notes "up to 500 characters"
    }
    TRANSACTION {
        ObjectId _id
        ObjectId booking "unique, one per booking"
        ObjectId client
        ObjectId freelancer
        ObjectId gig
        number amount "same as the booking price"
        string currency "ZAR"
        string status "completed or refunded"
        string reference "unique, TXN-..."
    }
    LOGIN_ATTEMPT {
        ObjectId _id
        string emailHash "SHA-256 of the email, unique"
        number attempts
        date lockedUntil "set on the fifth failure"
        date expiresAt "TTL index, deleted at this time"
    }
```

A few rules in the model carry a lot of the security:

* **Passwords are never selected by default** (`select: false`). Only the login code asks for the hash, and `toSafeJSON()` returns neither the hash nor `tokenVersion`.
* **Usernames and emails are unique indexes**, so a duplicate is refused by the database even if two registrations arrive at the same moment.
* **A booking copies the gig's title and price** when it is made. Editing or deleting the gig later does not change what the client paid.
* **One transaction per accepted booking** is enforced by a unique index on `booking`, and every transaction has a unique reference. Pending and rejected bookings correctly have no transaction.
* **Indexes** on the owner and date fields keep the per-user lists fast, because every list query is filtered by the user in the token.
* **Failed logins** are counted in a separate login attempts collection under a SHA-256 hash of the email, never the address itself. A TTL index deletes each record at its `expiresAt` time, 15 minutes after the first failure or when the lock ends (see [Own Security Features](#own-security-features)).
* **Transactions no longer have a `taxEstimate` field.** It was always 0, and income tax depends on the whole year rather than one payment, so the [tax estimate](#tax-estimate-and-income-dashboard) is worked out from all of the year's payments instead.

---

## Data Flow Diagrams

The diagrams use the usual data flow notation: rectangles are external entities (people or systems outside HustleHub+), rounded boxes are processes numbered P1, P2 and so on, cylinders are data stores, and labelled arrows are the data that moves between them. Each process number matches the numbered step underneath the diagram, so P3 is explained in step 3. To keep the diagrams readable, the person appears twice, once at the top sending the request and once at the bottom receiving the reply, and the dotted arrows are the refusals.

### Level 0: Context Diagram

```mermaid
flowchart LR
    Client["Client"]
    Freelancer["Freelancer"]
    Admin["Administrator"]
    System(("HustleHub+"))
    Mongo[("MongoDB<br/>Atlas or the Docker container")]
    HIBP["Have I Been Pwned"]
    Axiom["Axiom"]

    Client <-->|"sends registration, login, searches, booking requests and cancellations;<br/>receives gigs, own bookings and payments"| System
    Freelancer <-->|"sends registration, login, gig details and booking decisions;<br/>receives own gigs, booking requests, payments, income and the tax estimate"| System
    Admin <-->|"sends login, deactivate and reactivate requests;<br/>receives all users, bookings and payments"| System
    System <-->|"users, gigs, bookings, transactions, login attempts"| Mongo
    System <-->|"first 5 characters of a password's SHA-1 hash;<br/>matching hash suffixes"| HIBP
    System -->|"JSON log records, when configured"| Axiom
```

* Every flow between a person and HustleHub+ crosses the trust boundary over HTTPS and carries either a password (registration and login only) or a JWT.
* Bookings, payments, income and the tax estimate only reach the users they belong to, and the client and freelancer on a booking see each other's username and email. Active gigs are visible to every logged-in user, and only the administrator sees every account and record.
* The database is reached only by the API. MongoDB Atlas is reached over an encrypted connection with credentials from `backend/.env`, and in Docker the database container is only reachable on the private Docker network.
* Have I Been Pwned only ever receives the first five characters of the SHA-1 hash of a new password, never the password or the full hash.
* Log records go to Axiom only when the group's token is configured, and they never contain passwords, tokens or email addresses.

### Registration

```mermaid
flowchart TB
    U["Visitor<br/>Register page or Postman"]
    P1("P1 Receive request<br/>HTTPS, headers, CORS,<br/>auth rate limit")
    P2("P2 Validate and<br/>normalise input")
    P3("P3 Check for<br/>duplicates")
    P4("P4 Check the password<br/>against breaches")
    P5("P5 Hash password<br/>bcrypt, cost 12")
    P6("P6 Save user")
    P7("P7 Reply")
    D1[("D1 Users")]
    H["Have I Been Pwned<br/>range API"]
    R["Visitor<br/>receives the reply"]

    U -->|"username, email, password, role"| P1
    P1 -->|"request body"| P2
    P2 -->|"clean values"| P3
    P3 <-->|"find by email or username;<br/>existing user or none"| D1
    P3 -->|"new account details"| P4
    P4 <-->|"first 5 characters of the SHA-1 hash;<br/>matching suffixes"| H
    P4 -->|"password not found in breaches"| P5
    P5 -->|"details with password hash"| P6
    P6 -->|"insert user"| D1
    P6 -->|"safe user details"| P7
    P7 -->|"201, no token and no hash"| R
    P1 -.->|"429 too many attempts"| R
    P2 -.->|"422 field messages"| R
    P3 -.->|"409 EMAIL_TAKEN or USERNAME_TAKEN"| R
    P4 -.->|"422 PASSWORD_BREACHED"| R
```

1. The visitor submits the Register page (or a Postman request). The request crosses the trust boundary over HTTPS and passes Helmet, the CORS allow-list, the sanitisers and the authentication rate limit, which registration and login share (20 requests per 15 minutes per IP address).
2. `validateRegister` checks every field against an allow-list. The username must be 3 to 30 letters, numbers or underscores. The email must be a valid address, and it is lower-cased and normalised. The password must be 15 to 64 characters and no more than 72 bytes, which is as much as bcrypt uses. There are no rules about character types, as NIST SP 800-63B-4 recommends (Temoshok et al., 2025), and passwords are never trimmed. The role may only be `client` or `freelancer`, so `admin` is refused. Any failure returns `422` with one message per problem, without echoing the submitted values.
3. The controller looks for an existing user with the same email or the same username. A match returns `409` with the code `EMAIL_TAKEN` or `USERNAME_TAKEN`. The unique indexes back this up: if two identical registrations arrive together, the database refuses the second one and the error handler turns it into a `409` as well.
4. `isPasswordBreached` hashes the password with SHA-1 and sends only the first five characters of the hash to the Have I Been Pwned range API. The API sends back the rest of every breached hash that starts with those characters, padded so the size of the reply gives nothing away, and the comparison happens on our server (Have I Been Pwned, 2026). A match returns `422 PASSWORD_BREACHED`. If the API does not answer within 3 seconds, registration goes ahead without the check (see [Own Security Features](#own-security-features)).
5. The password is hashed with bcrypt at a cost of 12. The plain password is never stored, logged or returned.
6. The user is saved with the chosen role, `isActive: true` and `tokenVersion: 0`.
7. The API replies `201` with the safe user details only. No token is issued at registration, because creating an account should not by itself log anyone in. The React app moves to the Log in page with the message "Account created. You can log in now."

### Login

```mermaid
flowchart TB
    U["User<br/>Log in page or Postman"]
    P1("P1 Receive request<br/>auth rate limit")
    P2("P2 Validate<br/>email and password")
    P3("P3 Check the lockout<br/>for this email")
    P4("P4 Find user<br/>by email")
    P5("P5 Compare password<br/>with bcrypt")
    P6("P6 Count the failure,<br/>lock on the fifth")
    P7("P7 Check account<br/>is active")
    P8("P8 Clear failures, record<br/>login and sign JWT")
    D1[("D1 Users")]
    D5[("D5 Login attempts")]
    R["User<br/>receives the reply"]

    U -->|"email, password"| P1
    P1 -->|"request body"| P2
    P2 -->|"email, password"| P3
    P3 <-->|"hash of the email;<br/>lockedUntil, or no record"| D5
    P3 -->|"not locked"| P4
    P4 <-->|"find by email;<br/>user with hash, or none"| D1
    P4 -->|"stored hash, or a dummy hash"| P5
    P5 -->|"no user, or wrong password"| P6
    P6 -->|"attempts + 1, lockedUntil"| D5
    P5 -->|"password matches"| P7
    P7 -->|"active user"| P8
    P8 -->|"delete the failures"| D5
    P8 -->|"lastLogin"| D1
    P8 -->|"200, token and safe user details"| R
    P1 -.->|"429 too many attempts"| R
    P2 -.->|"422 field messages"| R
    P3 -.->|"429 LOGIN_LOCKED, Retry-After"| R
    P6 -.->|"401 Invalid email or password"| R
    P7 -.->|"403 ACCOUNT_DEACTIVATED"| R
```

1. The Log in page posts the email and password over HTTPS. The authentication rate limit applies, and after 20 attempts in 15 minutes from one IP address the API answers `429` with a `Retry-After` header.
2. `validateLogin` only checks that the email is a valid address and that a password was sent. The registration password rules are deliberately not repeated, because they would describe the policy to an attacker without needing an account.
3. The email is lower-cased and hashed with SHA-256, and the login attempts collection is checked for that hash. If the email is locked, the API answers `429 LOGIN_LOCKED` with a `Retry-After` header straight away, before it looks for the user, so a locked email gets the same reply whether or not an account exists.
4. The user is looked up by the lower-cased email. This is the only query that asks for the password hash.
5. bcrypt compares the password with the stored hash. If no user was found, the comparison still runs against a fixed dummy hash, which helps reduce the timing difference between an unknown email and a wrong password.
6. A failed attempt, for an unknown email or a wrong password, adds one to the count for that email with MongoDB's atomic `$inc`, so attempts sent at the same moment are all counted. The fifth failure sets `lockedUntil` 15 minutes ahead. The reply is still the same `401` with "Invalid email or password." and the code `INVALID_CREDENTIALS`, so an attacker is not told that the lock has started.
7. The account status is checked only after a correct password, so a deactivated account gets `403 ACCOUNT_DEACTIVATED`. Someone without the password cannot find out that an account was deactivated.
8. A successful login deletes the failure count for that email. `lastLogin` is saved and a JWT is signed with HS256. It holds `sub` (the user ID), the username, the role, `tokenVersion`, the issuer `hustlehub-plus`, the audience `hustlehub-plus-api` and a one-hour expiry. The React app keeps the token in memory with a copy in `sessionStorage`, and after a page refresh it asks `GET /auth/me` who the token belongs to, so the role shown in the app always comes from the server.

### Requesting a Booking and Freelancer Approval

```mermaid
flowchart TB
    C["Client<br/>Book this gig page"]
    P1("P1 Receive request<br/>booking rate limit")
    P2("P2 Check token, load user,<br/>role must be client")
    P3("P3 Validate<br/>gigId, notes, date")
    P4("P4 Load gig and check<br/>it can be booked")
    P5("P5 Create pending booking<br/>with the gig's price")
    P6("P6 Freelancer accepts<br/>or rejects")
    P7("P7 On acceptance only:<br/>record transaction")
    D1[("D1 Users")]
    D2[("D2 Gigs")]
    D3[("D3 Bookings")]
    D4[("D4 Transactions")]
    R["Client<br/>receives the reply"]

    C -->|"Bearer token, gigId, notes"| P1
    P1 -->|"request"| P2
    P2 <-->|"user ID from the token;<br/>role, isActive, tokenVersion"| D1
    P2 -->|"request from a client"| P3
    P3 -->|"gigId"| P4
    P4 <-->|"find gig;<br/>owner, title, price, isActive"| D2
    P4 -->|"gig details"| P5
    P5 -->|"insert booking"| D3
    P5 -->|"201, pending request"| R
    P5 -->|"pending booking"| P6
    P6 -->|"reject: update status"| D3
    P6 -->|"accept: booking and amount"| P7
    P7 -->|"insert transaction"| D4
    P7 -->|"set confirmed"| D3
    P7 -->|"accepted booking and transaction"| R
    P1 -.->|"429 after 10 booking requests"| R
    P2 -.->|"401 or 403"| R
    P3 -.->|"422 field messages"| R
    P4 -.->|"404 or 400"| R
```

1. The client clicks **Request Booking** on the Book this gig page. `POST /api/v1/bookings` has its own limit of 10 requests per 15 minutes per IP address, on top of the general API limit. The limit is checked before anything else, so refused attempts count too.
2. `authMiddleware` verifies the JWT, loads the user from the database, and refuses a user who no longer exists, a deactivated account or a revoked token. `authorize('client')` then refuses freelancers and administrators with `403`.
3. `validateBooking` requires a valid MongoDB ID for `gigId`, limits notes to 500 characters (escaped), and checks that a scheduled date, if given, is a real date. Anything else in the body, such as a `price`, is ignored.
4. The gig is loaded from the database. A gig that does not exist returns `404`, and a deleted gig returns `400` "This gig is no longer available". As a second line of defence, nobody can book their own gig.
5. The booking is created as `pending` with the client ID from the token, and with the freelancer, title and **price copied from the gig in the database**. The API replies `201` with the pending booking and no transaction. A client therefore cannot confirm their own request or create their own payment record.
6. The assigned freelancer sees the pending request and uses `PATCH /bookings/:id/accept` or `PATCH /bookings/:id/reject`. Both the route and controller require the freelancer role, and the controller compares the booking's freelancer ID with the authenticated user's ID. Another freelancer cannot decide it.
7. Rejection changes the status to `rejected` and creates no transaction. Acceptance creates one completed simulated-payment transaction and then changes the booking to `confirmed`. A repeated decision returns `409`. If saving the confirmed state fails, the newly created transaction is removed so the records remain consistent.

The same flow as a sequence diagram, in time order:

```mermaid
sequenceDiagram
    autonumber
    actor C as Client
    participant R as React app
    participant A as API (Express)
    participant M as MongoDB
    C->>R: Clicks Request Booking
    R->>A: POST /api/v1/bookings with the token, gigId and notes
    A->>A: Booking rate limit (10 per 15 minutes)
    A->>M: Load the user from the token
    M-->>A: Role, isActive, tokenVersion
    A->>A: Role must be client, then validate gigId, notes and date
    A->>M: Find the gig
    M-->>A: Owner, title, price, isActive
    A->>A: Gig exists and is active, and the client is not its owner
    A->>M: Insert pending booking with the gig's title and price
    A-->>R: 201 with pending booking (no transaction)
    R-->>C: Booking request sent
    actor F as Freelancer
    F->>R: Accepts or rejects the request
    R->>A: PATCH /bookings/:id/accept or /reject
    A->>M: Verify booking.freelancer equals token user
    alt Freelancer rejects
        A->>M: Set booking status to rejected
    else Freelancer accepts
        A->>M: Insert completed simulated transaction
        A->>M: Set booking status to confirmed
    end
```

The booking appears on the assigned freelancer's bookings page because `GET /api/v1/bookings` filters by the freelancer ID in their token. Only that freelancer sees the Accept and Reject controls.

### Income Summary

```mermaid
flowchart TB
    F["Freelancer<br/>Income page"]
    P1("P1 Check token,<br/>role must be freelancer")
    P2("P2 Load this freelancer's<br/>completed transactions")
    P3("P3 Add up totals<br/>per gig and per month")
    D2[("D2 Gigs")]
    D4[("D4 Transactions")]
    R["Freelancer<br/>receives the summary"]

    F -->|"Bearer token"| P1
    P1 -->|"user ID from the token"| P2
    P2 <-->|"freelancer = token user, status = completed;<br/>matching transactions"| D4
    D2 -->|"gig titles"| P2
    P2 -->|"transactions with titles"| P3
    P3 -->|"200, total, paid bookings,<br/>per gig and per month"| R
    P1 -.->|"401, or 403 for<br/>clients and admins"| R
```

1. `GET /api/v1/income/summary` needs a valid token and the freelancer role. Clients and administrators get `403`.
2. The query always uses the user ID from the token, never an ID from the request, and it only counts `completed` transactions, so a cancelled (refunded) booking drops out of the income automatically.
3. The totals are calculated on every request instead of being stored, so the income can never disagree with the payments that were recorded. A gig that was deleted later keeps its title in the summary. The page shows R0.00 and a short explanation when there is no income yet.

### Tax Estimate

```mermaid
flowchart TB
    F["Freelancer<br/>Income and tax page"]
    P1("P1 Check token,<br/>role must be freelancer")
    P2("P2 Check otherIncome<br/>and ageBand")
    P3("P3 Load this freelancer's<br/>completed transactions")
    P4("P4 Work out the estimate<br/>taxCalculator.js")
    D4[("D4 Transactions")]
    D6[("D6 SARS tax tables<br/>config/taxTables.js")]
    R["Freelancer<br/>receives the estimate"]

    F -->|"Bearer token, optional<br/>otherIncome and ageBand"| P1
    P1 -->|"user ID from the token"| P2
    P2 -->|"checked inputs"| P3
    P3 <-->|"freelancer = token user, status = completed,<br/>date range; amounts and dates"| D4
    P3 -->|"payments and inputs"| P4
    D6 -->|"brackets, rebates,<br/>thresholds"| P4
    P4 -->|"200, figures, twelve months,<br/>brackets, provisional tax, VAT"| R
    P1 -.->|"401, or 403 for<br/>clients and admins"| R
    P2 -.->|"422 naming the field"| R
```

1. `GET /api/v1/income/tax` needs a valid token and the freelancer role. Clients and administrators get `403` before their query is even looked at.
2. `otherIncome` must be a whole number of Rands from 0 to 100 000 000 and `ageBand` one of `under65`, `65to74` or `75plus`. Anything else, including an object such as `otherIncome[$gt]=0`, gets `422` with the field's name, so it never reaches the query or the maths.
3. One query loads the freelancer's completed transactions from 1 March or 12 months ago, whichever is earlier, up to the end of the tax year. As with the income summary, the user ID always comes from the token. Only accepted bookings have a transaction, so pending and rejected bookings never count.
4. `taxCalculator.js` has no database or request code. It reads the SARS tables from `config/taxTables.js` and returns everything the page shows. Nothing is saved, so the estimate always matches the payments that were recorded.

---

## Roles and Access Control

### Permissions by Role

| Action | Client | Freelancer | Admin | Enforced by |
| --- | :---: | :---: | :---: | --- |
| Register an account | Yes | Yes | No (created from `.env`) | Role allow-list in validation |
| Browse, search and view active gigs | Yes | Yes | Yes | Valid token |
| View a deleted gig | No | Own only | Yes | `getGig` answers `404` to everyone else |
| Create a gig | No | Yes | No | `authorize('freelancer')` |
| Edit or delete a gig | No | Own only | No | `authorize('freelancer')` and an owner check (`403 NOT_GIG_OWNER`) |
| See My gigs | No | Own only | No | `authorize('freelancer')` and a query filtered by the token's user ID |
| Book a gig | Yes | No | No | `authorize('client')` and the booking rate limit |
| List bookings | Own | Received | All | Query filtered by role and token user ID |
| Open one booking | Own | Received | Yes | `belongsTo` check (`403`) |
| Accept or reject a pending booking | No | Own gigs only | No | `authorize('freelancer')`, booking-freelancer ownership check and pending-state check |
| Cancel a booking | Own | No | No | `authorize('client')` and a client check (`403`) |
| List payments | Own | Received | All | Query filtered by role and token user ID |
| Open one payment | Own | Received | Yes | Client or freelancer check (`403`) |
| See the income summary | No | Own only | No | `authorize('freelancer')` and the token's user ID |
| See the tax estimate | No | Own only | No | `authorize('freelancer')` and the token's user ID |
| List users or open a user | No | No | Yes | `authorize('admin')` on the whole admin router |
| Deactivate or reactivate a user | No | No | Yes, but not themselves | `authorize('admin')`, and self-deactivation is refused |

### How Access Control Is Enforced

Access is checked in four layers, all on the server:

1. **Authentication on every protected route.** Each router applies `authMiddleware`, which verifies the token and loads the user from MongoDB. The role and the active status used for every later decision come from the database, not from the token, so deactivating an account takes effect on its very next request.
2. **Function-level checks.** `authorize(...roles)` sits in front of every route that only some roles may use and answers `403 FORBIDDEN` to everyone else. This addresses broken function level authorisation (OWASP, 2023).
3. **Object-level checks.** Before a controller changes or shows a single record, it loads the record and compares its owner with the user ID from the token: the gig's freelancer, the booking's client or freelancer, the transaction's client or freelancer. Broken object level authorisation is the first risk in the OWASP API Security Top 10 (OWASP, 2023). Rennhard et al. (2022) detect it by replaying requests made by one user with another user's session, and the Postman collection applies the same idea with a second client and a second freelancer who try to open, change, cancel and delete records that are not theirs.
4. **Query scoping and trusted values.** Lists are always filtered by the user ID from the token. Owners and prices are never read from the request body, and only allow-listed fields can be written to a gig, which prevents mass assignment.

OWASP's Authorization Cheat Sheet points out that role checks on their own handle decisions about individual records poorly, and recommends attribute or relationship-based checks for application development (OWASP, 2026a). The brief asks for role-based access control, so roles decide which functions a user can reach, and the ownership checks in layer 3 add the relationship-based decision for each record.

The frontend's `ProtectedRoute`, `RoleRoute` and role-based navigation only improve the experience. Someone who edits the JavaScript in their browser to reveal a hidden page still gets `403` from the API.

### Frontend Pages

| Page | Route | Who can open it |
| --- | --- | --- |
| Log in | `/login` | Anyone |
| Register | `/register` | Anyone |
| Browse gigs | `/gigs` | Any logged-in user |
| Gig details | `/gigs/:id` | Any logged-in user |
| Book a gig | `/gigs/:gigId/book` | Clients |
| Bookings | `/bookings` | Any logged-in user (each sees their own) |
| Payments | `/transactions` | Any logged-in user (each sees their own) |
| My gigs | `/freelancer/gigs` | Freelancers |
| New gig and Edit gig | `/freelancer/gigs/new` and `/freelancer/gigs/:id/edit` | Freelancers (the API only accepts edits from the owner) |
| Income and tax | `/freelancer/income` | Freelancers |
| Users | `/admin/users` | Administrators |

A visitor who is not logged in is sent to Log in and brought back to the page afterwards. A logged-in user without the right role sees "Access denied" with a link back to the gigs. Any other address shows "Page not found".

---

## Tax Estimate and Income Dashboard

The Income and tax page tells a freelancer roughly how much income tax their HustleHub+ earnings will cost this tax year, and how much of each payment to put aside for it. The calculation runs on the server in `backend/utils/taxCalculator.js` and uses the tax tables SARS publishes (SARS, 2026a), copied into `backend/config/taxTables.js`. The estimate does not call SARS or any other outside service. It is an estimate to plan with, not tax advice.

### How the Estimate Is Worked Out

1. **Tax year.** SARS taxes income per tax year, from 1 March to the end of February, and names the year after the one it ends in. 1 March 2026 to 28 February 2027 is the 2027 tax year, shown on the page as 2026/27. `config/taxTables.js` also keeps the 2025/26 table, which applies to dates from 1 March 2025 to 28 February 2026 (a test checks it); from 1 March 2026 the page uses 2026/27. Dates are worked out in South African time (UTC+2), so a payment at 00:30 on 1 March counts in the new tax year.
2. **Earned so far.** Only the freelancer's own `completed` transactions in the current tax year count. A transaction only exists once the freelancer has accepted the booking, and when a booking is cancelled its payment is marked `refunded`, so it drops out.
3. **Projected for the year.** Tax depends on the whole year's income, but only part of the year has passed, so the earnings are projected: earned so far ÷ months elapsed × 12. Months elapsed includes part of the current month (8.13 on 4 November) and is never less than 1, so one payment early in March is not blown up into a huge yearly income.
4. **Tax on the HustleHub+ income.** Many freelancers also earn a salary, and side income is taxed on top of it, at the rate the salary has already reached. The page therefore asks for other taxable income and works out:

   `tax on HustleHub+ income = T(O + H) − T(O)`

   O is the other income, H is the projected HustleHub+ income, and T is the SARS formula for a whole year: the base amount of the bracket plus its rate on the income above the start of the bracket, minus the rebate for the freelancer's age, never below zero. With no other income this is simply T(H).
5. **Put aside from every R100.** That tax divided by H is the share of each payment to keep aside, and the page applies it to what has been earned so far.

SARS tables for 2026/27 (SARS, 2026a):

| Taxable income for the year | Tax |
| --- | --- |
| Up to R245 100 | 18% of taxable income |
| R245 101 to R383 100 | R44 118 + 26% of the amount above R245 100 |
| R383 101 to R530 200 | R79 998 + 31% of the amount above R383 100 |
| R530 201 to R695 800 | R125 599 + 36% of the amount above R530 200 |
| R695 801 to R887 000 | R185 215 + 39% of the amount above R695 800 |
| R887 001 to R1 878 600 | R259 783 + 41% of the amount above R887 000 |
| R1 878 601 and above | R666 339 + 45% of the amount above R1 878 600 |

| Age on the last day of the tax year | Rebate | No tax below |
| --- | --- | --- |
| Under 65 | R17 820 (primary) | R99 000 |
| 65 to 74 | R27 585 (primary and secondary) | R153 250 |
| 75 and older | R30 834 (primary, secondary and tertiary) | R171 300 |

**Worked example** (also a test in `taxCalculator.test.js` and `incomeController.test.js`). A freelancer under 65 with a R300 000 salary has earned R40 000 on HustleHub+ by the end of October, 8 months into the tax year:

* H = R40 000 ÷ 8 × 12 = R60 000
* T(R360 000) = R44 118 + 26% × (R360 000 − R245 100) − R17 820 = R56 172
* T(R300 000) = R44 118 + 26% × (R300 000 − R245 100) − R17 820 = R40 572
* Tax on the HustleHub+ income = R56 172 − R40 572 = R15 600 for the year, which is 26% of R60 000. The page says to put aside R26 of every R100, R10 400 of the R40 000 earned so far.

Without the salary, T(R60 000) = 18% × R60 000 − R17 820, which is below zero, so the same freelancer has nothing to put aside yet.

### What the Page Shows

* **Two inputs:** other taxable income this tax year, in whole Rands, and age on the last day of the tax year. The browser checks the amount before sending it and the API checks it again. Nothing typed here is saved.
* **Four figures:** earned this tax year, projected for the year, the estimated tax for the year (highlighted) and how much to put aside from every R100.
* **Month by month:** a bar for each month of the tax year, split into the part to put aside for tax and the part the freelancer keeps. The same figures are available as a table under the chart.
* **Your tax bracket:** the SARS brackets drawn to scale, the HustleHub+ income sitting on top of any other income, the tax threshold, the rate on the next Rand earned and how far away the next bracket is.
* **Provisional tax:** income that is not a salary makes someone a provisional taxpayer, who pays in two parts during the year, by the end of August and by the last working day of February (SARS, 2026b). The page shows the next date. 28 February 2027 is a Sunday, so the second payment for 2026/27 is due on Friday 26 February 2027.
* **VAT:** registering for VAT is compulsory once taxable supplies in any 12 months go over R2.3 million (SARS, 2026c), which went up from R1 million on 1 April 2026 (SARS, 2026d). The page shows the last 12 months of HustleHub+ turnover as a share of that.
* **How this estimate is worked out:** the five steps above with the freelancer's own numbers, the assumptions, and links to the three SARS pages.
* **All your income:** the Part 2 totals per gig and per month, now counted in South African time as well.

Amber means tax and teal means income everywhere on the page. Both charts are SVG drawn by React instead of a chart library: there is no extra dependency to install and audit, every colour comes from `styles/dashboard.css`, so the strict CSP needs no exceptions, and each chart has a title and a written description that screen readers read out. The charts measure their own width, so the text stays readable on a phone instead of shrinking with the chart.

---

## API Endpoints

**Base URL:** `https://localhost:5000`. Every route is under `/api/v1` except the health check.

### Response Format

A successful reply wraps the result in `data`:

```json
{
  "success": true,
  "data": { "gig": { "_id": "6708c5...", "title": "Logo design", "price": 850 } }
}
```

An error reply always has `success: false` and a message that is safe to show to a user. Most error replies also carry a machine-readable code, and validation errors list each problem by field:

```json
{
  "success": false,
  "message": "Validation failed.",
  "error": { "code": "VALIDATION_FAILED" },
  "errors": [{ "field": "email", "message": "Please provide a valid email address." }]
}
```

### Authentication

| Method | Endpoint | Access | Success | Main errors |
| --- | --- | --- | --- | --- |
| `POST` | `/api/v1/auth/register` | Public, auth rate limit | `201` safe user details | `409` email or username taken, `422` (including `PASSWORD_BREACHED`), `429` |
| `POST` | `/api/v1/auth/login` | Public, auth rate limit | `200` token and user | `401` invalid credentials, `403` deactivated, `422`, `429` (rate limit, or `LOGIN_LOCKED` after five failures) |
| `GET` | `/api/v1/auth/me` | Logged in | `200` user | `401` |
| `POST` | `/api/v1/auth/logout` | Logged in | `200`, every older token revoked | `401` |
| `GET` | `/api/v1/auth/protected` | Logged in | `200` greeting (kept from Part 1) | `401` |

### Gigs

| Method | Endpoint | Access | Success | Main errors |
| --- | --- | --- | --- | --- |
| `GET` | `/api/v1/gigs` | Logged in | `200` active gigs and paging details | `401`, `422` |
| `GET` | `/api/v1/gigs/mine` | Freelancer | `200` own gigs, deleted ones included | `401`, `403` |
| `GET` | `/api/v1/gigs/:id` | Logged in | `200` gig | `404` missing, or deleted and not yours; `422` invalid ID |
| `POST` | `/api/v1/gigs` | Freelancer | `201` gig, owner taken from the token | `403`, `422` |
| `PATCH` | `/api/v1/gigs/:id` | Owner | `200` updated gig | `403 NOT_GIG_OWNER`, `404`, `409 GIG_INACTIVE`, `422` |
| `DELETE` | `/api/v1/gigs/:id` | Owner | `200` soft delete | `403 NOT_GIG_OWNER`, `404`, `422` |

`GET /api/v1/gigs` accepts `q` (search text, up to 100 characters), `category`, `minPrice`, `maxPrice`, `page` and `limit` (1 to 50, default 12). Only active gigs are returned.

### Bookings

| Method | Endpoint | Access | Success | Main errors |
| --- | --- | --- | --- | --- |
| `POST` | `/api/v1/bookings` | Client, booking rate limit | `201` pending booking (no transaction yet) | `400` gig no longer available, `403`, `404`, `422`, `429` |
| `GET` | `/api/v1/bookings` | Logged in | `200` own (client), received (freelancer) or all (admin) | `401` |
| `GET` | `/api/v1/bookings/:id` | The booking's client or freelancer, or admin | `200` booking | `400` invalid ID, `403`, `404` |
| `PATCH` | `/api/v1/bookings/:id/accept` | Freelancer assigned to the booking | `200`, booking confirmed and transaction created | `403`, `404`, `409` already decided |
| `PATCH` | `/api/v1/bookings/:id/reject` | Freelancer assigned to the booking | `200`, booking rejected with no transaction | `403`, `404`, `409` already decided |
| `PATCH` | `/api/v1/bookings/:id/cancel` | The client who made the booking | `200`; confirmed payment is refunded | `403`, `404`, `409` final state |

### Transactions and Income

| Method | Endpoint | Access | Success | Main errors |
| --- | --- | --- | --- | --- |
| `GET` | `/api/v1/transactions` | Logged in | `200` own (client), received (freelancer) or all (admin) | `401` |
| `GET` | `/api/v1/transactions/:id` | The payment's client or freelancer, or admin | `200` transaction | `400` invalid ID, `403`, `404` |
| `GET` | `/api/v1/income/summary` | Freelancer | `200` total, paid bookings, per gig, per month | `401`, `403` |
| `GET` | `/api/v1/income/tax` | Freelancer | `200` tax estimate for the current tax year: figures, months, brackets, provisional tax and VAT | `401`, `403`, `422` |

`GET /api/v1/income/tax` takes two optional query values: `otherIncome` (whole Rands from 0 to 100 000 000, default 0) and `ageBand` (`under65`, `65to74` or `75plus`, default `under65`).

### Administration

| Method | Endpoint | Access | Success | Main errors |
| --- | --- | --- | --- | --- |
| `GET` | `/api/v1/admin/users` | Admin | `200` users, optional `role`, `isActive` and `search` filters | `400` unknown role, `401`, `403` |
| `GET` | `/api/v1/admin/users/:id` | Admin | `200` user | `400` invalid ID, `404` |
| `PATCH` | `/api/v1/admin/users/:id/deactivate` | Admin | `200`, the user's tokens revoked | `400` own account or already inactive, `404` |
| `PATCH` | `/api/v1/admin/users/:id/activate` | Admin | `200` | `400` already active, `404` |

### Health Check

| Method | Endpoint | Access | Success |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | `200` status, version `2.0.0` and the list of route groups |

### Example Requests

Register a freelancer:

```http
POST /api/v1/auth/register
Content-Type: application/json

{
  "username": "thabo_demo",
  "email": "thabo.demo@example.com",
  "password": "Freelance!Pass2026",
  "role": "freelancer"
}
```

Log in, then send the token on every other request as `Authorization: Bearer <token>`:

```http
POST /api/v1/auth/login
Content-Type: application/json

{ "email": "thabo.demo@example.com", "password": "Freelance!Pass2026" }
```

Create a gig as that freelancer (the owner comes from the token, not the body):

```http
POST /api/v1/gigs
Authorization: Bearer <freelancer token>
Content-Type: application/json

{
  "title": "Logo design",
  "description": "A clean, modern logo with three revisions included.",
  "category": "design",
  "price": 850,
  "deliveryTime": 3
}
```

Book the gig as a client (any `price` sent here is ignored):

```http
POST /api/v1/bookings
Authorization: Bearer <client token>
Content-Type: application/json

{ "gigId": "<gig _id>", "notes": "Please use blue and white." }
```

A second freelancer who tries to change that gig is refused with `403`, because the owner check compares the gig's `freelancer` field with the user ID in the token:

```http
PATCH /api/v1/gigs/<gig _id>
Authorization: Bearer <another freelancer's token>
Content-Type: application/json

{ "price": 1 }
```

```json
{
  "success": false,
  "message": "You can only update your own gigs.",
  "error": { "code": "NOT_GIG_OWNER" }
}
```

Ask for a freelancer's tax estimate with a R300 000 salary, at age 65 to 74:

```http
GET /api/v1/income/tax?otherIncome=300000&ageBand=65to74
Authorization: Bearer <freelancer token>
```

Reply (`200`, shortened) for a freelancer aged 65 to 74 who earned R180 000 between March and October 2026:

```json
{
  "success": true,
  "data": {
    "taxYear": { "label": "2026/27", "startsOn": "2026-03-01", "endsOn": "2027-02-28", "monthsElapsed": 8 },
    "inputs": { "otherIncome": 300000, "ageBand": "65to74" },
    "earnedSoFar": 180000,
    "paidBookings": 8,
    "estimate": {
      "projectedAnnual": 270000,
      "totalTaxableIncome": 570000,
      "taxWithoutHustle": 30807,
      "taxWithHustle": 112342,
      "taxForYear": 81535,
      "setAsidePer100": 30.2,
      "rebate": 27585,
      "marginalRate": 0.36,
      "nextBracket": { "from": 695800, "rate": 0.39, "amountToGo": 125800 }
    },
    "provisionalTax": { "firstPeriodDue": "2026-08-31", "secondPeriodDue": "2027-02-26", "next": { "period": 2, "due": "2027-02-26" } },
    "vat": { "turnoverLast12Months": 180000, "threshold": 2300000, "shareOfThreshold": 0.0783, "mustRegister": false }
  }
}
```

The R300 000 salary already uses the 26% bracket, so the HustleHub+ income is taxed from there up into the 36% bracket: R81 535 for the year, or R30.20 of every R100.

---

## Security Measures

Each control below says what it protects against, how it works in HustleHub+, and why it was chosen. The [Security Review](#security-review) maps every control to the OWASP Top 10:2025 (OWASP, 2025) and the OWASP API Security Top 10 (OWASP, 2023), together with how it was checked and the risk that remains.

### HTTPS and HSTS

Every request to this API carries either a password or a bearer token. Over plain HTTP both would travel as readable text and could be copied or changed by anyone on the network path, which would make the password hashing and the token signing pointless.

* The API runs on HTTPS with a locally generated certificate (`npm run generate-cert`). The Vite development server reuses the same certificate, so the browser never talks to either server over plain HTTP.
* Helmet sends `Strict-Transport-Security: max-age=31536000; includeSubDomains; preload`. A browser that has reached the site over HTTPS refuses to fall back to HTTP for a year, and the CSP directive `upgrade-insecure-requests` upgrades any stray `http://` request.
* The connection from the API to MongoDB Atlas is encrypted as well, and the connection string with the database password exists only in `backend/.env`.
* In development, a missing certificate makes the server fall back to HTTP and say so clearly. With `NODE_ENV=production`, a missing certificate stops the server instead. The self-signed certificate is for local use only; a deployment would use one issued by a trusted certificate authority.
* In the Docker setup, nginx ends HTTPS on port 8443 with TLS 1.2 or 1.3 and redirects port 8080 to it. The API then runs plain HTTP on the private Docker network, which only nginx can reach (see [Docker](#docker)).

### Password Storage

* Passwords are hashed with bcrypt at a cost of 12, and each hash has its own salt. The cost is read from `BCRYPT_SALT_ROUNDS` and checked every time a password is hashed (10 to 15), so a wrong value makes the hashing fail with an error instead of quietly producing weaker hashes.
* Only the hash is stored. The schema marks it `select: false`, so no query returns it unless the login code asks for it, and the API never sends it back.
* bcrypt was chosen over a general-purpose hash such as SHA-256 because it is deliberately slow and salted, which makes offline guessing expensive if the database ever leaks. OWASP now recommends Argon2id first, describes bcrypt as suitable where Argon2id and scrypt are not available, and asks for a work factor of at least 10 with input limited to 72 bytes (OWASP, 2026e). The cost of 12 is above that minimum, and since Part 3 the validator refuses passwords over 72 bytes, so bcrypt never silently ignores part of a password. bcrypt was kept because it was already in use and tested from Part 1; a move to Argon2id is listed under Known Limitations.
* New passwords must be 15 to 64 characters and at most 72 bytes, with no required mix of character types, and they are checked against breached passwords. This follows NIST SP 800-63B-4, which prefers length over composition rules and asks for new passwords to be compared with a list of breached passwords (Temoshok et al., 2025). Both changes are described under [Own Security Features](#own-security-features). The rules apply at registration only, and passwords are never trimmed.

### JSON Web Tokens and Sessions

After a successful login the API signs a JWT, and every protected request must send it as `Authorization: Bearer <token>`.

* **Algorithm pinned.** Tokens are signed with HS256, and verification only accepts HS256. Hardcoding the accepted algorithm stops a forged token from choosing `none` or a different algorithm in its header (OWASP, 2026d).
* **Claims checked.** The signature, issuer (`hustlehub-plus`), audience (`hustlehub-plus-api`) and expiry are all verified, so a token made for another service is refused even if it were signed with the same secret.
* **Strong secret.** `JWT_SECRET` comes from `.env`, and the server refuses to start if it is shorter than 32 characters.
* **Short lifetime.** Tokens last one hour (`JWT_EXPIRES_IN=1h`). Part 1's example configuration used seven days.
* **Revocation.** A JWT can be checked without asking the server that issued it, but for the same reason it cannot be revoked on its own, which is why short lifetimes are used (Bucko et al., 2023). OWASP suggests keeping a denylist when tokens are used for sessions (OWASP, 2026d). HustleHub+ stores a `tokenVersion` number on each user and puts it in the token. `authMiddleware` compares the two on every request. Logging out raises the number, so every older token is refused with `401 TOKEN_INVALIDATED`. Deactivation raises it as well: while the account is deactivated every request gets `403 ACCOUNT_DEACTIVATED`, and after it is reactivated the old tokens still fail, so the user has to log in again.
* **Current role and status.** `authMiddleware` loads the user from the database on every request. A deleted user gets `401`, a deactivated user gets `403`, and the role used for authorisation is the one in the database, not the one written into the token.
* **Storage in the browser.** The React app keeps the token in memory with a copy in `sessionStorage` so a refresh does not log the user out. It never uses `localStorage`. OWASP advises against keeping session identifiers in `localStorage` and recommends `sessionStorage` when the data does not need to persist, while warning that a single cross-site scripting flaw can read either (OWASP, 2026c). `sessionStorage` is also cleared when the tab is closed, which matters on shared lab computers. An `httpOnly` cookie would hide the token from scripts completely, but it would bring back cross-site request forgery and need CSRF protection, so the group kept bearer tokens and relies on the strict CSP and React's output escaping to keep scripts out.
* **Expired sessions.** When any request other than login or registration returns `401`, the app clears the token and shows "Your session has expired. Please log in again."

### Input Validation

Every route that accepts a request body or search filters runs `express-validator` rules before the controller (the admin user list checks its filters in the controller instead). The rules are allow-lists: a value outside them is refused with `422`, and fields a route does not expect are ignored rather than stored.

| Input | Rules |
| --- | --- |
| Registration | Username 3 to 30 letters, numbers or underscores; valid email (normalised); password as described above; role `client` or `freelancer` only |
| Login | Valid email and a password that is present. The password policy is not repeated, so the login form does not describe it to an attacker |
| Gig create | Title 3 to 100 characters and description 20 to 2000 characters (both counted after HTML is removed); category from a fixed list of nine; price 1 to 1 000 000; delivery time a whole number from 1 to 365 days |
| Gig update | The same rules for each field supplied, and at least one field must be supplied |
| Gig browse | Search text up to 100 characters; known category; prices 0 to 1 000 000 with the maximum not below the minimum; page 1 or more; limit 1 to 50 |
| Gig IDs in the URL | Must be a valid MongoDB ID. On the other routes a malformed ID becomes `400 INVALID_ID` through the error handler |
| Booking | `gigId` required and a valid MongoDB ID; notes up to 500 characters, escaped; scheduled date a valid ISO date |
| Tax estimate query | `otherIncome` a whole number from 0 to 100 000 000; `ageBand` one of `under65`, `65to74` or `75plus`; anything else, including an operator object, is refused with `422` |

Validation replies list the field and the rule that failed, but never the submitted value. The raw validator output includes the value, and for a password field that value is the password itself, so only the field name and the message are passed on. The Mongoose schemas repeat the key limits as a second line of defence, and the error handler turns their failures into `422` with general messages for the same reason.

### Sanitisation and Injection Prevention

* **NoSQL injection.** MongoDB queries are objects, so a request such as `{ "email": { "$gt": "" } }` could turn "find this email" into "find any user". `express-mongo-sanitize` removes every key that starts with `$` or contains a dot from the body, the query string and the URL parameters, and the validators require plain strings (`isString`, `isEmail`, `isMongoId`), so an operator object is refused before any query runs. The Postman security folder sends exactly this payload to the login route. Awad, Cardoso and Bussador (2024) also conclude that validating input before it reaches a NoSQL database is the main defence against injection.
* **Regular expression abuse.** Search text for gigs and for the admin user list is limited to 100 characters and then escaped before it is placed in a regular expression, so special characters are matched literally and cannot change the meaning of the search or turn it into a slow pattern.
* **Cross-site scripting (XSS).** React escapes everything it renders, and the app never uses `dangerouslySetInnerHTML`. Gig titles and descriptions, which other users see, have all HTML removed by `sanitizeText` during validation and again by a Mongoose setter before storage. `xss-clean` escapes `<` in every request string, and booking notes are escaped by their validator. The CSP is the second layer behind all of this, not a replacement for it (OWASP, 2026b).
* **Mass assignment and price tampering.** Controllers copy only allow-listed fields from the body. The owner of a gig and the client and price of a booking never come from the request, and the only role a request can choose is `client` or `freelancer`, at registration (OWASP, 2023).
* **Parameter pollution.** `hpp` keeps a single value when a query parameter is repeated, so `?category=design&category=music` cannot become an array that behaves differently from what the validator checked.

### Rate Limiting

| Limiter | Applies to | Limit per IP address | Reply when exceeded |
| --- | --- | --- | --- |
| General | Every request under `/api` | 100 per 15 minutes | `429` "Too many requests from this IP, please try again later." |
| Authentication | `/api/v1/auth/login` and `/api/v1/auth/register` (one shared count) | 20 per 15 minutes | `429` "Too many authentication attempts, please try again later." |
| Booking | `POST /api/v1/bookings` | 10 per 15 minutes | `429` "Too many bookings created. Please try again later." |

* Every response from the rate-limited routes carries `RateLimit-Policy`, `RateLimit-Limit`, `RateLimit-Remaining` and `RateLimit-Reset`, so a client can see how much of its budget is left. (Requests refused earlier, for example by CORS or the JSON parser, are not counted.) A `429` also carries `Retry-After` with the number of seconds to wait, and the React app shows the server's message.
* Login and registration are the targets of password guessing and credential stuffing, where attackers try usernames and passwords leaked from other sites (Pal et al., 2022). NIST requires verifiers to limit failed authentication attempts (Temoshok et al., 2025). The authentication limiter is mounted before the routes, so failed attempts are counted, which is exactly the traffic the limit exists to slow down.
* The booking limit slows a script that tries to flood the database with bookings and transactions, which the OWASP API Security Top 10 lists as unrestricted resource consumption (OWASP, 2023). The 100 KB body limit and the maximum page size of 50 gigs serve the same purpose.
* All values can be changed in `.env` (`RATE_LIMIT_*`, `AUTH_RATE_LIMIT_*`, `BOOKING_RATE_LIMIT_*`).
* Behind nginx in Docker, Express trusts exactly one proxy (`trust proxy` is set to 1 when `TLS_TERMINATED_BY_PROXY=true`), so the limits count the real client address from `X-Forwarded-For` instead of nginx's address.
* Part 2 rejected account lockout because anyone could lock a real user out by typing wrong passwords on purpose. Part 3 adds a per-account lockout anyway, because the per-IP limits do not stop guessing that is spread over many addresses. The lock lasts 15 minutes and looks the same for every email, which keeps the harm of a deliberate lockout small (see [Own Security Features](#own-security-features)). The limits are kept in memory, which is enough for one server; the consequences are listed under Known Limitations.

### Security Headers and Content Security Policy

Helmet sets the headers on every response from Express, including the pages of the built React app. This is the Content Security Policy the server sends:

```text
default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self';
font-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none';
script-src-attr 'none'; upgrade-insecure-requests
```

| Directive | What it blocks |
| --- | --- |
| `default-src 'self'` | Anything not covered below may only load from the same origin |
| `script-src 'self'` | Inline scripts and scripts from other sites, so an injected `<script>` tag does not run. There is no `'unsafe-inline'` or `'unsafe-eval'` |
| `script-src-attr 'none'` | Inline event handlers such as `onerror="..."` |
| `style-src 'self'` | Inline styles and style sheets from other sites |
| `img-src 'self' data:` | Images from other sites, which could be used to leak data in a URL |
| `connect-src 'self'` | `fetch` and other script requests to any other server, which makes it harder for injected code to send stolen data away |
| `font-src 'self'` | Fonts from other sites |
| `object-src 'none'` | Plugins and embedded objects |
| `base-uri 'self'` | An injected `<base>` tag that would redirect every relative link |
| `form-action 'self'` | Forms that submit to another site |
| `frame-ancestors 'none'` | Other sites placing HustleHub+ in a frame (clickjacking). This directive makes `X-Frame-Options` obsolete in modern browsers (OWASP, 2026b) |
| `upgrade-insecure-requests` | Any `http://` request from the page, which is upgraded to HTTPS |

Such a strict policy works because Vite bundles all JavaScript and CSS into files served from the same origin, the frontend loads nothing from a CDN, and Express serves the built app itself. The policy therefore needs no exceptions. Roth et al. (2021) note that the vast majority of policies in the wild can be bypassed, and found that inline scripts and inline event handlers were the usual roadblocks, often "solved" by adding `'unsafe-inline'` instead of refactoring. Keeping the React code free of inline scripts and handlers avoids that trap.

Helmet also sends:

| Header | Value | Purpose |
| --- | --- | --- |
| `Strict-Transport-Security` | `max-age=31536000; includeSubDomains; preload` | HTTPS only, for a year |
| `X-Content-Type-Options` | `nosniff` | Stops the browser guessing a different file type |
| `Referrer-Policy` | `no-referrer` | URLs are not passed on to other sites |
| `Cross-Origin-Opener-Policy` | `same-origin` | Other windows cannot keep a handle on the page |
| `Cross-Origin-Resource-Policy` | `same-origin` | Other sites cannot embed the API's responses |
| `X-Frame-Options` | `SAMEORIGIN` | Clickjacking protection for older browsers |
| `X-DNS-Prefetch-Control`, `X-Permitted-Cross-Domain-Policies`, `X-Download-Options`, `Origin-Agent-Cluster` | Restrictive values | Smaller attack surface in older browsers and plugins |
| `X-XSS-Protection` | `0` | Turns off the old browser XSS filter, which caused problems of its own |

Helmet also removes the `X-Powered-By` header, so responses do not announce that the server runs Express. The Vite development server does not send these headers, so the CSP is checked on the built app at `https://localhost:5000`.

In the Docker setup, nginx adds its own copy of these headers to the pages it serves: the same CSP apart from `script-src-attr` and `upgrade-insecure-requests`, HSTS, `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer` and a `Permissions-Policy` that turns off the camera, microphone and location. The `/assets/` block, which serves the JavaScript and CSS files, repeats the same headers, because nginx only passes `add_header` down to a block that sets none of its own (nginx, 2026). Replies from the API keep Helmet's headers as they pass through nginx.

### CORS

Browsers only allow pages from other origins to call the API if the API says so. The allowed origins come from `CORS_ORIGIN` and are never copied from the request, so a page on another website cannot read the API's replies through a user's browser. A request from any other origin is refused with `403 CORS_ORIGIN_NOT_ALLOWED`. Browsers send an `Origin` header even on same-origin `POST` requests, which is why both `https://localhost:5173` (Vite) and `https://localhost:5000` (the built app) are in the list. Requests without an `Origin` header, such as those from Postman or curl, are allowed so the API can be tested.

### Error Handling

Errors that are thrown or passed on with `next(error)` all end in `middleware/errorHandler.js`. Guards and controllers that refuse a request directly use the same `success` and `message` fields, so the React app can handle every failure the same way, and nothing internal leaks out.

| Situation | Status | Code |
| --- | :---: | --- |
| Body is not valid JSON | `400` | `INVALID_JSON` |
| Body larger than 100 KB | `413` | `PAYLOAD_TOO_LARGE` |
| Malformed MongoDB ID, for example `/api/v1/bookings/abc` | `400` | `INVALID_ID` |
| Mongoose schema rule broken | `422` | `VALIDATION_FAILED`, with a general message per field |
| Duplicate value in a unique index | `409` | `EMAIL_TAKEN`, `USERNAME_TAKEN` or another `<FIELD>_TAKEN` |
| Error raised on purpose with a 4xx status (for example CORS, ownership) | Its own status | Its own code |
| Unknown API route | `404` | `NOT_FOUND` |
| Anything unexpected | `500` | `INTERNAL_ERROR`, "An unexpected error occurred." |

Unexpected errors are logged on the server with their stack trace, method and URL, while the client only receives the general message. Mongoose's own messages can contain the value that was sent, so they are replaced with general wording before they leave the server. The `500` reply never includes a stack trace, a file path or a configuration value.

### Secrets and Configuration

* `.env` files and certificate files (`*.pem`) are listed in `.gitignore` and are never committed. `backend/.env.example` documents every setting without any real value.
* The MongoDB connection string and the admin password are shared privately within the group and exist only in each member's `backend/.env`.
* The admin account is created by `scripts/seedAdmin.js` when the server starts, from `ADMIN_USERNAME`, `ADMIN_EMAIL` and `ADMIN_PASSWORD`. It is created only once, an existing account is never changed, and the registration route can never create an admin.
* The Postman collection holds no real credentials. The only stored password is a throwaway one for the test accounts that the collection creates for itself. The admin's details are passed to Newman at run time with `--env-var`, `combine-parts.js` drops every other token, password or secret variable, and the HTML report is generated with `--reporter-htmlextra-skipSensitiveData`.
* The Docker setup reads its secrets from a root `.env` made from `.env.docker.example`, which Git also ignores. The `.dockerignore` files keep `.env`, certificates and keys out of the images, and the certificate is mounted into the nginx container read-only.
* `LOG_HASH_SECRET` and `AXIOM_TOKEN` only ever live in `.env`.
* Gitleaks scans the repository in the pipeline, so a committed secret fails the build (see [Static Code Analysis](#static-code-analysis)).

### Frontend Security

* All API calls go through `src/api/client.js`, which adds the token, reads replies safely even when they are empty or not JSON, and turns errors into messages that are safe to display.
* The interface never shows tokens, password hashes, stack traces or raw server errors. Server failures show a general message, and on the registration and gig forms validation problems appear next to the field they belong to.
* The role used for navigation and page access always comes from the server: from the login reply, and from `GET /auth/me` after a page refresh. It is never read from anything the browser stored or decoded.
* The login and gig forms check the obvious mistakes before sending (empty fields, numbers out of range) so users get quick feedback, but the server's validation is always the one that counts.
* Route guards and hidden links make the app easier to use. They are not security controls, and the API repeats every check.

---

## Own Security Features

The brief asks for at least two security features of our own. Both of ours protect registration and login, because taking over accounts is what most attacks on a site like this are after.

### Per-Account Login Lockout

**The problem.** The authentication rate limit counts requests per IP address. An attacker with many addresses, such as a botnet or a proxy service, gets 20 guesses per 15 minutes from each one, so the limit slows them down without stopping them. Credential stuffing, where passwords leaked from other sites are tried against accounts, works exactly like this (Pal et al., 2022).

**How it works** (`models/loginAttemptModel.js`, `controllers/authController.js`):

1. Every failed login, for an unknown email or a wrong password, adds one to a counter for that email in the login attempts collection. The email is lower-cased and stored as a SHA-256 hash, so the collection does not list anyone's address. The update uses MongoDB's atomic `$inc`, so failures sent at the same moment cannot overwrite each other.
2. The fifth failure sets `lockedUntil` 15 minutes ahead. That reply is still the usual `401`, so the attacker is not told that the lock has started.
3. While the email is locked, every login for it gets `429 LOGIN_LOCKED` with a `Retry-After` header and a message saying how many minutes are left. The check runs before the user is looked up, so a locked email behaves the same whether or not an account exists, and the lockout cannot be used to find out which emails are registered.
4. A successful login deletes the counter. Every record also has an `expiresAt` time, 15 minutes after the first failure, which moves to the end of the lock when the email is locked. A TTL index deletes the record when that time passes, so the lock always lasts the full 15 minutes and old failures do not count forever.
5. Every failure, lock and successful login is also written to the logs as `auth.login.failed`, `auth.login.locked` or `auth.login.succeeded`, with the email only as a hash (see [Logging and Monitoring](#logging-and-monitoring)).

**Why this design.** NIST requires verifiers to limit the failed authentication attempts on an account (Temoshok et al., 2025), which the per-IP limit alone does not do. The lock is short and the reply is the same for every email, so someone who locks a real user out on purpose only causes a 15-minute delay.

**Tested by:** `authController.test.js` ("locks out an account after 5 failed attempts (429)") and the Postman request "Login lockout after 5 failures (429)" in `postman/parts/auth.postman_collection.json`.

### Breached-Password Check

**The problem.** People reuse passwords, and passwords from earlier breaches are the first ones attackers try. A long password can still be in every attacker's list.

**How it works** (`utils/pwnedApi.js`, called from `controllers/authController.js`):

1. After the duplicate check at registration, the password is hashed with SHA-1 and only the first five characters of the hash are sent to `https://api.pwnedpasswords.com/range/{first five characters}`.
2. Have I Been Pwned sends back the rest of every breached hash that starts with those five characters, with a count for each, and the server looks for its own hash in that list. The password and the full hash never leave the server (Have I Been Pwned, 2026).
3. The request sends `Add-Padding: true`, so every reply holds between 800 and 1 000 records and its size gives nothing away about the password (Have I Been Pwned, 2026).
4. A match is refused with `422 PASSWORD_BREACHED`, and the Register page shows "This password has appeared in a data breach. Please choose a different one."
5. If the API fails or does not answer within 3 seconds, the registration goes ahead and the server writes a warning. Blocking every registration while an outside service is down would be worse than a short gap in the check, and the length rules below still apply.

**New password rules** (`validation/validationSchemas.js`). Part 3 also changed the policy to what NIST SP 800-63B-4 recommends: at least 15 characters for a password used on its own, at most 64, no required mix of character types, and a check against breached passwords (Temoshok et al., 2025). The validator also refuses anything over 72 bytes, the most bcrypt uses (OWASP, 2026e), so no part of a long password is silently ignored. The Pwned Passwords range API needs no API key, so there is no secret to store for it.

**Tested by:** `authController.test.js` ("refuses a breached password (422)", with the Have I Been Pwned call mocked) and the Postman request "Register with a breached password (422)" in `postman/parts/auth.postman_collection.json`.

---

## Security Review

This is the final review of HustleHub+ as it is submitted for Part 3. Each row names a threat, its OWASP category (OWASP, 2025; OWASP, 2023), what the system does about it and where, how we checked that it works, and the risk that is left. The brief asks about injection, cross-site scripting, authentication weaknesses and access control in particular, so those rows come first.

| Threat | OWASP category | Protection and where it is | How it was checked | Remaining risk |
| --- | --- | --- | --- | --- |
| NoSQL operator injection, for example `{ "email": { "$gt": "" } }` | A05:2025 Injection | `express-mongo-sanitize` removes keys that start with `$` or contain a dot (`app.js`); the validators only accept plain strings, emails, MongoDB IDs and whole numbers (`validation/`); the tax query only accepts a whole number and a fixed list of age bands (`validation/taxValidation.js`) | Postman sends an operator in the login body (`422`); `taxRoute.test.js` and the Tax estimate folder send `otherIncome[$gt]=0` (`422`) | Low |
| A search that turns into a slow regular expression | A05:2025 Injection | Search text is limited to 100 characters and escaped before it becomes a regular expression (`gigController.js`, `adminController.js`) | `gigController.test.js` (search characters are escaped) | Low |
| Stored cross-site scripting through gig text or booking notes | A05:2025 Injection | `sanitizeText` removes HTML from gig text before validation and storage; `xss-clean` and the notes validator escape input; React escapes everything it renders and the app never uses `dangerouslySetInnerHTML`; the strict CSP from Helmet and nginx blocks inline scripts | `gigValidation.test.js`; Postman "HTML in a new gig is removed before saving"; the Security folder checks the CSP header | Low; `xss-clean` is no longer maintained (Known Limitations) |
| Cross-site scripting through the Income and tax page | A05:2025 Injection | The page shows no HTML from users, and the charts are SVG built by React with no inline styles, so the CSP (`style-src 'self'`) needs no exceptions | `Charts.test.jsx` checks that no inline style attributes are drawn | Low |
| Password guessing and credential stuffing | A07:2025 Authentication Failures | 20 login and registration requests per 15 minutes per IP address (`rateLimiter.js`); the per-account lockout after five failures (`authController.js`, `loginAttemptModel.js`); the same `401` for an unknown email and a wrong password, with a dummy bcrypt comparison | `rateLimiter.test.js`; `authController.test.js` (`429` after five failures, the same `401` for both cases); Postman wrong password (`401`) | A few guesses per account are still possible every 15 minutes, and anyone who knows an email can lock it for 15 minutes |
| Weak or breached passwords | A07:2025 Authentication Failures | 15 to 64 characters and at most 72 bytes (`validationSchemas.js`); the Have I Been Pwned range check at registration (`pwnedApi.js`) | `authController.test.js` (breached password `422`); Postman weak password (`422`) | The check is skipped when Have I Been Pwned cannot be reached, and passwords are only checked at registration |
| A stolen or leaked token | A07:2025 Authentication Failures | One-hour expiry; HS256 pinned; issuer, audience and expiry checked; revocation through `tokenVersion`; HTTPS only; no `localStorage` | `authController.test.js` (logout raises `tokenVersion`); Postman Logout folder (the old token gets `401`) | A stolen token works until it expires or the user logs out |
| Opening or changing another user's gig, booking, payment or income by changing an ID | A01:2025 Broken Access Control; API1:2023 Broken Object Level Authorization | Ownership checks in every controller; lists, income and the tax estimate always use the user ID from the token | `gigController.test.js`; `bookingController.test.js` (a different freelancer cannot accept a booking); Postman requests from a second client and a second freelancer (`403`) | Every new endpoint needs the same checks |
| Using a function meant for another role, for example a client accepting their own booking or reading the tax estimate | A01:2025 Broken Access Control; API5:2023 Broken Function Level Authorization | `authorize(...roles)` with the role loaded from the database; accepting and rejecting also check that the booking is the freelancer's and still pending | `bookingController.test.js` and Postman (a client cannot accept their own booking, `403`); `taxRoute.test.js` (`403` for a client); Postman admin routes (`403` for clients and freelancers) | Low |
| Changing the price or the owner in a request | API3:2023 Broken Object Property Level Authorization | Price and owner always come from the database; only allow-listed fields are copied | Postman "A price sent by the client is ignored" | Low |
| Interception of passwords or tokens | A04:2025 Cryptographic Failures | HTTPS everywhere: Express locally and nginx with TLS 1.2 or 1.3 in Docker; HSTS; an encrypted connection to Atlas; the API and database are not published outside the Docker network | Postman Security folder checks HSTS | The local certificate is self-signed, and inside the Docker network nginx talks to the API over HTTP |
| Clickjacking and other browser attacks | A02:2025 Security Misconfiguration | `frame-ancestors 'none'`, `X-Frame-Options`, `nosniff` and `Referrer-Policy` from Helmet and nginx | Postman Security folder (framing protection and `nosniff`) | Low |
| Secrets committed to GitHub | A02:2025 Security Misconfiguration | `.env`, keys and certificates are ignored by Git; the example files hold no values; the pipeline generates its own throwaway secrets; Gitleaks scans every push and pull request to `main`; the Postman collection holds no credentials | Gitleaks 8.18.2, the pipeline's version, found the JWT secret written into the old workflow file; the pipeline now generates its secrets, and run #27 found no leaks (Figure 14) | The scan only covers the commit being tested, so older commits are not checked again |
| Vulnerable or abandoned packages and images | A03:2025 Software Supply Chain Failures | `npm audit` on the production packages and Trivy on the backend image in the pipeline; lock files committed; current base images | `npm audit --omit=dev` reports no vulnerabilities for the backend; Trivy passes on run #27 after npm was removed from the backend image | Development tools still have advisories, and Zahan et al. (2022) show that packages can be risky without any reported vulnerability |
| A compromised container being used to attack the host | A02:2025 Security Misconfiguration | The API runs as the `node` user and nginx as an unprivileged user; `no-new-privileges` on all three containers; only nginx publishes ports (OWASP, 2026f) | `docker compose ps` shows the three containers healthy (Figure 15), and the Docker job starts them on every run | The containers' file systems are writable and they keep Docker's default capabilities |
| Booking spam and oversized requests | API4:2023 Unrestricted Resource Consumption | Booking and general rate limits, a 100 KB body limit and pages of at most 50 gigs | Postman Booking rate limit folder (`429`) | The limits are kept in memory |
| Error messages revealing internals | A10:2025 Mishandling of Exceptional Conditions | The central error handler returns no stack traces or submitted values | `errorHandler.test.js` | Low |
| Passwords, tokens or personal data leaking through the logs | A09:2025 Security Logging and Alerting Failures | Request lines hold only the request ID, method, path without the query string, client address and status; Pino redaction removes password, token, cookie and `Authorization` fields; emails only appear as hashes (`utils/logger.js`, `authController.js`) | `logger.test.js` (email hashing); the Axiom screenshots show exactly which fields are sent | A field with an unexpected name could slip past the redaction list, so new events need a review. The login events use a plain SHA-256 hash of the email, which someone who already has a list of emails could match; the logger's HMAC `hashEmail` would close that |
| Attacks going unnoticed | A09:2025 Security Logging and Alerting Failures | Pino logs with request IDs; events for logins, refused requests, rate limits, bookings, payments, admin actions and errors; no passwords, tokens or emails in the logs; the Axiom dashboard and failed-login monitor | `logger.test.js`; the Axiom screenshots in [Logging and Monitoring](#logging-and-monitoring) | Logs only reach Axiom when the token is configured, and nobody watches the monitor outside the demonstration |

---

## CI/CD Pipeline

The pipeline is `.github/workflows/ci.yml`. GitHub Actions runs it on every push to `main` and on every pull request into `main`, and it can also be started by hand. The result shows as a tick or a cross on the commit and on the pull request. `main` only takes changes through pull requests, and each one needs an approving review from someone other than the person who pushed last, so a change that breaks a check is seen before it is merged. Passing checks are not yet required to merge, which is listed under [Known Limitations](#known-limitations). The workflow only has read access to the repository.

```mermaid
flowchart LR
    T["Push or pull request<br/>to main"]
    B["Backend Production Audit<br/>npm ci, ESLint, Jest,<br/>npm audit"]
    F["Frontend CI<br/>npm ci, Vitest,<br/>Vite build, npm audit"]
    S["Static Analysis<br/>Semgrep, Gitleaks"]
    D["Docker Build and Newman<br/>docker compose up --wait,<br/>Postman tests over HTTPS,<br/>Trivy image scan"]

    T --> B
    T --> F
    B --> S
    F --> S
    B --> D
    F --> D
```

| Job | What it does | Fails when |
| --- | --- | --- |
| Backend Production Audit | `npm ci`, `npm run lint` (ESLint), `npm test` (Jest), `npm audit --omit=dev --audit-level=high` | A lint error, a failing test, or a high or critical advisory in a production package |
| Frontend CI | `npm ci`, `npm test` (Vitest), `npm run build` (Vite), `npm audit --omit=dev --audit-level=high` | A failing test, a build error, or a high or critical advisory in a production package |
| Static Analysis | Semgrep 1.184.0 with its `auto` rules, run twice: once to save a report of every finding with the run, then as a gate that fails on any high-severity (`ERROR`) finding. Then Gitleaks 8.18.2 over the checked-out code, with any secret it finds redacted in the log | A high-severity Semgrep finding, or anything Gitleaks recognises as a secret |
| Docker Build & Newman | Creates `.env` from `.env.docker.example` with throwaway secrets generated for the run and hidden in the log, makes a one-day certificate with OpenSSL, runs `docker compose up -d --build --wait`, runs the whole Postman collection with Newman against `https://localhost:8443`, including the admin tests, then scans the backend image with Trivy | A container that does not become healthy, any failed Postman assertion, or a high or critical vulnerability in the image that has a fix available |

The Static Analysis and Docker jobs only start when the backend and frontend jobs have passed, so a broken test stops the run early. Every step relies on the tool's exit code, so one failed check fails its job and marks the commit with a red cross. Nothing is deployed after the run; the Docker job proves that the images build and that the whole stack works together.

**Both containers in the pipeline.** The Docker job builds the backend and frontend images and starts them with MongoDB exactly as a developer would, waits until all three report healthy, and then sends the whole Postman collection through nginx on port 8443. If anything fails, the job prints `docker compose ps` and the logs of all three containers, and the stack is always shut down at the end. Those logs are how the last Docker failure was found: GitHub's runners had moved to a Linux kernel that MongoDB 8 refuses to start on, which the compose file now works around ([Docker](#docker)).

**No secrets in the pipeline.** The JWT secret, the log hashing key and the admin password are made with `openssl rand` at the start of every run, masked in the log, and thrown away with the run, so the workflow file contains no secret for Gitleaks to find. The run raises the login and general rate limits in its own `.env` so the full collection never hits them; the booking limit stays at 10, because a Postman test checks it.

**Pinned scanner.** Trivy runs through `aquasecurity/trivy-action@0.35.0` with Trivy `v0.69.3`. In March 2026 attackers force-pushed 76 of the action's 77 version tags to malicious commits and published compromised Trivy releases, and the Trivy project lists these two versions as safe (Aqua Security, 2026). An action used by a moving branch or tag runs whatever code is there on the day, so the version is fixed.

**Result.** Run #27, on pull request #38, passed all four jobs in 2 minutes 19 seconds (Figure 13): Backend Production Audit in 29 seconds, Frontend CI in 39 seconds, Static Analysis in 28 seconds and Docker Build & Newman in 1 minute 33 seconds. Before the fixes, runs failed in Static Analysis (Figure 12) and in the Docker job.

![An earlier pipeline run failing at the Semgrep step](documents/screenshots/p3-12-pipeline-failed.png)

*Figure 12: An earlier run, before the fixes. The old Semgrep step failed on any finding, 32 findings from 270 rules on 151 files, so the job stopped and the Gitleaks step after it never ran. A failed check fails its job and marks the commit with a red cross.*

![Run 27 with all four jobs passing](documents/screenshots/p3-13-pipeline-passed.png)

*Figure 13: Run #27 after the fixes. All four jobs passed, including the Docker job, which builds both images, runs the whole Postman collection against the containers and scans the backend image with Trivy.*

---

## Static Code Analysis

Two tools in the Static Analysis job read the code itself, and two more in the other jobs check what the code depends on.

| Tool | What it looks for | Where it runs |
| --- | --- | --- |
| Semgrep 1.184.0 | Insecure patterns in the JavaScript, Dockerfiles, workflow files and HTML, using Semgrep's `auto` rules for the languages in the repository | Static Analysis job |
| Gitleaks 8.18.2 | Secrets such as API keys, tokens and private keys in the files | Static Analysis job |
| `npm audit` | Known vulnerabilities in the production npm packages | Backend and frontend jobs |
| Trivy v0.69.3 | Known vulnerabilities in the backend image's operating system packages and libraries | Docker job |

Semgrep's gate fails the job on high-severity (`ERROR`) findings. Lower-severity findings do not stop the build, but every run keeps the full list as the `semgrep-report` artifact, and they were reviewed below. The Newman report in `documents/testing-evidence/` is left out of the scan because it is generated output, not our code.

### Results

On run #27 the Semgrep gate ran 90 high-severity rules on 128 files and reported 0 findings, and Gitleaks scanned the commit and found no leaks (Figure 14). The old step in Figure 12 had stopped on 32 findings of every severity.

![The Semgrep gate and Gitleaks output from run 27](documents/screenshots/p3-14-static-analysis.png)

*Figure 14: The Static Analysis job of run #27: "Findings: 0 (0 blocking)" from 90 rules on 128 files, and "no leaks found".*

### Findings and Fixes

| Finding | Tool | What we did |
| --- | --- | --- |
| A JWT secret written into `ci.yml` for the test stack (`generic-api-key`) | Gitleaks | The pipeline now generates its secrets for each run with `openssl rand -hex 32`, so the workflow file holds none |
| A bcrypt hash in `authController.js` (`detected-bcrypt-hash`, high severity) | Semgrep | Kept on purpose and marked with `nosemgrep` and the reason: it is the hash of a throwaway string, used for the dummy comparison that keeps the login time the same for unknown emails |
| The old `devops/Dockerfile` ran as root (`missing-user`, high severity) | Semgrep | Deleted, with the old `devops/docker-compose.yml`. The Dockerfiles in `backend/` and `frontend/` run as non-root users |
| The frontend test step ended in `\|\| echo`, so failing frontend tests could never fail the pipeline | Review of the pipeline | Removed, so the step fails when a test fails. The frontend lint step, which had no lint script behind it, was removed too |
| `aquasecurity/trivy-action@master`, a branch whose code can change at any time | Review of the pipeline | Pinned to the 0.35.0 release and Trivy `v0.69.3`, after the March 2026 compromise of the action's tags (Aqua Security, 2026) |
| High-severity advisories in `brace-expansion` and `undici` inside the npm 11.20.0 that ships with the Node.js 26.13.0 base image | `npm audit` of that npm, ahead of Trivy | npm and npx are deleted from the backend image once the production packages are installed. The API only needs `node`, and Trivy passes |
| Advisories in `body-parser`, `qs` and `ip-address` | `npm audit` | Updated with `npm audit fix`; `npm audit --omit=dev` now reports no vulnerabilities for the backend or the frontend |
| Lower-severity Semgrep findings, such as search text placed in a regular expression and `nginx` using `$host` | Semgrep | Reviewed: the search text is escaped before it becomes a regular expression, and the `$host` redirect is listed under Known Limitations |

After these fixes all four jobs pass on run #27: no high-severity Semgrep finding, no secret in the scanned commit, no failed Postman assertion and no fixable high or critical vulnerability in the backend image.

---

## Docker

`docker-compose.yml` in the repository folder starts the whole system in three containers. Only nginx can be reached from the computer; the API and the database only exist on a private Docker network.

```mermaid
flowchart LR
    User["Browser, Postman<br/>or Newman"]
    subgraph host["Published ports"]
        Nginx["frontend container<br/>nginx-unprivileged<br/>8080 redirects, 8443 HTTPS<br/>React build, security headers"]
    end
    subgraph net["Private network app-network"]
        API["backend container<br/>Node.js 26, user node<br/>port 5000, not published"]
        DB[("mongo container<br/>MongoDB 8, volume mongo-data<br/>not published")]
    end
    Axiom["Axiom"]
    HIBP["Have I Been Pwned"]

    User -->|"HTTPS 8443"| Nginx
    Nginx -->|"/api/ over HTTP,<br/>X-Request-Id"| API
    API -->|"mongodb://mongo:27017/hustlehub"| DB
    API -.->|"JSON logs, when configured"| Axiom
    API -.->|"password check<br/>at registration"| HIBP
```

| Container | Built from | Runs as | Ports | Health check |
| --- | --- | --- | --- | --- |
| `frontend` | `frontend/Dockerfile`: Node.js 26 builds the React app, then `nginxinc/nginx-unprivileged:1.31.7-alpine3.24` serves it with `frontend/nginx.conf` | nginx's unprivileged user | 8080 (redirects to HTTPS) and 8443 (HTTPS), published | `https://127.0.0.1:8443/healthz` |
| `backend` | `backend/Dockerfile`: `node:26-alpine` with the production packages only (`npm ci --omit=dev`) | `node` | 5000, only on the private network | `GET /api/health` |
| `mongo` | The `mongo:8.0` image, with the `mongo-data` volume and `GLIBC_TUNABLES=glibc.pthread.rseq=1` (see below) | The image's own setup | None | `db.adminCommand('ping')` |

### Security Choices

* **Non-root users.** The API runs as the `node` user and nginx as an unprivileged user, so a flaw in either does not hand an attacker root inside the container. All three containers also run with `no-new-privileges`, so a process cannot gain more rights later. Both follow the OWASP Docker Security Cheat Sheet (OWASP, 2026f).
* **Only nginx is published.** Port 8080 only redirects to HTTPS on 8443. nginx ends TLS 1.2 or 1.3 with the local certificate, which is mounted read-only, adds the security headers to the pages and to the JavaScript and CSS files, and passes `/api/` requests to the API with an `X-Request-Id`. The API and MongoDB have no published ports, so nothing outside Docker can reach them directly.
* **Start order and health checks.** The API waits until MongoDB answers a ping, and nginx waits until the API's health check passes. `docker compose up --wait` only returns once all three are healthy, which is also what the pipeline relies on.
* **No secrets in the images.** Secrets come from a `.env` file at run time. The `.dockerignore` files keep `.env`, certificates, private keys, `node_modules` and test output out of the images, and the backend image only has production packages.
* **Patched base packages and no package manager.** The backend image runs `apk upgrade` while it is built, so it picks up Alpine security fixes released after the base image. Once the production packages are installed, npm and npx are deleted from the image. The API only needs `node` to run, and the npm 11.20.0 that ships with Node.js 26.13.0 has two high-severity advisories in its own bundled packages (`brace-expansion` and `undici`). An attacker who got into the container would also find no installer to fetch tools with. Trivy checks the result in the pipeline.
* **The API behind a proxy.** Because nginx handles HTTPS, the API runs plain HTTP inside the network when `TLS_TERMINATED_BY_PROXY=true`, and Express then trusts exactly one proxy, so the rate limits see the real client address from `X-Forwarded-For`.
* **MongoDB 8 on newer Linux kernels.** MongoDB 8's bundled memory allocator, TCMalloc, is incompatible with Linux 6.19 and newer (MongoDB, 2026), and the GitHub runner that ran the pipeline on 9 November 2026 used such a kernel. There `mongod` stopped at startup with "MongoDB cannot start: Linux kernel versions 6.19 and newer has a known incompatibility", which made the pipeline's Docker job fail. The compose file sets `GLIBC_TUNABLES=glibc.pthread.rseq=1` for the `mongo` container, so glibc keeps the kernel's restartable-sequences feature for itself and TCMalloc falls back to per-thread caches instead of the per-CPU caches that break. MongoDB then starts on old and new kernels alike.
* **Data survives restarts.** MongoDB keeps its data in the `mongo-data` volume, so `docker compose down` and `up` keep every user, gig and booking. `docker compose down -v` deletes the volume.

### Running the Stack

You need Docker Desktop with the Docker engine running. From the repository folder in PowerShell:

```powershell
Copy-Item .env.docker.example .env
notepad .env
cd backend
npm run generate-cert
cd ..
docker compose up --build --wait
docker compose ps
```

In `.env`, replace the placeholder values of `JWT_SECRET` (at least 32 characters), `ADMIN_PASSWORD` and `LOG_HASH_SECRET`. Compose sets the database address, `NODE_ENV=production` and the allowed origin itself. Then open `https://localhost:8443` and accept the certificate warning once.

On macOS, Linux or Git Bash, the first line is `cp .env.docker.example .env` and any editor can be used instead of Notepad.

| Task | Command |
| --- | --- |
| See the containers and their health | `docker compose ps` |
| Follow the API's logs | `docker compose logs -f backend` |
| Show what is saved in MongoDB | `docker compose exec -T backend node scripts/verifyPersistence.js` |
| Stop, keeping the data | `docker compose down` |
| Stop and delete the data | `docker compose down -v` |

Atlegang checked the running stack on 6 November 2026: the backend ran as UID 1000 (`node`), nginx as UID 101, and the backend image contained neither `.env` nor the private TLS key.

![docker compose up and docker compose ps with the frontend, backend and mongo containers healthy](documents/screenshots/p3-01-docker-compose-healthy.png)

*Figure 15: `docker compose up --build --wait` building both images and starting all three containers, then `docker compose ps` with every container healthy. Only the frontend publishes ports (8080 and 8443); the backend's port 5000 and MongoDB's 27017 stay inside the Docker network.*

---

## Logging and Monitoring

The brief asks for logs of login attempts, bookings, transactions and errors, and for this README to say what is logged and why. Logs are only useful if they can be searched, tied to one request and kept somewhere safe, and if they never become a leak of their own.

### How It Works

* `backend/utils/logger.js` uses Pino, which writes one JSON object per line instead of free text, so every field can be searched and filtered.
* pino-http writes one line for every request when it finishes: the request ID, method, path without the query string, client address and status code. The level is `info`, `warn` for `4xx` replies and `error` for `5xx` replies.
* **Request IDs.** nginx sends an `X-Request-Id` with every API request. The API keeps a valid one or makes a new UUID, puts it on every log line for that request and returns it in the `X-Request-Id` reply header, so one request can be followed through the logs. The OWASP Logging Cheat Sheet calls this an interaction identifier (OWASP, 2026g).
* `logEvent(req, event, details)` writes the named security events in the table below, each with the request ID, user ID, role, method and path.
* **What is never logged.** Request bodies, query strings, passwords, tokens, cookies and `Authorization` headers are not written, and redaction removes those fields if they ever appear in a log object. Emails are never written as plain text. The login events record the same plain SHA-256 hash of the email that the lockout uses, while the administrator account's start-up event uses the logger's `hashEmail`, an HMAC-SHA256 keyed with `LOG_HASH_SECRET`. OWASP lists passwords, session identifiers and access tokens among the data that should not be recorded in logs (OWASP, 2026g).
* **Where logs go.** Logs always go to standard output, where `docker compose logs` shows them. When `AXIOM_TOKEN` and `AXIOM_DATASET` are set in `.env`, the same lines are also sent to Axiom through `@axiomhq/pino`.

### What Is Logged and Why

| Event | Level | When | Why we log it |
| --- | --- | --- | --- |
| Every request | `info`, `warn` or `error` | A request finishes | Shows traffic and failures over time, and gives each request an ID to trace |
| `auth.login.failed` | `info` | An unknown email or a wrong password | Many failures for one email, or from one address, is password guessing. OWASP asks for authentication failures to be logged (OWASP, 2026g) |
| `auth.login.succeeded` | `info` | A correct email and password | Normal logins are the baseline, so a login after many failures stands out |
| `auth.login.locked` | `info` | The fifth failure locks an email for 15 minutes | Shows an attack on one account in progress, or someone locking a user out on purpose |
| `auth.register.succeeded` | `info` | A new account is created | A burst of new accounts from one place stands out as abuse |
| `auth.register.hibp_error` | `info` | The breached-password check fails in an unexpected way, so the registration goes ahead without it | Shows which registrations skipped the check |
| `access.denied` | `warn` | Any `401` or `403` reply, which includes failed logins | Someone trying pages or records that are not theirs, or using an old token. OWASP asks for access control failures to be logged (OWASP, 2026g) |
| `rate_limit.hit` | `warn` | Any `429` from the rate limiters | Automated traffic hitting the limits |
| `booking.created` | `info` | A client requests a booking | Who asked for what, and when |
| `booking.rejected` and `booking.cancelled` | `info` | A freelancer rejects a request, or a client cancels | Every change to a booking can be traced to a user |
| `transaction.created` | `info` | A freelancer accepts a booking and the payment is recorded | Every money record can be traced to a request and a user |
| `transaction.refunded` | `info` | A confirmed booking is cancelled | The other half of the money trail |
| `gig.created`, `gig.updated` and `gig.deleted` | `info` | A freelancer changes their gigs | Changes to what is for sale |
| `admin.user.deactivated` and `admin.user.activated` | `info` | The administrator changes an account | Admin actions are the most powerful ones, so each is recorded with who did it |
| `error.unhandled` | `error` | The error handler catches an unexpected error | Bugs and attacks that break a request, with the stack trace kept in the log and never sent to the user |
| `database.*`, `server.*` and `admin.seed.*` | `info`, `warn` or `error` | Start-up, shutdown and changes in the database connection | Explains outages and restarts |

### Axiom

Axiom keeps the logs outside the containers, so they survive a container being rebuilt, and lets us search them, chart them and get an alert when something looks wrong. The group's dataset is `hustlehub-logs`. To send logs to it:

1. Create a dataset and an ingest-only token that can only write to that dataset.
2. Put `AXIOM_TOKEN`, `AXIOM_DATASET` and `AXIOM_EDGE` (the region the dataset is in) in `.env`. The token is never committed, shown in a screenshot or put in Postman.
3. Restart the backend. The logs now go to standard output and to Axiom.

On top of the dataset there is a dashboard, **HustleHub Security Monitoring**, and a monitor, **HustleHub failed login spike**, which raises a critical alert at 10 or more failed logins within five minutes. That is far more than someone mistyping a password, so it points to a script guessing passwords.

![Log lines arriving in the hustlehub-logs dataset in Axiom](documents/screenshots/p3-02-axiom-incoming-events.png)

*Figure 16: Structured log lines arriving in Axiom, each with its request ID, path, status code and the service name.*

![The HustleHub Security Monitoring dashboard in Axiom](documents/screenshots/p3-03-axiom-security-dashboard.png)

*Figure 17: The HustleHub Security Monitoring dashboard, with the latest events and the failed logins per five minutes.*

![The HustleHub failed login spike monitor in Axiom](documents/screenshots/p3-04-axiom-failed-login-monitor.png)

*Figure 18: The failed-login monitor with its critical threshold of 10 failed logins.*

---

## Running the Application

### Prerequisites

* **Node.js 20.19 or later and npm.** The MongoDB packages (Mongoose 9 and its driver) need Node.js 20.19 or later, and Vite 8 accepts 20.19 or later in the 20 line, or 22.12 or later. Node.js 21 is not supported.
* **Git**, and **OpenSSL** for the local certificate. On Windows, Git includes OpenSSL at `C:\Program Files\Git\usr\bin\openssl.exe`.
* **A MongoDB connection string.** The group uses a free MongoDB Atlas cluster, and the connection string is shared privately. The computer's IP address must be allowed under **Network Access** in Atlas. A local MongoDB Community Server also works, with a value such as `mongodb://127.0.0.1:27017/hustlehub`.
* **Postman** (optional) to run the API tests in a window instead of with Newman.
* **Docker Desktop** (optional) to run everything in containers instead (see [Docker](#docker)).

### 1. Get the Code

```bash
git clone https://github.com/EMGPRS/insy7314-2026-insy7314-poe-classroom-staplesarlo.git
cd insy7314-2026-insy7314-poe-classroom-staplesarlo
```

### 2. Configure the Backend

Install the backend packages and create a local `.env` file from the example.

Windows Command Prompt:

```bat
cd backend
npm install
copy .env.example .env
```

macOS, Linux or Git Bash:

```bash
cd backend
npm install
cp .env.example .env
```

Then open `backend/.env` and fill in the values below. Only three of them have to be supplied: `MONGODB_URI`, `JWT_SECRET` and `ADMIN_PASSWORD`. The rest can keep the values from `.env.example`. The file is ignored by Git, so the values stay on the computer and never reach GitHub.

| Variable | Purpose | Value |
| --- | --- | --- |
| `PORT` | API port | `5000` |
| `NODE_ENV` | `development` or `production` | `development` |
| `CORS_ORIGIN` | Allowed browser origins, comma-separated | Keep the example value. It must include `https://localhost:5173` and `https://localhost:5000` |
| `MONGODB_URI` | MongoDB connection string | **Supply it.** An Atlas or local MongoDB string (the group's is shared privately; never commit it). Put the database name after the host, as in `...mongodb.net/hustlehub?retryWrites=true`, or MongoDB uses a database called `test` |
| `JWT_SECRET` | Token signing secret, at least 32 characters | **Supply it.** Generate one with the command below |
| `JWT_EXPIRES_IN` | Token lifetime | `1h` |
| `JWT_ISSUER` and `JWT_AUDIENCE` | Token claims | `hustlehub-plus` and `hustlehub-plus-api` |
| `BCRYPT_SALT_ROUNDS` | bcrypt cost, 10 to 15 | `12` |
| `RATE_LIMIT_WINDOW_MS` and `RATE_LIMIT_MAX_REQUESTS` | General limit | `900000` and `100` |
| `AUTH_RATE_LIMIT_WINDOW_MS` and `AUTH_RATE_LIMIT_MAX_REQUESTS` | Login and registration limit | `900000` and `20` |
| `BOOKING_RATE_LIMIT_WINDOW_MS` and `BOOKING_RATE_LIMIT_MAX_REQUESTS` | Booking limit | `900000` and `10` |
| `ADMIN_USERNAME`, `ADMIN_EMAIL` and `ADMIN_PASSWORD` | Administrator account created when the server starts | `admin`, `admin@hustlehub.local` and **a strong password you supply** (the group shares one) |
| `LOG_LEVEL` | Pino log level | `info` |
| `LOG_HASH_SECRET` | Key for hashing email addresses in the logs | A long random value of your own |
| `TLS_TERMINATED_BY_PROXY` | `true` only when nginx handles HTTPS in front of the API, as in Docker | `false` |
| `AXIOM_TOKEN`, `AXIOM_DATASET` and `AXIOM_EDGE` | Sending the logs to Axiom | Leave the token and dataset empty unless you have the group's details |

Generate a JWT secret with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

> **Note:** dotenv treats `#` as the start of a comment, so a value such as `Pass#2026` is read as `Pass`. Avoid `#` in values, or wrap the value in double quotes.

### 3. Create the Local Certificate

From the `backend` folder:

```bash
npm run generate-cert
```

This creates `key.pem` and `cert.pem` in `backend/config/ssl/`. Git ignores both files.

### 4. Start the Backend

In a first terminal, still in the `backend` folder:

```bash
npm run dev
```

The first start prints something like this (the host and database names come from the connection string):

```text
MongoDB connected: <your cluster's host name>
Database: hustlehub
Admin account created
   Username: admin
   Email:    admin@hustlehub.local
Secure server running at https://localhost:5000
Environment: development
Health Check: https://localhost:5000/api/health
Auth Routes: https://localhost:5000/api/v1/auth
```

Later starts print `Admin account already exists` instead. If the line says `HTTP server running at http://localhost:5000 (DEV MODE)`, the certificate is missing: stop the server with Ctrl+C, run step 3 and start it again.

To check that the API is running, open `https://localhost:5000/api/health` in a browser and accept the certificate warning once. The reply is JSON that includes `"status": "OK"` and `"message": "HustleHub+ API is running"`.

### 5. Start the Frontend

In a second terminal, from the repository folder:

```bash
cd frontend
npm install
npm run dev
```

Vite prints `Local: https://localhost:5173/`. Open that address. The development server uses the backend's certificate and forwards every `/api` request to `https://localhost:5000`, so the backend must be running.

### 6. Run the Built App Under the CSP

```bash
cd frontend
npm run build
```

The build goes into `frontend/dist`. Restart the backend if it was running before the first build, then open `https://localhost:5000`. Express now serves the React app from the same origin as the API, with all the Helmet headers and the Content Security Policy. Use this setup to check the headers in the browser's developer tools.

### 7. Or Run Everything in Docker

Instead of steps 4 to 6, the whole system can run in three containers with one command. [Docker](#docker) explains the setup, and the app is then at `https://localhost:8443`.

### The Administrator Account

The administrator is created when the backend starts, from `ADMIN_USERNAME`, `ADMIN_EMAIL` and `ADMIN_PASSWORD`. If an account with that username or email already exists, nothing is changed. Because the group shares one database, the first member to start the server creates the account, and everyone logs in as admin with the same email and password. `npm run seed:admin` creates the account without starting the server.

### Other Scripts

| Folder | Command | What it does |
| --- | --- | --- |
| `backend` | `npm start` | Starts the API without automatic restarts |
| `backend` | `npm test` | Runs the Jest tests with a coverage report |
| `backend` | `npm run lint` | Checks the code with ESLint |
| `backend` | `npm run format` | Formats the code with Prettier |
| `backend` | `npm run security` | Runs `npm audit` |
| `backend` | `npm run seed:admin` | Creates the admin account without starting the server |
| `backend` | `npm run test:db` | Tests the MongoDB connection string from `.env` on its own, with the password masked |
| `backend` | `npm run verify:persistence` | Connects to the configured MongoDB database and prints safe collection counts plus the five newest saved bookings |
| `frontend` | `npm test` | Runs the Vitest tests once |
| `frontend` | `npm run test:watch` | Runs the tests again whenever a file changes |
| `frontend` | `npm run test:coverage` | Runs the tests with a coverage report |
| `frontend` | `npm run build` | Builds the app into `frontend/dist` |

### Showing That Data Is Saved in MongoDB

The API uses Mongoose models for users, gigs, bookings and transactions; it does not keep these records in arrays or browser storage. To provide direct evidence for the lecturer, first create a gig and booking through the website, then run this in a second terminal:

```powershell
cd backend
npm run verify:persistence
```

The command displays the connected MongoDB host and database name, counts for the four collections, and the five newest booking documents. It deliberately selects only booking IDs, titles, prices, statuses, user IDs and timestamps—never passwords, hashes, tokens or the connection string. In MongoDB Atlas, the same evidence can be shown under **Database → Browse Collections** by opening the configured database and the `users`, `gigs`, `bookings` and `transactions` collections. With the Docker setup, run `docker compose exec -T backend node scripts/verifyPersistence.js` from the repository folder instead.

For the demonstration video, keep Atlas Browse Collections and the website side by side. Submit a booking, refresh `bookings` to show its saved `pending` document and show that no transaction exists for it. Log in as the assigned freelancer and accept it, then refresh both collections: the same booking must now be `confirmed` and exactly one linked transaction must exist. A rejected request must be `rejected` and must not have a transaction.

---

## Testing

Testing happens at four levels: unit tests for the backend, component tests for the frontend, a Postman collection that tests the running API end to end with Newman, and the pipeline, which runs all of them on every push and pull request to `main`. The flow from the brief was also checked by hand.

| Level | Tool | How to run it | What is counted | Result | Evidence |
| --- | --- | --- | --- | --- | --- |
| Backend unit tests | Jest and Supertest | `npm test` in `backend` | 87 test cases in 10 suites | All pass | [Backend Tests](#backend-tests-jest) |
| Frontend component tests | Vitest and Testing Library | `npm test` in `frontend` | 59 test cases in 13 files | All pass | [Frontend Tests](#frontend-tests-vitest-and-testing-library) |
| API tests | Postman, run with Newman | [The Newman command](#running-the-collection-with-newman) | 92 requests and 202 assertions | 0 failed | [Newman report](#test-evidence) |
| Pipeline | GitHub Actions | Every push and pull request to `main` | All of the above, plus the scans | Passing (run #27) | [CI/CD Pipeline](#cicd-pipeline) |
| Manual end-to-end check | Browser | [The steps below](#manual-end-to-end-check) | The flow from the brief | Works as described | [Screenshots](#screenshots) |

A test case is one `it` or `test` block, a request is one HTTP call to the API, and an assertion is one check on a reply, so one request usually carries several assertions.

### Backend Tests (Jest)

```bash
cd backend
npm test
```

Expected result:

```text
Test Suites: 10 passed, 10 total
Tests:       87 passed, 87 total
```

The tests replace the database models and Have I Been Pwned with Jest mocks, so they run without MongoDB or an internet connection.

| Test file | Tests | What it checks |
| --- | :---: | --- |
| `authController.test.js` | 10 | `409` for a taken email and for a taken username; a breached password refused with `422`; the password is stored hashed and never returned; `429` after five failed logins; the same `401` for an unknown email and a wrong password; `403` for a deactivated account; a token and safe details on success; logout raises `tokenVersion`; `/me` returns the loaded user |
| `bookingController.test.js` | 6 | A client's request is created `pending` with no transaction; the freelancer who owns the gig accepts it and the transaction is created; a client cannot accept their own booking; a different freelancer cannot accept it; rejecting creates no transaction; a booking that was already decided cannot be accepted again |
| `errorHandler.test.js` | 7 | `400 INVALID_JSON`; `400 INVALID_ID` instead of `500`; `422` with field messages but no submitted values; `409` for duplicates without the value; own 4xx errors keep their status; a general `500` with the details only in the server log; hand-over to Express when a response has already started |
| `gigController.test.js` | 4 | Browsing returns only active gigs and escapes search characters; the owner comes from the token; a freelancer cannot update another freelancer's gig; delete is a soft delete |
| `gigValidation.test.js` | 4 | HTML and script tags are removed instead of stored; whitespace is tidied; the gig owner is a User reference that bookings can use; the price is stored as a number, new gigs are active by default and `deletedAt` starts empty |
| `incomeController.test.js` | 8 | Only this freelancer's completed transactions are added up, per gig and per month; months are counted in South African time; zeros when there is no income; the tax estimate asks only for this freelancer's completed payments in the right date range and works out the README example; database errors reach the error handler |
| `logger.test.js` | 3 | Email hashing is normalised, repeatable and does not contain the address; the HTTP logger gives each request an ID and returns it; `logEvent` refuses an empty event name |
| `rateLimiter.test.js` | 2 | `429` after the configured number of login attempts; the authentication limit does not affect other endpoints |
| `taxCalculator.test.js` | 32 | Each SARS table matches its own formula; tax at every bracket edge; rebates and thresholds for all three age bands; the worked example and the demo freelancer; month and tax-year changes at midnight South African time; months elapsed; the fallback when a year's tables are missing; provisional tax dates; the VAT position; the full report |
| `taxRoute.test.js` | 11 | Through the real app with Supertest: `401` without a token; `403` for a client before the query is checked; `422` for six kinds of bad input, including `otherIncome[$gt]=0` and one Rand over the limit; `200` with an empty query, with converted query values and at exactly R100 million |

`npm run lint` checks the backend with ESLint and reports no errors.

### Frontend Tests (Vitest and Testing Library)

```bash
cd frontend
npm test
```

Expected result:

```text
Test Files  13 passed (13)
     Tests  59 passed (59)
```

The tests render the real components in a simulated browser (jsdom), type and click the way a user would with Testing Library, and replace the API with mocks, so no server is needed.

| Test file | Tests | What it checks |
| --- | :---: | --- |
| `api/client.test.js` | 5 | The token is sent as a Bearer header and the `data` part of the reply is returned; `422` field messages are kept; a `401` signs the user out; a wrong password is not treated as an expired session; a friendly message when the server cannot be reached |
| `components/NavBar.test.jsx` | 3 | Freelancer links appear only for freelancers; clients see no freelancer or admin links; logging out forgets the token and returns to Log in |
| `components/RouteGuards.test.jsx` | 5 | Visitors who are not logged in go to Log in; a client sees "Access denied" on a freelancer page; a freelancer can open Income and tax; freelancers cannot open the admin page; unknown addresses show "Page not found" |
| `components/charts/Charts.test.jsx` | 6 | Twelve months with a hover text each; no inline style attributes; on a phone the chart is drawn at the real width and names every second month; how the HustleHub+ income sits on top of a salary; the below-threshold description; round chart scales |
| `pages/Bookings.test.jsx` | 2 | Accept and Reject appear only for the freelancer, and Accept calls the accept endpoint; a client never sees the decision buttons |
| `pages/GigPages.test.jsx` | 6 | Browse lists the gigs; search by text and category; a client sees the booking button but not Edit or Delete; the owner can delete after confirming; the gig form checks the fields before anything is sent; creating a gig opens it |
| `pages/IncomePage.test.jsx` | 9 | The estimate for the current tax year, including the SARS links; recalculating with other income and an age band; refusing an amount that is not whole Rands without calling the API, with the hint and the error read out with the field; the below-threshold message; both charts named for screen readers; the income tables still show when the estimate fails; the empty state; the all-time tables; the server's message when the summary fails |
| `pages/LoginPage.test.jsx` | 4 | The password can be shown and hidden; both fields are required before anything is sent; a successful login opens the gigs page; the server's message is shown for wrong details |
| `pages/TransactionsPage.test.jsx` | 3 | A client's payment shows the freelancer it went to; a freelancer's list is labelled for them and shows the client; an empty list says so |
| `pages/__tests__/BookGig.test.jsx` | 3 | The gig's details render; booking creates a pending request without claiming that a payment was made; a failed booking shows an error |
| `pages/__tests__/Login.test.jsx` | 3 | The `Login` form component renders its fields, calls `login` on submit and shows an error when login fails |
| `pages/__tests__/Register.test.jsx` | 3 | All required fields render; a successful registration moves on; a duplicate email error from the server is shown |
| `utils/format.test.js` | 7 | Rand amounts with cents and a non-breaking space between thousands; R0.00 when an amount is missing; short amounts for chart axes; percentages; readable month names; dates shown the same way in every browser; plain dates not moved by the time zone |

### API Tests (Postman and Newman)

The API tests live in one Postman part per feature in `postman/parts/`. `postman/combine-parts.js` merges them into `postman/HustleHubPlus.postman_collection.json`, puts the folders in a fixed order (setup first, the rate-limit test last) and leaves every token, password and secret variable out of the combined file, apart from the throwaway password of the test accounts. From the repository folder:

```bash
node postman/combine-parts.js
```

It lists the folders with their request counts and ends with `No warnings.`

Each folder is split into positive tests (the request should work) and negative tests (the request must be refused), as the Part 1 feedback asked.

| Folder | Requests (positive, negative) | Assertions | What it covers |
| --- | :---: | :---: | --- |
| Setup | 10 | 20 | Registers two clients and two freelancers with new emails on every run, logs them in and saves their tokens (as collection variables and Postman globals, so they last until they expire); logs in the admin when the admin details are supplied |
| Auth | 9 (3, 6) | 18 | Register with an email, log in, `/me`; refused: taken email (`409`), taken username (`409`), weak password (`422`), registering as admin (`422`), wrong password (`401`), no token (`401`) |
| Logout | 2 (1, 1) | 4 | Log out; the old token is refused afterwards (`401`) |
| Admin | 8 (3, 5) | 16 | List and filter users, deactivate a user; refused: the deactivated user's login (`403`), an invalid role filter (`400`), a client and a freelancer (`403`), no token (`401`) |
| Gigs | 16 (8, 8) | 32 | Create, browse, search, filter, open, My gigs, update, HTML removed on save; refused: a client creating a gig, another freelancer updating or deleting it (`403`), invalid fields and IDs (`422`), no token (`401`) |
| Deleting gigs | 3 (2, 1) | 6 | Soft delete; the gig disappears from browsing; a client cannot open it any more (`404`) |
| Bookings | 19 (11, 8) | 42 | A booking request is created; the client cannot accept their own booking (`403`); the freelancer who owns the gig accepts it, which records the payment; each role sees only its own bookings and payments; refused or ignored: a price sent by the client, a freelancer booking, another client opening the booking or the payment (`403`), no token (`401`), an invalid or missing gig ID (`422`), a gig that does not exist (`404`) |
| Cancelling | 5 (2, 3) | 10 | The client cancels and the payment becomes refunded; refused: another client and the freelancer (`403`), cancelling twice (`409`) |
| Income | 3 (1, 2) | 7 | The freelancer's summary; refused: a client (`403`) and no token (`401`) |
| Tax estimate | 11 (3, 8) | 28 | A freelancer's estimate with no other income, with a R300 000 salary at 65 to 74, and at the R100 million limit; refused: a client (`403`), no token (`401`), an unknown age band and negative, text, cents, over-the-limit and operator-injection values for other income (`422`) |
| Security | 5 (2, 3) | 16 | Health check over HTTPS; CSP, HSTS, `nosniff`, framing protection and no `X-Powered-By`; refused: malformed JSON (`400`), a NoSQL operator in the login body (`422`); an unknown route returns JSON `404` |
| Booking rate limit | 1 (0, 1) | 3 | Books repeatedly until the API answers `429`, then checks the message and the `RateLimit` headers |
| **Total** | **92 (36, 46)** | **202** | |

Arlo's two Part 3 requests, "Register with a breached password (422)" and "Login lockout after 5 failures (429)", are in `postman/parts/auth.postman_collection.json`.

#### Running the collection in Postman

1. Start the backend, or the Docker stack.
2. Import `postman/HustleHubPlus.postman_collection.json` and `postman/HustleHubPlus.local.postman_environment.json`, and select the **HustleHub+ Local (HTTPS)** environment. For the Docker stack, change `baseUrl` to `https://localhost:8443`.
3. In **Settings > General**, turn off **SSL certificate verification**, because the local certificate is self-signed.
4. To include the admin tests, add `adminEmail` and `adminPassword` as Postman globals, typed into the current value only, so they are never synced or exported.
5. Open the collection and click **Run**.

#### Running the collection with Newman

Restart the backend first, then run this from the repository folder in Command Prompt, with the real admin password in place of `YOUR_ADMIN_PASSWORD`:

```bat
npx --yes -p newman -p newman-reporter-htmlextra newman run postman\HustleHubPlus.postman_collection.json --insecure --env-var "baseUrl=https://localhost:5000" --env-var "adminEmail=admin@hustlehub.local" --env-var "adminPassword=YOUR_ADMIN_PASSWORD" -r cli,htmlextra --reporter-htmlextra-export documents\testing-evidence\newman-report.html --reporter-htmlextra-skipSensitiveData
```

The collection's own `baseUrl` is `https://localhost:8443`, the Docker stack, which is what the pipeline tests. The `baseUrl` part of the command points it at `npm run dev` on port 5000 instead; leave it out to test the Docker stack.

* Newman executes 95 requests from the 92 in the collection, because the rate-limit test repeats its request until it receives `429`, and runs 202 assertions. The run on 9 November 2026 against `npm run dev` had 0 failures in 18.7 seconds, with an average response time of 112 ms (below), and the same collection passes against the Docker stack in the pipeline.
* **Restart the backend before every full run.** The limits are kept in memory, and one run uses 18 of the 20 authentication requests and about 95 of the 100 general requests allowed per 15 minutes, so a second run straight after the first would be refused with `429`.
* Without the admin details, the admin requests are skipped and the rest of the run still works.
* `--insecure` accepts the self-signed certificate. The admin password is typed into the command only and is never saved, and `--reporter-htmlextra-skipSensitiveData` leaves request and response headers and bodies out of the report, so no token or password ends up in it. Avoid `%` and `"` in the admin password, because Command Prompt treats them specially.

The report is saved as `documents/testing-evidence/newman-report.html`. GitHub shows it as source code, so download it and open it in a browser.

![Newman run summary with 0 failed](documents/testing-evidence/newman-summary.png)

### Manual End-to-End Check

The complete flow from the brief was also checked by hand in the browser, which produced the screenshots in the next section:

1. Register a freelancer and log in.
2. Create a gig under **My gigs > New gig**.
3. Log out, register a client, log in, search for the gig, open it, click **Book this gig** and **Request Booking**.
4. Check **Bookings** as the client: the request is `pending`, there are no Accept or Reject buttons, and **Payments** is still empty.
5. Open `/freelancer/income` as the client and confirm "Access denied".
6. Log in as the freelancer, open **Bookings** and click **Accept**. The booking is now `confirmed` and the payment appears.
7. Open **Income and tax**. Check the four figures and both charts, enter a salary and an age band, and click **Recalculate**.
8. Log in as the administrator and open **Users**.

### Test Evidence

| Evidence | Location |
| --- | --- |
| Newman HTML report | `documents/testing-evidence/newman-report.html` |
| Newman summary screenshot | `documents/testing-evidence/newman-summary.png` |
| Backend test run | `documents/testing-evidence/backend-tests.png` |
| Frontend test run | `documents/testing-evidence/frontend-tests.png` |
| Pipeline runs | `documents/screenshots/p3-12-pipeline-failed.png` and `p3-13-pipeline-passed.png` |
| Static analysis output | `documents/screenshots/p3-14-static-analysis.png` |
| Docker containers | `documents/screenshots/p3-01-docker-compose-healthy.png` |
| Axiom | `documents/screenshots/p3-02-axiom-incoming-events.png`, `p3-03-axiom-security-dashboard.png` and `p3-04-axiom-failed-login-monitor.png` |
| Application screenshots | `documents/screenshots/p2-01-registered.png` to `p2-09-admin-users.png`, plus `p3-05-freelancer-decision.png`, `p3-08-income-and-tax.png`, `p3-10-tax-bracket-salary.png` and `p3-11-mongodb-records.png` |
| Part 1 evidence | `documents/testing-evidence/Testing Evidence.pdf` and `documents/screenshots/01-...` to `07-...` |

![Backend tests: 10 suites and 87 tests passed](documents/testing-evidence/backend-tests.png)

![Frontend tests: 13 files and 59 tests passed](documents/testing-evidence/frontend-tests.png)

---

## Screenshots

The screenshots follow the flow from the brief, on the running application connected to MongoDB.

### Figure 1: Registration

![The Log in page showing the message "Account created. You can log in now."](documents/screenshots/p2-01-registered.png)

*Figure 1: After registering, the new user lands on the Log in page with a confirmation. No token is issued at registration.*

### Figure 2: A Freelancer's New Gig

![The new gig page with Edit and Delete buttons](documents/screenshots/p2-02-gig-created.png)

*Figure 2: The gig as its owner sees it, with Edit and Delete. Clients see "Book this gig" instead, and the API refuses changes from anyone but the owner.*

### Figure 3: Browsing and Searching Gigs

![Browse gigs showing the search results for "Logo"](documents/screenshots/p2-03-browse.png)

*Figure 3: The client searches for "Logo". Only active gigs are returned, and the search text is length-limited and escaped on the server.*

### Figure 4: Pending Request and Freelancer Decision

![The freelancer's Bookings page with a pending request and the Accept and Reject buttons](documents/screenshots/p3-05-freelancer-decision.png)

*Figure 4: A new request stays pending until the freelancer who owns the gig accepts or rejects it. The client sees the same request as pending, with no buttons, and the API refuses a client who tries to accept with `403`.*

### Figure 5: The Client's Bookings

![The My Bookings page](documents/screenshots/p2-05-my-bookings.png)

*Figure 5: The client sees only their own bookings and their current pending, confirmed, rejected or cancelled state. The client never receives Accept or Reject controls.*

### Figure 6: The Client's Payments

![The My payments page](documents/screenshots/p2-06-client-payments.png)

*Figure 6: After freelancer acceptance, the client sees the payment recorded for the booking, with its reference, amount and the freelancer it went to. Before acceptance there is no transaction.*

### Figure 7: Role Restriction in the Frontend

![The Access denied page](documents/screenshots/p2-07-access-denied.png)

*Figure 7: A client who opens the freelancer income page sees "Access denied". The API would refuse the same request with `403`.*

### Figure 8: The Freelancer's Income and Tax

![The Income and tax page with the four figures and the monthly chart](documents/screenshots/p3-08-income-and-tax.png)

*Figure 8: The tax estimate for the 2026/27 tax year, worked out from the freelancer's completed payments.*

### Figure 9: Administrator User Management

![The administrator's list of users](documents/screenshots/p2-09-admin-users.png)

*Figure 9: The administrator's view of all users, with their status and Deactivate buttons.*

### Figure 10: Other Income and the Tax Brackets

![The tax bracket chart after entering a salary](documents/screenshots/p3-10-tax-bracket-salary.png)

*Figure 10: With a salary entered, the HustleHub+ income starts where the salary ends, so it is taxed from a higher bracket.*

### Figure 11: The Saved Records in MongoDB

![The output of npm run verify:persistence with the collection counts and the newest bookings](documents/screenshots/p3-11-mongodb-records.png)

*Figure 11: `npm run verify:persistence` reading straight from the MongoDB Atlas database: the number of users, gigs, bookings and transactions, and the five newest bookings. The booking from Figure 4 is at the top, `confirmed` after the freelancer accepted it, which is also when its payment was recorded.*

---

## Troubleshooting

For any database error, `npm run test:db` in `backend` tests the connection string on its own. It masks the password in its output and prints a hint for the common failures.

### `MONGODB_URI is not set in backend/.env`

The backend stops because it has no database to connect to. Add the connection string to `backend/.env` and start the server again.

### `MongoDB connection failed: bad auth`

The database username or password inside the connection string is wrong. Check the database user in Atlas under **Database Access**.

### `querySrv ECONNREFUSED` or `Server selection timed out`

The computer cannot reach Atlas. In Atlas, open **Network Access** and allow the computer's current IP address, or use a local MongoDB server instead.

### The admin cannot log in ("Invalid email or password.")

Either `ADMIN_PASSWORD` contains `#`, which dotenv treats as the start of a comment, or the admin account was created earlier with a different password. The account is created only once, so the first server start against the shared database decides the password.

### `429 Too Many Requests` during a Newman run

The rate limits from an earlier run are still counting. Stop the backend, start it again and repeat the run.

### `JWT_SECRET must contain at least 32 characters`

Make sure `backend/.env` exists and that `JWT_SECRET` holds at least 32 characters. Generate one with the command in [Configure the Backend](#2-configure-the-backend).

### `BCRYPT_SALT_ROUNDS must be an integer between 10 and 15`

This appears in the server log when a password is hashed, for example when the admin account is created. Set the value to a whole number from 10 to 15, or remove the line to use the default of 12.

### The server starts on HTTP instead of HTTPS

If the backend prints `HTTP server running at http://localhost:5000 (DEV MODE)`, or Vite shows `http://localhost:5173` instead of `https://`, the certificate has not been generated. Run `npm run generate-cert` in the `backend` folder, then restart both servers.

### The browser warns about the certificate

The local certificate is self-signed, so the warning is expected. Accept it once for `https://localhost:5000` and once for `https://localhost:5173`.

### `Origin not allowed by CORS.` (`403`)

The page was opened from an origin that is not in `CORS_ORIGIN`. Add the origin to the comma-separated list in `backend/.env` and restart the backend.

### "Something went wrong on the server. Please try again." on every page

In development this usually means the backend is not running. The Vite server then answers `502`, and its terminal shows `http proxy error` with `ECONNREFUSED 127.0.0.1:5000`. Start the backend with `npm run dev` in the `backend` folder and check that it printed `Secure server running at https://localhost:5000`. When the built app is served by Express and the backend stops, the app shows "Cannot reach the server. Check that the backend is running." instead.

### `Internal watch failed: EBUSY` (Windows)

nodemon stops when files it is watching are replaced while it runs, for example during `git pull` or when files are copied into the project. Stop both servers before changing files, then start them again.

### Postman reports an SSL error or an invalid URL

Turn off **SSL certificate verification** in Postman's settings, and select the **HustleHub+ Local (HTTPS)** environment so that `baseUrl` is `https://localhost:5000`.

### `npm install` fails while installing bcrypt

bcrypt includes native code. Make sure a supported Node.js version is installed and try `npm install --foreground-scripts`.

---

## Known Limitations

1. **Rate limits are kept in memory.** They reset whenever the server restarts and are not shared between server instances. Behind nginx in Docker, Express trusts one proxy so the limits see the real client address; run behind any other proxy, every user would appear to come from the proxy's address. An attacker spread over many IP addresses is slowed down but not stopped, which the per-account lockout now covers for login. A shared store such as Redis would be needed before running more than one instance.
2. **Accepting a booking is two separate writes.** The transaction is saved first and then the booking is set to `confirmed`. If the second write fails, the transaction is deleted again, but a crash between the two could still leave a payment record for a booking that is still pending. Atlas supports multi-document transactions, which would make the two writes one.
3. **Some text is escaped when it is saved, and `xss-clean` is no longer maintained.** npm reports `xss-clean` as "no longer supported" when it is installed. It escapes `<` before the gig sanitiser runs, so markup typed into a gig is stored as harmless but untidy text, for example `&lt;bLogo&lt;/b design`. Booking notes are escaped again by the validator, so an apostrophe or a slash in a note appears on the bookings page as an HTML entity, for example `it&#x27;s`. React's escaping, `sanitizeText` and the CSP already cover cross-site scripting, so `xss-clean` and the extra escaping of notes can be removed.
4. **No refresh tokens.** Users log in again after an hour. Logging out ends every session of that user on every device, because it raises the user's single `tokenVersion`.
5. **Tokens in `sessionStorage` can be read by an injected script.** The CSP and React's escaping make this unlikely, but an `httpOnly` cookie with CSRF protection would remove the risk.
6. **bcrypt instead of Argon2id.** OWASP now prefers Argon2id (OWASP, 2026e). The 72-byte limit is enforced by validation, so no part of a password is ignored, but bcrypt is still the older choice.
7. **The breached-password check fails open.** If Have I Been Pwned fails or does not answer within 3 seconds, the registration goes ahead without the check. Passwords are also only checked at registration, because there is no change-password feature yet.
8. **The lockout can be used against a user.** Anyone who knows a user's email can lock it for 15 minutes by typing wrong passwords. The lock is short and gives nothing away, but it is still a nuisance.
9. **Email addresses are not verified.** Each email can only be registered once, but nothing proves that the person registering owns the address.
10. **The HTTP redirect trusts the `Host` header.** The redirect from port 8080 in `frontend/nginx.conf` builds its target from the request's `Host` header (`$host`), so a request with a made-up `Host` is redirected to that name. Only the person who sent it is affected, but a fixed host name would be safer.
11. **The Vite development server sends no security headers.** The CSP, HSTS and the other headers apply to the built app on `https://localhost:5000` and to the Docker setup on `https://localhost:8443`, so the headers are checked there.
12. **Self-signed certificate.** Browsers and Postman do not trust the local certificate by default, so its warning has to be accepted for local use. A deployment would use a certificate from a trusted certificate authority.
13. **The containers are not fully locked down.** They run as non-root users with `no-new-privileges`, but their file systems are writable and they keep Docker's default Linux capabilities. Read-only file systems and dropped capabilities would limit the damage if a container were taken over (OWASP, 2026f).
14. **The MongoDB container runs with a workaround.** `GLIBC_TUNABLES=glibc.pthread.rseq=1` lets MongoDB 8 start on Linux 6.19 and newer (see [Docker](#docker)), but its memory allocator then uses slower per-thread caches. It should be removed once MongoDB ships a release that supports these kernels (MongoDB, 2026).
15. **Passing checks are not required to merge.** `main` needs one approval from someone other than the person who pushed last, but a pull request with a red check can still be merged. Making the four jobs required status checks would turn the pipeline into a real gate.
16. **Gitleaks only checks the commit being tested.** The pipeline checks out a single commit ("1 commits scanned" in its log), so the secret scan never looks at the history, where the throwaway CI secrets from the old workflow files are still kept. They were test-only values, but scanning the full history once (`fetch-depth: 0`) would confirm that nothing real was ever committed.
17. **Cloud monitoring needs private configuration.** Logs always go to standard output, but Axiom, its dashboard and the failed-login monitor only work once the group's dataset and ingest token are in the ignored `.env` file.
18. **Limited administration.** The administrator can deactivate and reactivate users, but cannot change roles, delete accounts or moderate gigs.
19. **Development dependency advisories.** `npm audit` lists advisories in development-only tools (Jest, Newman and nodemon) that need major version upgrades to fix. `npm audit --omit=dev` reports none for the packages the API runs with.
20. **`npm run clean` does not work on Windows** because it uses the Unix `rm -rf` command.
21. **The development database is open to any address.** The Atlas cluster accepts connections from any IP address (`0.0.0.0/0`) so that every group member can connect, and the database user in the connection string has administrator rights. Anyone who obtained the connection string could therefore read or change all the data. Production would allow only the server's IP address and use a database user that can only read and write the `hustlehub` database.
22. **The tax estimate is simplified.** It assumes a South African tax resident who keeps earning at the same pace, and it leaves out business expenses, retirement and medical deductions and other credits, which would lower the tax. It is a planning aid, not tax advice.
23. **The SARS tables are added by hand.** `config/taxTables.js` holds the 2025/26 and 2026/27 tables. A new tax year starts on 1 March, shortly after SARS publishes new tables with the February budget. Until someone adds them, the page uses the latest tables and says so.
24. **The VAT check only sees HustleHub+ turnover.** Other business income would also count towards the R2.3 million.

---

## AI Declaration

AI tools were used in a limited supporting capacity during the preparation of this submission, including assistance with understanding concepts, reviewing wording and improving documentation structure.

Each group member completed and reviewed their respective implementation work. The group remains responsible for the code, technical decisions, testing evidence and final submission.

AI assistance did not replace the group's own development work or understanding of the application.

---

## References

Aqua Security. 2026. *Trivy ecosystem supply chain temporarily compromised (GHSA-69fq-xp46-6x23, CVE-2026-33634).* [Online]. Available at: <https://github.com/aquasecurity/trivy/security/advisories/GHSA-69fq-xp46-6x23> [Accessed 9 November 2026].

Awad, K.U., Cardoso, L.S. and Bussador, A. 2024. NoSQL and security: An analytical study for injection prevention in NoSQL databases. In: *Proceedings of the 21st Latin American Congress on Free Software and Open Technologies (Latinoware 2024)*. Porto Alegre: Sociedade Brasileira de Computação, pp. 464-467. [Online]. Available at: <https://doi.org/10.5753/latinoware.2024.245334> [Accessed 11 October 2026].

Bucko, A., Vishi, K., Krasniqi, B. and Rexha, B. 2023. Enhancing JWT authentication and authorization in web applications based on user behavior history. *Computers*, 12(4): 78. [Online]. Available at: <https://doi.org/10.3390/computers12040078> [Accessed 11 October 2026].

Have I Been Pwned. 2026. *Have I Been Pwned: API Documentation.* [Online]. Available at: <https://haveibeenpwned.com/API/v3> [Accessed 8 November 2026].

MongoDB. 2026. *MongoDB 8.x and Linux Kernel 6.19.* MongoDB Community Forums, 31 March. [Online]. Available at: <https://www.mongodb.com/community/forums/t/mongodb-8-x-and-linux-kernel-6-19/337547> [Accessed 9 November 2026].

nginx. 2026. *Module ngx_http_headers_module.* [Online]. Available at: <https://nginx.org/en/docs/http/ngx_http_headers_module.html> [Accessed 8 November 2026].

OWASP. 2023. *OWASP API Security Top 10 2023.* [Online]. Available at: <https://owasp.org/API-Security/editions/2023/en/0x11-t10/> [Accessed 11 October 2026].

OWASP. 2025. *OWASP Top 10:2025.* [Online]. Available at: <https://owasp.org/Top10/2025/> [Accessed 11 October 2026].

OWASP. 2026a. *Authorization Cheat Sheet.* OWASP Cheat Sheet Series. [Online]. Available at: <https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html> [Accessed 11 October 2026].

OWASP. 2026b. *Content Security Policy Cheat Sheet.* OWASP Cheat Sheet Series. [Online]. Available at: <https://cheatsheetseries.owasp.org/cheatsheets/Content_Security_Policy_Cheat_Sheet.html> [Accessed 11 October 2026].

OWASP. 2026c. *HTML5 Security Cheat Sheet.* OWASP Cheat Sheet Series. [Online]. Available at: <https://cheatsheetseries.owasp.org/cheatsheets/HTML5_Security_Cheat_Sheet.html> [Accessed 11 October 2026].

OWASP. 2026d. *JSON Web Token Cheat Sheet.* OWASP Cheat Sheet Series. [Online]. Available at: <https://cheatsheetseries.owasp.org/cheatsheets/JSON_Web_Token_Cheat_Sheet.html> [Accessed 11 October 2026].

OWASP. 2026e. *Password Storage Cheat Sheet.* OWASP Cheat Sheet Series. [Online]. Available at: <https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html> [Accessed 11 October 2026].

OWASP. 2026f. *Docker Security Cheat Sheet.* OWASP Cheat Sheet Series. [Online]. Available at: <https://cheatsheetseries.owasp.org/cheatsheets/Docker_Security_Cheat_Sheet.html> [Accessed 8 November 2026].

OWASP. 2026g. *Logging Cheat Sheet.* OWASP Cheat Sheet Series. [Online]. Available at: <https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html> [Accessed 8 November 2026].

Pal, B., Islam, M., Bohuk, M.S., Sullivan, N., Valenta, L., Whalen, T., Wood, C., Ristenpart, T. and Chatterjee, R. 2022. Might I Get Pwned: A second generation compromised credential checking service. In: *Proceedings of the 31st USENIX Security Symposium (USENIX Security 22)*. Berkeley: USENIX Association, pp. 1831-1848. [Online]. Available at: <https://www.usenix.org/conference/usenixsecurity22/presentation/pal> [Accessed 11 October 2026].

Rennhard, M., Kushnir, M., Favre, O., Esposito, D. and Zahnd, V. 2022. Automating the detection of access control vulnerabilities in web applications. *SN Computer Science*, 3(5): 376. [Online]. Available at: <https://doi.org/10.1007/s42979-022-01271-1> [Accessed 11 October 2026].

Roth, S., Gröber, L., Backes, M., Krombholz, K. and Stock, B. 2021. 12 Angry Developers: A qualitative study on developers' struggles with CSP. In: *Proceedings of the 2021 ACM SIGSAC Conference on Computer and Communications Security (CCS '21)*. New York: ACM, pp. 3085-3103. [Online]. Available at: <https://doi.org/10.1145/3460120.3484780> [Accessed 11 October 2026].

SARS. 2026a. *Rates of Tax for Individuals.* [Online]. Available at: <https://www.sars.gov.za/tax-rates/income-tax/rates-of-tax-for-individuals/> [Accessed 5 November 2026].

SARS. 2026b. *Provisional Tax.* [Online]. Available at: <https://www.sars.gov.za/types-of-tax/provisional-tax/> [Accessed 5 November 2026].

SARS. 2026c. *Register for VAT.* [Online]. Available at: <https://www.sars.gov.za/types-of-tax/value-added-tax/register-for-vat/> [Accessed 5 November 2026].

SARS. 2026d. *What is the new Threshold for VAT Registration?* [Online]. Available at: <https://www.sars.gov.za/faq/what-is-the-new-threshold-for-vat-registration/> [Accessed 5 November 2026].

Temoshok, D., Fenton, J., Choong, Y.-Y., Lefkovitz, N., Regenscheid, A., Galluzzo, R. and Richer, J. 2025. *Digital Identity Guidelines: Authentication and Authenticator Management.* NIST Special Publication 800-63B-4. Gaithersburg: National Institute of Standards and Technology. [Online]. Available at: <https://doi.org/10.6028/NIST.SP.800-63b-4> [Accessed 11 October 2026].

Zahan, N., Zimmermann, T., Godefroid, P., Murphy, B., Maddila, C. and Williams, L. 2022. What are weak links in the npm supply chain? In: *Proceedings of the 2022 IEEE/ACM 44th International Conference on Software Engineering: Software Engineering in Practice (ICSE-SEIP)*. New York: ACM, pp. 331-340. [Online]. Available at: <https://doi.org/10.1145/3510457.3513044> [Accessed 11 October 2026].
