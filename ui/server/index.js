
import express from 'express'
import cors from 'cors'
import dotenv from 'dotenv'

dotenv.config()

const app = express()

app.use(cors({
  origin: process.env.UI_ORIGIN || 'http://localhost:5173'
}))

app.use(express.json({ limit: '20kb' }))

// GitHub configuration
// Token is stored only on the backend.
const githubConfig = {
  token: process.env.GITHUB_TOKEN || '',
  owner: process.env.GITHUB_OWNER || '',
  repo: process.env.GITHUB_REPO || '',
  workflow: process.env.GITHUB_WORKFLOW || 'replica.yml',
  branch: process.env.GITHUB_DEFAULT_BRANCH || 'main'
}

const allowedEnvironments = ['dev', 'tst', 'uat', 'NoEnv']

const allowedChoices = [
  'Full_Suite',
  'GET',
  'POST',
  'PUT',
  'PATCH',
  'DELETE'
]

// Common GitHub API headers
function githubHeaders(token) {
  return {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token}`,
    'X-GitHub-Api-Version': '2022-11-28',
    'Content-Type': 'application/json'
  }
}

// GitHub API error handler
function githubErrorMessage(status, message = '') {
  const lowerMessage = message.toLowerCase()

  if (status === 401) {
    return 'Invalid or expired GitHub token. Create a new token and reconnect.'
  }

  if (status === 403) {
    return 'GitHub denied access. For a fine-grained token, grant Actions: Read and write for this repository. For a classic token, grant the workflow scope. Also check repository Write access and organization approval.'
  }

  if (status === 404) {
    return 'Repository or workflow not found, or the token cannot access it. Verify the owner, repository and workflow filename.'
  }

  if (status === 422) {
    return `GitHub could not process the request. Check that the workflow supports workflow_dispatch and that the branch and inputs are correct. ${message}`
  }

  return `GitHub API error (${status}): ${message || 'Unknown error'}`
}

// Demo CRUD store
let tests = [
  {
    id: 'TC001',
    name: 'Get employee details',
    method: 'GET',
    endpoint: '/api/employees/101',
    expectedStatus: 200,
    description: 'Verify employee details'
  },
  {
    id: 'TC002',
    name: 'Create employee',
    method: 'POST',
    endpoint: '/api/employees',
    expectedStatus: 201,
    description: 'Create a new employee'
  },
  {
    id: 'TC003',
    name: 'Update employee',
    method: 'PATCH',
    endpoint: '/api/employees/101',
    expectedStatus: 200,
    description: 'Update employee details'
  }
]

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true })
})

// Get test cases
app.get('/api/tests', (_req, res) => {
  res.json(tests)
})

// Create test case
app.post('/api/tests', (req, res) => {
  const {
    name,
    method,
    endpoint,
    expectedStatus,
    description = ''
  } = req.body || {}

  if (
    typeof name !== 'string' || !name.trim() ||
    typeof method !== 'string' || !method.trim() ||
    typeof endpoint !== 'string' || !endpoint.trim() ||
    expectedStatus === undefined ||
    expectedStatus === ''
  ) {
    return res.status(400).json({
      error: 'Valid name, method, endpoint and expectedStatus are required.'
    })
  }

  const status = Number(expectedStatus)

  if (!Number.isInteger(status) || status < 100 || status > 599) {
    return res.status(400).json({
      error: 'expectedStatus must be a valid HTTP status code.'
    })
  }

  const test = {
    id: `TC${String(Date.now()).slice(-6)}`,
    name: name.trim(),
    method: method.trim().toUpperCase(),
    endpoint: endpoint.trim(),
    expectedStatus: status,
    description: String(description)
  }

  tests = [test, ...tests]

  res.status(201).json(test)
})

// Update test case
app.put('/api/tests/:id', (req, res) => {
  const index = tests.findIndex(t => t.id === req.params.id)

  if (index < 0) {
    return res.status(404).json({
      error: 'Test case not found.'
    })
  }

  tests[index] = {
    ...tests[index],
    ...req.body,
    id: tests[index].id
  }

  res.json(tests[index])
})

// Delete test case
app.delete('/api/tests/:id', (req, res) => {
  const before = tests.length

  tests = tests.filter(t => t.id !== req.params.id)

  if (tests.length === before) {
    return res.status(404).json({
      error: 'Test case not found.'
    })
  }

  res.status(204).end()
})

// Check GitHub configuration
app.get('/api/github/config', (_req, res) => {
  const configured = Boolean(
    githubConfig.token &&
    githubConfig.owner &&
    githubConfig.repo &&
    githubConfig.workflow
  )

  // Never send the token to the frontend.
  res.json({
    configured,
    owner: githubConfig.owner,
    repo: githubConfig.repo,
    workflow: githubConfig.workflow,
    branch: githubConfig.branch
  })
})

// Connect GitHub
app.post('/api/github/connect', async (req, res) => {
  const {
    token,
    owner,
    repo,
    workflow,
    branch = 'main'
  } = req.body || {}

  const candidateToken =
    typeof token === 'string' ? token.trim() : ''

  const candidateOwner =
    typeof owner === 'string' ? owner.trim() : ''

  const candidateRepo =
    typeof repo === 'string' ? repo.trim() : ''

  const candidateWorkflow =
    typeof workflow === 'string' ? workflow.trim() : ''

  const candidateBranch =
    typeof branch === 'string' ? branch.trim() : 'main'

  const finalToken = candidateToken || githubConfig.token

  if (
    !finalToken ||
    !candidateOwner ||
    !candidateRepo ||
    !candidateWorkflow ||
    !candidateBranch
  ) {
    return res.status(400).json({
      error: 'Token, owner, repository, workflow filename and branch are required.'
    })
  }

  const baseUrl =
    `https://api.github.com/repos/${encodeURIComponent(candidateOwner)}/${encodeURIComponent(candidateRepo)}`

  try {
    // Step 1: Validate repository access
    const repositoryResponse = await fetch(baseUrl, {
      headers: githubHeaders(finalToken)
    })

    if (!repositoryResponse.ok) {
      const detail = await repositoryResponse.text()

      return res.status(repositoryResponse.status).json({
        error: githubErrorMessage(
          repositoryResponse.status,
          detail
        )
      })
    }

    const repository = await repositoryResponse.json()

    // Step 2: Check write access where GitHub exposes permissions
    if (repository.permissions?.push === false) {
      return res.status(403).json({
        error: 'Your GitHub account does not have Write access to this repository.'
      })
    }

    // Step 3: Validate workflow access
    const workflowUrl =
      `${baseUrl}/actions/workflows/${encodeURIComponent(candidateWorkflow)}`

    const workflowResponse = await fetch(workflowUrl, {
      headers: githubHeaders(finalToken)
    })

    if (!workflowResponse.ok) {
      const detail = await workflowResponse.text()

      return res.status(workflowResponse.status).json({
        error: githubErrorMessage(
          workflowResponse.status,
          detail
        )
      })
    }

    const workflowData = await workflowResponse.json()

    if (workflowData.state !== 'active') {
      return res.status(400).json({
        error: 'The GitHub Actions workflow is not active. Enable it in your repository Actions tab.'
      })
    }

    // Save configuration only after successful validation.
    githubConfig.token = finalToken
    githubConfig.owner = candidateOwner
    githubConfig.repo = candidateRepo
    githubConfig.workflow = candidateWorkflow
    githubConfig.branch = candidateBranch

    return res.json({
      message: 'GitHub connected successfully.',
      configured: true,
      owner: githubConfig.owner,
      repo: githubConfig.repo,
      workflow: githubConfig.workflow,
      branch: githubConfig.branch
    })

  } catch (error) {
    console.error('GitHub connection error:', error.message)

    return res.status(502).json({
      error: 'Could not connect to GitHub. Check your internet connection.'
    })
  }
})

// Trigger GitHub Actions workflow
app.post('/api/github/dispatch', async (req, res) => {
  const {
    token,
    owner,
    repo,
    workflow,
    branch
  } = githubConfig

  if (!token || !owner || !repo || !workflow || !branch) {
    return res.status(503).json({
      error: 'GitHub is not connected. Open GitHub Integration and connect first.'
    })
  }

  const {
    environment = 'tst',
    choice = 'Full_Suite'
  } = req.body || {}

  if (!allowedEnvironments.includes(environment)) {
    return res.status(400).json({
      error: 'Invalid environment. Select dev, tst, uat or NoEnv.'
    })
  }

  if (!allowedChoices.includes(choice)) {
    return res.status(400).json({
      error: 'Invalid test selection. Select Full_Suite, GET, POST, PUT, PATCH or DELETE.'
    })
  }

  try {
    const dispatchUrl =
      `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/actions/workflows/${encodeURIComponent(workflow)}/dispatches`

    let dispatchBranch = branch
    let response = await fetch(dispatchUrl, {
      method: 'POST',
      headers: githubHeaders(token),
      body: JSON.stringify({
        ref: dispatchBranch,
        inputs: {
          environment,
          choice
        }
      })
    })

    if (!response.ok) {
      let detail = await response.text()

      if (
        response.status === 422 &&
        dispatchBranch !== '' &&
        detail.includes(`No ref found for: ${dispatchBranch}`)
      ) {
        const repositoryUrl =
          `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`
        const repositoryResponse = await fetch(repositoryUrl, {
          headers: githubHeaders(token)
        })

        if (repositoryResponse.ok) {
          const repository = await repositoryResponse.json()
          const defaultBranch = repository.default_branch

          if (
            typeof defaultBranch === 'string' &&
            defaultBranch &&
            defaultBranch !== dispatchBranch
          ) {
            dispatchBranch = defaultBranch
            response = await fetch(dispatchUrl, {
              method: 'POST',
              headers: githubHeaders(token),
              body: JSON.stringify({
                ref: dispatchBranch,
                inputs: {
                  environment,
                  choice
                }
              })
            })

            if (response.ok) {
              githubConfig.branch = dispatchBranch
            } else {
              detail = await response.text()
            }
          }
        }
      }

      if (response.ok) {
        return res.status(202).json({
          message: `Workflow dispatched on the repository default branch "${dispatchBranch}".`,
          execution: {
            environment,
            choice,
            branch: dispatchBranch,
            workflow,
            status: 'queued',
            createdAt: new Date().toISOString()
          }
        })
      }

      console.error(
        'GitHub workflow dispatch failed:',
        response.status,
        detail
      )

      return res.status(response.status).json({
        error: githubErrorMessage(response.status, detail)
      })
    }

    // GitHub normally returns HTTP 204 when dispatch is accepted.
    return res.status(202).json({
      message: 'GitHub Actions workflow successfully triggered.',
      execution: {
        environment,
        choice,
        branch: dispatchBranch,
        workflow,
        status: 'queued',
        createdAt: new Date().toISOString()
      }
    })

  } catch (error) {
    console.error('Workflow dispatch error:', error.message)

    return res.status(502).json({
      error: 'Could not reach GitHub API. Check your internet connection.'
    })
  }
})

// Get latest GitHub Actions runs
app.get('/api/github/runs', async (_req, res) => {
  const {
    token,
    owner,
    repo,
    workflow
  } = githubConfig

  if (!token || !owner || !repo || !workflow) {
    return res.json({
      runs: [],
      configured: false
    })
  }

  try {
    const runsUrl =
      `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/actions/workflows/${encodeURIComponent(workflow)}/runs?per_page=10`

    const response = await fetch(runsUrl, {
      headers: githubHeaders(token)
    })

    if (!response.ok) {
      const detail = await response.text()

      return res.status(response.status).json({
        error: githubErrorMessage(response.status, detail)
      })
    }

    const data = await response.json()

    return res.json({
      configured: true,
      runs: (data.workflow_runs || []).map(run => ({
        id: run.id,
        name: run.name,
        status: run.status,
        conclusion: run.conclusion,
        branch: run.head_branch,
        url: run.html_url,
        createdAt: run.created_at
      }))
    })

  } catch (error) {
    console.error('GitHub runs error:', error.message)

    return res.status(502).json({
      error: 'Could not retrieve workflow runs from GitHub.'
    })
  }
})

// Start backend
const port = Number(process.env.PORT || 4000)

app.listen(port, () => {
  console.log(
    `API dashboard backend listening on http://localhost:${port}`
  )
})
