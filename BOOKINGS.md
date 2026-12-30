# Wayfar hotel reservations

## What runs on the public site

**Nearby hotels** lists up to 60 GeoNames results near supported city centers. These directory entries can be out of date and have no supplier rate feed. Booking.com and Expedia search links include the requested place, dates and party. Providers handle live prices, inventory, checkout, cancellations and support for those reservations. External bookings never appear in Wayfar's ledger.

**Booking demo** uses fictional properties stored on the visitor's device. Choose a room, review the simulated total and confirm. Open **My bookings** to cancel eligible stays or switch to the demo partner and admin views. Partner edits affect this browser only. The 12% example commission has no effect on real money.

**AI trip planner** retains worldwide trip recommendations. In any itinerary, choose **Stays** to search the same destination and dates. Choose **Plan this trip** from hotel results to take the dates and traveler count into the planner. Its budget estimates are independent of the selected hotel.

## Set up direct inventory

Use a single Node 24.5+ server at the root of an HTTPS origin with a private, persistent SQLite volume. GitHub Pages cannot execute the server. The public build always uses demo mode for reservations. The Node build enters direct mode only when `WAYFAR_ORIGIN` is set. Use a separate database and keys for each environment.

1. Run `npm ci` and `npm run build`. Supply server environment variables or use the ignored `.env` file. In development, `npm run dev` is for demo mode only.
2. Set `WAYFAR_ORIGIN` to the exact website origin without a path. For local tests, use `http://localhost:3000` and Stripe test keys. Set `WAYFAR_DB` to an absolute path outside the repository, e.g. `/var/lib/wayfar/test.sqlite`. Create that private directory with write access for the server user. Set `WAYFAR_COMMISSION_BPS` to the agreed commission in basis points. A value of `1000` means 10% of the gross USD room total.
3. Set `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` from the same Stripe environment. Send `checkout.session.completed`, `checkout.session.expired`, `refund.created`, `refund.updated` and `refund.failed` to `/api/stays/webhook`. The Stripe CLI can forward test events to `http://localhost:3000/api/stays/webhook` using `stripe listen --forward-to localhost:3000/api/stays/webhook`. Use its signing secret for that session.
4. Provision staff accounts from a private terminal. Use a different password of at least 12 characters per account. Keep credentials out of Git, chat and command history.

```bash
read -rs -p 'Initial partner password ' WAYFAR_NEW_PASSWORD
export WAYFAR_NEW_PASSWORD
node --env-file-if-exists=.env server/provision.js partner hotel_one
unset WAYFAR_NEW_PASSWORD
```

Repeat with a new password and `admin operations` in place of `partner hotel_one`. Public sign-up creates travelers only. Run `npm start`. Each account uses a username, salted scrypt password hash and a one-day HTTP-only session. Sign out before switching roles.

5. Select the destination, open **Hotel partners**, sign in and add a property you have authority to sell. Enter the address, accurate coordinates, an HTTPS photo URL you can use, room names, capacity per room, all-in USD rates and inventory per night. Set unused room stock to zero. Select **Open for bookings** to publish. Each property has two configurable room types, a single rate per type, and a property-wide cancellation policy. Existing bookings keep the original price and terms.
6. In a different browser profile, sign up as a traveler and book with Stripe test data. Confirm that the server receives the signed event, a confirmed reservation appears for the traveler and partner, and the admin ledger updates. Verify cancellation, refund events, declined payments, expired checkout, stock recovery and mobile behavior before launch. `npm test` exercises the API with a simulated processor and signed test webhooks.

## Operational limits

The server quotes the whole stay in USD, checks occupancy per night and creates a pending hold in one SQLite transaction. Payment takes place on Stripe Checkout. The server confirms a reservation only after verifying the matching paid session, amount and currency. Holds stay in inventory until confirmed, failed or released after verified expiry. Monitor webhook failures and reconcile abandoned or interrupted checkouts against Stripe. A traveler can resume or release an open checkout from **My bookings**.

Flexible reservations qualify for a full refund until 00:00 UTC on check-in day. Other confirmed bookings are non-refundable in the app. Review failed or disputed refunds in Stripe. Reviews require a confirmed reservation past checkout. Admin figures cover confirmed direct bookings only. Commissions are calculated for reporting. Hotel payouts, tax remittance, affiliate reporting and owner profit splits are separate business processes.

Before taking money, secure hotel contracts, confirm rates, tax treatment and cancellation obligations, set up the payment account, and provide traveler support and privacy terms. Use TLS, abuse protection, database backups, access controls and a process for account recovery, guest data retention and support. This version has no email delivery, automated account recovery, hotel channel-manager synchronization or automated partner payouts. Only sell inventory allocated to Wayfar.

For referrals, set `VITE_BOOKING_AID` at build time only if Booking.com has issued a public numeric ID and approved this link format. Verify attribution in the affiliate dashboard. No affiliate credentials or commission agreement are bundled. Never put a secret in a `VITE_` variable.
