Feature: Stronger validation with per-field errors when adding an expense

  Background:
    Given the Expenses page "/" is open
    And the Add expense form is visible

  @validation @AC1 @negative
  Scenario: Invalid submission returns structured per-field errors and does not save
    When I enter Amount as "12.345" in the Amount field (#amount)
    And I leave Date empty (#date)
    And I leave Category empty (#category)
    And I enter a Description of 201 characters (#description)
    And I click the Add expense button (#add-btn)
    Then I see per-field errors:
      | field       | message                                              |
      | amount      | Amount can have at most 2 decimal places.            |
      | date        | Date is required.                                    |
      | category    | Category is required.                                |
      | description | Description must be at most 200 characters.          |
    And no new expense is added to the list
    And my entered values remain in the form fields

  @validation @AC2 @negative
  Scenario Outline: Amount validation errors are shown and nothing is saved
    When I enter Amount as "<typedAmount>" in the Amount field (#amount)
    And I enter Date as "2025-03-14" (#date)
    And I enter Category as "Food" (#category)
    And I click the Add expense button (#add-btn)
    Then I see the amount error message "<expectedError>" (#amount-error)
    And no new expense is added to the list

    Examples:
      | typedAmount | expectedError                                   |
      |            | Amount is required.                              |
      | abc        | Enter a valid amount, like 12.34.                |
      | 0          | Amount must be greater than 0.                   |
      | 0.00       | Amount must be greater than 0.                   |
      | -1         | Amount must be greater than 0.                   |
      | 12.345     | Amount can have at most 2 decimal places.        |
      | 1000000.01 | Amount is too large (maximum 10,00,000.00).      |

  @validation @AC3 @positive
  Scenario: A valid decimal amount is stored as integer paise and displayed in INR format
    When I enter Amount as "12.34" in the Amount field (#amount)
    And I enter Date as "2025-03-14" (#date)
    And I enter Category as "Food" (#category)
    And I enter Description as "Lunch" (#description)
    And I click the Add expense button (#add-btn)
    Then the new expense appears in the list with amount displayed as INR "₹12.34"
    And the stored amountCents for the new expense is 1234 (API-level verification)
    And the form resets after a successful add

  # Note: <input type="date"> cannot hold 2025-02-30 or 2025-3-1 (the browser reports an empty value), so the
  # impossible-date rows are verified at API level (POST /expenses); in the browser only the empty row applies.
  @validation @AC4 @negative @api
  Scenario Outline: Date missing or invalid shows a date field error
    When I enter Amount as "10.00" in the Amount field (#amount)
    And I enter Date as "<date>" (#date)
    And I enter Category as "Food" (#category)
    And I click the Add expense button (#add-btn)
    Then I see the date error message "<expectedError>" (#date-error)
    And no new expense is added to the list

    Examples:
      | date       | expectedError                            |
      |            | Date is required.                         |
      | 2025-02-30 | Enter a valid date as YYYY-MM-DD.         |
      | 2023-02-29 | Enter a valid date as YYYY-MM-DD.         |
      | 2025-3-1   | Enter a valid date as YYYY-MM-DD.         |

  @validation @AC5 @negative
  Scenario Outline: Category missing or too long shows a category field error
    When I enter Amount as "10.00" in the Amount field (#amount)
    And I enter Date as "2025-03-14" (#date)
    And I enter Category as "<category>" (#category)
    And I click the Add expense button (#add-btn)
    Then I see the category error message "<expectedError>" (#category-error)
    And no new expense is added to the list

    Examples:
      | category                                                  | expectedError                                   |
      |                                                           | Category is required.                            |
      | (51 x "A") | Category must be at most 50 characters.         |

  @validation @AC6 @negative
  Scenario: Description longer than 200 characters shows an error
    When I enter Amount as "10.00" in the Amount field (#amount)
    And I enter Date as "2025-03-14" (#date)
    And I enter Category as "Food" (#category)
    And I enter a Description of 201 characters (#description)
    And I click the Add expense button (#add-btn)
    Then I see the description error message "Description must be at most 200 characters." (#description-error)
    And no new expense is added to the list
