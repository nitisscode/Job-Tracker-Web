import type { AuthResponse, User, UserSettings } from '../types'
import { apiClient } from './client'

export async function register(payload: {
  email: string
  password: string
  first_name?: string
  last_name?: string
}): Promise<AuthResponse> {
  const response = await apiClient.post<AuthResponse>('/api/auth/register/', payload)
  return response.data
}

export async function login(email: string, password: string): Promise<AuthResponse> {
  const response = await apiClient.post<AuthResponse>('/api/auth/login/', { email, password })
  return response.data
}

export async function requestOtp(email: string): Promise<void> {
  await apiClient.post('/api/auth/otp/request/', { email })
}

export async function verifyOtp(email: string, code: string): Promise<AuthResponse> {
  const response = await apiClient.post<AuthResponse>('/api/auth/otp/verify/', { email, code })
  return response.data
}

export async function getMe(): Promise<User> {
  const response = await apiClient.get<User>('/api/auth/me/')
  return response.data
}

export async function updateMe(payload: { first_name?: string; last_name?: string }): Promise<User> {
  const response = await apiClient.patch<User>('/api/auth/me/', payload)
  return response.data
}

export async function getSettings(): Promise<UserSettings> {
  const response = await apiClient.get<UserSettings>('/api/auth/settings/')
  return response.data
}

export async function updateSettings(payload: Partial<UserSettings>): Promise<UserSettings> {
  const response = await apiClient.patch<UserSettings>('/api/auth/settings/', payload)
  return response.data
}
