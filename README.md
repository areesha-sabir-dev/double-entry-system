# Double Entry System

[![Tests](https://github.com/areesha-sabir-dev/double-entry-system/actions/workflows/tests.yml/badge.svg)](https://github.com/areesha-sabir-dev/double-entry-system/actions/workflows/tests.yml)

Accounting and point of sale for a small restaurant. Orders, invoices and payments post
themselves to a double-entry ledger, so the books always balance.

**[Live site](https://double-entry-pos.vercel.app)** (sign up with any email to look around)

## Screenshots

**Dashboard**: money received, cash on hand and the last seven days of revenue

![Dashboard with totals and a revenue chart](docs/screenshots/dashboard.png)

**Point of sale**: pick items, see live stock, and send the order to the kitchen

![Point of sale with the menu and an order for table 2](docs/screenshots/pos.png)

**Reports**: every sale with its debit and credit, checked to balance

![Reports page with a balanced ledger](docs/screenshots/reports.png)

| Tables | Delivery |
|---|---|
| ![Tables that are reserved, occupied and available](docs/screenshots/tables.png) | ![Delivery board with an order out for delivery](docs/screenshots/delivery.png) |

**Transactions**: record rent, bills or owner money in plain language

![Transaction form next to past transactions](docs/screenshots/transactions.png)

## Features

**Accounting**
- Chart of accounts with categories, purposes and normal balances
- Plain-language transaction form ("I paid a bill", "The owner put money in") that works out debit and credit
- Invoices, payments, trial balance, profit and payables

**Restaurant**
- A menu of 45 food and drink items, each with a picture, in five categories
- Point of sale for dine-in, takeaway and delivery, with live stock checks
- Products page where staff add stock when an item runs low
- Kitchen screen, table status and delivery tracking
- Screens update in real time when something changes

**Users**
- An owner who manages staff accounts, and staff who run the business

It also works on phones.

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
| `npm run seed` | Adds a starter set of accounts and the menu |
| `npm run add-menu` | Adds the 45 menu items (in `server/data/menu.js`) that are not there yet |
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

## Put it online

The website and the API are two Vercel projects made from this one repository, and the data
lives in MongoDB Atlas. Use a new Atlas database for the live site, never the one on your computer.

1. **Database (MongoDB Atlas).**
   - Create a free cluster in the region nearest your users (for Pakistan and India: Mumbai, `ap-south-1`).
   - Under *Database Access*, add a database user with a long random password.
   - Under *Network Access*, allow `0.0.0.0/0`: Vercel has no fixed address, so the password is the protection.
   - Copy the connection string and put a database name before the `?`, for example
     `mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/restaurant?retryWrites=true&w=majority`.
     Without a name, the data goes to a database called `test`.
2. **Nothing to fill by hand.** On its first start the API sees the empty database and adds the
   standard accounts (Cash, Bank, Sales, Rent, Capital and others) and the 45 menu items.
   A database that already has users, products or accounts is left alone.
   (`npm run seed` does the same from your computer.)
3. **API (Vercel).** Import this repository with root directory `server`. Set:

   | Variable | Value |
   |---|---|
   | `MONGO_URI` | the Atlas connection string |
   | `JWT_SECRET` | a new random value, not the one from your computer |
   | `CLIENT_URL` | the website's address from step 4 (for now, any placeholder) |
   | `ALLOW_SIGNUP` | `false`: the first person to sign up becomes the owner, then signup closes and the owner adds staff on the Users page |
   | `TRUST_PROXY` | `1` |
   | `DEMO_MODE` | `false` |

   `server/vercel.json` runs the API in Mumbai; change `regions` to the one nearest your database.
4. **Website (Vercel).** Import the same repository again as a second project, with root
   directory `client`, and set `NEXT_PUBLIC_API_URL` to the API's address. Redeploy after changing it.
5. Put the website's address in `CLIENT_URL` on the API and redeploy the API.
6. Open the website and sign up straight away: the first account is the owner.

Vercel functions cannot hold the live connections (WebSockets) that push changes to open pages.
On Vercel the kitchen screen still checks for new orders every 10 seconds; other pages show
changes when they are opened or refreshed. A host that keeps the server running, such as
Render or Railway, keeps the live updates.

**Public demo instead.** To show the app with fake data and a "Try the demo" button, use a
separate Atlas database whose name ends in `demo` (such as `accounting_demo`), skip step 2, and set
`DEMO_MODE` to `true`. Demo mode erases that database on a schedule, so never point it at real data.

**From the demo to real use.** To keep a live demo's products but drop its made-up data:

1. On Vercel, in the API project, set `DEMO_MODE` to `false` and `ALLOW_SIGNUP` to `false`,
   then redeploy the API. The "Try the demo" button goes away.
2. Clear the demo's made-up data, in one of two ways:
   - **On Vercel** (no need to copy the database address): add `CLEAR_DEMO_DATA` = `true` and
     redeploy the API. On startup it clears the demo data once; afterwards it does nothing.
     Remove the variable once you have signed up.
   - **From your computer**:

     ```powershell
     cd server
     $env:MONGO_URI = "the live MONGO_URI from Vercel"
     npm run go-live
     Remove-Item Env:MONGO_URI
     ```

   Both delete the demo's users, accounts, transactions, invoices, orders, tables and reports,
   keep every product with its stock, give the menu items their pictures, and add the
   standard accounts. Neither touches a database that has real users.
3. Open the website and sign up straight away: the first account becomes the owner.

The API also runs on any Node.js host with `npm ci` and `npm start`. Login and request limits
are counted per running copy of the server, and live updates reach the visitors connected to
the same copy.

Never commit `.env` files. Only the `.env.example` files belong in the repository.
