Feature: EN-07 Security baseline

  Scenario Outline: Security headers on every response
    When anyone asks the gateway for "<path>"
    Then the response carries the security headers
    And it doesn't say which framework sent it

    Examples:
      | path             |
      | /api/v1/health   |
      | /api/v1/nowhere  |

  Scenario: A route that doesn't exist gives nothing away
    When anyone asks the gateway for "/api/v1/nowhere"
    Then the answer is a generic 404 with the request ID

  Scenario: The web app only runs its own code
    When anyone opens the web app
    Then the response carries the security headers
    And its content security policy allows no inline code

  Scenario: Any address opens the app, except missing files
    Then the web app answers 200 for "/movies/42"
    And the web app answers 404 for "/_expo/static/js/missing.js"
