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
  Scenario: The confirmation link arrives by email
    Given no account exists for Layla
    When she registers with a valid password
    Then a confirmation link reaches her inbox

  @inbox
  Scenario: The owner hears about a second sign-up
    Given Layla has confirmed her account
    When someone registers with that email
    Then she gets an email saying someone tried to sign up with her address

  @inbox
  Scenario: The confirmation link works once
    Given Layla has an unused confirmation link
    When she opens it and enters her password
    Then her email is confirmed and she is signed in
    And opening the same link again shows the same message as a made-up link

  @inbox
  Scenario: Signing up again sends a new link, and the old one stops working
    Given Layla has an unused confirmation link
    When she registers again and opens the new link
    Then her email is confirmed and she is signed in
    And opening the first link shows the same message as a made-up link

  Scenario: A made-up link gives nothing away
    When someone opens a made-up link
    Then they see "This link has expired or was already used."

  Scenario Outline: A registration that isn't valid is refused
    When someone registers with the email "<email>" and the password "<password>"
    Then the answer is a generic 400

    Examples:
      | email             | password          |
      | layla             | a-long-password   |
      | layla@example.com | too-short         |
