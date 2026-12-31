async function generateReport() {
  const { generate } = await import('multiple-cucumber-html-reporter');

  await generate({
    jsonDir: 'reports/json/',
    reportPath: 'reports/html-multiple/',
    openReportInBrowser: false,
    saveCollectedJSON: true,
    pageFooter: '<p align="center">API Automation Cucumber Report</p>',
    pageTitle: 'API Automation Cucumber Report',
    reportName: 'API Automation Test Execution Report',
    displayDuration: true,
    metadata: {
      browser: {
        name: 'Node.js',
        version: process.version,
      },
      device: process.env.CI ? 'GitHub Actions runner' : 'Local test machine',
      platform: {
        name: process.env.RUNNER_OS || process.platform,
        version: process.env.ImageOS || process.arch,
      },
    },
  });
}

generateReport().catch((error) => {
  console.error('Failed to generate the Cucumber HTML report:', error);
  process.exitCode = 1;
});
