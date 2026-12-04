# Deluge scripts (Zoho Creator)

| File | Paste into | Trigger |
|---|---|---|
| `02_generate_node_id.dg` | Form workflow on `Plant_Vault` | Created → Validations on form submission |
| `03_push_to_commerce.dg` | Function (Default namespace) | Called on `Plant_Vault` successful submission (created or edited) |
| `04_submit_rfq_custom_api.dg` | Function (Default namespace), published as Custom API `submit_rfq` (GET, public key) | Storefront GET in `no-cors` mode |

Form and field link names are defined in [../docs/creator-schema.md](../docs/creator-schema.md). Step-by-step setup: [../docs/setup-creator-and-sync.md](../docs/setup-creator-and-sync.md) and [../docs/setup-rfq-overlay.md](../docs/setup-rfq-overlay.md).

Fill CONFIG placeholders inside Zoho only. Never commit real IDs or keys.
