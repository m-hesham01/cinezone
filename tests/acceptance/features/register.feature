Feature: US-01 Register

  Scenario: New moviegoer registers
    Given no account exists for Layla
    When she registers with a valid password
    Then she sees "Check your email to finish signing up"

  Scenario: Registering an email that already exists reveals nothing
    Given an account exists for Layla
    When someone registers with that email
    Then they see the same "Check your email to finish signing up" message, in about the same time

  Scenario Outline: A registration that isn't valid is refused
    When someone registers with the email "<email>" and the password "<password>"
    Then the answer is a generic 400

    Examples:
      | email             | password          |
      | layla             | a-long-password   |
      | layla@example.com | too-short         |
