export type ThemePreference = 'light' | 'dark' | 'system'

export type User = {
  id: string
  email: string
  username: string
  first_name: string
  last_name: string
  date_joined: string
}

export type Tokens = {
  access: string
  refresh: string
}

export type AuthResponse = {
  user: User
  tokens: Tokens
}

export type UserSettings = {
  theme: ThemePreference
  timezone: string
  default_page_size: number
  email_notifications: boolean
  default_job_status: string
  autofill_enabled: boolean
}

export type WorkExperience = {
  id?: string
  company_name: string
  job_title: string
  location: string
  start_date: string | null
  end_date: string | null
  is_current: boolean
  description: string
}

export type Education = {
  id?: string
  school: string
  degree: string
  field_of_study: string
  start_year: number | null
  end_year: number | null
  description: string
}

export type ApplicantProfile = {
  first_name: string
  last_name: string
  email: string
  phone: string
  location: string
  current_title: string
  current_salary: string | null
  expected_salary: string | null
  years_of_experience: number | null
  about: string
  linkedin_url: string
  github_url: string
  portfolio_url: string
  skills: string[]
  resume_name: string
  has_resume: boolean
  experiences: WorkExperience[]
  education: Education[]
  missing_fields: string[]
  is_complete: boolean
}

export type JobStatus =
  | 'visited'
  | 'saved'
  | 'applied'
  | 'interviewing'
  | 'offer'
  | 'rejected'
  | 'withdrawn'

export type Job = {
  id: string
  company_name: string
  job_title: string
  job_url: string
  source: string
  location: string
  work_mode: string
  employment_type: string
  description: string
  salary_min: string | null
  salary_max: string | null
  status: JobStatus
  applied_at: string | null
  notes: string
  created_at: string
  updated_at: string
}

export type JobInput = {
  company_name: string
  job_title: string
  job_url: string
  source?: string
  location?: string
  work_mode?: string
  employment_type?: string
  description?: string
  salary_min?: string | null
  salary_max?: string | null
  status?: JobStatus
  notes?: string
}

export type Paginated<T> = {
  count: number
  next: string | null
  previous: string | null
  results: T[]
}

export type Activity = {
  id: string
  activity_type: string
  description: string
  created_at: string
}

export type DashboardStats = {
  total: number
  by_status: Record<string, number>
}
