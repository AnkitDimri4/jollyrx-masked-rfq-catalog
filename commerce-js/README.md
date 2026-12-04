# Storefront code (Zoho Commerce)

| File | Purpose |
|---|---|
| `rfq-overlay.css` | Hides price, quantity, Add to Cart, Buy Now and cart; styles the Request-a-Quote button and modal |
| `rfq-overlay.js` | Finds the Node ID on the page, opens an accessible modal (focus trap, Esc, inline errors), posts to the Creator Custom API |
| `rfq-custom-section.liquid` | Both files bundled into one Commerce custom section, ready to paste |

Edit only the `CONFIG` block (`endpoint`, `publicKey`) inside the theme editor. Do not commit a real key.

Setup, selector check and CORS check: [../docs/setup-rfq-overlay.md](../docs/setup-rfq-overlay.md).

