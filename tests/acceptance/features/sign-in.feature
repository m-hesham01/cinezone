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
  Scenario: Signing out ends the session
    Given Layla is signed in
    And she is signed in on another device
    When she signs out
    Then that session's refresh token no longer works
    And her other device stays signed in

  Scenario: A made-up refresh token gives nothing away
    When anyone presents a made-up refresh token
    Then they are told to sign in again

  @inbox
  Scenario: Confirming an email takes the password too
    Given Layla has an unused confirmation link
    When she opens it and enters her password
    Then her email is confirmed and she is signed in

  @inbox
  Scenario: A stranger can't slip their password into her account
    Given Layla has an unused confirmation link
    And someone signed up again with her email before she confirmed it
    When she opens the newest link and enters her own password
    Then the email isn't confirmed
    And nobody can sign in with either password
