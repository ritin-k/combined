import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from 'chai';
import { CustomWorld } from '../support/world';

const httpMethods = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as const;
type HttpMethod = typeof httpMethods[number];

Given(
  'I configure a {word} request for the {word} scenario with post ID {int}, title {string}, body {string}, and user ID {int}',
  function (
    this: CustomWorld,
    method: string,
    scenario: string,
    postId: number,
    title: string,
    body: string,
    userId: number
  ) {
    const normalizedMethod = method.toUpperCase();
    const validMethod = httpMethods.find((candidate) => candidate === normalizedMethod);
    if (!validMethod) {
      throw new Error(`Unsupported HTTP method: ${method}`);
    }

    const normalizedScenario = scenario.toLowerCase();
    if (normalizedScenario !== 'positive' && normalizedScenario !== 'negative') {
      throw new Error(`Unsupported scenario type: ${scenario}`);
    }

    this.method = validMethod;
    this.scenario = normalizedScenario;
    this.postId = postId;
    this.endpoint =
      normalizedScenario === 'negative'
        ? 'https://jsonplaceholder.typicode.com/invalid'
        : validMethod === 'POST'
          ? 'https://jsonplaceholder.typicode.com/posts'
          : `https://jsonplaceholder.typicode.com/posts/${postId}`;
    this.postData = { title, body, userId };
  }
);

When('the request is sent', async function (this: CustomWorld) {
  switch (this.method) {
    case 'GET':
      this.response = await this.apiContext.get(this.endpoint);
      break;
    case 'POST':
      this.response = await this.apiContext.post(this.endpoint, { data: this.postData });
      break;
    case 'PUT':
      this.response = await this.apiContext.put(this.endpoint, { data: this.postData });
      break;
    case 'PATCH':
      this.response = await this.apiContext.patch(this.endpoint, { data: { title: this.postData.title } });
      break;
    case 'DELETE':
      this.response = await this.apiContext.delete(this.endpoint);
      break;
  }
});

Then('the response status code should be {int}', function (this: CustomWorld, statusCode: number) {
  expect(this.response.status()).to.equal(statusCode);
});

Then(
  'the request post ID should equal {int}',
  function (this: CustomWorld, expectedPostId: number) {
    expect(this.postId).to.equal(expectedPostId);
  }
);

Then(
  'the response post ID should equal {int} for successful responses',
  async function (this: CustomWorld, expectedPostId: number) {
    if (!this.response.ok()) {
      return;
    }

    const responseBody = await this.response.json();
    expect(responseBody.id).to.equal(expectedPostId);
  }
);

Then('the response body should match the {word} scenario data', async function (
  this: CustomWorld,
  scenario: string
) {
  if (scenario.toLowerCase() === 'negative' || this.method === 'DELETE') {
    return;
  }

  const responseBody = await this.response.json();
  if (this.method === 'GET') {
    expect(responseBody.id).to.equal(this.postId);
    expect(responseBody.title).to.be.a('string').and.not.empty;
  } else {
    expect(responseBody.title).to.equal(this.postData.title);
    expect(responseBody.id).to.exist;
  }
});
