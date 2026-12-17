# Testing Shiny

A short reference for anyone writing Katalon, Selenium or Postman/Jest tests against Shiny.

## Run it locally

Two terminals, from the project folder:

```bash
npm --prefix fluffy-backend install
npm --prefix fluffy-backend run dev:demo   # API on http://localhost:3000/api/v1
```

```bash
npm install
npm run dev                                 # website on http://localhost:8080
```

`dev:demo` starts its own in-memory database filled with sample data (six products, about three months of orders; "Ribbed Crop Top" has no cost on purpose, to show the missing-cost warning). It never touches a real
database, and every restart begins from the same data, so test runs are repeatable.

Request limits (for example 20 sign-ins per 15 minutes) are **off** in the demo so automated runs
do not get `429 Too Many Requests`. To test the limits themselves, start it with `RATE_LIMIT=on`.

### Demo accounts (local demo only)

| Role | Sign in at | Login | Password |
|---|---|---|---|
| Owner (staff) | `/login` | `owner@shiny.local` | `ShinyOwner#2026` |
| Customer | `/login` | `sara@shiny.local` | `ShinyCustomer#2026` |

### Email codes

New accounts and guest orders are confirmed with a 6-digit code sent by email. Locally nothing is sent:
the API log prints each email instead, for example
`[email] (local, not sent) to mona@shiny.local: كود تفعيل حسابك في Shiny — code 505038`.
In the backend tests, `lastCode(email)` and `orderCode(email)` in `tests/helpers.js` return the code.

### Test hooks (local demo only)

`dev:demo` switches on two helpers for automated UI and API runs. Both are off unless set, and never
work in production:

- `TEST_HOOKS=on` adds `GET /api/v1/test-hooks/outbox?to=<email>`: the newest email "sent" to that
  address, with its 6-digit `code`, password `resetToken` and `unsubscribe` link parts. Selenium,
  Katalon, Jest and Postman read codes from it instead of the API log.
- `VTO_STUB=on` answers try-on requests locally instead of calling the external AI service.

Start the demo with `TEST_HOOKS=off` or `VTO_STUB=off` to turn them off.

To send real emails, set `BREVO_API_KEY` and `EMAIL_FROM` in `fluffy-backend/.env` (Brevo's free plan:
300 emails a day, no domain needed). `API_PUBLIC_URL` is the public address of the API, used for
product photos in emails and for share links.

## Pages

| Path | What it is | Account |
|---|---|---|
| `/` | Home: hero and new arrivals | — |
| `/shop` | Catalogue: `?category=`, `?filter=new\|sale\|best`, `?sort=`, `?q=` (filter by name; the site has no search box) | — |
| `/product/:id` | Product: size, colour, quantity, add to bag, wishlist, reviews, try-on | reviews need a customer |
| `/cart` | Bag and checkout (cash on delivery); cancel within 60 minutes | — |
| `/wishlist` | Saved pieces (stored in the browser) | — |
| `/login`, `/signup`, `/forgot-password`, `/reset-password/:token` | Authentication | — |
| `/verify-email?email=` | Enter the sign-up code (also where an unconfirmed sign-in is sent) | — |
| `/unsubscribe?u=&t=` | One-click stop of new-product emails (link in each such email) | — |
| `/account` | Account, **My orders** | customer or staff |
| `/owner` | Dashboard: analytics (sales, profit, forecasts), products with cost, orders, shipping | owner/admin |
| `/virtual-try-on` | Try-on studio (calls an external AI service: keep runs few) | — |

The header bell (signed-in accounts) shows notifications and refreshes every 30 seconds.

## API

Base URL: `http://localhost:3000/api/v1`. Send `Authorization: Bearer <token>`; the token comes from
`POST /users/login` (`token` in the response).
Responses look like `{ "status": "success", "data": { ... } }` or `{ "status": "error", "message": "..." }`.

| Method | Path | Who | Notes |
|---|---|---|---|
| POST | `/users/signup` | anyone | `201` without a token: emails a code; `marketingEmails` optional |
| POST | `/users/verify-email` | anyone | `email`, `code`: confirms the account and returns the session |
| POST | `/users/resend-code` | anyone | `email`; same answer whether or not the account exists |
| POST | `/users/login` | anyone | unconfirmed account: `403` with `code: EMAIL_NOT_VERIFIED` (a new code is sent) |
| PATCH | `/users/me/preferences` | signed in | `marketingEmails: true\|false` |
| POST | `/users/unsubscribe` | anyone | `u` (user id), `t` (40 hex characters, from the email link) |
| GET | `/users/me` | signed in | |
| POST | `/users/forgot-password` | anyone | same answer whether or not the email exists |
| PATCH | `/users/reset-password/:token` | anyone | token from the email (64 hex characters); body `password`, `passwordConfirm` |
| GET | `/products` | anyone | `?category=` |
| GET | `/products/:id` | anyone | |
| GET | `/products/:id/image` | anyone | the first photo as an image file (used by emails, link previews and ads) |
| GET | `/products/manage` | staff | like `/products` but includes `costPrice` (never sent to shoppers) |
| POST, PUT, DELETE | `/products`, `/products/:id` | staff | `costPrice: null` on PUT clears it; `notifySubscribers: true` on POST emails subscribers; `colorStock: { colour: count }` keeps stock per colour (then `stock` is their total; `null` goes back to one figure); `sizeChart: { rows: [{ size, bust, waist, hips, length }], note }` is the piece's own size guide (1 to 15 rows, measurements up to 20 characters; `null` removes it) |
| GET | `/products/:id/reviews` | anyone | reviews with `summary.count` and `summary.average` |
| POST | `/products/:id/reviews` | customer or staff | one per account per product |
| PATCH | `/reviews/:id` | author | |
| DELETE | `/reviews/:id` | author or staff | |
| POST | `/orders/email-code` | anyone | `email`, `name?`: emails the order code |
| POST | `/orders` | anyone | linked to the account when a token is sent; `addressDetails` (see limits); `emailCode` unless signed in with a confirmed account and ordering to its own email (`EMAIL_CODE_REQUIRED` otherwise) |
| GET | `/orders/mine` | customer or staff | |
| POST | `/orders/:id/cancel` | guest with `cancelToken`, or staff | |
| GET | `/orders` | staff | |
| PATCH | `/orders/:id/status` | staff | Arabic status values, see below |
| DELETE | `/orders/:id` | staff | |
| GET | `/notifications` | customer or staff | `?unread=true`, `?limit=1..50` |
| PATCH | `/notifications/read-all` | customer or staff | |
| PATCH | `/notifications/:id/read` | owner of the notification | others get 404 |
| DELETE | `/notifications/:id` | owner of the notification | others get 404 |
| GET, PUT | `/shipping-rates` | anyone / staff | |
| GET | `/analytics` | staff | `?range=7d|30d|90d|12m|all` (default `30d`); totals, previous period, series, top products, status, governorates |

Outside `/api/v1`:

| Method | Path | Notes |
|---|---|---|
| GET | `/share/product/:id` | share link for posts and ads: preview tags (photo, name, price), then opens the product page |
| GET | `/api/v1/feeds/meta.csv` | product catalogue for Facebook/Instagram ads (Meta Commerce Manager); products without a photo are left out |

Order statuses: `قيد الانتظار` (pending), `جاري التجهيز` (processing), `تم الشحن` (shipped),
`تم التوصيل` (delivered), `ملغي` (cancelled). In English the website, emails and API all call
processing "Being prepared". Deleting a pending or processing order puts its pieces back in stock;
deleting a shipped or delivered order does not.

Common errors: `400` invalid input or id, `401` not signed in or session expired, `403` signed in but not
allowed, `404` not found, `409` conflict (already reviewed, out of stock, already cancelled), `429` too many requests.
Errors about email codes also carry a `code`: `CODE_INVALID`, `CODE_EXPIRED`, `CODE_COOLDOWN` (429),
`EMAIL_NOT_VERIFIED`, `EMAIL_CODE_REQUIRED`, `EMAIL_UNAVAILABLE`.

## Validation limits (for EP and BVA)

| Field | Valid | Notes |
|---|---|---|
| Password (signup, reset) | 8 to 128 characters | |
| Name (signup) | 1 to 80 characters | |
| Email | valid address, up to 254 characters | stored in lower case |
| Phone | 5 to 30 characters: digits, spaces, `+ ( ) -` | optional at signup, required at checkout |
| Checkout name | 1 to 100 characters | |
| Checkout address | area 1 to 100, street 1 to 150, building 1 to 30; optional floor and apartment up to 20, landmark up to 150, notes up to 300 | |
| Email code | exactly 6 digits | valid 10 minutes, 5 wrong tries, a new code at most every 60 seconds (10 code requests an hour from one device; off in the demo) |
| Order lines | 1 to 50 lines, quantity 1 to 50 each | quantity is also limited by stock |
| Review rating | whole number 1 to 5 | 4.5 is rejected |
| Review text | 10 to 600 characters (after trimming) | |
| Notifications `limit` | 1 to 50 | default 20 |
| Product name / description | 1 to 120 / up to 2000 characters | |
| Product price, stock | 0 to 10,000,000 / whole number 0 to 1,000,000 | |
| Product photos | up to 8, PNG/JPEG/WebP/GIF, about 5 MB each | with `CLOUDINARY_URL` set they are uploaded and only their URL is stored |
| Stock per colour | whole number 0 to 1,000,000 per colour, up to 20 colours | an order fails with 409 when its colour has too few |
| Product cost | 0 to 10,000,000, optional | profit = sales − cost; shipping fees and cancelled orders are excluded |
| Analytics `range` | `7d`, `30d`, `90d`, `12m`, `all` | anything else is 400 |
| Free shipping | subtotal of 1,000 EGP or more | below that the governorate's fee applies |
| Cancel an order (customer) | within 60 minutes, while still pending | |
| Password reset link | valid for 10 minutes, once | |

## Stable locators (`data-testid`)

Prefer these over CSS classes or text, which can change with the design. Form fields also have fixed `id`s.

- **Header:** `header-menu-toggle` (phones), `nav-new-in`, `nav-dresses`, `nav-tops`, `nav-sale`, `header-account`, `header-cart`, `cart-count`, `notification-bell`, `notification-count`,
  `notification-panel`, `notification-item`, `notifications-read-all`
- **Messages:** `toast`, `toast-title`, `toast-description`, `form-error`
- **Sign in / sign up / password:** fields `login-email`, `login-password`, `su-name`, `su-email`, `su-phone`,
  `su-password`, `fp-email`, `rp-password`, `rp-confirm` (ids); buttons `login-submit`, `signup-submit`,
  `forgot-submit`, `reset-submit`, `login-password-toggle`, `signup-marketing`; links `login-signup-link`, `login-forgot-link`
- **Email code:** `verify-email-address`, `verify-code`, `verify-submit`, `verify-resend`, `unsubscribe-result`
- **Shop:** `shop-category-all`, `shop-category-<name>`, `shop-filter-new`, `shop-filter-sale`, `shop-filter-best`,
  `shop-sort`, `shop-clear-search`, `product-card` (with `data-product-id`), `product-card-link`, `product-card-name`,
  `product-card-price`, `product-card-wishlist`
- **Product:** `pd-thumb-<n>`, `pd-size-<S|M|…>`, `pd-color-<name>`, `pd-qty`, `pd-qty-increase`, `pd-qty-decrease`,
  `pd-add-to-bag`, `pd-wishlist`, `pd-try-on`, `pd-share`, `pd-size-guide` (only when the piece has a size guide), `size-guide-table`, `pd-color-stock`, `pd-color-count-<colour>`, `rating-badge`
- **Reviews:** `reviews`, `review-summary`, `review-form`, `review-rating-<1-5>`, `review-text`, `review-submit`,
  `review-item`, `review-edit`, `review-delete`, `review-sign-in`
- **Bag and checkout:** `cart-line` (with `data-product-id`), `cart-line-qty`, `cart-line-increase`, `cart-line-decrease`,
  `cart-line-remove`, `cart-subtotal`, `cart-shipping`, `cart-total`, `cart-checkout`; fields `co-name`, `co-email`,
  `co-phone`, `co-gov`, `co-area`, `co-street`, `co-building`, `co-floor`, `co-apartment`, `co-landmark`, `co-notes` (ids);
  `checkout-submit`, `checkout-code-step`, `checkout-code`, `checkout-confirm`, `checkout-resend`, `checkout-code-error`,
  `order-confirmation-id`, `order-cancel`
- **Account:** `my-orders`, `my-order`, `my-order-status`, `account-marketing`
- **Owner dashboard:** `owner-tab-analytics|products|orders|shipping`, `owner-add-product`, `owner-product-cost`,
  `owner-product-row` (with `data-product-id`), `owner-product-share`, `owner-product-edit`, `owner-product-delete`, `owner-order`
  (with `data-order-id`), `owner-order-status`, `owner-order-delete`, `shipping-rate-<0-26>`, `shipping-save`
- **Analytics:** `analytics-range-<7d|30d|90d|12m|all>`, `analytics-body`, `analytics-profit`, `analytics-profit-value`,
  `analytics-margin`, `analytics-revenue`, `analytics-orders`, `analytics-average`, `analytics-items`, `analytics-delta`,
  `analytics-missing-cost`, `analytics-trend-chart`, `analytics-orders-chart`, `analytics-top-products`, `analytics-status`,
  `analytics-governorates`
- **Product form:** fields `pf-name`, `pf-category`, `pf-stock`, `pf-price`, `pf-compare`, `pf-cost`, `pf-description` (ids);
  `pf-margin`, `pf-size-<size>`, `pf-color`, `pf-color-add`, `pf-color-stock-toggle`, `pf-color-stock-<n>`, `pf-size-guide-toggle`, `pf-size-guide-row`,
  `pf-size-guide-<size>-<bust|waist|hips|length>`, `pf-size-guide-note`, `pf-images`, `pf-new`, `pf-best`, `pf-notify`, `pf-submit`, `pf-cancel`

Phones (below 768 px wide) get their own layout: a menu button opens the navigation, and the account
link moves into that menu. Run Katalon or Selenium at a desktop size unless the test is about phones.

Catalogue answers (`/products`, `/products/:id`) are cached in the API for up to a minute, and every
product change clears that cache.

Animations: wait for elements to be visible or clickable (explicit waits), not fixed sleeps. People who set
"reduce motion" in their system get no animations.
