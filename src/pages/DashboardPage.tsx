import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { getDashboardStats, listJobs } from '../api/jobs'

const STATUS_LABELS: Record<string, string> = {
  visited: 'Visited',
  saved: 'Saved',
  applied: 'Applied',
  interviewing: 'Interviewing',
  offer: 'Offer',
  rejected: 'Rejected',
  withdrawn: 'Withdrawn',
}

export function DashboardPage() {
  const stats = useQuery({ queryKey: ['dashboard-stats'], queryFn: getDashboardStats })
  const recent = useQuery({
    queryKey: ['jobs', 'recent'],
    queryFn: () => listJobs({ page_size: 5, ordering: '-created_at' }),
  })

  if (stats.isLoading || recent.isLoading) {
    return <p className="page-status">Loading dashboard…</p>
  }
  if (stats.isError || recent.isError) {
    return <p className="error">Unable to load dashboard data.</p>
  }

  return (
    <div>
      <h1>Dashboard</h1>
      <div className="stats-grid">
        <article className="card">
          <p>Total jobs</p>
          <strong>{stats.data?.total ?? 0}</strong>
        </article>
        {Object.entries(stats.data?.by_status ?? {}).map(([status, count]) => (
          <article className="card" key={status}>
            <p>{STATUS_LABELS[status] ?? status}</p>
            <strong>{count}</strong>
          </article>
        ))}
      </div>
      <section className="card">
        <div className="section-head">
          <h2>Recent jobs</h2>
          <Link to="/jobs">View all</Link>
        </div>
        {recent.data?.results.length ? (
          <ul className="plain-list">
            {recent.data.results.map((job) => (
              <li key={job.id}>
                <Link to={`/jobs/${job.id}`}>
                  {job.job_title} · {job.company_name}
                </Link>
                <span>{job.status}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p>No jobs saved yet.</p>
        )}
      </section>
    </div>
  )
}
