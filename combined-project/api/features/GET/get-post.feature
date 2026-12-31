
Feature: GET Post API

  Scenario Outline: <scenario> GET post
    Given I configure a GET request for the <scenario> scenario with post ID <postId>, title "<title>", body "<body>", and user ID <userId>
    When the request is sent
    Then the response status code should be <status>
    And the response body should match the <scenario> scenario data

    Examples:
      | scenario | postId | title | body | userId | status |
      | positive | 1      |       |      | 1      | 200    |
      | positive | 2      |       |      | 1      | 200    |
      | positive | 3      |       |      | 1      | 200    |
      | positive | 4      |       |      | 1      | 200    |
      | positive | 5      |       |      | 1      | 200    |
      | negative | 999    |       |      | 0      | 404    |
      | negative | 998    |       |      | 0      | 404    |
      | negative | 997    |       |      | 0      | 404    |
      | negative | 996    |       |      | 0      | 404    |
      | negative | 995    |       |      | 0      | 404    |

