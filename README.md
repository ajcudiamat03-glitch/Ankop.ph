# Local Finds — Login / Register / Dashboard (MVC)

A starting slice of the Local Finds marketplace: **Register → Login → Dashboard**,
built as a Node.js/Express app in MVC style, storing data in **MySQL via XAMPP**.

> Why Node instead of PHP? XAMPP is used here purely as your local **MySQL server**
> (start it from the XAMPP control panel). The app itself is a small Express server
> that serves the HTML/CSS pages and handles login/register logic in JavaScript,
> which is what you asked for ("HTML/CSS frontend, JavaScript backend, XAMPP database").

## Folder structure (MVC)

```
local-finds/
├── app.js                     # entry point — wires everything together
├── config/
│   └── db.js                  # MySQL connection pool (XAMPP)
├── models/                    # Model layer — all SQL lives here
│   ├── userModel.js
│   └── productModel.js
├── controllers/               # Controller layer — business logic
│   ├── authController.js      # register / login / logout
│   └── dashboardController.js
├── routes/                    # maps URLs -> controller functions
│   ├── authRoutes.js
│   └── dashboardRoutes.js
├── middleware/
│   └── authMiddleware.js      # blocks /dashboard if not logged in
├── views/                     # View layer — plain HTML
│   ├── login.html
│   ├── register.html
│   └── dashboard.html
├── public/
│   ├── css/style.css
│   └── js/{auth.js, dashboard.js}   # client-side fetch() calls to the API
├── database.sql               # schema — import via phpMyAdmin
└── .env.example                # copy to .env and fill in
```

## 1. Start XAMPP's MySQL

Open the XAMPP Control Panel and click **Start** next to **MySQL** (Apache is
optional — you don't need it, since Node serves the pages).

## 2. Create the database

Open **phpMyAdmin** (`http://localhost/phpmyadmin`), go to **Import**, and
select `database.sql` from this project — it creates the `local_finds`
database with `users`, `categories`, and `products` tables.

Or from a terminal:
```bash
mysql -u root -p < database.sql
```

## 3. Configure your `.env`

```bash
cp .env.example .env
```
Default XAMPP MySQL credentials are `root` with an **empty password** — the
`.env.example` is already set up for that. Adjust if you changed your XAMPP
MySQL settings.

## 4. Install dependencies & run

```bash
npm install
npm start
```

Visit **http://localhost:3000** — you'll land on the login page. Click
"Sign up" to register as either a **buyer** or a **seller** (sellers also
enter a brand name), then you're taken straight to the dashboard.

## How the pieces connect

- `views/*.html` are plain static pages — no templating engine, just HTML/CSS,
  matching what you asked for.
- Forms don't submit normally; `public/js/auth.js` intercepts them and sends
  `fetch()` requests as JSON to `/api/auth/register` and `/api/auth/login`.
- Those hit `routes/authRoutes.js` → `controllers/authController.js`, which
  validates input, hashes passwords with **bcrypt**, and calls
  `models/userModel.js` to talk to MySQL.
- On success, the server stores `userId` in an **express-session** cookie —
  that's what keeps you logged in and is what `middleware/authMiddleware.js`
  checks before allowing access to `/dashboard.html` or `/api/dashboard/data`.
- `public/js/dashboard.js` calls `/api/dashboard/data` on page load to fetch
  the current user, category list, and a product feed, then renders it.

## Dashboard look

The dashboard is styled like a Shopee/Shein discovery feed (`public/css/dashboard.css`,
separate from the auth pages' stylesheet):
- Sticky orange top bar with a search field and cart/wishlist icons
- A promo banner
- A horizontal row of category icons
- A dense, image-first product grid with discount ribbons (`-20%`), star
  ratings, sold counts, and a "sold out" overlay for zero-stock items
- A bottom tab bar for that mobile-app feel

This pulls the new `original_price`, `image_url`, `rating`, and `sold_count`
columns on `products` (see `database.sql`) — `original_price` set higher than
`price` is what triggers the discount ribbon. If a product has no
`image_url`, a stable per-product placeholder photo is used instead so the
grid never looks empty while you're wiring up real product photos.

## Guest browsing + the cart gate

The dashboard is now the **public storefront** — `/` and `/dashboard.html`
load for anyone, logged in or not, and `/api/dashboard/data` (no auth
required) returns the full multi-seller feed either way.

Only these actions require an account, enforced server-side by
`requireAuth` in `routes/cartRoutes.js` / `routes/wishlistRoutes.js`:
- **Add to Cart** (`POST /api/cart/add`)
- **Save to Wishlist** (`POST /api/wishlist/add`)

Flow for a guest tapping "Add to Cart":
1. `public/js/dashboard.js` calls `/api/cart/add`.
2. Since there's no session, `requireAuth` returns `401 { ok: false }` instead
   of running the controller.
3. The client saves *what they were trying to do* to
   `sessionStorage` (`lf_pending_action`) and opens a **SweetAlert2** modal:
   "Sign in muna, ha!" with **Log in** / **Sign up** / **Maybe later**.
4. They land on `login.html` or `register.html`. On success,
   `public/js/auth.js` reads `lf_pending_action`, replays that exact request
   (`POST /api/cart/add` with the same `productId`), *then* redirects to the
   dashboard — so the item is already in their cart, no re-tapping needed.
5. "Maybe later" just closes the modal and clears the pending action; they
   keep browsing as a guest.

Cart/wishlist state currently lives in the **session** (`req.session.cart`,
`req.session.wishlist`) for simplicity. To persist carts across devices,
replace that with a `cart_items` table keyed by `user_id`, following the
same `models/` pattern as `productModel.js`.

## Extending this later

- Add more tables/models per category (fashion attributes, gadget specs, etc.)
  following the same `models/` pattern used for `productModel.js`.
- Add `controllers/productController.js` + `routes/productRoutes.js` once you
  build out product listing/search pages.
- Swap `express-session`'s default in-memory store for `express-mysql-session`
  if you want sessions to survive server restarts.
