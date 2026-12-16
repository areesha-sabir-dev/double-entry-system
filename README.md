# Double Entry System

Accounting and point of sale for a small restaurant. Orders, invoices and payments post
themselves to a double-entry ledger, so the books always balance.

<!-- After deploying, add your link here:
**[Live demo](https://your-site.vercel.app)** (choose "Try the demo", no account needed)
-->

![Dashboard](docs/screenshots/dashboard.png)

## Features

**Accounting**
- Chart of accounts with categories, purposes and normal balances
- Plain-language transaction form ("I paid a bill", "The owner put money in") that works out debit and credit
- Invoices, payments, trial balance, profit and payables

**Restaurant**
- Point of sale for dine-in, takeaway and delivery, with live stock checks
- Kitchen screen, table status and delivery tracking
- Screens update in real time when something changes

**Users**
- An owner who manages staff accounts, and staff who run the business
- Profile page for changing name, email and password

| Point of sale | Financial ledger |
|---|---|
| ![Point of sale](docs/screenshots/pos.png) | ![Reports](docs/screenshots/reports.png) |
| **Kitchen** | **Tables** |
| ![Kitchen](docs/screenshots/kitchen.png) | ![Tables](docs/screenshots/tables.png) |

It also works on phones: [mobile screenshot](docs/screenshots/mobile.png).

## Built with

| Part | Technology |
|---|---|
| Website | Next.js 16, React 19, Tailwind CSS 4, Chart.js |
| API | Node.js, Express 5, Socket.IO |
| Database | MongoDB with Mongoose |

## Run it on your computer

You need Node.js 20.9 or newer and MongoDB.

```bash
# API
cd server
npm install
cp .env.example .env      # then set JWT_SECRET (the file explains how)
npm run dev

# Website, in a second terminal
cd client
npm install
npm run dev
```

Open http://localhost:3000, sign up, then log in. The first account becomes the owner;
everyone who signs up after that joins as staff.

| Command (in `server`) | What it does |
|---|---|
| `npm test` | Runs the API tests on throwaway databases |
| `npm run seed` | Adds a starter set of accounts and products |
| `npm run reset-password` | Sets a new password for a user who forgot theirs |

To see the demo locally, set `DEMO_MODE=true` and a separate database whose name ends in
`demo`, for example `mongodb://127.0.0.1:27017/accounting_demo`.

## Security

- Passwords are hashed with bcrypt and never returned by the API.
- All business data needs a login. Changing a password ends every older login.
- With `ALLOW_SIGNUP=true` (the default in `.env.example`) anyone can sign up as staff and then log in;
  with `false`, signup closes after the owner account is created and the owner adds people.
- Login attempts, signups and API calls are rate limited.
- Security headers on the API and the website; only the configured website may call the API from a browser.
- Prices and totals are worked out on the server, and request values are checked so they cannot run as database queries.
- Error details stay in the server log.
- The server refuses to start with a weak `JWT_SECRET`.
- Demo mode erases its database on a schedule, so it refuses to start on any database that
  is not named as a demo or that contains real users.

Known limits: login tokens are kept in the browser's local storage and last one day, and
ledger entries are not wrapped in database transactions, which need a MongoDB replica set.

## Put the demo online

1. **Database (MongoDB Atlas).** Create a cluster and a database user with a long random
   password. In the connection string use a database name ending in `demo`, such as
   `accounting_demo`. Keep real business data in a different cluster.
2. **API (Vercel).** Import this repository with root directory `server`. Set:

   | Variable | Value |
   |---|---|
   | `MONGO_URI` | the Atlas connection string |
   | `JWT_SECRET` | a new random value, not the one from your computer |
   | `CLIENT_URL` | the website's address from step 3 |
   | `DEMO_MODE` | `true` |
   | `TRUST_PROXY` | `1` |

   `server/vercel.json` runs the API in Mumbai; change `regions` to the one nearest your database.
3. **Website (Vercel).** Import the same repository again as a second project, with root
   directory `client`, and set `NEXT_PUBLIC_API_URL` to the API's address. Redeploy after changing it.
4. Put the website's address in `CLIENT_URL` on the API and redeploy the API.

The API also runs on any Node.js host with `npm ci` and `npm start`. Login and request limits
are counted per running copy of the server, and live updates reach the visitors connected to
the same copy.

Never commit `.env` files. Only the `.env.example` files belong in the repository.
