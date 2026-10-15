# Explaining ShopKart

## A 45-second overview

ShopKart is a full-stack e-commerce demo. Customers can search and filter products, manage a cart and place cash-on-delivery orders. Administrators manage products, stock and order status. React renders the screens, Axios sends HTTP requests, Express handles the API, and Mongoose connects the server to MongoDB. The server verifies each user's permissions and checks inventory again during checkout. A MongoDB transaction keeps the order, inventory and cart consistent even when two customers try to buy the last unit.

## What happens when a customer orders?

1. A customer adds two ₹3,499 headphones. React sends the desired quantity and cart version to Express. Express checks availability and saves the cart in the user's MongoDB document.
2. At checkout the browser sends the address, cart version and displayed unit prices. The server loads the saved cart again. It calculates the amount from the current product records. Two headphones cost ₹6,998.
3. The stock update only matches a product with enough units. MongoDB subtracts the quantity in that same operation. If another purchase used the last unit, the update fails to match.
4. The order stores a copy of each item's name, unit price, image and quantity. A later price change cannot rewrite that receipt.
5. Stock updates, creating the order and clearing the cart run in one transaction. All changes commit together. A shortage or changed price aborts the entire checkout, even if the first product had enough stock.
6. On success the customer sees the order. An admin can pack, ship and deliver it. A cancellation before shipping increases stock and changes status together. A second cancellation is rejected.

## Questions to prepare

**How are authentication and authorization different?** Authentication identifies the user. The server compares the password with a bcrypt hash and signs a JWT on success. It sends the JWT in an HTTP-only, SameSite cookie. Authorization controls actions. Middleware verifies the token, loads the current user and checks the required role. Registration always creates a customer. Hiding admin buttons in React alone would leave the API exposed.

**Where is bcrypt used?** The bcryptjs library implements bcrypt. Registration and admin setup hash passwords with a cost factor of 12. Login calls compare. Customer account documents store hashes. The local setup file separately retains initial admin credentials so you can recover them during development.

**What is optimistic concurrency?** Each editable record has a version. An inventory edit based on an old version could overwrite stock reduced by a new order. The server rejects that edit with HTTP 409 so the administrator can refresh and retry. The cart version also helps detect duplicate checkout requests.

**Why MongoDB?** The order naturally contains a small list of line items and a delivery address. Embedding these makes one receipt easy to read. Products remain separate because their prices and inventory change. The user stores product references and quantities in the cart. Transactions require the replica set started by the launcher.

**Where does search happen?** React filters the loaded catalogue by name, category and description and limits the items shown on screen. This works for a demo catalogue. For a large catalogue, move filtering, sorting and pagination into the database and measure query performance. The current app does not implement Redis or server-side pagination.

**What happens after logout?** The server clears the cookie. Tokens expire after eight hours. A production app may need immediate revocation and session management across devices.

## REST API reference

All paths start with /api. Axios adds the X-ShopKart header with value 1 for the application. Write requests require this header. Authentication uses a same-origin cookie.

| Method and path | Access | Purpose |
| --- | --- | --- |
| GET /products | Public | Load active products, categories and status choices |
| POST /auth/register | Public | Create a customer with name, email and password |
| POST /auth/login | Public | Sign in with email and password |
| GET /auth/me | Public | Current profile or null |
| POST /auth/logout | Public | Clear the session cookie |
| GET /cart | Customer | Read the cart with current product data and version |
| PUT /cart/:id | Customer | Set quantity using the cart version. Zero removes an item |
| POST /orders | Customer | Submit shipping, version and quote |
| GET /orders | Customer | Read this customer's orders only |
| POST /admin/products | Admin | Create a product |
| PUT /admin/products/:id | Admin | Update product fields with the current version |
| DELETE /admin/products/:id | Admin | Archive a product using the current version |
| GET /admin/orders | Admin | View all customer orders |
| PATCH /admin/orders/:id | Admin | Move an order to an allowed status |

For working request bodies, read tests/store.test.js. Try changing one price in the checkout quote and running the test again. The server checks for a mismatch before committing an order.

## Demo advice

Run the application, follow one order from the UI into the server code and try the two-customer test in README.md. Describe the pieces you understand and your own contribution accurately. The concurrency test demonstrates a specific race condition. It does not establish a production throughput figure.
