# Creator RFQ form schema

**Use the schema in [creator-schema.md](creator-schema.md).** It defines the app `JollyRx_Vault`, the vault form `Plant_Vault` and the `RFQ_Requests` form. The Custom API in `deluge/04_submit_rfq_custom_api.dg` uses those link names exactly:

| Form | Fields the API reads or writes |
|---|---|
| `Plant_Vault` | reads `Node_ID`, `Sync_Status` (must be `Synced`), `Dosage_Form`, `ID` |
| `RFQ_Requests` | writes `Node_ID`, `Plant` (lookup → Plant_Vault), `Buyer_Name`, `Buyer_Email`, `Target_Qty`, `Dosage_Form`, `Source_Page`, `Status` = New; reads built-in `Added_Time` for the rate limit |

Node IDs follow the cluster scheme there (`BD` = Baddi, `GJ` = Gujarat, …), e.g. `NODE-BD-01`. The storefront script matches `NODE-XX-00`.

The API already fills `Plant` and `Dosage_Form`, so "Workflow 3" in `deluge/02_generate_node_id.dg` can stay commented out.

Suggested report for the recording: `All_RFQs`, grouped by Node ID, newest first.
