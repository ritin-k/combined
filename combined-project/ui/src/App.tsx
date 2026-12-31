import { useEffect, useMemo, useState } from 'react'
import {
  Activity, BarChart3, Bell, Check, CheckCircle2, ChevronDown, CircleHelp, Clock3,
  Code2, GitBranch, Github, GitPullRequest, LayoutDashboard, ListChecks, Menu,
  Play, Plus, RefreshCw, Search, Settings, ShieldCheck, Trash2, Workflow, X,
  Pencil, ExternalLink, FileText, Server, Zap
} from 'lucide-react'
import {
  ResponsiveContainer, AreaChart, Area, CartesianGrid, XAxis, YAxis,
  Tooltip, BarChart, Bar, PieChart, Pie, Cell, Legend
} from 'recharts'

type TestCase = {
  id: string
  name: string
  method: string
  endpoint: string
  expectedStatus: number
  description: string
}

type Run = {
  id: string | number
  name?: string
  status: string
  conclusion?: string | null
  branch?: string
  url?: string
  createdAt: string
}

const API = import.meta.env.VITE_API_URL || 'http://localhost:4000'

const initialTests: TestCase[] = [
  { id: 'TC001', name: 'Get employee details', method: 'GET', endpoint: '/api/employees/101', expectedStatus: 200, description: 'Verify employee details' },
  { id: 'TC002', name: 'Create employee', method: 'POST', endpoint: '/api/employees', expectedStatus: 201, description: 'Create a new employee' },
  { id: 'TC003', name: 'Update employee', method: 'PATCH', endpoint: '/api/employees/101', expectedStatus: 200, description: 'Update employee details' },
  { id: 'TC004', name: 'Replace employee', method: 'PUT', endpoint: '/api/employees/101', expectedStatus: 200, description: 'Replace employee information' },
  { id: 'TC005', name: 'Delete employee', method: 'DELETE', endpoint: '/api/employees/101', expectedStatus: 204, description: 'Delete an employee' }
]

const nav = [
  ['Overview', LayoutDashboard],
  ['API Management', Server],
  ['Test Cases', ListChecks],
  ['Test Execution', Play],
  ['Reports', BarChart3],
  ['GitHub Integration', Github],
  ['Settings', Settings]
] as const

const executionTrend = [
  { day: 'Mon', passed: 18, failed: 3 },
  { day: 'Tue', passed: 23, failed: 2 },
  { day: 'Wed', passed: 20, failed: 4 },
  { day: 'Thu', passed: 27, failed: 2 },
  { day: 'Fri', passed: 25, failed: 3 },
  { day: 'Sat', passed: 31, failed: 1 },
  { day: 'Sun', passed: 28, failed: 2 }
]

const methodBreakdown = [
  { method: 'GET', count: 12 },
  { method: 'POST', count: 8 },
  { method: 'PUT', count: 5 },
  { method: 'PATCH', count: 6 },
  { method: 'DELETE', count: 4 }
]

const outcomeData = [
  { name: 'Passed', value: 82 },
  { name: 'Failed', value: 12 },
  { name: 'Skipped', value: 6 }
]

const chartColors = ['#8b75f5', '#35c58b', '#e5a84b', '#59a9e8', '#d17be8']
const methodClass = (m: string) => `method method-${m.toLowerCase()}`
const fmtDate = (s: string) => new Date(s).toLocaleString()

export default function App() {
  const [page, setPage] = useState('Overview')
  const [tests, setTests] = useState<TestCase[]>(initialTests)
  const [runs, setRuns] = useState<Run[]>([])
  const [pendingDispatch, setPendingDispatch] = useState<{
    startedAt: number
    existingRunIds: Array<string | number>
    run: Run
  } | null>(null)

  const [githubConfigured, setGithubConfigured] = useState(false)
  const [repo, setRepo] = useState('Not configured')
  const [branch, setBranch] = useState('main')

  // GitHub connection form
  const [owner, setOwner] = useState('')
  const [repoName, setRepoName] = useState('')
  const [workflow, setWorkflow] = useState('replica.yml')
  const [githubToken, setGithubToken] = useState('')

  // Workflow inputs
  const [environment, setEnvironment] = useState('tst')
  const [testChoice, setTestChoice] = useState('Full_Suite')

  const [connectingGithub, setConnectingGithub] = useState(false)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('All')
  const [modal, setModal] = useState(false)
  const [editing, setEditing] = useState<TestCase | null>(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')

  const [form, setForm] = useState({
    name: '',
    method: 'GET',
    endpoint: '',
    expectedStatus: '200',
    description: ''
  })

  async function load() {
    try {
      const [t, c, r] = await Promise.all([
        fetch(`${API}/api/tests`),
        fetch(`${API}/api/github/config`),
        fetch(`${API}/api/github/runs`)
      ])

      if (t.ok) {
        setTests(await t.json())
      }

      if (c.ok) {
        const data = await c.json()
        setGithubConfigured(data.configured)
        setRepo(data.configured ? `${data.owner}/${data.repo}` : 'Not configured')
        setOwner(data.owner || '')
        setRepoName(data.repo || '')
        setWorkflow(data.workflow || 'replica.yml')
        setBranch(data.branch || 'main')
      }

      if (r.ok) {
        const data = await r.json()
        setRuns(data.runs || [])
      }
    } catch {
      // Demo mode remains usable if backend is not running.
    }
  }

  useEffect(() => {
    void load()
  }, [])

  const hasActiveRuns = runs.some(run =>
    ['queued', 'in_progress', 'waiting', 'pending'].includes(run.status)
  )

  useEffect(() => {
    if (!pendingDispatch && !hasActiveRuns) return

    let cancelled = false
    const refreshRuns = async () => {
      try {
        const response = await fetch(`${API}/api/github/runs`)
        const data = await response.json()

        if (!response.ok) {
          throw new Error(data.error || 'Unable to refresh workflow runs.')
        }

        if (cancelled) return

        const nextRuns: Run[] = data.runs || []
        setRuns(nextRuns)

        if (pendingDispatch) {
          const matchingRun = nextRuns.some(run =>
            !pendingDispatch.existingRunIds.includes(run.id) &&
            run.branch === pendingDispatch.run.branch &&
            Date.parse(run.createdAt) >= pendingDispatch.startedAt - 30000
          )

          if (matchingRun) {
            setPendingDispatch(null)
          } else if (Date.now() - pendingDispatch.startedAt > 120000) {
            setPendingDispatch(null)
            setNotice(
              'GitHub accepted the dispatch, but no matching workflow run appeared. Check the workflow file and Actions permissions.'
            )
          }
        }
      } catch (err) {
        if (!cancelled) {
          setNotice(
            err instanceof Error
              ? `Unable to refresh GitHub workflow runs: ${err.message}`
              : 'Unable to refresh GitHub workflow runs.'
          )
        }
      }
    }

    const timer = window.setInterval(() => {
      void refreshRuns()
    }, 5000)

    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [hasActiveRuns, pendingDispatch])

  const filtered = useMemo(() => tests.filter(t => {
    const matchesSearch =
      `${t.id} ${t.name} ${t.endpoint}`
        .toLowerCase()
        .includes(search.toLowerCase())

    return matchesSearch && (filter === 'All' || t.method === filter)
  }), [tests, search, filter])

  function openAdd() {
    setEditing(null)
    setForm({
      name: '',
      method: 'GET',
      endpoint: '',
      expectedStatus: '200',
      description: ''
    })
    setModal(true)
  }

  function openEdit(t: TestCase) {
    setEditing(t)
    setForm({
      name: t.name,
      method: t.method,
      endpoint: t.endpoint,
      expectedStatus: String(t.expectedStatus),
      description: t.description
    })
    setModal(true)
  }

  async function saveTest(e: React.FormEvent) {
    e.preventDefault()

    const payload = {
      ...form,
      expectedStatus: Number(form.expectedStatus)
    }

    try {
      const response = await fetch(
        `${API}/api/tests${editing ? `/${editing.id}` : ''}`,
        {
          method: editing ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        }
      )

      if (!response.ok) {
        throw new Error('Backend did not accept the change')
      }

      await load()
    } catch {
      if (editing) {
        setTests(prev =>
          prev.map(t => t.id === editing.id ? { ...t, ...payload } : t)
        )
      } else {
        setTests(prev => [
          { ...payload, id: `TC${String(Date.now()).slice(-6)}` },
          ...prev
        ])
      }
    }

    setModal(false)
    setNotice(editing ? 'Test case updated.' : 'Test case created.')
  }

  async function deleteTest(id: string) {
    if (!confirm(`Delete ${id}? This cannot be undone.`)) return

    try {
      await fetch(`${API}/api/tests/${id}`, { method: 'DELETE' })
    } catch {
      // Local fallback
    }

    setTests(prev => prev.filter(t => t.id !== id))
    setNotice(`${id} deleted.`)
  }

  // Connect dashboard to GitHub
  async function connectGithub(e: React.FormEvent) {
    e.preventDefault()

    setConnectingGithub(true)
    setNotice('')

    try {
      const response = await fetch(`${API}/api/github/connect`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: githubToken,
          owner,
          repo: repoName,
          workflow,
          branch
        })
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'GitHub connection failed.')
      }

      setGithubToken('')
      setGithubConfigured(true)
      setRepo(`${owner}/${repoName}`)

      setNotice(
        'GitHub connected successfully. Your token was cleared from the form.'
      )

      await load()

    } catch (err) {
      setNotice(
        err instanceof Error
          ? err.message
          : 'Unable to connect GitHub.'
      )
    } finally {
      setConnectingGithub(false)
    }
  }

  // Trigger GitHub Actions
  async function runWorkflow(type = testChoice) {
    setBusy(true)
    setNotice('')
    const startedAt = Date.now()

    try {
      const response = await fetch(`${API}/api/github/dispatch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          environment,
          choice: type
        })
      })

      const data = await response.json()

      if (!response.ok) {
        let detailMessage = ''
        if (typeof data.detail === 'string' && data.detail) {
          try {
            const detail = JSON.parse(data.detail)
            detailMessage = typeof detail.message === 'string'
              ? detail.message
              : data.detail
          } catch {
            detailMessage = data.detail
          }
        }

        throw new Error(
          [data.error || 'Workflow dispatch failed', detailMessage]
            .filter(Boolean)
            .join(' ')
        )
      }

      setPendingDispatch({
        startedAt,
        existingRunIds: runs.map(run => run.id),
        run: {
          id: `dispatch-${startedAt}`,
          name: `Waiting for GitHub · ${type} · ${environment}`,
          status: 'queued',
          branch,
          createdAt: new Date(startedAt).toISOString()
        }
      })

      setNotice(
        data.message ||
        'GitHub Actions accepted the dispatch. The dashboard will update its run status automatically.'
      )

      await load()

    } catch (err) {
      setNotice(
        err instanceof Error
          ? err.message
          : 'Unable to start workflow.'
      )
    } finally {
      setBusy(false)
    }
  }

  const visibleRuns = pendingDispatch
    ? [pendingDispatch.run, ...runs]
    : runs
  const passed = visibleRuns.filter(r => r.conclusion === 'success').length
  const failed = visibleRuns.filter(r => r.conclusion === 'failure').length
  const latest = visibleRuns[0]

  const stats = [
    {
      label: 'Test cases',
      value: tests.length,
      icon: ListChecks,
      note: 'Configured in dashboard'
    },
    {
      label: 'Workflow runs',
      value: visibleRuns.length,
      icon: Workflow,
      note: 'Latest 10 from GitHub'
    },
    {
      label: 'Successful runs',
      value: passed,
      icon: CheckCircle2,
      note: 'GitHub conclusion: success'
    },
    {
      label: 'Failed runs',
      value: failed,
      icon: Activity,
      note: 'GitHub conclusion: failure'
    }
  ]

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-mark"><Code2 size={21}/></div>
        <div>
          <strong>TestPilot</strong>
          <span>API AUTOMATION</span>
        </div>
      </div>

      <div className="workspace-label">
        WORKSPACE <ChevronDown size={13}/>
      </div>

      <div className="workspace">
        <div className="workspace-icon">A</div>
        <div>
          <b>Automation Project</b>
          <small>Personal workspace</small>
        </div>
      </div>

      <div className="nav-label">MENU</div>

      <nav>
        {nav.map(([label, Icon]) => (
          <button
            key={label}
            className={`nav-item ${page === label ? 'active' : ''}`}
            onClick={() => setPage(label)}
          >
            <Icon size={17}/>
            <span>{label}</span>
            {label === 'GitHub Integration' &&
              <i className={githubConfigured ? 'dot green' : 'dot'}/>
            }
          </button>
        ))}
      </nav>

      <div className="sidebar-bottom">
        <div className="help-card">
          <CircleHelp size={18}/>
          <b>Need a hand?</b>
          <p>Review your integration setup and workflow configuration.</p>
          <button onClick={() => setPage('Settings')}>
            Open settings <span>→</span>
          </button>
        </div>

        <div className="profile">
          <div className="avatar">RK</div>
          <div>
            <b>Project Admin</b>
            <small>Workspace owner</small>
          </div>
          <ChevronDown size={15}/>
        </div>
      </div>
    </aside>

    <main className="main">
      <header className="topbar">
        <div className="breadcrumb">
          <span>Workspace</span>
          <b>/</b>
          <strong>{page}</strong>
        </div>

        <div className="top-actions">
          <span className={`connection ${githubConfigured ? 'connected' : ''}`}>
            <i/>
            {githubConfigured ? 'GitHub connected' : 'GitHub not configured'}
          </span>
          <button className="icon-button" aria-label="Notifications">
            <Bell size={18}/>
          </button>
          <div className="avatar small">RK</div>
        </div>
      </header>

      <div className="content">
        {notice && (
          <div className="notice">
            <Check size={16}/>
            {notice}
            <button onClick={() => setNotice('')}>
              <X size={15}/>
            </button>
          </div>
        )}

        {page === 'Overview' && <>
          <div className="page-heading">
            <div>
              <div className="eyebrow">PROJECT OVERVIEW</div>
              <h1>Good morning, Ritin <span>✦</span></h1>
              <p>Here’s what’s happening with your API automation framework.</p>
            </div>
            <button className="primary" onClick={() => setPage('Test Execution')}>
              <Play size={16} fill="currentColor"/> Run tests
            </button>
          </div>

          <div className="stats-grid">
            {stats.map(s => (
              <div className="stat-card" key={s.label}>
                <div className="stat-top">
                  <span>{s.label}</span>
                  <div className="stat-icon"><s.icon size={18}/></div>
                </div>
                <strong>{s.value}</strong>
                <small>{s.note}</small>
              </div>
            ))}
          </div>

          <div className="section-grid">
            <section className="panel">
              <div className="panel-heading">
                <div>
                  <h2>Recent workflow runs</h2>
                  <p>Latest executions from GitHub Actions</p>
                </div>
                <button
                  className="text-button"
                  onClick={() => {
                    setPage('Test Execution')
                    void load()
                  }}
                >
                  View all <span>→</span>
                </button>
              </div>

              {visibleRuns.length
                ? <div className="run-list">
                    {visibleRuns.slice(0, 5).map(r => <RunRow key={r.id} run={r}/>)}
                  </div>
                : <Empty
                    icon={Workflow}
                    title="No workflow runs yet"
                    text="Trigger your first run from Test Execution or connect GitHub in Settings."
                  />
              }
            </section>

            <section className="panel quick-panel">
              <div className="panel-heading">
                <div>
                  <h2>Quick actions</h2>
                  <p>Common project tasks</p>
                </div>
              </div>

              <button className="quick-action" onClick={openAdd}>
                <span className="quick-icon purple"><Plus size={18}/></span>
                <span>
                  <b>Create test case</b>
                  <small>Add an API scenario to your suite</small>
                </span>
                <span className="arrow">→</span>
              </button>

              <button
                className="quick-action"
                onClick={() => setPage('GitHub Integration')}
              >
                <span className="quick-icon dark"><Github size={18}/></span>
                <span>
                  <b>GitHub integration</b>
                  <small>Manage repository and workflow</small>
                </span>
                <span className="arrow">→</span>
              </button>

              <button
                className="quick-action"
                onClick={() => setPage('Reports')}
              >
                <span className="quick-icon blue"><FileText size={18}/></span>
                <span>
                  <b>View reports</b>
                  <small>Inspect test execution results</small>
                </span>
                <span className="arrow">→</span>
              </button>
            </section>
          </div>

          <div className="charts-grid">
            <section className="panel chart-panel">
              <div className="panel-heading">
                <div>
                  <h2>Execution trends</h2>
                  <p>Illustrative weekly passed and failed test counts</p>
                </div>
                <span className="chart-tag">7 days</span>
              </div>
              <div className="chart-area">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={executionTrend}
                    margin={{ top: 8, right: 8, left: -22, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="passedFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#8b75f5" stopOpacity={0.32}/>
                        <stop offset="100%" stopColor="#8b75f5" stopOpacity={0.01}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="#253147" strokeDasharray="3 3" vertical={false}/>
                    <XAxis dataKey="day" tick={{ fill: '#8390a7', fontSize: 10 }} axisLine={false} tickLine={false}/>
                    <YAxis tick={{ fill: '#8390a7', fontSize: 10 }} axisLine={false} tickLine={false}/>
                    <Tooltip contentStyle={{ background: '#111a2a', border: '1px solid #34415a', borderRadius: 8, color: '#e7ebf5', fontSize: 11 }}/>
                    <Area type="monotone" dataKey="passed" name="Passed" stroke="#9b86ff" strokeWidth={2.5} fill="url(#passedFill)"/>
                    <Area type="monotone" dataKey="failed" name="Failed" stroke="#ed8294" strokeWidth={2} fill="transparent"/>
                  </AreaChart>
                </ResponsiveContainer>
              </div>
              <div className="chart-legend">
                <span><i className="legend-purple"/> Passed</span>
                <span><i className="legend-red"/> Failed</span>
              </div>
            </section>

            <section className="panel chart-panel">
              <div className="panel-heading">
                <div>
                  <h2>Test outcome</h2>
                  <p>Sample distribution of test results</p>
                </div>
              </div>
              <div className="donut-wrap">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={outcomeData}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={58}
                      outerRadius={83}
                      paddingAngle={4}
                      stroke="none"
                    >
                      {outcomeData.map((entry, index) => (
                        <Cell
                          key={entry.name}
                          fill={['#35c58b', '#ed8294', '#e5a84b'][index]}
                        />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ background: '#111a2a', border: '1px solid #34415a', borderRadius: 8, color: '#e7ebf5', fontSize: 11 }}/>
                    <Legend verticalAlign="bottom" iconType="circle" wrapperStyle={{ fontSize: 10, color: '#9ba7bb' }}/>
                  </PieChart>
                </ResponsiveContainer>
                <div className="donut-center">
                  <b>100%</b>
                  <small>sample</small>
                </div>
              </div>
            </section>

            <section className="panel chart-panel method-chart">
              <div className="panel-heading">
                <div>
                  <h2>Tests by HTTP method</h2>
                  <p>Configured scenario distribution</p>
                </div>
              </div>
              <div className="chart-area short">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={methodBreakdown}
                    margin={{ top: 5, right: 10, left: -22, bottom: 0 }}
                  >
                    <CartesianGrid stroke="#253147" strokeDasharray="3 3" vertical={false}/>
                    <XAxis dataKey="method" tick={{ fill: '#8390a7', fontSize: 10 }} axisLine={false} tickLine={false}/>
                    <YAxis tick={{ fill: '#8390a7', fontSize: 10 }} axisLine={false} tickLine={false}/>
                    <Tooltip contentStyle={{ background: '#111a2a', border: '1px solid #34415a', borderRadius: 8, color: '#e7ebf5', fontSize: 11 }}/>
                    <Bar dataKey="count" name="Test cases" radius={[5, 5, 0, 0]}>
                      {methodBreakdown.map((entry, index) => (
                        <Cell key={entry.method} fill={chartColors[index]}/>
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="panel chart-panel">
              <div className="panel-heading">
                <div>
                  <h2>Automation health</h2>
                  <p>Latest integration snapshot</p>
                </div>
                <Activity size={17} color="#9b86ff"/>
              </div>

              <div className="health-list">
                <div>
                  <span>Framework connection</span>
                  <b className={githubConfigured ? 'health-good' : 'health-warn'}>
                    {githubConfigured ? 'Configured' : 'Needs setup'}
                  </b>
                </div>
                <div><span>Test definitions</span><b>{tests.length} active</b></div>
                <div><span>Workflow runs loaded</span><b>{visibleRuns.length}</b></div>
                <div>
                  <span>Latest run</span>
                  <b>{latest ? (latest.conclusion || latest.status) : 'No runs yet'}</b>
                </div>
              </div>

              <button
                className="text-button"
                onClick={() => setPage('GitHub Integration')}
              >
                Manage GitHub integration →
              </button>
            </section>
          </div>

          <section className="panel table-panel">
            <div className="panel-heading">
              <div>
                <h2>Test case inventory</h2>
                <p>Your configured API test scenarios</p>
              </div>
              <button className="secondary" onClick={() => setPage('Test Cases')}>
                Manage test cases
              </button>
            </div>
            <TestTable
              tests={tests.slice(0, 4)}
              onEdit={openEdit}
              onDelete={deleteTest}
            />
          </section>
        </>}

        {page === 'Test Cases' && <>
          <PageTitle
            eyebrow="TEST MANAGEMENT"
            title="Test cases"
            subtitle="Create, view, update and delete API test definitions."
            action={
              <button className="primary" onClick={openAdd}>
                <Plus size={16}/> New test case
              </button>
            }
          />

          <section className="panel table-panel">
            <div className="toolbar">
              <div className="search">
                <Search size={16}/>
                <input
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder="Search test cases or endpoints..."
                />
              </div>
              <select value={filter} onChange={e => setFilter(e.target.value)}>
                <option>All</option>
                {['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].map(m => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </div>

            <TestTable
              tests={filtered}
              onEdit={openEdit}
              onDelete={deleteTest}
            />
            <div className="table-foot">
              Showing {filtered.length} of {tests.length} test cases
            </div>
          </section>
        </>}

        {page === 'API Management' && <>
          <PageTitle
            eyebrow="API CATALOG"
            title="API management"
            subtitle="Review the endpoints represented by your test cases."
          />
          <section className="panel table-panel">
            <TestTable
              tests={tests}
              onEdit={openEdit}
              onDelete={deleteTest}
              showApi
            />
          </section>
        </>}

        {page === 'Test Execution' && <>
          <PageTitle
            eyebrow="CONTINUOUS TESTING"
            title="Test execution"
            subtitle="Trigger your existing Playwright + TypeScript + Cucumber framework through GitHub Actions."
          />

          <section className="panel execution-panel">
            <div className="execution-symbol"><Workflow size={28}/></div>
            <h2>Run automation workflow</h2>
            <p>Choose an environment and test suite to run.</p>

            <div className="execution-options">
              <select
                value={environment}
                onChange={e => setEnvironment(e.target.value)}
              >
                <option value="dev">dev</option>
                <option value="tst">tst</option>
                <option value="uat">uat</option>
                <option value="NoEnv">NoEnv</option>
              </select>

              <select
                value={testChoice}
                onChange={e => setTestChoice(e.target.value)}
              >
                {['Full_Suite', 'GET', 'POST', 'PUT', 'PATCH', 'DELETE'].map(choice => (
                  <option key={choice} value={choice}>{choice}</option>
                ))}
              </select>

              <button
                onClick={() => void runWorkflow()}
                disabled={busy || !githubConfigured}
              >
                <Play size={16} fill="currentColor"/> Run selected tests
              </button>
            </div>

            <small className="muted">
              {busy
                ? 'Sending workflow dispatch…'
                : `Target: ${repo} · branch ${branch}`}
            </small>
          </section>

          <section className="panel table-panel">
            <div className="panel-heading">
              <div>
                <h2>Execution history</h2>
                <p>Live workflow runs retrieved from GitHub</p>
              </div>
              <button className="secondary" onClick={() => void load()}>
                <RefreshCw size={15}/> Refresh
              </button>
            </div>

            {visibleRuns.length
              ? <div className="run-list">
                  {visibleRuns.map(r => <RunRow key={r.id} run={r}/>)}
                </div>
              : <Empty
                  icon={Clock3}
                  title="No executions found"
                  text="Once configured, workflow runs will appear here."
                />
            }
          </section>
        </>}

        {page === 'Reports' && <>
          <PageTitle
            eyebrow="TEST INSIGHTS"
            title="Reports"
            subtitle="Access execution history and Cucumber HTML reports."
          />

          <div className="stats-grid">
            {stats.slice(1).map(s => (
              <div className="stat-card" key={s.label}>
                <div className="stat-top">
                  <span>{s.label}</span>
                  <div className="stat-icon"><s.icon size={18}/></div>
                </div>
                <strong>{s.value}</strong>
                <small>{s.note}</small>
              </div>
            ))}
          </div>

          <div className="charts-grid report-charts">
            <section className="panel chart-panel">
              <div className="panel-heading">
                <div>
                  <h2>Weekly execution trend</h2>
                  <p>Sample passed and failed counts</p>
                </div>
              </div>
              <div className="chart-area">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={executionTrend}>
                    <CartesianGrid stroke="#253147" strokeDasharray="3 3" vertical={false}/>
                    <XAxis dataKey="day" tick={{ fill: '#8390a7', fontSize: 10 }} axisLine={false} tickLine={false}/>
                    <YAxis tick={{ fill: '#8390a7', fontSize: 10 }} axisLine={false} tickLine={false}/>
                    <Tooltip contentStyle={{ background: '#111a2a', border: '1px solid #34415a', borderRadius: 8, color: '#e7ebf5', fontSize: 11 }}/>
                    <Area type="monotone" dataKey="passed" stroke="#9b86ff" fill="#8b75f533" strokeWidth={2}/>
                    <Area type="monotone" dataKey="failed" stroke="#ed8294" fill="#ed829422" strokeWidth={2}/>
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="panel chart-panel">
              <div className="panel-heading">
                <div>
                  <h2>HTTP method coverage</h2>
                  <p>Configured test cases by method</p>
                </div>
              </div>
              <div className="chart-area">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={methodBreakdown}>
                    <CartesianGrid stroke="#253147" strokeDasharray="3 3" vertical={false}/>
                    <XAxis dataKey="method" tick={{ fill: '#8390a7', fontSize: 10 }} axisLine={false} tickLine={false}/>
                    <YAxis tick={{ fill: '#8390a7', fontSize: 10 }} axisLine={false} tickLine={false}/>
                    <Tooltip contentStyle={{ background: '#111a2a', border: '1px solid #34415a', borderRadius: 8, color: '#e7ebf5', fontSize: 11 }}/>
                    <Bar dataKey="count" name="Test cases" fill="#8b75f5" radius={[5, 5, 0, 0]}/>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>

          <section className="panel table-panel">
            <div className="panel-heading">
              <div>
                <h2>GitHub Actions report artifacts</h2>
                <p>Open a workflow run to inspect its logs and artifacts.</p>
              </div>
              <button className="secondary" onClick={() => setPage('Test Execution')}>
                View executions
              </button>
            </div>

            {visibleRuns.length
              ? visibleRuns.map(r => <RunRow key={r.id} run={r}/>)
              : <Empty
                  icon={FileText}
                  title="Reports will appear here"
                  text="Configure the workflow to upload your Cucumber HTML report as a GitHub Actions artifact."
                />
            }
          </section>
        </>}

        {page === 'GitHub Integration' && <>
          <PageTitle
            eyebrow="SOURCE CONTROL & CI"
            title="GitHub integration"
            subtitle="Connect the dashboard to your API automation framework repository."
            action={
              <a
                className="secondary link-button"
                href="https://github.com"
                target="_blank"
                rel="noreferrer"
              >
                <Github size={16}/> Open GitHub <ExternalLink size={14}/>
              </a>
            }
          />

          <div className="github-hero">
            <div className="github-logo"><Github size={30}/></div>
            <div className="github-copy">
              <h2>GitHub Actions</h2>
              <p>Connect your repository and trigger the replica.yml workflow.</p>
            </div>
            <span className={`status-pill ${githubConfigured ? 'success' : 'pending'}`}>
              <i/>
              {githubConfigured ? 'Connected' : 'Not connected'}
            </span>
          </div>

          <div className="section-grid">
            <section className="panel github-connect-panel">
              <div className="panel-heading">
                <div>
                  <h2>Connect repository</h2>
                  <p>Enter your GitHub repository details and personal access token.</p>
                </div>
                <GitBranch size={19}/>
              </div>

              <form className="github-connect-form" onSubmit={connectGithub}>
                <label>
                  GitHub Personal Access Token
                  <input
                    type="password"
                    value={githubToken}
                    onChange={e => setGithubToken(e.target.value)}
                    placeholder={
                      githubConfigured
                        ? 'Enter a new token to reconnect'
                        : 'Paste your GitHub token'
                    }
                    autoComplete="off"
                    required={!githubConfigured}
                  />
                </label>

                <div className="form-row">
                  <label>
                    Repository owner
                    <input
                      value={owner}
                      onChange={e => setOwner(e.target.value)}
                      placeholder="GitHub username or organization"
                      required
                    />
                  </label>

                  <label>
                    Repository name
                    <input
                      value={repoName}
                      onChange={e => setRepoName(e.target.value)}
                      placeholder="combined-project"
                      required
                    />
                  </label>
                </div>

                <div className="form-row">
                  <label>
                    Workflow filename
                    <input
                      value={workflow}
                      onChange={e => setWorkflow(e.target.value)}
                      placeholder="replica.yml"
                      required
                    />
                  </label>

                  <label>
                    Branch
                    <input
                      value={branch}
                      onChange={e => setBranch(e.target.value)}
                      placeholder="main"
                      required
                    />
                  </label>
                </div>

                <button
                  className="primary"
                  type="submit"
                  disabled={connectingGithub || (!githubToken && !githubConfigured)}
                >
                  {connectingGithub
                    ? 'Connecting…'
                    : githubConfigured
                      ? 'Update GitHub connection'
                      : 'Connect GitHub'}
                </button>
              </form>

              <p className="callout">
                <ShieldCheck size={17}/>
                Your token is sent to the backend for validation and is not
                returned to the UI or saved in browser storage. This local demo
                keeps it in backend memory until the server restarts.
              </p>

              <a
                className="text-button"
                href="https://github.com/settings/personal-access-tokens"
                target="_blank"
                rel="noreferrer"
              >
                Create a fine-grained token <ExternalLink size={13}/>
              </a>

              <p className="muted tiny">
                Grant access to this repository, with Actions: Read and write
                and Metadata: Read-only. Classic tokens need the workflow scope.
              </p>
            </section>

            <section className="panel">
              <div className="panel-heading">
                <div>
                  <h2>Workflow controls</h2>
                  <p>Choose the environment and HTTP test suite.</p>
                </div>
                <Zap size={19}/>
              </div>

              <label className="workflow-field">
                Environment
                <select
                  value={environment}
                  onChange={e => setEnvironment(e.target.value)}
                >
                  <option value="dev">dev</option>
                  <option value="tst">tst</option>
                  <option value="uat">uat</option>
                  <option value="NoEnv">NoEnv</option>
                </select>
              </label>

              <label className="workflow-field">
                Test selection
                <select
                  value={testChoice}
                  onChange={e => setTestChoice(e.target.value)}
                >
                  {[
                    'Full_Suite',
                    'GET',
                    'POST',
                    'PUT',
                    'PATCH',
                    'DELETE'
                  ].map(choice => (
                    <option key={choice} value={choice}>{choice}</option>
                  ))}
                </select>
              </label>

              <button
                className="workflow-button"
                onClick={() => void runWorkflow()}
                disabled={busy || !githubConfigured}
              >
                <Play size={16} fill="currentColor"/>
                {busy ? 'Starting workflow…' : 'Run selected tests'}
              </button>

              <button
                className="workflow-button outline"
                onClick={() => void load()}
              >
                <RefreshCw size={15}/> Refresh workflow status
              </button>

              <p className="muted tiny">
                Dispatch sends the exact input names expected by replica.yml:
                <code>environment</code> and <code>choice</code>.
              </p>
            </section>
          </div>

          <section className="panel table-panel">
            <div className="panel-heading">
              <div>
                <h2>Latest workflow activity</h2>
                <p>Most recent runs reported by GitHub</p>
              </div>
            </div>

            {visibleRuns.length
              ? visibleRuns.slice(0, 5).map(r => <RunRow key={r.id} run={r}/>)
              : <Empty
                  icon={Workflow}
                  title="No workflow activity yet"
                  text="Connect GitHub and trigger a workflow to see activity here."
                />
            }
          </section>
        </>}

        {page === 'Settings' && <>
          <PageTitle
            eyebrow="CONFIGURATION"
            title="Settings"
            subtitle="Configure the backend connection and project integrations."
          />

          <section className="panel settings-panel">
            <div className="settings-icon"><ShieldCheck/></div>
            <div>
              <h2>Secure GitHub configuration</h2>
              <p>
                Connect GitHub from the GitHub Integration page. The backend
                holds the token in memory for this local demo.
              </p>
              <pre>
                Workflow file: replica.yml{'\n'}
                Default branch: main{'\n'}
                Inputs: environment and choice
              </pre>
              <a
                className="text-button"
                href="https://github.com/settings/personal-access-tokens"
                target="_blank"
                rel="noreferrer"
              >
                Create a fine-grained token <ExternalLink size={13}/>
              </a>
              <p className="muted tiny">
                Fine-grained token permissions: Actions Read and write;
                Metadata Read-only. Limit repository access to
                combined-project. Classic tokens need the workflow scope.
              </p>
            </div>
          </section>

          <section className="panel settings-panel">
            <div className="settings-icon"><Server/></div>
            <div>
              <h2>Backend API</h2>
              <p>Dashboard API base URL: <code>{API}</code></p>
              <p className="muted tiny">
                For production, deploy the backend with HTTPS, restrict CORS
                to your dashboard domain, add user authentication, and use
                a persistent database for CRUD records.
              </p>
            </div>
          </section>
        </>}
      </div>
    </main>

    {modal && (
      <div
        className="modal-backdrop"
        onMouseDown={e => {
          if (e.target === e.currentTarget) setModal(false)
        }}
      >
        <form className="modal" onSubmit={saveTest}>
          <div className="modal-head">
            <div>
              <div className="eyebrow">
                {editing ? 'UPDATE DEFINITION' : 'NEW DEFINITION'}
              </div>
              <h2>{editing ? 'Edit test case' : 'Create test case'}</h2>
            </div>
            <button
              type="button"
              className="icon-button"
              onClick={() => setModal(false)}
            >
              <X size={18}/>
            </button>
          </div>

          <label>
            Test case name
            <input
              required
              value={form.name}
              onChange={e => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. Get employee details"
            />
          </label>

          <div className="form-row">
            <label>
              HTTP method
              <select
                value={form.method}
                onChange={e => setForm({ ...form, method: e.target.value })}
              >
                {['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].map(m => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </label>

            <label>
              Expected status
              <input
                required
                type="number"
                min="100"
                max="599"
                value={form.expectedStatus}
                onChange={e => setForm({
                  ...form,
                  expectedStatus: e.target.value
                })}
              />
            </label>
          </div>

          <label>
            Endpoint
            <input
              required
              value={form.endpoint}
              onChange={e => setForm({ ...form, endpoint: e.target.value })}
              placeholder="/api/employees/101"
            />
          </label>

          <label>
            Description
            <textarea
              value={form.description}
              onChange={e => setForm({
                ...form,
                description: e.target.value
              })}
              placeholder="What should this scenario verify?"
            />
          </label>

          <div className="modal-actions">
            <button
              type="button"
              className="secondary"
              onClick={() => setModal(false)}
            >
              Cancel
            </button>
            <button className="primary" type="submit">
              {editing ? 'Save changes' : 'Create test case'}
            </button>
          </div>
        </form>
      </div>
    )}
  </div>
}

function PageTitle({
  eyebrow,
  title,
  subtitle,
  action
}: {
  eyebrow: string
  title: string
  subtitle: string
  action?: React.ReactNode
}) {
  return (
    <div className="page-heading">
      <div>
        <div className="eyebrow">{eyebrow}</div>
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>
      {action}
    </div>
  )
}

function Empty({
  icon: Icon,
  title,
  text
}: {
  icon: typeof Workflow
  title: string
  text: string
}) {
  return (
    <div className="empty">
      <div><Icon size={23}/></div>
      <b>{title}</b>
      <p>{text}</p>
    </div>
  )
}

function RunRow({ run }: { run: Run }) {
  const state = run.conclusion || run.status
  const good = state === 'success'
  const bad = state === 'failure' || state === 'cancelled'

  return (
    <div className="run-row">
      <div className={`run-icon ${good ? 'good' : bad ? 'bad' : ''}`}>
        {good
          ? <CheckCircle2 size={17}/>
          : bad
            ? <X size={17}/>
            : <Clock3 size={17}/>
        }
      </div>

      <div className="run-info">
        <b>{run.name || `Workflow run ${run.id}`}</b>
        <small>{run.branch || 'main'} · {fmtDate(run.createdAt)}</small>
      </div>

      <span className={`status-pill ${good ? 'success' : bad ? 'failed' : 'pending'}`}>
        {state}
      </span>

      {run.url && (
        <a
          className="icon-button"
          href={run.url}
          target="_blank"
          rel="noreferrer"
          aria-label="Open workflow run"
        >
          <ExternalLink size={15}/>
        </a>
      )}
    </div>
  )
}

function TestTable({
  tests,
  onEdit,
  onDelete,
  showApi = false
}: {
  tests: TestCase[]
  onEdit: (t: TestCase) => void
  onDelete: (id: string) => void
  showApi?: boolean
}) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>TEST ID</th>
            <th>{showApi ? 'ENDPOINT' : 'TEST CASE'}</th>
            <th>METHOD</th>
            <th>EXPECTED</th>
            <th>DESCRIPTION</th>
            <th>ACTIONS</th>
          </tr>
        </thead>

        <tbody>
          {tests.map(t => (
            <tr key={t.id}>
              <td className="id-cell">{t.id}</td>
              <td>
                <b>{showApi ? t.endpoint : t.name}</b>
                <small className="endpoint">
                  {showApi ? t.name : t.endpoint}
                </small>
              </td>
              <td>
                <span className={methodClass(t.method)}>{t.method}</span>
              </td>
              <td><span className="code-status">{t.expectedStatus}</span></td>
              <td className="description-cell">{t.description}</td>
              <td>
                <div className="row-actions">
                  <button title="Edit" onClick={() => onEdit(t)}>
                    <Pencil size={15}/>
                  </button>
                  <button title="Delete" onClick={() => onDelete(t.id)}>
                    <Trash2 size={15}/>
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {tests.length === 0 && (
        <Empty
          icon={Search}
          title="No matching test cases"
          text="Try another search or create a new test case."
        />
      )}
    </div>
  )
}