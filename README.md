# Curvy's Cupcakes & Confections

A sample website for a home bakery in Brookfield, Connecticut, with a 3D cake builder, a website editor and an order tracker. Built with plain JavaScript and three.js.

| Address | What it is |
| --- | --- |
| `/` | The website. Customers build a cupcake or cake and send a request. |
| `/orders` | The owner's order tracker. Also linked as **Owner** in the footer. |
| `/editor` | The owner's website editor: text, photos, prices and flavors. |
| `/order?code=K7QF2M` | One customer's order page. |

## This is a demo

- Published changes and orders are saved in the visitor's own browser. Nobody else sees them.
- There is no login, and no emails are sent.
- The four orders are made up. **Start over** in the editor brings them back and clears everything else.
- Text in `[square brackets]` still needs the owner's real details.
- Search engines are told not to list it.

## Run it

Needs Node 20 or later.

```
npm install
npm run dev
```

Then open http://localhost:4173. `npm run preview` also makes one-file versions in `preview/` that open without a server.

## Put it on Vercel

Import the repository and deploy. `vercel.json` has the build settings, and no environment variables are needed.

## Where things are

| File | What it does |
| --- | --- |
| `src/content.json` | The starting text, prices, flavors and photos |
| `src/site.html`, `site.css`, `site.js` | The website |
| `src/motion.js`, `motion.css` | How everything moves, shared by both sides |
| `src/kitchen.js` | The 3D cake builder |
| `src/bridge.js`, `order-page.css` | Shows edited content, sends orders, and draws the customer's order page |
| `src/editor.js`, `editor.css` | The order tracker and the website editor |
| `assets/` | Photos and fonts |

Font licenses are in `licenses/`.
