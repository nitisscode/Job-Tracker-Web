import { apiClient } from './client'

export async function improveDescription(payload: {
  kind: 'about' | 'experience'
  text: string
  company_name?: string
  job_title?: string
}): Promise<{ text: string }> {
  const response = await apiClient.post<{ text: string }>('/api/ai/improve/', payload)
  return response.data
}
