Feature: POST Create Post API

  Scenario Outline: <scenario> POST post
    Given I configure a POST request for the <scenario> scenario with post ID <postId>, title "<title>", body "<body>", and user ID <userId>
    When the request is sent
    Then the response status code should be <status>
    And the response body should match the <scenario> scenario data

    Examples:
      | scenario | postId | title              | body                 | userId | status |
      | positive | 1      | API Automation POC  | Create a sample post  | 1      | 201    |
      | positive | 2      | First sample post   | Create the first post | 2      | 201    |
      | positive | 3      | Second sample post  | Create the second post| 3      | 201    |
      | positive | 4      | Third sample post   | Create the third post | 4      | 201    |
      | positive | 5      | Fourth sample post  | Create the fourth post| 5      | 201    |
      | negative | 6      |                     |                       | 0      | 404    |
      | negative | 7      |                     |                       | 0      | 404    |
      | negative | 8      |                     |                       | 0      | 404    |
      | negative | 9      |                     |                       | 0      | 404    |
      | negative | 10     |                     |                       | 0      | 404    |