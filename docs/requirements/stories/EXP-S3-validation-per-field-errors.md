# EXP-S3: Stronger validation with per-field errors

**Group:** mm-learning-group-1
**Epic:** EXP-E2  
**Status:** Approved
**Priority:** High

## User story
As a single-user expense tracker user, I want clear per-field validation errors when adding an expense, so that I can fix invalid inputs quickly and prevent bad data from being saved.

## Acceptance criteria
- [ ] Given I submit the add-expense form with invalid fields, when validation fails, then the server responds with a structured set of per-field errors (e.g., `{ fieldErrors: { amount: "...", date: "...", category: "...", description: "..." } }`) and does not save the expense. (Default error format; TBD confirm)
- [ ] Given the amount is missing, non-numeric, zero, negative, or has more than 2 decimal places, when I submit, then I see an error message associated with the amount field and nothing is saved.
- [ ] Given I enter a decimal amount such as `12.34`, when I submit a valid expense, then it is stored as integer cents (`1234`) without floating-point arithmetic.
- [ ] Given the date is missing or not a valid `YYYY-MM-DD` calendar date, when I submit, then I see an error message associated with the date field.
- [ ] Given the category is missing or exceeds a maximum length, when I submit, then I see an error message associated with the category field. (Default max length: 50 chars; TBD confirm)
- [ ] Given the description is provided and exceeds a maximum length, when I submit, then I see an error message associated with the description field. (Default max length: 200 chars; TBD confirm)

## Notes
- Currency (decided): INR. Amounts display with the rupee symbol and lakh/crore grouping, e.g. ₹12,34,567.89. Storage stays integer minor units (paise); input is a decimal with at most 2 places. Formatting uses integer math only (no float division, no Intl.NumberFormat). Symbol and grouping live in one config constant.
- Defaults (TBD confirm):
  - Amount input (decided): the user types a decimal currency amount (e.g. `12.34`, at most 2 decimals), and the server converts it to integer cents. Storage stays integer cents.
  - Max amount constraint: default proposed 1,000,000.00 (100000000 cents) to prevent typos; TBD confirm.
  - Date allowed range: default none beyond valid calendar date; TBD confirm if limiting to e.g. last 10 years.
  - Error copy: human-friendly short messages; exact phrasing TBD.
- Validation must exist on server even if client-side hints are added.
