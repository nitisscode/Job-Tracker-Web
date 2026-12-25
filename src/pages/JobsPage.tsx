import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { apiErrorMessage } from '../api/client'
import { createJob, listJobs } from '../api/jobs'
import type { JobInput, JobStatus } from '../types'

const STATUSES: JobStatus[] = ['visited', 'saved', 'applied', 'interviewing', 'offer', 'rejected', 'withdrawn']

export function JobsPage() {
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [source, setSource] = useState('')
  const [page, setPage] = useState(1)
  const [showForm, setShowForm] = useState(false)
  const [formError, setFormError] = useState('')
  const [form, setForm] = useState<JobInput>({
    company_name: '',
    job_title: '',
    job_url: '',
    source: '',
    location: '',
    status: 'saved',
  })

  const jobs = useQuery({
    queryKey: ['jobs', { search, status, source, page }],
    queryFn: () =>
      listJobs({
        search: search || undefined,
        status: status || undefined,
        source: source || undefined,
        page,
      }),
  })

  const createMutation = useMutation({
    mutationFn: createJob,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['jobs'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] })
      setShowForm(false)
      setForm({ company_name: '', job_title: '', job_url: '', source: '', location: '', status: 'saved' })
    },
    onError: (error) => setFormError(apiErrorMessage(error, 'Unable to save the job.')),
  })

  function onCreate(event: FormEvent) {
    event.preventDefault()
    setFormError('')
    createMutation.mutate(form)
  }

  return (
    <div>
      <div className="section-head">
        <h1>Jobs</h1>
        <button type="button" onClick={() => setShowForm((value) => !value)}>
          {showForm ? 'Close' : 'Add job'}
        </button>
      </div>

      <div className="filters">
        <input placeholder="Search title, company, portal" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1) }} />
        <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1) }}>
          <option value="">All statuses</option>
          {STATUSES.map((item) => (
            <option key={item} value={item}>{item}</option>
          ))}
        </select>
        <input placeholder="Portal / source" value={source} onChange={(e) => { setSource(e.target.value); setPage(1) }} />
      </div>

      {showForm && (
        <form className="card form-grid" onSubmit={onCreate}>
          <input placeholder="Company" value={form.company_name} onChange={(e) => setForm({ ...form, company_name: e.target.value })} required />
          <input placeholder="Job title" value={form.job_title} onChange={(e) => setForm({ ...form, job_title: e.target.value })} required />
          <input placeholder="Job URL from any portal" value={form.job_url} onChange={(e) => setForm({ ...form, job_url: e.target.value })} required />
          <input placeholder="Portal name (optional)" value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })} />
          <input placeholder="Location" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
          {formError && <p className="error">{formError}</p>}
          <button type="submit" disabled={createMutation.isPending}>Save job</button>
        </form>
      )}

      {jobs.isLoading && <p className="page-status">Loading jobs…</p>}
      {jobs.isError && <p className="error">Unable to load jobs.</p>}
      {jobs.data && jobs.data.results.length === 0 && <p>No jobs match these filters.</p>}
      {jobs.data && jobs.data.results.length > 0 && (
        <div className="card table-wrap">
          <table>
            <thead>
              <tr>
                <th>Title</th>
                <th>Company</th>
                <th>Portal</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {jobs.data.results.map((job) => (
                <tr key={job.id}>
                  <td data-label="Title"><Link to={`/jobs/${job.id}`}>{job.job_title}</Link></td>
                  <td data-label="Company">{job.company_name}</td>
                  <td data-label="Portal">{job.source}</td>
                  <td data-label="Status">{job.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="pager">
            <button type="button" disabled={!jobs.data.previous} onClick={() => setPage((value) => value - 1)}>Previous</button>
            <span>Page {page}</span>
            <button type="button" disabled={!jobs.data.next} onClick={() => setPage((value) => value + 1)}>Next</button>
          </div>
        </div>
      )}
    </div>
  )
}
