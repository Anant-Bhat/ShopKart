# ShopKart | MERN e-commerce demo

A React store and admin dashboard on one Express server. MongoDB stores accounts, products, carts and orders. The nine sample products and images are included. The store uses whole Indian rupees and simulated cash on delivery. Use fictional contact details.

## Run in VS Code on Windows

1. Install **Node.js 24 LTS** with npm. If you have Node 18, upgrade it and restart VS Code. Use a 64-bit computer that supports MongoDB 7.
2. Extract the ZIP completely. In VS Code choose **File → Open Folder**. Select the **ShopKart** folder containing **package.json**. Avoid opening the outer extraction folder or just the client folder.
3. Select **Terminal → New Terminal**. If PowerShell blocks npm scripts, use the terminal dropdown to select **Command Prompt**. Check your installation with `node -v` and `npm -v`.
4. From that same folder run these two commands, one at a time.

```sh
npm install
npm run dev
```

5. Wait for **ShopKart is ready** and open [http://127.0.0.1:5173](http://127.0.0.1:5173). Keep this terminal running. The first launch needs internet to download a MongoDB binary. This may take a few minutes. Allow about 1 GB of free space.
6. Stop with **Ctrl+C**. On later visits run just `npm run dev`. After installing dependencies you can also press **F5** in VS Code.

One terminal starts the React development server, the Express API and a real local MongoDB process. You do not need to install MongoDB separately, run Live Server, create a database account or edit an environment file. The default web port is 5173. The database uses 27179.

## Try both roles

**Customer** — Click **Sign in → Create account**. Enter a name, email and password of at least 8 characters. Registration signs you in as a customer. Add a product with **+**, open **Cart**, adjust the quantity and choose **Checkout**. Use a sample Indian mobile number like 9000000000 and a PIN like 560001. Place the order and view **Orders**. The cart is saved to the account. Hearts save products in that browser only.

**Administrator** — Use a separate private window at the same URL or open your account and sign out first. Click **Sign in**. Use `admin@shopkart.local` and the **Initial local admin password** printed in the VS Code terminal. The password is generated uniquely on your machine. The local copy is in `.data/local.json`. Keep this file private. There is no public admin signup.

- **Inventory** shows available units, low stock and sold-out items. Add a new product with a bundled image or an HTTPS image URL. Use the pencil to change price or stock. The trash icon removes the listing after confirmation.
- **Orders** shows all customer orders, delivery details and status. Move an order through Placed → Packed → Shipped → Delivered. Cancelling a placed or packed order returns its items to stock.
- **Shop** previews the storefront. Use a customer account for purchases. Choose the refresh icon on the orders or inventory screen to see changes made in another window.

## Demonstrate stock validation in an interview

1. In Inventory, set a product's stock to 1. Use two different customer accounts in separate browser sessions.
2. Add that item to both carts before either customer checks out. A cart does not reserve stock.
3. Place the first order. Try to place the second. Only one purchase succeeds. The other cart shows a stock warning after refreshing.
4. Cancel the first order as the administrator. Refresh inventory to see the one unit returned.

## Tests and build

- `npm test` runs five integration tests using a temporary, isolated MongoDB replica set on port 27180. The tests cover permissions, duplicate accounts, admin operations, stale edits, failed checkout rollback, two customers buying the last unit, status transitions, duplicate submission and cancellation. The tests always use a separate local database even if the app uses Atlas.
- `npm run build` creates an optimized frontend in `client/dist`. Stop the dev server, then use `npm start` to serve this build with the API. Both modes use the same data.
- `npm ci` is an alternative to the initial install when you want an exact install from the lockfile.

## Where data lives

The default database is a single-member MongoDB replica set using WiredTiger in `.data/mongo`. The launcher package is called mongodb-memory-server-core. ShopKart explicitly sets a persistent disk path and keeps it across restarts. The database is bound to your machine's loopback address without a database password. Use it only for local practice on a trusted computer.

The admin password and JWT signing secret are generated in `.data/local.json` on first launch. Never upload `.data`, `.env` or a screenshot of credentials to GitHub. The included .gitignore excludes these files. For a fresh local demo, stop the app and **rename** the entire `.data` directory to a backup outside this project. Restarting will create a new database and new credentials. Keep your backup if you need the previous orders.

### Optional MongoDB Atlas setup

Copy `.env.example` to `.env` in the project root. Set MONGO_URI to a replica-set connection string with a dedicated database name such as shopkart. In Atlas allow your current IP and use a database user with access to that database. Set your own ADMIN_EMAIL, ADMIN_PASSWORD and a long random JWT_SECRET before the first launch. Restart the app. A standalone MongoDB connection cannot run the multi-document transactions in this project. Changing the admin password variable later does not reset an existing account. The admin is seeded only when missing. Switching database connections does not copy your old data.

## Troubleshooting

| Symptom | What to do |
| --- | --- |
| npm is not recognized | Install Node.js with npm and reopen VS Code. Try `npm.cmd -v` in Command Prompt. |
| package.json missing | Run `dir` in Windows. Open the folder containing package.json, client and server. |
| Scripts blocked by PowerShell | Use Command Prompt or run `npm.cmd install` and `npm.cmd run dev`. |
| First download fails | Check internet access to fastdl.mongodb.org. Retry or configure an Atlas replica set. If you have a compatible installed MongoDB binary, you may set MONGOMS_SYSTEM_BINARY in .env to the full path of mongod.exe. |
| MongoDB exits on Windows | Check the port, disk space and whether your machine can run MongoDB 7. If a runtime DLL is missing, install Microsoft's x64 Visual C++ Redistributable. |
| Port already in use or data directory locked | Stop any previous ShopKart process before starting it again. Use PORT=5174 in .env for a web port conflict. Keep database port 27179 free. |
| Sign-in disappears | Use the same hostname throughout the session and allow cookies. Sign in again after the 8-hour session expires. |
| Dashboard shows an old quantity | Click the refresh icon and reopen the product. Edits based on an old stock count are rejected. |

## Code map

| Location | Responsibility |
| --- | --- |
| client/src/main.jsx | React state, navigation, Axios requests and session handling |
| client/src/Store.jsx | Catalogue, search, filters, price sorting, saved items and show more |
| client/src/ui.jsx | Login, registration, cart, checkout and product forms |
| client/src/Dashboard.jsx | Inventory, order history and admin order management |
| server/start.js and database.js | Launch, configuration, MongoDB replica set and shutdown |
| server/models.js and seed.js | Schemas, indexes, sample products and first administrator |
| server/auth.js and validation.js | JWT, bcrypt password hashing, role checks and input validation |
| server/api.js and orders.js | Express routes, cart operations, checkout and cancellations |
| tests/store.test.js | Automated tests using real HTTP requests and MongoDB |

See **INTERVIEW.md** for a short project walkthrough and API examples. The included images are generated demo assets. This local teaching project has no live payments, courier, tax service, email verification or password recovery. Review security, HTTPS, database access, backups and deployment configuration before considering a public service.
