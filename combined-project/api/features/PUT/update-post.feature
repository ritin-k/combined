Feature: PUT Update Post API

  Scenario Outline: <scenario> PUT post
    Given I configure a PUT request for the <scenario> scenario with post ID <postId>, title "<title>", body "<body>", and user ID <userId>
    When the request is sent
    Then the response status code should be <status>
    And the response body should match the <scenario> scenario data
    And the request post ID should equal <expectedPostId>
    And the response post ID should equal <expectedPostId> for successful responses

    Examples:
      | scenario | postId | expectedPostId | title              | body             | userId | status |
      | positive | 1      | 1              | API Automation POC  | Replace post 1    | 1      | 200    |
      | positive | 2      | 2              | Updated post 2      | Replace post 2    | 2      | 200    |
      | positive | 3      | 3              | Updated post 3      | Replace post 3    | 3      | 200    |
      | positive | 4      | 4              | Updated post 4      | Replace post 4    | 4      | 200    |
      | positive | 5      | 5              | Updated post 5      | Replace post 5    | 5      | 200    |
      | negative | 999999 | 999999         |                     |                   | 0      | 404    |
      | negative | 999998 | 999998         |                     |                   | 0      | 404    |
      | negative | 999997 | 999997         |                     |                   | 0      | 404    |
      | negative | 999996 | 999996         |                     |                   | 0      | 404    |
      | negative | 999995 | 999995         |                     |                   | 0      | 404    |