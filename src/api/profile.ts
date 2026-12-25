import type { ApplicantProfile } from '../types'
import { apiClient } from './client'

export async function getProfile(): Promise<ApplicantProfile> {
  const response = await apiClient.get<ApplicantProfile>('/api/profile/')
  return response.data
}

export async function updateProfile(payload: Partial<ApplicantProfile>): Promise<ApplicantProfile> {
  const response = await apiClient.patch<ApplicantProfile>('/api/profile/', payload)
  return response.data
}

export async function uploadResume(file: File): Promise<ApplicantProfile> {
  const body = new FormData()
  body.append('resume', file)
  const response = await apiClient.post<ApplicantProfile>('/api/profile/resume/', body, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  return response.data
}
