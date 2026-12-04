# AI usage write-up

Final version, written from the live build on 4 Dec 2026. The storefront is live at [demo-60099095982.zohoecommerce.in](https://demo-60099095982.zohoecommerce.in), the vault runs in Zoho Creator, and the code is in this repository. All plant data is fictional.

## How AI was used

AI did most of the hands-on build, under my direction. I set the scope and the rules, made the masking and security calls, approved every step that published or deleted anything, and checked the result in Zoho.

**Tools:** an AI coding assistant (Claude, by Anthropic). It wrote the Deluge, Liquid and JavaScript, drove the Zoho admin screens in a browser on my computer, and kept a step-by-step setup log I could follow. Zoho Creator and Zoho Commerce ran on free plans and trials in the India data centre (zoho.in). Code and docs are in GitHub.

### Where AI helped, and what I decided or checked

| Stage | What AI did | What I decided or checked |
|---|---|---|
| Design | Proposed a private Creator vault and a public Commerce catalog, linked only by a Node ID. Listed the four fields safe to publish: Node ID, dosage form, certification, MOQ. | Confirmed the field split against the brief. Chose the India data centre, free plans only, and fictional Indian plant data. |
| Creator vault | Built the Plant Vault and RFQ Requests forms and the All Plant Vaults, Masked Nodes and All RFQs reports, then added 9 fictional plants. The `.ds` import failed, so it built them in the app builder. | Reviewed the records and tidied the menu down to one RFQ report. |
| Node ID (Deluge) | Wrote the validation workflow: `NODE-<cluster>-<seq>`, where seq is the highest number used in that cluster plus one, with a duplicate check and a unique drug licence check. | Checked the IDs it produced, from NODE-BD-01 to NODE-UK-01. |
| Sync to Commerce (Deluge) | Wrote `pushNodeToCommerce`, run on every Plant Vault create or edit. It builds the product payload from an allow-list of the four masked fields, and calls Commerce through the stored Zoho connection `zoho_commerce`. | Confirmed all 9 nodes show Synced, and that no plant name, address, licence or Site Master File reaches Commerce. |
| Storefront | Wrote the Commerce custom sections for the LuxeBella theme. They hide price, quantity and cart, and add a pharma home page, JollyRx branding, node artwork cards, a "Request a quote" header button, named filters and an accessible RFQ overlay. | Approved publishing the store on 4 Dec, including the final redesign, and checked home, catalog and product pages live. |
| RFQ logging | Set up the Creator Custom API `submit_rfq` (GET, public key) and its Deluge function. It validates input, checks the node is published, applies a honeypot and a 5-per-email-per-hour limit, then inserts the RFQ by Node ID. | Sent a live RFQ from the store and saw the row in All RFQs with the Node ID and source page. |
| Filters | Set up Item Filters (Dosage Form, Certification, Minimum Order) on product tags. | Confirmed all 7 dosage forms, 5 certifications and 3 MOQ bands show on the storefront. |

### Where AI got it wrong, and how it was caught

- **Zoho API guesses.** A multipart POST to the Custom API returned Zoho error 2930, so the API was switched to GET.
- **CORS.** Creator sends no CORS headers to the store's domain, so the browser blocked the reply. The form now sends in `no-cors` mode. The row is still logged, but the buyer sees a plain thank-you instead of a reference number.
- **Hidden catalog.** Zoho's default collection rule `Price > 0` hid every node, because price is 0. Changed to "Title starts with NODE-".
- **Theme rules.** The theme editor rejected the section with "Invalid section schema" until `available_in.templates` was added.
- **A paste bug.** Patching the live code with JavaScript's `String.replace` turned `$$(` into `$(`, which broke the home page after the first publish. It was caught from a console error on the live site, fixed, and written into the setup guide.
- **Partial filters.** The storefront listed only some filter options because each filter had only some tag values ticked. Ticking all values and publishing again fixed it.
- **Two theme sections.** The catalog page uses its own copy of the section, so the first redesign publish left it on the old look. A live check caught it and both copies were updated.

### What stays with me

- Which fields are sensitive, and the rule that only the allow-listed fields leave Creator. Hiding price with CSS is only presentation; the real protection is that vault fields never leave Creator.
- Credentials: the public key and store IDs live only in Zoho, never in git, and no OAuth secret is in the storefront.
- Any step that publishes, deletes data or spends money. Everything here ran on free plans and trials.
- The final end-to-end test before submitting.

## 3-minute recording script

The video runs 3:00 in seven beats, with about 380 words of narration.

| Time | On screen | Say |
|---|---|---|
| 0:00–0:15 | Storefront home page | "This is JollyRx, a B2B catalog of Indian contract manufacturing plants. Buyers can compare plants by dosage form, certification and minimum order, but they never see which company or factory it is." |
| 0:15–0:40 | Creator: All Plant Vaults, then Masked Nodes | "Zoho Creator is the private vault. Each plant has its real name, factory address, drug licence and Site Master File. The data here is fictional. Each plant also gets a public Node ID, and the Masked Nodes report shows the only fields that ever go public." |
| 0:40–1:05 | `deluge/02_generate_node_id.dg` | "This Deluge workflow runs when a plant is added. It takes the two-letter cluster code, finds the highest number used in that cluster, and adds one, so the first Baddi plant is NODE-BD-01. It also blocks duplicate IDs and duplicate drug licences." |
| 1:05–1:35 | `deluge/03_push_to_commerce.dg`, then the node in Commerce admin | "On every save, this function pushes the node to Zoho Commerce. The payload is built from an allow-list: Node ID, dosage form, certification and MOQ. Name, address and licence never leave Creator. It authenticates through a stored Zoho connection, not a key in the code." |
| 1:35–2:05 | All Products: filter by Softgel, then WHO-GMP; open NODE-TS-01 | "Buyers filter by dosage form, certification and MOQ band. There is no price and no Add to Cart anywhere. A custom theme section hides them and adds a quote button. The product page shows only the masked specs." |
| 2:05–2:40 | Request a quote, send; Creator All RFQs | "The buyer enters a name, work email and target quantity. The form calls a Creator Custom API, which validates it, rate-limits it and logs it by Node ID. Here it is in All RFQs, with the page it came from. Our team can see the real plant behind the node. The buyer cannot." |
| 2:40–3:00 | Storefront home page | "So: a private vault, masked IDs from Deluge, only allow-listed fields synced, and quotes routed back by Node ID. AI drafted and built much of this. I set the rules, checked every field that leaves the vault, and tested the full flow live." |
