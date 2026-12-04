# JollyRx – Masked RFQ Catalog on Zoho

![Zoho Creator](https://img.shields.io/badge/Zoho_Creator-vault-E42527?style=for-the-badge&logo=zoho&logoColor=white)
![Deluge](https://img.shields.io/badge/Deluge-scripts-1F6FEB?style=for-the-badge)
![Zoho Commerce](https://img.shields.io/badge/Zoho_Commerce-storefront-155E6E?style=for-the-badge&logo=zoho&logoColor=white)
![Liquid](https://img.shields.io/badge/Liquid-theme-7AB55C?style=for-the-badge)
![JavaScript](https://img.shields.io/badge/JavaScript-vanilla-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)

A B2B pharma CDMO catalog where buyers can browse manufacturing capacity and request a quote **without ever learning which plant makes the product**.

Real plant data lives only in a private Zoho Creator vault. Each plant gets an anonymised **Node ID** (for example `NODE-BD-01`). Only four masked facts are published to the Zoho Commerce storefront, and every quote request is logged back in Creator against that Node ID.

| Live links | |
|---|---|
| **Live storefront** | [demo-60099095982.zohoecommerce.in](https://demo-60099095982.zohoecommerce.in) |
| **Demo video (3 min)** | [docs/video/JollyRx_demo_3min.mp4](docs/video/JollyRx_demo_3min.mp4) (open, then **View raw** to play or download) |
| **AI usage write-up** | [docs/AI_USAGE.md](docs/AI_USAGE.md) |
| **Stack** | Zoho Creator · Deluge · Zoho Commerce · Commerce REST API · Creator Custom API · vanilla JS/CSS |

### Screenshots

| Storefront home | Catalog with filters |
|---|---|
| ![Home](docs/screenshots/01-home.jpg) | ![Catalog](docs/screenshots/02-catalog.jpg) |
| **Node page (no price, no cart)** | **Quote request overlay** |
| ![Product](docs/screenshots/03-product.jpg) | ![Quote form](docs/screenshots/04-quote-form.jpg) |
| **Creator vault (private, fictional data)** | **Masked Nodes with Molecule (Creator only)** |
| ![Vault](docs/screenshots/05-creator-vault.jpg) | ![Masked Nodes](docs/screenshots/08-creator-masked-nodes.jpg) |
| **RFQs logged by Node ID** | |
| ![RFQs](docs/screenshots/06-creator-rfqs.jpg) | |

## Requirements checklist

| Brief requirement | Status | Where it is built |
|---|:-:|---|
| Creator form: Real Plant Name, Factory Address, License No. mapped to a Masked Node ID, plus public specs Molecule, Dosage Form, Certification (WHO-GMP / Schedule M), MOQ | ✅ | `Plant_Vault` form, 9 fictional plants; fields in [docs/creator-schema.md](docs/creator-schema.md) |
| Private Zoho Creator vault for real plant data | ✅ | Creator app *JollyRx Vault*, schema in [docs/creator-schema.md](docs/creator-schema.md) |
| Deluge generates anonymised Node IDs | ✅ | [deluge/02_generate_node_id.dg](deluge/02_generate_node_id.dg) |
| Only masked fields sync to Zoho Commerce | ✅ | [deluge/03_push_to_commerce.dg](deluge/03_push_to_commerce.dg) (allow-list) |
| Faceted filters: dosage form, certification, MOQ | ✅ | Commerce Item Filters on tags, labels in [commerce-js/rfq-custom-section.liquid](commerce-js/rfq-custom-section.liquid) |
| Hide price and Add to Cart | ✅ | [commerce-js/rfq-custom-section.liquid](commerce-js/rfq-custom-section.liquid) |
| RFQ overlay: name, email, quantity | ✅ | [commerce-js/rfq-custom-section.liquid](commerce-js/rfq-custom-section.liquid) |
| RFQ logged in Creator by Node ID | ✅ | [deluge/04_submit_rfq_custom_api.dg](deluge/04_submit_rfq_custom_api.dg) |
| Live storefront URL | ✅ | [demo-60099095982.zohoecommerce.in](https://demo-60099095982.zohoecommerce.in) |
| 3-minute screen recording | ✅ | [docs/video/JollyRx_demo_3min.mp4](docs/video/JollyRx_demo_3min.mp4) |
| AI usage write-up | ✅ | [docs/AI_USAGE.md](docs/AI_USAGE.md) |

---

## Architecture

```mermaid
flowchart LR
  subgraph Creator["Zoho Creator — private vault"]
    PV["Plant_Vault<br/>plant name · address · drug licence · SMF<br/>+ Node ID, dosage form, certification, MOQ"]
    NID["Deluge: generate Node ID<br/>(on validate)"]
    SYNC["Deluge: pushNodeToCommerce<br/>(on success, allow-list only)"]
    API["Custom API: submit_rfq<br/>validate · honeypot · rate limit"]
    RFQ["RFQ_Requests<br/>lookup → Plant_Vault"]
    NID --> PV
    PV --> SYNC
    API --> RFQ
    RFQ -. lookup .-> PV
  end

  subgraph Commerce["Zoho Commerce — public storefront"]
    PROD["Product per Node ID<br/>dosage form · certification · MOQ<br/>price + cart hidden"]
    FIL["Filters<br/>dosage form · certification · MOQ band"]
    OVL["RFQ overlay<br/>name · email · target qty"]
    FIL --> PROD --> OVL
  end

  SYNC -- "REST API via OAuth connection<br/>4 masked fields only" --> PROD
  OVL -- "GET, no-cors<br/>public key, insert-only" --> API
```

### Data flow

**A. Adding a plant**

1. **Add a plant** in Creator. A Deluge workflow assigns the next Node ID in its cluster (`NODE-BD-01`, `NODE-BD-02`, `NODE-GJ-01` …) before the record saves.
2. **Sync**. On save, `pushNodeToCommerce` builds a product from an explicit allow-list of fields and calls the Commerce Products API through a Creator OAuth Connection. It stores the product ID and the API response on the record.

**B. A buyer sending a quote**

3. **Browse**. Buyers filter by dosage form, certification and MOQ band. Price, quantity, Add to Cart, Buy Now and the cart icon are removed.
4. **Request a quote**. The overlay sends name, email, target quantity and the Node ID to a Creator Custom API (a GET in `no-cors` mode, because the API sends no CORS headers to the store domain).
5. **Log**. The API validates input, finds the node only if it is live on Commerce (`Sync_Status = Synced`), rate-limits per email, inserts an `RFQ_Requests` row linked to the plant, and returns only ok or an error code. Nothing from the vault is ever returned.

### What is public and what is not

| Field | Creator vault | Commerce storefront | RFQ API response |
|---|:-:|:-:|:-:|
| Plant name | ✅ | ❌ | ❌ |
| Factory address | ✅ | ❌ | ❌ |
| Drug licence no. | ✅ | ❌ | ❌ |
| Site Master File | ✅ | ❌ | ❌ |
| Molecule | ✅ (internal + Masked Nodes report) | ❌ (brief: not on storefront) | ❌ |
| Node ID | ✅ | ✅ | ❌ |
| Dosage form | ✅ | ✅ | ❌ |
| Certification | ✅ | ✅ | ❌ |
| MOQ (+ band) | ✅ | ✅ | ❌ |
| Price | ❌ | ❌ (placeholder, hidden) | ❌ |
| RFQ row | ✅ | — | ❌ (ok / error only) |

---

## Repository layout

| Path | What it is |
|---|---|
| `creator/JollyRx_Vault.ds` | Creator app definition (reference; app was built in the UI) |
| `deluge/02_generate_node_id.dg` | Node ID workflow and on-save hooks |
| `deluge/03_push_to_commerce.dg` | Masked sync to Commerce |
| `deluge/04_submit_rfq_custom_api.dg` | Public RFQ intake (Custom API) |
| `deluge/README.md` | Notes on the Deluge scripts |
| `commerce-js/rfq-custom-section.liquid` | Storefront kit: catalog mode, home page, RFQ overlay |
| `commerce-js/README.md` | Notes on the storefront kit |
| `docs/AI_USAGE.md` | AI usage write-up and recording script |
| `docs/creator-schema.md` | Creator forms, fields and reports |
| `docs/rfq-form-schema.md` | Fields the RFQ API reads and writes |
| `docs/setup-creator-and-sync.md` | Setup: Creator, Commerce fields, OAuth |
| `docs/setup-rfq-overlay.md` | Setup: Custom API and theme sections |
| `docs/screenshots/` | Storefront and Creator screenshots |
| `docs/video/JollyRx_demo_3min.mp4` | 3-minute demo video |
| `samples/demo_plants_india.csv` | 9 fictional plants used in the live demo |
| `samples/dummy_plants.csv` | Minimal fictional test set |
| `SECURITY.md` | Data-handling and secrets policy |

## AI usage

How AI was used in this build, where it got things wrong, and what I decided and checked myself: [docs/AI_USAGE.md](docs/AI_USAGE.md).

## Setup (about 1 hour)

1. **Creator app and forms**: [docs/setup-creator-and-sync.md](docs/setup-creator-and-sync.md) §1, using [docs/creator-schema.md](docs/creator-schema.md).
2. **Node ID workflow**: paste Workflow 1 of [deluge/02_generate_node_id.dg](deluge/02_generate_node_id.dg).
3. **Commerce custom fields + OAuth connection**: setup guide §2–3.
4. **Masked sync**: in the Default namespace, paste [deluge/03_push_to_commerce.dg](deluge/03_push_to_commerce.dg), fill the CONFIG block with your store org ID and custom-field IDs.
5. **RFQ API**: in the Default namespace, paste [deluge/04_submit_rfq_custom_api.dg](deluge/04_submit_rfq_custom_api.dg) and publish it as a Custom API (GET, public key). Test steps are in [docs/setup-rfq-overlay.md](docs/setup-rfq-overlay.md).
6. **Storefront**: in the theme editor add [commerce-js/rfq-custom-section.liquid](commerce-js/rfq-custom-section.liquid) as a custom section on the Home, Product and Collection templates, set `endpoint` and `publicKey` in its CONFIG, then publish.
7. **Test data**: enter the 9 fictional plants from [samples/demo_plants_india.csv](samples/demo_plants_india.csv) (the live demo data), or the minimal set in [samples/dummy_plants.csv](samples/dummy_plants.csv).

Values marked **[GUESS]** in the code are assumptions about a specific Zoho account (theme selectors, menu paths). The data centre is fixed to India (zoho.in). Each one has a check described next to it.

## Security and masking

* **Allow-list sync.** `pushNodeToCommerce` builds the Commerce payload from four named fields only (Node ID, dosage form, certification, MOQ). It never reads plant name, address, licence or Site Master File, so a new vault field can't leak by accident.
* **Masking is server-side.** Hiding price and cart in CSS/JS is presentation only. The real protection is that vault fields never leave Creator, and no real price is synced.
* **Public key scope.** The Creator Custom API public key is visible in the storefront JS by design. It can call only `submit_rfq`, which can insert one RFQ row and nothing else. It returns `ok` or an error code, never vault data. The real key lives only in the Zoho theme; git holds the placeholder `PASTE_PUBLIC_KEY_HERE`.
* **No secrets in code.** Commerce calls use a named Creator OAuth Connection (`zoho_commerce`). CONFIG blocks hold placeholders only.
* **Duplicate checks.** The Node ID workflow rejects a duplicate Node ID and a duplicate drug licence number before the record saves.
* **No enumeration.** Unknown and unpublished Node IDs get the same generic error.
* **Abuse controls.** Server-side validation, a honeypot field, and 5 RFQs per email per hour.
* **XSS-safe UI.** The overlay builds DOM with `textContent`, never `innerHTML` with user input.

Full policy: [SECURITY.md](SECURITY.md).

## Design decisions and trade-offs

* **Two systems joined only by a Node ID.** Creator is the system of record; Commerce is a disposable public projection. Re-syncing all nodes rebuilds the catalog from the vault.
* **`no-cors` RFQ call.** Creator Custom APIs send no CORS headers for the store domain, so the overlay posts in `no-cors` mode. The row is always logged, but the browser cannot read the reply, so the buyer sees a plain thank-you instead of a reference number.
* **GET instead of POST.** A multipart POST to the Custom API returned Zoho error 2930; GET with query parameters works reliably on the free plan.
* **Tag-based filters.** Commerce Item Filters work on tags, so each node carries tags for dosage form, certification and MOQ band. Every tag value must be ticked in each filter, then the theme republished.
* **Collection rule "Title starts with NODE-".** The default `Price > 0` rule hid every node, because nodes carry no price.
* **One theme section, two copies.** The storefront kit is a single custom section; the Collection template needs its own copy, so both must be updated together.
* **India data centre (zoho.in).** Creator-to-Commerce OAuth only works within one data centre.

## Limitations and next steps

* The buyer gets no reference number because of `no-cors`. Next step: a small proxy (for example a Zoho Catalyst function) that adds CORS headers and returns the reference.
* Deleting a plant in Creator does not yet unpublish its Commerce product; add an on-delete workflow.
* Rate limiting is per email only; add per-IP limits behind a proxy.
* Creator runs on a free trial and the store on the demo domain. Production would need a paid Creator plan and a custom domain.
* RFQs land in Creator only; next steps are an email alert to the sourcing team and an NDA workflow that reveals the plant after signing.

## Deliverables

- [x] Live Zoho Commerce storefront: [demo-60099095982.zohoecommerce.in](https://demo-60099095982.zohoecommerce.in)
- [x] 3-minute screen recording: [docs/video/JollyRx_demo_3min.mp4](docs/video/JollyRx_demo_3min.mp4)
- [x] Write-up of how AI tools were used: [docs/AI_USAGE.md](docs/AI_USAGE.md)

---

## Author

**Ankit Dimri** — Full-Stack Software Engineer · 📍 Dehradun, India

[![GitHub](https://img.shields.io/badge/GitHub-AnkitDimri4-181717?style=for-the-badge&logo=github&logoColor=white)](https://github.com/AnkitDimri4)
[![LinkedIn](https://img.shields.io/badge/LinkedIn-ankit--dimri-0A66C2?style=for-the-badge&logo=linkedin&logoColor=white)](https://www.linkedin.com/in/ankit-dimri)
[![LeetCode](https://img.shields.io/badge/LeetCode-user4612mw-FFA116?style=for-the-badge&logo=leetcode&logoColor=white)](https://leetcode.com/u/user4612mw/)

---

<p align="center">Created by <b>Ankit Dimri</b> · © 2026 · All rights reserved</p>
