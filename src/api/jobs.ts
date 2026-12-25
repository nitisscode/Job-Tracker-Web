import type { Activity, DashboardStats, Job, JobInput, Paginated } from '../types'
import { apiClient } from './client'

export async function listJobs(params: Record<string, string | number | undefined>): Promise<Paginated<Job>> {
  const response = await apiClient.get<Paginated<Job>>('/api/jobs/', { params })
  return response.data
}

export async function getJob(id: string): Promise<Job> {
  const response = await apiClient.get<Job>(`/api/jobs/${id}/`)
  return response.data
}

export async function createJob(payload: JobInput): Promise<Job> {
  const response = await apiClient.post<Job>('/api/jobs/', payload)
  return response.data
}

export async function updateJob(id: string, payload: Partial<JobInput>): Promise<Job> {
  const response = await apiClient.patch<Job>(`/api/jobs/${id}/`, payload)
  return response.data
}

export async function deleteJob(id: string): Promise<void> {
  await apiClient.delete(`/api/jobs/${id}/`)
}

export async function listActivities(id: string): Promise<Paginated<Activity>> {
  const response = await apiClient.get<Paginated<Activity>>(`/api/jobs/${id}/activities/`)
  return response.data
}

export async function addNote(id: string, description: string): Promise<Activity> {
  const response = await apiClient.post<Activity>(`/api/jobs/${id}/activities/`, { description })
  return response.data
}

export async function getDashboardStats(): Promise<DashboardStats> {
  const response = await apiClient.get<DashboardStats>('/api/dashboard/stats/')
  return response.data
}
