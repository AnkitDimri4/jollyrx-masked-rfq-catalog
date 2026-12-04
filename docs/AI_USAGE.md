# AI usage write-up

**Summary.** JollyRx is a B2B catalog of Indian contract manufacturing plants. Buyers compare plants by dosage form, certification and minimum order, and ask for a quote, but they never learn which plant it is. Real plant details stay in a private Zoho Creator vault. Each plant gets a public Node ID, and only four fields reach the Zoho Commerce store. Quotes come back to Creator by Node ID. AI did most of the hands-on build; I set the rules, approved every publish and tested the result live. The store is at [demo-60099095982.zohoecommerce.in](https://demo-60099095982.zohoecommerce.in). All plant data is fictional.

## At a glance

```mermaid
flowchart LR
  subgraph Creator["Zoho Creator: private vault"]
    PV["Plant_Vault form<br/>Private: plant name, address,<br/>drug licence, SMF, Molecule<br/>Public key: Node ID from Deluge"]
    PUSH["pushNodeToCommerce (Deluge)<br/>Allow-list: 4 masked fields only<br/>Auth: stored Zoho connection"]
    API["submit_rfq Custom API (Deluge)<br/>Checks fields, honeypot,<br/>5 per email per hour<br/>Returns only ok or an error"]
    RFQ["RFQ_Requests form<br/>Name, work email, quantity,<br/>Node ID, source page"]
    PV --> PUSH
    API --> RFQ
  end
  subgraph Commerce["Zoho Commerce: public store"]
    PROD["Product per Node ID<br/>NODE-BD-01 to NODE-UK-01<br/>Dosage form, certification, MOQ"]
    FIL["Item Filters<br/>Dosage Form, Certification,<br/>Minimum Order"]
    THEME["Theme custom section<br/>Hides price, quantity and cart<br/>Request a quote overlay"]
    BUYER["Buyer (public)<br/>Never sees the plant behind a node"]
    PROD --> FIL
    BUYER --> THEME
  end
  PUSH -- "4 masked fields" --> PROD
  THEME -- "GET (no-cors)" --> API
```

*Architecture: the vault and the store share one key, the Node ID. Everything that identifies a plant stays in Creator.*

## Data flow 1: adding a plant

```mermaid
flowchart TD
  A["1. Team adds a plant<br/>Plant_Vault form"] --> B["2. Deluge makes the Node ID<br/>Cluster code + next number: NODE-BD-01"]
  B --> C{"Duplicate ID or licence?"}
  C -- yes --> X["Save is blocked<br/>Error shown, nothing is synced"]
  C -- no --> D["3. Record saved in the vault<br/>Identity and Molecule stay private"]
  D --> E["4. pushNodeToCommerce runs<br/>Sends Node ID, form, certification, MOQ"]
  E --> F["5. Product is live in Commerce<br/>Sync status set to Synced"]
```

*Adding a plant: a duplicate Node ID or drug licence stops the save, so nothing half-valid reaches the store.*

## Data flow 2: a buyer asks for a quote

```mermaid
sequenceDiagram
  participant B as Buyer (public)
  participant S as Store overlay (Commerce theme)
  participant A as submit_rfq API (Creator)
  participant T as All RFQs (JollyRx team)
  B->>S: 1. Clicks Request a quote
  B->>S: 2. Name, work email, quantity
  S->>A: 3. GET in no-cors mode, with Node ID
  Note over A: 4. Checks fields, honeypot, rate limit
  A->>T: 5. Row saved by Node ID
  S-->>B: 6. Plain thank-you
  Note over T: 7. Team sees the real plant behind the node
```

*Sending a quote: Creator sends no CORS headers, so the form sends in no-cors mode. The row is still logged, and the buyer sees a plain thank-you.*

## Build steps

Seven steps, from an empty Creator account to a live store. Each step says what it does, how it was done, and what you see.

### Step 1: Build the private vault

**What it does:** stores each plant's real details where buyers can't reach them.

**How:** a Zoho Creator app with two forms. Plant_Vault holds the private fields (plant name, factory address, drug licence, Site Master File, Molecule) and the public ones (dosage form, certification, MOQ, Node ID). RFQ_Requests holds quotes. The 9 fictional plants come from `samples/demo_plants_india.csv`.

**What you see:** the All Plant Vaults report, one row per plant.

![All Plant Vaults report in Zoho Creator](screenshots/05-creator-vault.jpg)

*All Plant Vaults: the private record for each fictional plant.*

### Step 2: Give each plant a Node ID

**What it does:** gives every plant a public code that hides its name.

**How:** a Deluge workflow (`deluge/02_generate_node_id.dg`) runs when a plant is added. It takes the two-letter cluster code and the next free number, so the first Baddi plant is NODE-BD-01. It refuses a duplicate ID or drug licence.

**What you see:** the Masked Nodes report, which shows only the public fields.

![Masked Nodes report](screenshots/08-creator-masked-nodes.jpg)

*Masked Nodes: the only fields allowed to leave the vault.*

### Step 3: Send only the public fields to the store

**What it does:** creates or updates the store product for each plant.

**How:** the Deluge function `pushNodeToCommerce` (`deluge/03_push_to_commerce.dg`) runs on every save. It copies only Node ID, dosage form, certification and MOQ. It signs in through a saved Zoho connection, so no key is in the code.

**What you see:** each vault record marked Synced, and a matching product in Commerce.

![Vault record next to its Commerce product](screenshots/07-masked-sync.jpg)

*The same node in Creator and in Commerce. Name, address and licence are not copied.*

### Step 4: Show the catalog with filters

**What it does:** lists every node and lets buyers narrow the list.

**How:** the catalog rule is "Title starts with NODE-" (Zoho's default, Price > 0, hid every node). Three filters, Dosage Form, Certification and Minimum Order, read the product tags.

**What you see:** All Products with the three filters on the side.

![All Products with filters](screenshots/02-catalog.jpg)

*All Products: 9 nodes, filtered by dosage form, certification and MOQ.*

### Step 5: Hide price and cart

**What it does:** turns a shop into a quote-only catalog.

**How:** one theme file, `commerce-js/rfq-custom-section.liquid`, is added to both theme sections (main and listing). It hides price, quantity and cart, and adds the home page, JollyRx branding and a "Request a quote" button.

**What you see:** no price or Add to Cart anywhere.

![Storefront home page](screenshots/01-home.jpg)

*Home page: JollyRx branding and a Request a quote button.*

![Product page for one node](screenshots/03-product.jpg)

*Product page: Node ID and specs only, no price or cart.*

### Step 6: Log quotes back to Creator

**What it does:** saves each quote request against its Node ID.

**How:** the quote form calls a Creator Custom API, `submit_rfq`, with a GET request in no-cors mode. Its Deluge function checks the fields and that the node is live, blocks bots with a hidden field, and allows 5 requests per email per hour. It replies only "ok" or an error, never vault data.

**What you see:** the quote form on the store, then a new row in All RFQs.

![Request a quote form](screenshots/04-quote-form.jpg)

*The quote form asks for name, work email and quantity.*

![All RFQs report](screenshots/06-creator-rfqs.jpg)

*All RFQs: each request with its Node ID and the page it came from.*

### Step 7: Test and record

**What it does:** proves the full flow works on the live site.

**How:** send a real quote from the store and find it in All RFQs. Check that no price, cart, plant name or Molecule shows on the store. Then record the 3-minute video from the script below.

**What you see:** the same flow as in the video.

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
