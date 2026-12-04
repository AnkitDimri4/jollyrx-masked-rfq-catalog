# Zoho Creator schema – JollyRx vault

App name: `JollyRx_Vault` (link name `jollyrx-vault`). Field link names below are what the Deluge scripts use, so keep them exactly or update the scripts.

> [GUESS] markers are assumptions you should confirm or change.

## Form 1: `Plant_Vault` (internal only – real plant data)

| # | Field label | Link name | Type | Required | Notes |
|---|---|---|---|---|---|
| 1 | Plant Name | `Plant_Name` | Single Line | Yes | Real name. Never synced. |
| 2 | Factory Address | `Factory_Address` | Address | Yes | Never synced. |
| 3 | Drug License No. | `Drug_License_No` | Single Line | Yes | Never synced. Add a field-level "Unique" check. |
| 4 | Site Master File | `Site_Master_File` | File Upload | Yes | PDF. Never synced. |
| 5 | Cluster Code | `Cluster_Code` | Dropdown | Yes | Choices: `BD` (Baddi, HP), `GJ` (Gujarat), `SK` (Sikkim), `MH` (Maharashtra), `TS` (Telangana), `UK` (Uttarakhand). [GUESS] The brief's `NODE-BD-01` reads like Baddi (a cluster), not a state, so I used cluster codes. Add more as needed. |
| 5a | Molecule | `Molecule` | Single Line | Yes | Public spec, e.g. Metformin HCl 500 mg. Shown in Creator reports (All Plant Vaults, Masked Nodes). Not synced: the brief limits Commerce to Node ID, dosage form, certification and MOQ. |
| 6 | Dosage Form | `Dosage_Form` | Dropdown | Yes | Tablet, Capsule, Oral Liquid, Injectable, Ointment/Cream, Softgel, Powder/Sachet. Synced. |
| 7 | Certification | `Certification` | Multi Select | Yes | WHO-GMP, Schedule M (Revised), EU-GMP, USFDA, PIC/S. Synced. |
| 8 | MOQ (units) | `MOQ` | Number | Yes | Synced. |
| 9 | MOQ Unit | `MOQ_Unit` | Dropdown | No | Units, Strips, Bottles, Vials. Default Units. [GUESS] Synced into the description only. |
| 10 | Node Seq | `Node_Seq` | Number | No | Set by script. Hide on form (Field properties > Hide). |
| 11 | Node ID | `Node_ID` | Single Line | No | Set by script, e.g. `NODE-BD-01`. Make it read-only / hidden on the add form, shown in reports. |
| 12 | Commerce Product ID | `Commerce_Product_ID` | Single Line | No | Set by sync. Hidden. |
| 13 | Sync Status | `Sync_Status` | Dropdown | No | Pending, Synced, Failed. Default Pending. |
| 14 | Sync Log | `Sync_Log` | Multi Line | No | Last API response, for debugging. |

Permissions: only the admin/internal role gets this form and its report. No portal user or public access.

## Form 2: `RFQ_Requests` (buyer RFQs logged against Node ID)

| # | Field label | Link name | Type | Required | Notes |
|---|---|---|---|---|---|
| 1 | Node ID | `Node_ID` | Single Line | Yes | Sent from the storefront overlay. |
| 2 | Plant | `Plant` | Lookup → `Plant_Vault` (display Node_ID) | No | Filled by script on submit; hidden on form. |
| 3 | Buyer Name | `Buyer_Name` | Single Line | Yes | |
| 4 | Buyer Email | `Buyer_Email` | Email | Yes | |
| 5 | Target Qty | `Target_Qty` | Number | Yes | |
| 6 | Dosage Form | `Dosage_Form` | Single Line | No | Copied by script for reporting. |
| 7 | Source Page | `Source_Page` | URL | No | Storefront product page URL. |
| 8 | Status | `Status` | Dropdown | No | New, Contacted, Quoted, Closed. Default New. |

RFQs reach this form through the Creator Custom API in `deluge/04_submit_rfq_custom_api.dg`, which sets `Plant` and `Dosage_Form` itself. The form is never published, so buyers cannot see or open it.

## Reports
- `All_Plants` (internal): all fields.
- `Masked_Nodes` (internal preview of what goes public): only Node ID, Dosage Form, Certification, MOQ, Sync Status. Good for the screen recording.
- `All_RFQs`: grouped by Node ID.
