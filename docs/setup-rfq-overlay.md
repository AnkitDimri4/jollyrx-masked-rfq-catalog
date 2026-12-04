# RFQ overlay and storefront: setup guide

Everything here was set up and tested on a Zoho Commerce trial (India data centre, LuxeBella theme 3.0.5) on 4 Dec 2026.

## Files

| File | What it is |
|---|---|
| `deluge/04_submit_rfq_custom_api.dg` | Deluge function behind the Custom API (validation, honeypot, rate limit, insert) |
| `commerce-js/rfq-custom-section.liquid` | The storefront kit: one Commerce custom section with all CSS and JS |
| `docs/rfq-form-schema.md` | Fields the API reads and writes |

## How data flows

```
Commerce product page (NODE-BD-01, no price, no cart)
   └─ "Request a quote" → overlay (name, work email, qty, hidden honeypot)
        └─ GET ?node_id=…&buyer_name=…&publickey=…   (fetch mode: no-cors)
             └─ Creator Custom API submit_rfq → Deluge: validate → synced node? → rate limit → insert RFQ_Requests
                  └─ reply is opaque to the browser; nothing from the vault is ever returned
```

## Step 1. Creator Custom API

1. Workflow → Functions → Default namespace: create `submit_rfq` (return type `map`) from the Deluge file.
2. Microservices → **Custom API** → **+ Create Custom API**:
   - Name `submit_rfq`, method **GET**. A multipart POST from the browser returned Zoho error 2930.
   - Authentication **Public Key**, user scope **All**, response **Standard**, function `submit_rfq`.
3. Copy the endpoint and public key from the API's detail view:
   `https://www.zohoapis.in/creator/custom/<owner>/submit_rfq?publickey=<key>`
4. Test: open the endpoint with `&node_id=NODE-BD-01&buyer_name=Test&buyer_email=test@example.com&target_qty=50000` appended. It returns `{"code":3000,"result":{"ok":true,"reference":"RFQ-…"}}` and a row appears in **All RFQs**.

## Step 2. Commerce catalog settings

- **Item Filters** (Online Store → Item Filters): three filters of type **Tags** (Dosage Form, Certification, Minimum Order). They are assigned to the **All Products** collection automatically.
  - Each filter only shows the tag values ticked in its **Tags** field, so tick every value: 7 dosage forms, 5 certifications (WHO-GMP, Schedule M (Revised), EU-GMP, USFDA, PIC/S) and 3 MOQ bands (10K–50K, 50K–1L, 1L+).
  - The storefront keeps showing the old filter options until the theme is published again, so publish after any filter change.
- **All Products collection** (Items → Collections): the default rule was `Price > 0`, which hid every node (price is 0). Change it to `Title starts with NODE-`. This also keeps the theme's sample products out of the catalog.
- No setting hides prices in this theme, so catalog mode is done by the section below.

## Step 3. Theme sections

Theme editor → Insert Section (arrow) → **Add Custom Section**. Paste the liquid file and set `CONFIG.endpoint` (owner name) and `CONFIG.publicKey` before saving.

Paste the file as it is. If you patch the code with a script, don't use JavaScript's `String.replace` with the code as the replacement: `$$` in a replacement string becomes `$`, which turns the `$$()` helper calls into `$()` and breaks the home page and overlay. This happened once on 4 Dec.

The `{% schema %}` block must have `available_in.templates` with at least one page, otherwise the editor rejects it with "Invalid section schema". Custom sections are not offered in the Footer group, so add the section to each template that needs it:

| Template | Why |
|---|---|
| Home | Replaces the demo beauty sections with the pharma hero and "How it works" |
| Product | Hides price/qty/cart, adds "Request a quote" and the overlay |
| Collection | Hides price/cart on cards, adds "View node & request quote", names the filters |

The collection page needed a second copy of the section (schema `templates: ["collection", "search", "category"]`), because the first one wasn't offered there.

Selectors used for this theme (checked on a live product and collection page): `[data-zc-theme-pdp-price-row]`, `[data-zs-pricing-container]`, `zcs-add-to-cart`, `[data-zc-add-to-cart]`, `[data-zc-product-detail-counter]`, `a[data-zc-cart-link]`, `#announcementCarousel`.

## Why `no-cors`

The Custom API answers browser calls from `commerce.zoho.in` with CORS headers, but not calls from the store domain (`*.zohoecommerce.in`). A normal fetch failed with "No 'Access-Control-Allow-Origin' header". A simple GET in `no-cors` mode still reaches Creator, and the RFQ row is logged (verified from the live store domain). The trade-off: the browser can't read the reply, so the buyer sees a generic thank-you instead of the reference number, and server-side errors (rate limit, unknown node) aren't shown. The form validates name, email and quantity before sending, and Creator validates again.

If Zoho later sends CORS headers for the store domain, set `CONFIG.readReply = true` to show the reference and server errors.

## Why the public key is safe enough

- It's not a login. It can only call `submit_rfq`, which only creates an RFQ row.
- The function never returns plant name, address, licence or SMF, and gives the same reply for unknown and unpublished nodes, so it can't be used to probe the vault.
- Server-side validation, a honeypot field and a 5-per-email-per-hour limit keep spam down.
- No OAuth client ID, secret or refresh token is in the storefront. If the key is abused, regenerate it in the Custom API detail view and update one line in the section code.
- Possible hardening: add a CAPTCHA, or check that `source_url` starts with the store domain.

## What to show in the recording

1. Home page: pharma hero, "How it works".
2. All Products: filter by dosage form, cards with no price and a "View node & request quote" button.
3. Product page: masked specs (Node ID, dosage form, certification, MOQ), no price or cart, "Request a quote".
4. Submit an RFQ and show the thank-you.
5. Creator **All RFQs** report: the new row with Node ID and source page; the real plant is visible only inside Creator.
6. Code tour: the Deluge sync allow-list, the Custom API function, and the `CONFIG` + submit part of the section.
