Feature: US-02 Sign in and stay signed in

  @inbox
  Scenario: Signing in with the right password
    Given Layla has an account with a confirmed email
    When she signs in
    Then she gets an access token that works for 15 minutes
    And she gets a refresh token

  @inbox
  Scenario: In a browser, scripts never see the refresh token
    Given Layla has an account with a confirmed email
    When she signs in from a browser
    Then the refresh token only comes in a cookie that scripts can't read

  @inbox
  Scenario: Wrong password and unknown email look the same
    Given Layla has an account with a confirmed email
    When someone signs in with a wrong password for it
    And someone signs in with an email that has no account
    Then both get "Email or password is incorrect" in about the same time

  Scenario: An unconfirmed email looks the same too
    Given Layla has signed up but not confirmed her email
    When she signs in
    And someone signs in with an email that has no account
    Then both get "Email or password is incorrect" in about the same time
