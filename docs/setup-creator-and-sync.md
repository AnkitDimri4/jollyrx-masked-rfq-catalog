# Setup notes – Creator vault → Commerce masked catalog

Files in this folder:
- `docs/creator-schema.md` – forms, fields, reports
- `deluge/02_generate_node_id.dg` – Node ID workflow + On Success hooks
- `deluge/03_push_to_commerce.dg` – `sync.pushNodeToCommerce` and `sync.resyncAll`

Items marked **[GUESS]** in the files are assumptions to check in your account.

## 1. Creator app (≈20 min)
1. Creator > Create Application > From scratch > name `JollyRx_Vault`.
2. Build `Plant_Vault` and `RFQ_Requests` exactly as in `docs/creator-schema.md`. Check each field's **link name** (field properties) matches.
3. Hide `Node_Seq`, `Node_ID`, `Commerce_Product_ID`, `Sync_Status`, `Sync_Log` on the add form (they're set by script).

## 2. Commerce store prep (≈15 min)
1. In Zoho Commerce, create the store if not done. Use the same Zoho account on the India data center (zoho.in).
2. Settings > Items > Fields > **+ New Field**, create 5 product custom fields (Text Box unless noted):
   `Node ID`, `Dosage Form` (Dropdown with the same choices as Creator), `Certification`, `MOQ` (Number), `MOQ Band` (Dropdown: Under 10K, 10K - 50K, 50K - 1L, 1L+). Turn on "show in store" for each.
3. Get each field's `customfield_id`: easiest is to create one test product by hand, fill the fields, then GET `/store/api/v1/products/{id}` and read `custom_fields[].customfield_id`. Paste them into the CONFIG block of `deluge/03_push_to_commerce.dg`.
4. Store organization ID: Commerce > Settings > Organization Profile shows the Organization ID. [GUESS] on the exact menu path; it's also returned by `GET /store/api/v1/organizations`.
5. Optional: create one Category per dosage form and paste IDs into `categoryByForm`.

**Faceted filters.** [GUESS] Commerce's built-in storefront filters work on categories, price and variant attributes; I couldn't confirm custom fields are filterable on the default theme. The script therefore sends the same masked facts three ways: custom fields (shown on the product page), tags (Dosage form, each certification, `MOQ <band>`), and an optional category. The storefront thread can build the filter sidebar in JS from tags if native filters don't pick up custom fields. Worth a 5-minute check in the theme editor before recording.

## 3. Connection (OAuth) in Creator
1. Creator > Microservices > Connections > **Create Connection**.
2. Pick **Zoho OAuth** (built-in service). [GUESS] If "Zoho Commerce" is listed as its own default service, pick that instead; scopes are the same.
3. Connection name: `zoho_commerce` (the script uses this link name).
4. Scopes:
   - `ZohoCommerce.items.CREATE` – create products
   - `ZohoCommerce.items.UPDATE` – update products on edit
   - `ZohoCommerce.items.READ` – read variant_id before updating
   - `ZohoCommerce.settings.READ` – [GUESS] only needed if you fetch org/custom-field IDs via API
5. Connect and authorize with the account that owns the store.

## 4. Deluge
1. Microservices > Functions > New Function: namespace `sync`, paste both functions from `deluge/03_push_to_commerce.dg`, fill CONFIG, save.
2. Workflow > Form Workflows:
   - `Plant_Vault`, Created, **Validations on form submission** → paste Workflow 1 from `deluge/02_generate_node_id.dg`.
   - `Plant_Vault`, Created or Edited, **Successful form submission** → `thisapp.sync.pushNodeToCommerce(input.ID);`
   - `RFQ_Requests`, Created, **Successful form submission** → Workflow 3 block (uncomment).
3. Test: add a plant with cluster `BD`. Expect `NODE-BD-01`, `Sync_Status = Synced`, and a product named `NODE-BD-01 | Tablet CDMO Node` in Commerce. Add a second BD plant → `NODE-BD-02`; a GJ plant → `NODE-GJ-01`.
4. If Sync fails, read `Sync_Log` (it stores the API response). Common causes: wrong data center domain, wrong org ID, missing scope, or a `customfield_id` typo.

## What stays private
Only Node ID, dosage form, certification, MOQ (and MOQ band) leave Creator. Plant name, address, license number and SMF are never read by the sync function. Good point to show in the recording: open `deluge/03_push_to_commerce.dg` and the `Masked_Nodes` report side by side.

## Not covered here (other threads)
Hiding price/Add to Cart, the RFQ overlay JS, and how the overlay posts into `RFQ_Requests`.

Sources: [Create a Product with Variant](https://www.zoho.com/commerce/api/create-a-product-with-variant.html), [Update a Product](https://www.zoho.com/commerce/api/update-a-product.html), [Custom fields on items](https://www.zoho.com/commerce/kb/items/can-i-add-custom-fields-to-items/index.md).
