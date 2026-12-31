
module.exports = {
  default: {
    requireModule: ['ts-node/register'],

    require: [
      'features/support/**/*.ts',
      'features/step-definitions/**/*.ts'
    ],

    format: [
      'progress',
      'json:reports/json/cucumber-report.json'
    ],

    publishQuiet: true
  }
};
