Feature: EN-01 Walking skeleton

  Scenario: The whole stack is up
    When anyone asks the gateway for its health
    Then the answer is 200 with the status "ok"
