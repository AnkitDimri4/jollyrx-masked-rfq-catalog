# RFQ overlay: setup guide

Everything marked **GUESS** is something I couldn't confirm from Zoho's docs or without seeing your store. Each one has a quick way to check.

## Files

| File | What it is |
|---|---|
| `docs/rfq-form-schema.md` | Which fields the API uses; the forms themselves are defined in `docs/creator-schema.md` |
| `deluge/04_submit_rfq_custom_api.dg` | Deluge function behind the Custom API (validation, honeypot, rate limit, insert) |
| `commerce-js/rfq-overlay.css` / `rfq-overlay.js` | Readable source for the storefront code |
| `commerce-js/rfq-custom-section.liquid` | Same CSS + JS bundled into one Commerce custom section, ready to paste |

## How data flows

```
Commerce product page (shows NODE-BD-01, no price, no cart)
   └─ "Request a Quote" → overlay (name, email, qty, hidden honeypot)
        └─ POST multipart/form-data → Creator Custom API  submit_rfq  (public key)
             └─ Deluge: validate → find synced node in Plant_Vault → rate limit → insert RFQ_Requests (Plant lookup)
                  └─ returns {ok, reference} only; no vault data ever leaves Creator
```

## Step 1. Creator

1. Build `Plant_Vault` and `RFQ_Requests` from `docs/creator-schema.md` (the vault thread's schema). The Deluge function uses those link names as they are. Leave "Workflow 3" there commented out: the API already fills `Plant` and `Dosage_Form`.
2. Microservices → Functions: create namespace `rfq`, function `submit_rfq`, return type `map`, paste the Deluge file. Save to check it compiles.
3. Microservices → **Custom API** tab → **+ Create Custom API**:
   - Name `submit_rfq`, method **GET** (a multipart POST from the browser returned Zoho error 2930; GET works and avoids a CORS preflight)
   - Authentication **Public Key**, user scope **All**
   - Content type **multipart/form-data**, parameters **Key and Value**
   - Response **Standard**, function `submit_rfq` (Default namespace)
4. Open the API's detail view and copy the endpoint URL and public key.
5. Test from a terminal before touching Commerce:
   ```
   curl -X POST "https://www.zohoapis.in/creator/custom/<owner>/submit_rfq?publickey=<key>" \
     -F node_id=NODE-BD-01 -F buyer_name="Test Buyer" -F buyer_email=test@example.com \
     -F target_qty=50000 -F source_url=https://example.com -F website=
   ```
   Use a Node ID whose `Sync_Status` is `Synced`. A new row should appear in the `RFQ_Requests` report, linked to that plant.

**Data centre:** India. All endpoints use `zohoapis.in` / `zoho.in`, the same as the Commerce sync.
**GUESS:** how Creator passes form-data keys into function arguments. If the curl call returns an argument error, switch the content type to `application/json` with "Entire JSON", change the function to take one `string payload` argument, parse it with `payload.toMap()`, and in the JS send `JSON.stringify(data)` instead of `FormData`.

## Step 2. Commerce

1. In Zoho Commerce, open the theme editor on a **product page**.
2. Toolbar → **Insert Section** → **Add Custom Section**.
3. Paste all of `commerce-js/rfq-custom-section.liquid` into **Section Code**. Before saving, edit the `CONFIG` block near the top of the script: `endpoint`, `publicKey`.
4. **Refresh Preview**, then **Save Code**, then add the section to the product template and publish.

**GUESS:** the page names in the `{% schema %}` block (`product`, `collection`, …). If the section doesn't show up on product pages, check the list your theme offers and adjust `available_in.pages`.

Products: the vault sync already names products like `NODE-BD-01 | Tablet CDMO Node`, so nothing to do here. The script finds it with the pattern `NODE-XX-00`. Set prices to a placeholder such as 1, since CSS hiding still leaves the real value in the page source.

## Step 3. Check the price and cart selectors (GUESS)

Zoho themes vary, so the selectors in the CSS are educated guesses. Open a live product page, press F12, and run this in the console:

```js
[...document.querySelectorAll('*')].filter(e => /₹|\$|add to cart|buy now/i.test(e.childNodes[0]?.nodeValue || ''))
  .map(e => e.tagName.toLowerCase() + (e.className ? '.' + [...e.classList].join('.') : '') + [...e.attributes].filter(a => a.name.startsWith('data-zs')).map(a => `[${a.name}]`).join(''))
```

Anything it prints that's still visible, add to the first CSS block and to `hideSelectors` in the JS.

## Step 4. CORS check (GUESS)

Zoho's Custom API docs don't say whether the endpoint sends CORS headers. Submit one RFQ from the live store with the console open.

- Thank-you message appears: you're done, keep `mode: 'cors'`.
- Console shows a CORS error but the row **does** appear in Creator: set `mode: 'no-cors'`. The form still validates in the browser and Creator validates again, you just can't show server-side errors.
- Nothing works: set `mode: 'iframe'` and fill `publishedFormUrl` with the RFQ form's published URL. The button then opens the Creator form with the Node ID prefilled (no key at all in the browser).

## Why the public key is safe enough

- It's not a login. It can only call `submit_rfq`, which only creates an RFQ row.
- The function never returns plant name, address, licence or SMF, and gives the same reply for unknown and unpublished nodes, so it can't be used to probe the vault.
- Server-side validation, a honeypot field and a 5-per-email-per-hour limit keep spam down.
- No OAuth client ID, secret or refresh token is anywhere in the storefront. If the key leaks or gets abused, regenerate it in the Custom API detail view and update one line in the section code.
- Possible hardening if you have time: add Zoho's CAPTCHA, or check `source_url` starts with your store domain.

## What to show in the recording

1. Commerce product page: no price, no cart, "Request a Quote" button.
2. Submit an RFQ, show the thank-you with the reference number.
3. Creator `All_RFQs` report: the new row linked to the plant, with the real plant name visible only here.
4. Code tour: the Deluge function, the Custom API settings screen, and the `CONFIG` + submit part of the JS.
