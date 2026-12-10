Feature: Crash screen
  As a user
  I want to see an error screen when the application can't be loaded
  So that I know that something went wrong instead of waiting forever

  Scenario: crash screen when the user context can't be loaded
    Given "Admin" creates following user using API
      | id    |
      | Alice |
    And "Alice" logs in
    When "Alice" cannot load the spaces
    And "Alice" reloads the page
    Then "Alice" should see the crash screen
