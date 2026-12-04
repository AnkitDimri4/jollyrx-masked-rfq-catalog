# Security and data handling

This project is built around one promise: **a buyer can never identify the manufacturing plant before JollyRx chooses to reveal it.** This file explains how the code keeps that promise and what must never be committed.

## Never commit

* Real plant names, factory addresses, drug licence numbers or Site Master Files
* Exports or backups of the Creator app or its reports
* Zoho OAuth client IDs/secrets, access or refresh tokens
* The Creator Custom API public key, store organisation ID or custom-field IDs from a live account
* `.env` files, `*.pem` / `*.key` files, or screenshots that show any of the above

All CONFIG blocks in this repo hold placeholders such as `REPLACE_WITH_STORE_ORG_ID` and `PASTE_PUBLIC_KEY_HERE`. Fill them in inside Zoho, not in git. Sample data in `samples/` is fictional.

## Controls in the code

| Risk | Control | Where |
|---|---|---|
| Plant identity leaks to storefront | Product payload built from an explicit allow-list of 4 fields | `deluge/03_push_to_commerce.dg` |
| Node ID reveals the plant | Node ID = cluster code + running number only | `deluge/02_generate_node_id.dg` |
| Duplicate Node IDs | `max(Node_Seq)` + bounded uniqueness retry | `deluge/02_generate_node_id.dg` |
| Token in source | Calls use a named Creator Connection (`zoho_commerce`) | `deluge/03_push_to_commerce.dg` |
| Public endpoint used to read vault | Custom API only inserts RFQs; reply is ok / error code / reference | `deluge/04_submit_rfq_custom_api.dg` |
| Probing which Node IDs exist | Same generic error for unknown and unpublished nodes | `deluge/04_submit_rfq_custom_api.dg` |
| Spam / bots | Server validation, honeypot field, 5 RFQs per email per hour | `deluge/04_submit_rfq_custom_api.dg` |
| XSS via form input | DOM built with `textContent`; inputs length-limited | `commerce-js/rfq-custom-section.liquid` |
| Price visible in page source | No real price synced (placeholder only), then hidden by CSS/JS | sync + `commerce-js/` |

## About the public key in the browser

The Creator Custom API uses a **public key**, which is visible in the storefront's page source. That is acceptable here only because the API it unlocks can do one thing: create an RFQ row after validation. It cannot read, update or delete records. If the key is abused, regenerate it in Creator (Custom API → detail view) and update one line in the theme section.

Optional hardening: add a CAPTCHA, and reject `source_url` values that are not on the store's domain.

## Access in Zoho

* `Plant_Vault` and `RFQ_Requests` are visible to the admin / internal sales role only. No portal users, no published forms.
* The OAuth connection is authorised with the store owner account and scoped to Commerce items (create, update, read).

## Reporting

Found a leak or a committed secret? Rotate the affected key in Zoho first, then remove it from git history.
