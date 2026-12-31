# API Automation Dashboard

A React + TypeScript dashboard starter for an existing Playwright + TypeScript + Cucumber API automation framework.

## Included
- Dark responsive dashboard
- Test case CRUD (create, read, update, delete)
- API endpoint view
- GitHub Actions workflow dispatch from a backend
- Recent GitHub Actions workflow runs and links to run pages
- Interactive charts for execution trends, outcomes and HTTP-method coverage
- Reports area ready to link workflow artifacts

## Requirements
- Node.js 20+
- Existing GitHub repository with a workflow that supports `workflow_dispatch`

## Run locally
```bash
npm install
cp .env.example .env
# Edit .env with your GitHub settings and token
npm run dev:all
```
Open http://localhost:5173. Backend runs at http://localhost:4000.

If you are using Windows PowerShell, copy the environment file with:
```powershell
Copy-Item .env.example .env
```

## GitHub workflow requirements
The backend dispatch endpoint sends this input:
```yaml
on:
  workflow_dispatch:
    inputs:
      environment:
        description: Target environment
        required: true
        default: tst
        type: choice
        options:
          - dev
          - tst
          - uat
          - NoEnv
      choice:
        description: Test suite to execute
        required: true
        default: Full_Suite
        type: choice
        options:
          - Full_Suite
          - GET
          - POST
          - PUT
          - PATCH
          - DELETE
```
The workflow must use `choice` to select the matching tests; if it ignores this
input, every dispatch can run the full suite. The workflow filename must match
`GITHUB_WORKFLOW` exactly.
If the legacy `master` branch is missing, the backend retries the dispatch once
using the repository's default branch and saves that branch for later runs.

Example:
```yaml
name: API Automation
on:
  workflow_dispatch:
    inputs:
      environment:
        description: Target environment
        required: true
        default: tst
        type: choice
        options: [dev, tst, uat, NoEnv]
      choice:
        description: Test suite
        required: true
        default: Full_Suite
        type: choice
        options: [Full_Suite, GET, POST, PUT, PATCH, DELETE]
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
      - run: npm ci
      # Use your framework's filtering mechanism to execute inputs.choice.
      - run: npm test
```

## Token permissions
Use a fine-grained personal access token restricted to the framework repository. Grant:
- Actions: Read and write (validate and dispatch workflows, inspect workflow runs)
- Contents: Read-only (if required for repository metadata)

For a classic personal access token, grant the `workflow` scope. The token must
also have access to the target repository.

Store it only in the backend `.env` file or deployment secret manager. Never add it to React code, a `VITE_*` variable, source control, or browser storage.

## Important integration notes
- The CRUD API currently uses an in-memory demo store. Data resets when the backend restarts. Add SQLite/PostgreSQL or your approved data store before team/production use.
- This starter stores test case definitions; it does not automatically generate or modify Cucumber `.feature` files. A mapping layer is needed to connect UI definitions to executable framework scenarios.
- GitHub Actions workflow dispatch returns HTTP 204 on success. The UI displays the accepted dispatch and polls GitHub for its run and status.
- The Reports page currently links to workflow runs. To download/open the actual Multiple Cucumber HTML report, update your workflow to upload the report directory as an artifact, then add artifact retrieval or publish the report to a secured static location.
- Add authentication, HTTPS, rate limiting, audit logging and restrictive CORS before deploying the backend.
