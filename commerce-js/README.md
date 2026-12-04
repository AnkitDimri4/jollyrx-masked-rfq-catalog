# Storefront code (Zoho Commerce)

`rfq-custom-section.liquid` is the whole storefront layer in one Commerce custom section:

| Part | What it does |
|---|---|
| Catalog mode (CSS) | Hides price, quantity, Add to Cart, cart and wishlist on every page that loads the section |
| Branding (JS) | Adds the JollyRx brand bar, replaces the theme's demo home page with a pharma hero and "How it works", adds a footer |
| Listing (JS) | Swaps each card's Add to Cart for "View node & request quote" and names the tag filters (Dosage form, Certification, MOQ) |
| RFQ overlay (JS) | On product pages: reads the Node ID, opens an accessible modal (focus trap, Esc, inline errors) and sends the RFQ to the Creator Custom API |

Edit only the `CONFIG` block (`endpoint` owner name, `publicKey`) inside the theme editor. Do not commit a real key.

Setup and what was verified: [../docs/setup-rfq-overlay.md](../docs/setup-rfq-overlay.md).
