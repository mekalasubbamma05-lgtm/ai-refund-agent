# Refund Policy — Refund Desk (Internal Reference)

All refund decisions must be justified against the rules below. Rules are
listed in the order they should be checked. The first rule that disqualifies
a request is the reason for denial — do not keep checking after a hard
disqualifier.

## 1. Final sale / clearance items
Any order flagged `finalSale: true` (clearance, marked-down, or final-sale
items) is **never refundable**, regardless of delivery status, time window,
or reason given.

## 2. Digital gift cards
Orders in the `gift_card` category are **never refundable** once delivered
(issued).

## 3. Delivery status
The order must have `deliveryStatus: "delivered"` to be eligible for a
standard refund. Orders that are `in_transit`, `processing`, or `lost` are
**not eligible for a refund** — the correct action is to flag the order for
the shipping/replacement team, not to approve or deny a refund.

## 4. Refund window (from delivery date to today)
Unless the damage exception (Rule 5) applies:
- **Electronics**: must be requested within **14 days** of the delivery date.
- **All other categories** (apparel, home, sports, beauty, accessories,
  etc.): must be requested within **30 days** of the delivery date.

Requests outside these windows are **denied for being outside the refund
window**, unless Rule 5 applies.

## 5. Damaged / defective item exception
If `reportedDamaged: true` **and** the damage was reported within **7 days**
of the delivery date, the item is eligible for a refund **regardless of the
standard refund window** (Rule 4 is overridden, but Rules 1–3 still apply).

## 6. Refund abuse / frequency check
If the customer has **3 or more refunds in the trailing 90 days**
(`refundsLast90Days >= 3`), do not auto-approve. **Deny the automatic refund
and escalate to human review**, even if the order would otherwise qualify.

## 7. Refund amount
The refund amount approved can never exceed the order's `orderTotal`. Partial
refunds are not handled by this agent — always refund the full order total
for approved requests.

## Decision outcomes
Every request must end in exactly one of:
- **APPROVED** — refund processed for the full order total.
- **DENIED** — refund request denied, with the specific rule/reason cited.
- **ESCALATED** — not eligible for an automatic decision (e.g. abuse
  threshold hit, or the order is not yet delivered); routed to a human
  agent instead of being auto-approved or auto-denied.
