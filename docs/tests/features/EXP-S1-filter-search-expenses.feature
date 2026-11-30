Feature: EXP-S1 Filter and search expenses

  Background:
    Given the Expenses page "/" is open
    And expenses exist:
      | id | date       | category | description  | amountCents | typedAmount |
      | 11 | 2025-03-15 | Rent     |              | 50000       | 500.00      |
      | 10 | 2025-03-14 | Food     | Lunch        | 1234        | 12.34       |
      |  9 | 2025-03-14 | Travel   | Metro card   | 50000       | 500.00      |
      |  8 | 2025-03-01 | Bills    | Electricity  | 250000      | 2500.00     |
    And the list is initially shown in newest-date-first order with id as a descending tie-break
    # Typed inputs are plain decimals (e.g. 12.34), display is INR with lakh grouping (e.g. ₹12.34)

  @EXP-S1 @AC1 @positive
  Scenario: Filter by date range includes start and end dates
    When I set the filter "From" date to "2025-03-14" (#filter-start)
    And I set the filter "To" date to "2025-03-15" (#filter-end)
    And I click the Apply filters button "#filter-apply"
    Then the results list shows only expenses with date between "2025-03-14" and "2025-03-15" inclusive
    And the first row date is "2025-03-15"
    And the list does not contain an expense dated "2025-03-01"

  @EXP-S1 @AC1 @negative
  Scenario: Reversed date range shows a filter error and keeps the previous list and total
    Given the current view shows at least 1 row
    And the total shown is some INR currency value in "#total-value"
    When I set the filter "From" date to "2025-04-01" (#filter-start)
    And I set the filter "To" date to "2025-03-01" (#filter-end)
    And I click the Apply filters button "#filter-apply"
    Then I see a filter error message "End date must not be before start date." (#filter-end-error)
    And the list and total remain as the last successful view

  @EXP-S1 @AC2 @positive
  Scenario: Filter by category is a case-insensitive exact match
    When I set the filter Category to "food" (#filter-category)
    And I click the Apply filters button "#filter-apply"
    Then every visible expense has category exactly "Food" when compared case-insensitively
    And the list does not contain category "Travel"

  @EXP-S1 @AC2 @edge
  Scenario: Category filter trims whitespace and empty is ignored
    When I set the filter Category to "   " (#filter-category)
    And I click the Apply filters button "#filter-apply"
    Then the full expense list is shown again in newest-date-first order

  @EXP-S1 @AC3 @positive
  Scenario: Text search matches category or description by case-insensitive substring
    When I set the Search term to "met" (#filter-q)
    And I click the Apply filters button "#filter-apply"
    Then the results list contains the expense with description "Metro card"
    And every visible expense has category or description containing "met" case-insensitively

  @EXP-S1 @AC3 @edge
  Scenario: Search term is trimmed and empty is ignored
    When I set the Search term to "   " (#filter-q)
    And I click the Apply filters button "#filter-apply"
    Then the full expense list is shown again in newest-date-first order

  @EXP-S1 @AC4 @positive
  Scenario: Clear filters restores the full list and newest-date-first order
    Given I have applied a filter that reduces the results
    When I click the Clear filters button (#filter-clear)
    Then the full expense list is shown again in newest-date-first order
    And if multiple rows share the same date then higher id appears first

  @EXP-S1 @AC5 @positive
  Scenario: Ordering remains newest date first when filtered
    When I set the filter "From" date to "2025-03-14" (#filter-start)
    And I set the filter "To" date to "2025-03-14" (#filter-end)
    And I click the Apply filters button "#filter-apply"
    Then the results are ordered by date descending
    And for the same date "2025-03-14" the results are ordered by id descending
