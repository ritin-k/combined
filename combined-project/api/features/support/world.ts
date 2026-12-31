import { setWorldConstructor, World } from '@cucumber/cucumber';
import { APIRequestContext, APIResponse } from 'playwright';

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export class CustomWorld extends World {
  apiContext!: APIRequestContext;
  response!: APIResponse;
  endpoint!: string;
  method!: HttpMethod;
  scenario!: 'positive' | 'negative';
  postId!: number;
  postData!: { title: string; body: string; userId: number };
}

setWorldConstructor(CustomWorld);