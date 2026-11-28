# Enquiry interface: plan

**Goal:** staff taking a call add an enquiry in under a minute. Each enquiry becomes a **lead** that the Operations team then works.
**Users:** anyone with `enquiry.create` (operations executives, branch heads). Subdomain: `enquiry.<domain>` (name OPEN).
**Brief refs:** §6.1, §1 "How work arrives today".

## Screens

### 1. New enquiry (the only screen)

One column, works on a phone. Fields in this order:

| Field | Input | Required | Rules |
|---|---|---|---|
| Phone | tel keypad | yes | 10-digit Indian mobile. Spaces, `+91` and a leading `0` are stripped. On blur → duplicate check (below) |
| Name | text | yes | |
| Area | text | yes (PROPOSED) | Locality/town |
| Type | 4 big buttons: Sleep study · Rental · Sale · Technical service | yes | |
| Device | text | no (PROPOSED) | e.g. "CPAP", "Oxygen concentrator". Free text for now |
| Source | buttons: Doctor · Website · Google · Family · Other | yes | |
| Doctor | search-as-you-type | yes if Source = Doctor | Searches existing doctors. Adding a new doctor here: OPEN Q17 |
| Branch | select | only for All-branch users | Branch users never see it; the server uses their branch |
| Note | textarea | no | Anything else said on the call |

**Duplicate check (OPEN Q18, proposal):** if the phone already has an open lead, show a yellow banner with that lead's name, type, status and date, plus "Open in Operations". Staff can still create a new lead (e.g. a different type).

**After save:** green confirmation "Lead created for <name>", the form clears and the cursor goes back to Phone. A small link "View in Operations" opens `ops.<domain>/leads/<id>` (shown only if the user has `leads.view`).

**Errors:** field-level messages from the API's 400 `issues`. Network error → keep the typed data and show "Not saved, try again".

## API calls

| Call | Status |
|---|---|
| `GET /api/leads/check-phone?phone=` | planned |
| `GET /api/doctors?q=` | planned |
| `POST /api/leads` | planned |

## Business input needed (from POC)
- Which fields are mandatory (Area? Device?) and the device list, if a fixed list is wanted (Q2)
- Q17: can staff add a new doctor here?
- Q18: duplicate phone behaviour

## Status
- [x] Skeleton: login, layout, typed API client, access check
- [ ] New enquiry form (UI)
- [ ] Wired to API (blocked on backend step 4: leads)
- [ ] Tested on a phone (375 px)

## Changelog
| Date | Change | By |
|---|---|---|
| 28 Nov 2026 | Repo created with skeleton and plan | Sarthak + Claude Code |
