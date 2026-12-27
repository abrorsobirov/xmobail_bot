# xmobail

Telegram mini app for a phone and accessories shop in Russia (prices in rubles). The owner, Abror, writes Uzbek and does not program: explain anything they must do step by step, in simple Uzbek.

- Vercel project name: **xmobail**, production address: https://xmobail.vercel.app
- Bot: @x_mobail_bot
- Stack: Next.js (App Router), Postgres (Neon, through the Vercel Marketplace), Telegram Bot API. No other services.

## Deploy

1. `npm run typecheck`, then `npm run local` and check the change in a browser.
2. Commit and push.
3. Deploy to production from the repository root:

   ```
   npx vercel deploy --prod --yes --token "$VERCEL_TOKEN"
   ```

   In a fresh clone run `npx vercel link --yes --project xmobail --token "$VERCEL_TOKEN"` first, otherwise a new project is created.
4. Open the production address and check that the shop loads.

There is no automatic deploy from GitHub. Never commit tokens or write them in this file.

## Settings kept in Vercel (Production)

| Name | What it is |
| --- | --- |
| `BOT_TOKEN` | Bot token from @BotFather |
| `OWNER_CODE` | One-time code: the first person to open `t.me/x_mobail_bot?start=<code>` becomes the owner (stored in the `owners` table) |
| `ADMIN_IDS` | Optional extra owners' numeric Telegram ids, comma-separated |
| `WEBHOOK_SECRET` | Random string; Telegram sends it with every update |
| `CRON_SECRET` | Random string; Vercel sends it with the daily jobs (report, reminders) |
| `DATABASE_URL` | Set by the Neon integration |

A changed value takes effect only after a new deploy. After changing `BOT_TOKEN`, deploy, then set the webhook again:
`setWebhook` with `url=https://<production address>/api/telegram`, `secret_token=$WEBHOOK_SECRET`, `allowed_updates=["message","callback_query"]`.

## Run without any keys

`npm run local` starts an in-memory Postgres, a stand-in for the Telegram API (messages are printed) and `next dev` on port 3000, signed in as the owner. The landing page is at `/`, the shop at `/?app`. Data disappears when it stops.

## Rules that are easy to break

- One look only for the shop: black and silver, chosen by Abror; there is no light theme.
- The production address serves two things. An ordinary browser gets the landing page (`components/site`, Uzbek at `/`, Russian at `/ru`); Telegram gets the shop at `/`, `/?panel=1` and `/?pay=<id>`. `lib/gate.ts` tells them apart before the page is drawn. Telegram's script is loaded only for the shop, because it would hang the landing page where Telegram is blocked.
- The landing page follows Apple's product pages in colours and backgrounds, and its Samsung section is laid out like Samsung's site (Abror's choice). Use no Apple or Samsung logos, photos or 3D files: phones are drawn by `lib/phone3d.ts` from the measurements in `lib/models.ts`, with plain backs, and must look like real ones (Abror). The large pictures in `public/site/shots` are rendered from the same phones (`scripts/shots/README.md`, which also says where the screen pictures come from). After changing either file run `node scripts/thumbs.mjs` (small pictures in `public/site/m`).
- The landing page lists 50 models (`SHOWN` in `lib/models.ts`; Abror: enough for now), not stock. A model shows a price only when a product of that name is in stock (`isModel`). Texts are in `lib/site-text.ts`; address and phone come from `Sozlamalar`, opening hours from `SHOP` in that file, and an empty one shows as a yellow placeholder.
- The logo is the shop's sign in a circle: `public/logo.webp` (header), `app/icon.png`. The same picture is the bot's profile photo, set with the Bot API method `setMyProfilePhoto`.
- The shop has three sections (`SECTIONS`): new phones, used phones (b/u), accessories. Phones carry a `condition` and a `brand`; search covers all sections.
- Identity photos (face, passport, registration, migration card, patent), citizenship, location and typed passport details are never stored: `app/api/orders/route.ts` sends them to staff in Telegram and forgets them.
- Documents and the face are live camera only. The Amina screenshot is the only picture taken from the gallery.
- An installment application needs the customer's location (`LOCATION_REQUIRED` in `lib/shared.ts`); a refusal is reported to the admin and nothing is sent.
- Russian citizens are not asked for the migration card or Amina (`docsFor`); passport, face and registration stay.
- Citizenship is Uzbekistan, Tajikistan, Kyrgyzstan, Kazakhstan, Turkmenistan or Russia (`CITIZENSHIPS`); Abror wants no others and no free text.
- The work patent (front and back, live camera) is asked only of citizens who work in Russia on a patent: Uzbekistan and Tajikistan (`needsPatent`). `Patentim yo'q` lets the application through and staff see it in the bot message.
- An application carries up to 8 photos and Vercel accepts 4.5 MB per request, so `toJpeg` keeps each under about 520 KB.
- Installments: 50% up front, the rest in 3 monthly payments (`plan` in `lib/shared.ts`). The debt is written when staff record the 50%, not on approval.
- The customer (or staff, for a shop sale) picks the day of the month for paying (`details.pay_day`, 1 to 31). Payments fall on that day in the months after the first payment, or on the last day of a shorter month (`dueDates` in `lib/shared.ts`).
- `Rozilik` and other staff actions go through `lib/flow.ts` from both the bot and the panel; each checks the current status, so a repeated tap does nothing.
- `Chiqish` in the panel signs out (`logout` in `lib/staff.ts`), so one person can switch between the admin and cashier passwords.
- Stock and reports are for the admin only; cashiers see orders and debts, add and edit shop products (only the admin deletes them), and sell a phone by the last 4 digits of its IMEI (`Sotish`, `app/api/admin/sell`).
- A phone has a colour from a fixed list (`COLORS` in `lib/shared.ts`), required when it is added. Staff also pick the country it was made in (`ORIGINS`; `originsOf` puts the brand's own countries first; `Bilmayman` saves it empty and customers see nothing). Each colour and country is its own shop product; the product page links the others of the same phone, and order lines keep both (`itemName`).
- The description field is offered only for used phones (Abror's choice); an old description of another product can still be edited.
- Phones are added only by IMEI (`components/AddPhone.tsx`, in `Ombor` and under `Mahsulot qo'shish`; cashiers may add but not see the stock list); accessories have their own form. A phone needs a cash and an installment price and goes on sale by itself (`lib/stock.ts`): it joins the shop product of the same name, colour and country or creates one, and the product goes off sale when its last phone leaves the stock. `Sotish` prefills these prices.
- Shop installments have their own number of months and first payment. They are saved as an order with `tg_id = 0` and `details.source = "shop"`, so nobody is messaged but staff.
- Monthly reminders: `/api/cron/remind` runs daily at 12:00 Moscow (`lib/remind.ts`). From 5 days before the due date the customer gets one message a day until the month is paid; after the due date every other day, because Russian law (230-FZ, art. 7) allows four messages a week about an overdue debt. The language is the one picked in the app (`langs`).
- A shop customer is tied to the bot by the link or QR code shown after the sale and under `Qarzlar` (`linkFor` in `lib/flow.ts`, signed with `WEBHOOK_SECRET`, works once). Staff get a list of customers the bot cannot write to.
- SBP is a plain transfer to the number the admin types in `Sozlamalar`; without a number customers see no SBP button. The customer attaches a receipt, and the month counts as paid only when staff press `Pul keldi`. The 50% up front works the same way once an application is approved: the approval message has an SBP button, and until staff confirm, the claim sits on the order (`down_claimed_at`; payment number 0 in `/api/pay` and the bot buttons). Reminders pause while a payment waits for that answer. The receipt is not stored, only its Telegram file id.
- Tables are created on first use in `lib/db.ts` with `create table if not exists`; a changed column needs its own `alter table`.
- IMEI model names come from `data/tac.tsv.gz` (rebuild with `scripts/build-tac.py`); names the owner types are remembered in `tac_names` and win.
- `GET /api/cron/status` with `Authorization: Bearer $CRON_SECRET` returns counts (owners, passwords, staff, orders) for finding out what the owner has done.
- Bot commands: `/start`, `/admin` (panel), `/hisobot` (today's report, admin), `/parol` (owner resets both panel passwords).
