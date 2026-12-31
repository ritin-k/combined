# API Automation (combined project)

- `api/`: Playwright + Cucumber + TypeScript tests
- `ui/`: React dashboard and its Express backend
- `.github/workflows/replica.yml`: runs the tests

## Run
Needs Node.js 22.

    npm run setup            # install both
    npm test                 # run API tests
    cp ui/.env.example ui/.env   # then fill in your GitHub details
    npm run ui               # dashboard at http://localhost:5173

Never commit `ui/.env`; it holds your GitHub token.
