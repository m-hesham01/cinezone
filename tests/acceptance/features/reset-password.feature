Feature: US-30 Reset a forgotten password

  @inbox
  Scenario: Choosing a new password
    Given Layla is signed in and has asked to reset her password
    When she enters the emailed code with a new password
    Then a new session starts
    And only her new password works
    And the session she had before is over
    And that code can't be used again

  @inbox
  Scenario: Guessing the code
    Given Layla is signed in and has asked to reset her password
    When someone enters a wrong reset code 5 times
    Then she is emailed a new reset code
    And her old password still works

  Scenario: Resetting for an email that has no account
    When someone asks to reset the password of an email that has no account
    Then they are told to sign up first
