import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { apiErrorMessage } from '../api/client'
import { addNote, deleteJob, getJob, listActivities, updateJob } from '../api/jobs'
import type { JobStatus } from '../types'

const STATUSES: JobStatus[] = ['visited', 'saved', 'applied', 'interviewing', 'offer', 'rejected', 'withdrawn']

export function JobDetailPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [note, setNote] = useState('')
  const [error, setError] = useState('')

  const job = useQuery({ queryKey: ['job', id], queryFn: () => getJob(id), enabled: Boolean(id) })
  const activities = useQuery({
    queryKey: ['job-activities', id],
    queryFn: () => listActivities(id),
    enabled: Boolean(id),
  })

  const statusMutation = useMutation({
    mutationFn: (status: JobStatus) => updateJob(id, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['job', id] })
      queryClient.invalidateQueries({ queryKey: ['job-activities', id] })
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] })
    },
  })

  const noteMutation = useMutation({
    mutationFn: () => addNote(id, note),
    onSuccess: () => {
      setNote('')
      queryClient.invalidateQueries({ queryKey: ['job-activities', id] })
    },
    onError: (err) => setError(apiErrorMessage(err, 'Unable to add the note.')),
  })

  async function onDelete() {
    if (!window.confirm('Delete this job?')) {
      return
    }
    await deleteJob(id)
    queryClient.invalidateQueries({ queryKey: ['jobs'] })
    navigate('/jobs')
  }

  function onNote(event: FormEvent) {
    event.preventDefault()
    setError('')
    noteMutation.mutate()
  }

  if (job.isLoading) {
    return <p className="page-status">Loading job…</p>
  }
  if (job.isError || !job.data) {
    return <p className="error">Job not found.</p>
  }

  return (
    <div>
      <p><Link to="/jobs">Back to jobs</Link></p>
      <div className="section-head">
        <div>
          <h1>{job.data.job_title}</h1>
          <p>{job.data.company_name} · {job.data.source}</p>
        </div>
        <button type="button" className="danger" onClick={onDelete}>Delete</button>
      </div>
      <section className="card">
        <p className="wrap-text"><a href={job.data.job_url} target="_blank" rel="noreferrer">{job.data.job_url}</a></p>
        <p>{job.data.location || 'Location not set'}</p>
        <label>
          Status
          <select value={job.data.status} onChange={(e) => statusMutation.mutate(e.target.value as JobStatus)}>
            {STATUSES.map((status) => (
              <option key={status} value={status}>{status}</option>
            ))}
          </select>
        </label>
        {job.data.description && <p>{job.data.description}</p>}
      </section>
      <section className="card">
        <h2>Activity</h2>
        <form className="inline-form" onSubmit={onNote}>
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a note" required />
          <button type="submit">Add note</button>
        </form>
        {error && <p className="error">{error}</p>}
        {activities.data?.results.length ? (
          <ul className="plain-list">
            {activities.data.results.map((item) => (
              <li key={item.id}>
                <span>{item.description}</span>
                <small>{new Date(item.created_at).toLocaleString()}</small>
              </li>
            ))}
          </ul>
        ) : (
          <p>No activity yet.</p>
        )}
      </section>
    </div>
  )
}
