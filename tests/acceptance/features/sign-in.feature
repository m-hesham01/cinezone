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

  Scenario: Signing in with an email that has no account
    When someone signs in with an email that has no account
    Then they are told there is no account with it yet

  @inbox
  Scenario: Signing in with a wrong password
    Given Layla has an account with a confirmed email
    When someone signs in with a wrong password for it
    Then they see "Invalid email or password"

  @inbox
  Scenario: Signing in before confirming the email
    Given Layla has signed up but not confirmed her email
    When she signs in
    Then she is emailed a new code, which signs her in

  @inbox
  Scenario: Access token refresh
    Given Layla is signed in
    When the app calls the API with her refresh token
    Then she gets a new access token and a new refresh token
    And the old refresh token no longer works

  @inbox
  Scenario: A stolen refresh token is reused
    Given Layla is signed in
    And her refresh token was already used once
    When anyone presents it again
    Then every token from that sign-in stops working

  @inbox
  Scenario: Staying signed in from a browser
    Given Layla signed in from a browser
    When the browser sends her cookie back
    Then she gets a new access token, and a new cookie

  @inbox
  Scenario: Staying signed in
    Given Layla has an account with a confirmed email
    When she signs in from a browser
    Then the browser keeps her cookie after it is closed

  @inbox
  Scenario: Signing in on a shared computer
    Given Layla has an account with a confirmed email
    When she signs in from a browser without "Keep me signed in"
    Then the browser forgets her cookie when it is closed
    And it still does after her session is renewed

  @inbox
  Scenario: Signing out ends the session
    Given Layla is signed in
    And she is signed in on another device
    When she signs out
    Then that session's refresh token no longer works
    And her other device stays signed in

  Scenario: A made-up refresh token gives nothing away
    When anyone presents a made-up refresh token
    Then they are told to sign in again
