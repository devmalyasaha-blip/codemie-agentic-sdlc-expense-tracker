# EXP-S1: Filter and search expenses

**Group:** mm-learning-group-1
**Epic:** EXP-E1  
**Status:** Approved
**Priority:** High

## User story
As a single-user expense tracker user, I want to filter and search my expenses by date range, category, and text, so that I can quickly find relevant subsets without scrolling through the full list.

## Acceptance criteria
- [ ] Given I am on the expenses list page, when I set a start date and end date and apply filters, then only expenses with `date` between start and end (inclusive) are shown.
- [ ] Given I am on the expenses list page, when I enter a category filter and apply filters, then only expenses whose `category` matches the filter are shown. (Default: case-insensitive exact match; TBD confirm)
- [ ] Given I am on the expenses list page, when I enter a text search term and apply filters, then only expenses whose `category` or `description` contains the term are shown. (Default: case-insensitive substring; TBD confirm)
- [ ] Given filters are applied, when I clear filters, then the full expense list is shown again in newest-date-first order.
- [ ] Given I apply any combination of filters, when results are shown, then the list ordering remains newest date first.

## Notes
- Default filtering approach: server-side filtering via query params (e.g., `GET /expenses?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD&category=...&q=...`). TBD confirm if any client-side filtering is preferred.
- Date format is `YYYY-MM-DD`. Money stored as integer cents.
- Out of scope: multi-user, auth, currencies, receipts.
