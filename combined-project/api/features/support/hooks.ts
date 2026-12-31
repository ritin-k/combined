
import { Before, After, setDefaultTimeout } from '@cucumber/cucumber';
import { request } from 'playwright';
import { CustomWorld } from './world';

// Allow API requests up to 30 seconds
setDefaultTimeout(30000);

Before(async function (this: CustomWorld) {
  this.apiContext = await request.newContext();
});

After(async function (this: CustomWorld) {
  await this.apiContext?.dispose();
});
