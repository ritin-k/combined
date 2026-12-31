async function generateReport() {
  const { generate } = await import('multiple-cucumber-html-reporter');

  await generate({
    jsonDir: 'reports/json/',
    reportPath: 'reports/html/',
    openReportInBrowser: !process.env.CI,
    saveCollectedJSON: true,
    pageFooter: '<p align="center">This is Run Team Automation Report</p>',
    pageTitle: 'MuleSoft Run Team Automation Report',
    reportName: 'MuleSoft Run Team Test Case Report',
    displayDuration: true,
    metadata: {
      browser: {
        name: 'chrome',
        version: '120',
      },
      device: process.env.CI ? 'GitHub Actions runner' : 'Local test machine',
      platform: {
        name: process.env.RUNNER_OS || process.platform,
        version: process.env.ImageOS || 'local',
      },
    },
  });
}

generateReport().catch((error) => {
  console.error('Failed to generate the Cucumber HTML report:', error);
  process.exitCode = 1;
});
