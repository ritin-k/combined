Feature: PATCH Update Post API

  Scenario Outline: <scenario> PATCH post
    Given I configure a PATCH request for the <scenario> scenario with post ID <postId>, title "<title>", body "<body>", and user ID <userId>
    When the request is sent
    Then the response status code should be <status>
    And the response body should match the <scenario> scenario data

    Examples:
      | scenario | postId | title              | body | userId | status |
      | positive | 1      | Updated post title 1 |      | 1  | 200 |
      | positive | 2      | Updated post title 2 |      | 2  | 200 |
      | positive | 3      | Updated post title 3 |      | 3  | 200 |
      | positive | 4      | Updated post title 4 |      | 4  | 200 |
      | positive | 5      | Updated post title 5 |      | 5  | 200 |
      | negative | 999    |                      |      | 0  | 404 |
      | negative | 998    |                      |      | 0  | 404 |
      | negative | 997    |                      |      | 0  | 404 |
      | negative | 996    |                      |      | 0  | 404 |
      | negative | 995    |                      |      | 0  | 404 |
