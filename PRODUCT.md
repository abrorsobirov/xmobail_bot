# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primary:** citizens of Uzbekistan, Tajikistan and other Central Asian countries who work in Russia. They want a phone and often take it on installments.
- **Secondary:** customers who pay cash, and Russian citizens.
- **Staff:** the owner (admin) and cashiers, who approve applications, record payments and sell in the shop.

## Product Purpose

xmobail is a phone and accessories shop in Russia. A Telegram mini app shows the goods, takes orders and installment applications, and reminds customers about payments. A landing page at the same address brings people from the browser into the bot. It works when a customer picks a phone, applies and knows what they will pay before coming to the shop.

## Positioning

The customer gets the phone without going to a bank: half is paid up front, the rest over 3 months. An application is possible without a work patent, and everything is available in Uzbek.

## Operating Context

- Customers apply on their own phone, inside Telegram. Documents and the face are photographed live with the camera; location is required.
- Staff review each application by hand in Telegram and contact the customer within 1 working day.
- The first 50% is paid in cash, by card or by SBP; later months in the shop or by SBP with a receipt that staff confirm.
- Telegram and foreign hosts can be slow or blocked on some Russian networks.

## Capabilities and Constraints

- Every product has two prices, cash and installment, in rubles. Both are shown before ordering.
- Three shop sections: new phones, used phones (b/u), accessories.
- Citizenships accepted for installments: Uzbekistan, Tajikistan, Kyrgyzstan, Kazakhstan, Turkmenistan, Russia.
- An application is never approved automatically; do not promise approval.
- Identity photos and passport details are not stored in the database; they go to staff in Telegram.
- The landing page lists models, not stock. Prices appear only for models that are in the shop now.
- Undecided: shop address, phone, opening hours, whether repair is offered.

## Brand Commitments

Confirmed by the owner; do not change:

- The name xmobail and its X mark. In the landing header the mark is the first letter, followed by "mobail".
- The shop in the bot is black and silver, with no light theme.
- The landing page follows the style of Apple's product pages; its Samsung section is close to Samsung's own site. No Apple or Samsung logos, and nothing that passes for an official site.
- Two languages: Uzbek (Latin) and Russian.

## Evidence on Hand

- Logo: `public/logo.webp`, `app/icon.png`.
- Phone data and drawings: `lib/models.ts`, `lib/phone3d.ts`, `public/site/m`.
- There are no customer reviews, ratings, sales figures or press. Do not invent them.

## Product Principles

1. The customer knows the full cost, the documents and the next step before applying.
2. Simple words first: many customers read Russian or Uzbek quickly on a small phone.
3. A person decides on each application, and the interface says so.
4. Show real shop facts, or an honest gap, never a made-up claim.
