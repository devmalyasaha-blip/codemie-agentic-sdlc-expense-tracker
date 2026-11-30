# EXP-S2: Show totals (overall and filtered)

**Group:** mm-learning-group-1
**Epic:** EXP-E1  
**Status:** Approved
**Priority:** High

## User story
As a single-user expense tracker user, I want to see spending totals for the current expense list (and optionally overall), so that I can understand how much I spent without exporting or manually summing.

## Acceptance criteria
- [ ] Given I am viewing the expenses list with no filters, when the page loads, then I see a total amount equal to the sum of all listed expenses.
- [ ] Given I have applied filters/search, when the filtered results are displayed, then the total updates to equal the sum of the currently displayed (filtered) expenses.
- [ ] Given there are zero expenses in the current view, when totals are displayed, then the total is shown as zero in currency format.
- [ ] Given totals are shown, when amounts are rendered, then they are computed from integer cents and formatted consistently with the list amounts.
- [ ] Given totals are implemented, when I apply and clear filters, then totals change accordingly without requiring a manual page refresh. (Default: totals returned from same server response as the list; TBD confirm)

## Notes
- Currency (decided): INR. Amounts display with the rupee symbol and lakh/crore grouping, e.g. ₹12,34,567.89. Storage stays integer minor units (paise); input is a decimal with at most 2 places. Formatting uses integer math only (no float division, no Intl.NumberFormat). Symbol and grouping live in one config constant.
- Default: show a single “Total (current view)” value; optional second value “Overall total” is TBD (can be added if desired).
- If server-side filtering is used, default is to compute totals server-side for correctness and simplicity; TBD confirm.
