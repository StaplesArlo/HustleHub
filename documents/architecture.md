# HustleHub+ System Architecture

This document holds the architecture diagram for HustleHub+ Part 2. The same diagram is embedded in the project `README.md`, which is where the written explanation of the system lives, including the data model, the data flow diagrams and the reasons behind each design decision.

HustleHub+ is built on the MERN stack. Part 2 runs all four layers: **MongoDB** (Atlas, through Mongoose) stores users, gigs, bookings and transactions; **Express** on **Node.js** provides the secured API; and **React** (built with Vite) provides the user interface. The Vite server (dashed) is only used during development.

## Architecture Diagram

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
            Log["Request logging<br/>morgan and logger.js"]
            Body["JSON body parser<br/>100 KB limit"]
            Clean["Sanitisers<br/>mongoSanitize, xss-clean, hpp"]
        end
        Limits["Rate limits per 15 min<br/>100 for all /api requests<br/>20 for login and register<br/>10 for new bookings"]
        Routes["Routers<br/>auth, admin, gigs, bookings,<br/>transactions, income"]
        Jwt["JWT check and user lookup<br/>authMiddleware"]
        Role["Role check<br/>authorize(...roles)"]
        Validate["Validation and sanitising<br/>express-validator rules"]
        Ctrl["Controllers<br/>ownership checks,<br/>queries scoped to the user"]
        Models["Mongoose models<br/>User, Gig, Booking, Transaction"]
        Static["Built React app<br/>frontend/dist"]
        Err["Central error handler<br/>safe JSON, no stack traces"]
    end

    subgraph zData["Managed: MongoDB Atlas"]
        Mongo[("hustlehub database")]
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

    class Browser,Tester untrusted
    class TLS boundary
    class Helmet,Cors,Log,Body,Clean,Limits middleware
    class Jwt,Role,Validate guard
    class Routes,Ctrl,Static logic
    class Models,Mongo data
    class Err errors
    class Vite dev
```

## Trust Boundaries

There are three zones.

* **Untrusted: user devices.** Browsers, Postman and Newman may send anything, so nothing they send is trusted. The boundary is the HTTPS listener in `server.js` (and the Vite dev server, which forwards `/api` to it over HTTPS during development).
* **Trusted: the Express API.** A request only reaches a controller after transport encryption, security headers, the CORS allow-list, the body limit, the sanitisers and the rate limits, and on protected routes also the JWT check with a fresh user lookup, the role check and validation. Controllers still check ownership and filter every query by the user in the token.
* **Managed: MongoDB Atlas.** The database is run by MongoDB, outside the group's servers. Only the API connects to it, over an encrypted connection, using credentials that exist only in `backend/.env`.

## Request Flow

Every request crosses the trust boundary over HTTPS. In development the browser talks to the Vite server on port 5173, which forwards `/api` requests to the API over HTTPS. Once the frontend is built, Express serves it directly on port 5000. Either way the browser only talks to one origin.

Inside Express the middleware runs in the order set in `app.js`. Helmet adds the security headers, CORS checks the origin, the request is logged, the body is parsed (anything over 100 KB is refused with `413`), and the sanitisers remove MongoDB operators, escape HTML and collapse repeated query parameters. Requests to `/api` then pass the general rate limit, and login, registration and new bookings also pass their stricter limits. The limits are mounted before the routes, so failed attempts are counted too.

Registration and login go straight to validation, because nobody can hold a token before logging in. Every other API route runs `authMiddleware` first, then `authorize(...)` where only some roles may use the route, then validation where the route accepts input. Only then does the controller run, and the controller still checks ownership and filters its queries by the user ID from the token.

A guard that refuses a request replies directly in the standard error format. Anything thrown further down, such as a malformed ID, a schema failure or a duplicate key, goes to the central error handler, which picks the status code and returns a safe message. Unknown API URLs get a JSON `404`. When the frontend has been built, other paths return the React app so that refreshing a page in the browser works.
