Feature: US-01 Register

  Scenario: New moviegoer registers
    Given no account exists for Layla
    When she registers with a valid password
    Then she sees "Check your email to finish signing up"

  Scenario: Registering an email that already exists reveals nothing
    Given an account exists for Layla
    When someone registers with that email
    Then they see the same "Check your email to finish signing up" message, in about the same time

  # Emails go to a test inbox that only answers on the machine it runs on.
  @inbox
  Scenario: The owner hears about a second sign-up
    Given Layla has confirmed her account
    When someone registers with that email
    Then she gets an email saying someone tried to sign up with her address

  @inbox
  Scenario: The emailed code confirms her email once
    Given Layla has signed up and been emailed a 6-digit code
    When she enters the code
    Then her email is confirmed and she is signed in
    And the code doesn't work again

  @inbox
  Scenario: Too many wrong codes
    Given Layla has signed up and been emailed a 6-digit code
    When a wrong code is entered 5 times
    Then the first code no longer works
    And the new code in her inbox does

  @inbox
  Scenario: Asking for a new code replaces the old one
    Given Layla has signed up and been emailed a 6-digit code
    When she asks for a new code
    Then the first code no longer works
    And the new code in her inbox does

  @inbox
  Scenario: A stranger can't slip their password into her account
    Given Layla has signed up and been emailed a 6-digit code
    And someone else signed up with her email since
    When she enters the newest code
    Then her email isn't confirmed, and she is told to get a new code

  Scenario: Nobody can keep asking for codes
    Given Layla's email has had 5 codes this hour
    When she asks for a new code
    Then she is asked to try again in an hour

  Scenario Outline: A registration that isn't valid is refused
    When someone registers with the email "<email>" and the password "<password>"
    Then the answer is a generic 400

    Examples:
      | email             | password          |
      | layla             | a-long-password   |
      | layla@example.com | too-short         |
