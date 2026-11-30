Feature: EXP-S2 Show totals (overall and filtered)

  Background:
    Given the Expenses page "/" is open
    And expenses exist:
      | id | date       | category | description | amountCents | typedAmount | expectedDisplay |
      | 21 | 2025-03-15 | Rent     |             | 50000       | 500.00      | ₹500.00         |
      | 20 | 2025-03-14 | Food     | Lunch       | 1234        | 12.34       | ₹12.34          |
      | 19 | 2025-03-14 | Travel   | Metro card  | 50000       | 500.00      | ₹500.00         |
    # TotalCents = 50000 + 1234 + 50000 = 101234 => display ₹1,012.34 (INR grouping rules apply)

  @EXP-S2 @AC1 @positive
  Scenario: On page load with no filters, the total equals the sum of all listed expenses
    When the initial expenses response is loaded
    Then the total value element "#total-value" shows INR "₹1,012.34"
    And the number of rows equals the number of stored expenses

  @EXP-S2 @AC2 @positive
  Scenario: Applying filters updates the total to the sum of the filtered expenses
    When I set the filter Category to "Food" (#filter-category)
    And I click the Apply filters button "#filter-apply"
    Then the list contains only the "Food" expense
    And the total value element "#total-value" shows INR "₹12.34"

  @EXP-S2 @AC3 @edge
  Scenario: When there are zero expenses in the current view, total is shown as zero in currency format
    When I set the filter Category to "DoesNotExist" (#filter-category)
    And I click the Apply filters button "#filter-apply"
    Then the empty-state message "No expenses match your filters." is shown (#status)
    And the total value element "#total-value" shows INR "₹0.00"

  @EXP-S2 @AC4 @positive
  Scenario: Totals are computed from integer paise and formatted consistently with row amounts
    When the initial expenses response is loaded
    Then each row amount is shown in INR format with rupee symbol and lakh grouping where needed
    And the total value element "#total-value" is formatted using the same INR formatting rules
    And the total corresponds to summing integer "amountCents" values, not floating-point rounding

  @EXP-S2 @AC5 @positive
  Scenario: Totals change when applying and clearing filters without a manual page refresh
    When I set the filter Category to "Food" (#filter-category)
    And I click the Apply filters button "#filter-apply"
    Then the total value element "#total-value" shows INR "₹12.34"
    When I click the Clear filters button (#filter-clear)
    Then the total value element "#total-value" shows INR "₹1,012.34"
    And the page does not perform a full reload (single-page update)
