import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState, type FormEvent } from 'react'
import { apiErrorMessage, apiFieldErrors } from '../api/client'
import { improveDescription } from '../api/ai'
import { getProfile, updateProfile, uploadResume } from '../api/profile'
import { Toggle } from '../components/Toggle'
import type { ApplicantProfile, Education, WorkExperience } from '../types'

const TABS = [
  { id: 'personal', label: 'Personal' },
  { id: 'links', label: 'Links & resume' },
  { id: 'experience', label: 'Experience' },
  { id: 'education', label: 'Education' },
  { id: 'skills', label: 'Tech stack' },
] as const

type ProfileTab = (typeof TABS)[number]['id']

const emptyExperience = (): WorkExperience => ({
  company_name: '',
  job_title: '',
  location: '',
  start_date: null,
  end_date: null,
  is_current: false,
  description: '',
})

function localIsoDate(value = new Date()): string {
  const month = String(value.getMonth() + 1).padStart(2, '0')
  const day = String(value.getDate()).padStart(2, '0')
  return `${value.getFullYear()}-${month}-${day}`
}

function yearsFromExperiences(experiences: WorkExperience[]): number | null {
  const ranges = experiences
    .filter((item) => item.start_date)
    .map((item) => {
      const start = item.start_date as string
      const end = item.is_current ? localIsoDate() : item.end_date
      if (!end) {
        return { start, end: '' }
      }
      return { start, end }
    })
    .filter((item) => item.end >= item.start)
    .sort((a, b) => a.start.localeCompare(b.start))

  if (!ranges.length) {
    return null
  }

  const merged = [{ ...ranges[0] }]
  for (const range of ranges.slice(1)) {
    const last = merged[merged.length - 1]
    const nextDay = new Date(`${last.end}T00:00:00`)
    nextDay.setDate(nextDay.getDate() + 1)
    const adjacent = localIsoDate(nextDay)
    if (range.start <= adjacent) {
      last.end = range.end > last.end ? range.end : last.end
    } else {
      merged.push({ ...range })
    }
  }

  const totalDays = merged.reduce((sum, range) => {
    const start = new Date(`${range.start}T00:00:00`)
    const end = new Date(`${range.end}T00:00:00`)
    return sum + Math.round((end.getTime() - start.getTime()) / 86400000)
  }, 0)
  return Math.min(60, Math.floor(totalDays / 365))
}

const emptyEducation = (): Education => ({
  school: '',
  degree: '',
  field_of_study: '',
  start_year: null,
  end_year: null,
  description: '',
})

function normalizeProfile(profile: ApplicantProfile): ApplicantProfile {
  return {
    ...profile,
    skills: profile.skills ?? [],
    current_salary: profile.current_salary ?? null,
    expected_salary: profile.expected_salary ?? null,
  }
}

function salaryError(value: string | null): string {
  if (value == null || value.trim() === '') {
    return ''
  }
  const amount = Number(value)
  return Number.isFinite(amount) && amount >= 0 ? '' : 'Enter a valid salary.'
}

function profileHasSavedData(profile: ApplicantProfile): boolean {
  return Boolean(
    profile.phone.trim() ||
      profile.location.trim() ||
      profile.current_title.trim() ||
      profile.current_salary ||
      profile.expected_salary ||
      profile.about.trim() ||
      profile.linkedin_url.trim() ||
      profile.github_url.trim() ||
      profile.portfolio_url.trim() ||
      profile.has_resume ||
      profile.experiences.length ||
      profile.education.length ||
      profile.skills.length,
  )
}

function urlError(value: string): string {
  const trimmed = value.trim()
  if (!trimmed) {
    return ''
  }
  try {
    const url = new URL(trimmed)
    return url.protocol === 'http:' || url.protocol === 'https:' ? '' : 'Enter a valid URL.'
  } catch {
    return 'Enter a valid URL.'
  }
}

function validateTab(form: ApplicantProfile, tab: ProfileTab): Record<string, string> {
  const errors: Record<string, string> = {}
  if (tab === 'personal') {
    const currentSalary = salaryError(form.current_salary)
    const expectedSalary = salaryError(form.expected_salary)
    if (currentSalary) errors.current_salary = currentSalary
    if (expectedSalary) errors.expected_salary = expectedSalary
  }
  if (tab === 'links') {
    const linkedin = urlError(form.linkedin_url)
    const github = urlError(form.github_url)
    const portfolio = urlError(form.portfolio_url)
    if (linkedin) errors.linkedin_url = linkedin
    if (github) errors.github_url = github
    if (portfolio) errors.portfolio_url = portfolio
  }
  if (tab === 'experience') {
    form.experiences.forEach((item, index) => {
      if (item.start_date && item.end_date && !item.is_current && item.end_date < item.start_date) {
        errors[`experiences.${index}.end_date`] = 'Ended from must be on or after started from.'
      }
    })
  }
  return errors
}

function tabPayload(form: ApplicantProfile, tab: ProfileTab): Partial<ApplicantProfile> {
  if (tab === 'personal') {
    return {
      first_name: form.first_name,
      last_name: form.last_name,
      phone: form.phone,
      location: form.location,
      current_title: form.current_title,
      current_salary: form.current_salary?.trim() ? form.current_salary : null,
      expected_salary: form.expected_salary?.trim() ? form.expected_salary : null,
      about: form.about,
    }
  }
  if (tab === 'links') {
    return {
      linkedin_url: form.linkedin_url,
      github_url: form.github_url,
      portfolio_url: form.portfolio_url,
    }
  }
  if (tab === 'experience') {
    return {
      years_of_experience: yearsFromExperiences(form.experiences),
      experiences: form.experiences.filter((item) => item.company_name && item.job_title),
    }
  }
  if (tab === 'education') {
    return { education: form.education.filter((item) => item.school) }
  }
  return { skills: form.skills }
}

function mergeSavedProfile(
  current: ApplicantProfile,
  saved: ApplicantProfile,
  payload: Partial<ApplicantProfile>,
): ApplicantProfile {
  const next = {
    ...current,
    missing_fields: saved.missing_fields,
    is_complete: saved.is_complete,
    years_of_experience: saved.years_of_experience,
  }
  for (const key of Object.keys(payload) as Array<keyof ApplicantProfile>) {
    if (key in saved) {
      Object.assign(next, { [key]: saved[key] })
    }
  }
  return next
}

function remapSavedErrors(errors: Record<string, string>, form: ApplicantProfile): Record<string, string> {
  const experienceIndexes = form.experiences.flatMap((item, index) =>
    item.company_name && item.job_title ? [index] : [],
  )
  const educationIndexes = form.education.flatMap((item, index) => (item.school ? [index] : []))
  const next: Record<string, string> = {}
  for (const [key, message] of Object.entries(errors)) {
    const experience = /^experiences\.(\d+)\.(.+)$/.exec(key)
    if (experience) {
      const original = experienceIndexes[Number(experience[1])]
      if (original !== undefined) {
        next[`experiences.${original}.${experience[2]}`] = message
      }
      continue
    }
    const education = /^education\.(\d+)\.(.+)$/.exec(key)
    if (education) {
      const original = educationIndexes[Number(education[1])]
      if (original !== undefined) {
        next[`education.${original}.${education[2]}`] = message
      }
      continue
    }
    next[key] = message
  }
  return next
}

function tabForError(field: string): ProfileTab {
  if (field.startsWith('experiences')) return 'experience'
  if (field.startsWith('education')) return 'education'
  if (field === 'skills' || field.startsWith('skills.')) return 'skills'
  if (['linkedin_url', 'github_url', 'portfolio_url', 'resume'].includes(field)) return 'links'
  return 'personal'
}

function profileMissingFields(form: ApplicantProfile): string[] {
  const missing: string[] = []
  if (!form.first_name.trim()) missing.push('first_name')
  if (!form.last_name.trim()) missing.push('last_name')
  if (!form.phone.trim()) missing.push('phone')
  if (!form.location.trim()) missing.push('location')
  if (!form.about.trim()) missing.push('about')
  if (!form.has_resume) missing.push('resume')
  if (!form.experiences.some((item) => item.company_name.trim() && item.job_title.trim())) {
    missing.push('experiences')
  }
  return missing
}

function FieldError({ message }: { message?: string }) {
  return message ? <span className="field-error">{message}</span> : null
}

function invalidClass(errors: Record<string, string>, field: string): string | undefined {
  return errors[field] ? 'invalid' : undefined
}

function focusFirstError(errors: Record<string, string>) {
  const first = Object.keys(errors)[0]
  if (!first) {
    return
  }
  requestAnimationFrame(() => {
    document.querySelector<HTMLElement>(`[name="${first}"]`)?.focus()
  })
}

export function ProfilePage() {
  const queryClient = useQueryClient()
  const profile = useQuery({ queryKey: ['profile'], queryFn: getProfile })
  const [form, setForm] = useState<ApplicantProfile | null>(null)
  const [tab, setTab] = useState<ProfileTab>('personal')
  const [furthestTab, setFurthestTab] = useState(0)
  const [freeTabs, setFreeTabs] = useState(false)
  const [skillDraft, setSkillDraft] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [improving, setImproving] = useState('')

  useEffect(() => {
    if (profile.data) {
      const next = normalizeProfile(profile.data)
      setForm((current) => current ?? next)
      if (profileHasSavedData(next)) {
        setFreeTabs(true)
        setFurthestTab(TABS.length - 1)
      }
    }
  }, [profile.data])

  const saveMutation = useMutation({
    mutationFn: (payload: Partial<ApplicantProfile>) => updateProfile(payload),
    onSuccess: (data, payload) => {
      const saved = normalizeProfile(data)
      setForm((current) => (current ? mergeSavedProfile(current, saved, payload) : saved))
      queryClient.setQueryData(['profile'], saved)
      setFieldErrors({})
      setError('')
      setMessage('Section saved.')
      if (profileHasSavedData(saved)) {
        setFreeTabs(true)
        setFurthestTab(TABS.length - 1)
      }
    },
    onError: (err) => {
      if (!form) {
        setError(apiErrorMessage(err, 'Unable to save the profile.'))
        return
      }
      const next = remapSavedErrors(apiFieldErrors(err), form)
      setFieldErrors(next)
      setError(next.non_field_errors || (Object.keys(next).length ? '' : apiErrorMessage(err, 'Unable to save the profile.')))
      const first = Object.keys(next)[0]
      if (first) {
        setTab(tabForError(first))
      }
      focusFirstError(next)
    },
  })

  const resumeMutation = useMutation({
    mutationFn: uploadResume,
    onSuccess: (data) => {
      setForm((current) => {
        if (!current) {
          return normalizeProfile(data)
        }
        const next = {
          ...current,
          resume_name: data.resume_name,
          has_resume: data.has_resume,
        }
        const missing_fields = profileMissingFields(next)
        return { ...next, missing_fields, is_complete: missing_fields.length === 0 }
      })
      queryClient.setQueryData(['profile'], normalizeProfile(data))
      setFieldErrors((current) => {
        if (!current.resume) {
          return current
        }
        const next = { ...current }
        delete next.resume
        return next
      })
      setFreeTabs(true)
      setFurthestTab(TABS.length - 1)
      setMessage('Resume uploaded.')
    },
    onError: (err) => {
      const next = apiFieldErrors(err)
      setFieldErrors(next)
      setError(Object.keys(next).length ? '' : apiErrorMessage(err, 'Unable to upload the resume.'))
      focusFirstError(next)
    },
  })

  function saveCurrentTab(): Promise<ApplicantProfile> | null {
    if (!form) {
      return null
    }
    setMessage('')
    setError('')
    const next = validateTab(form, tab)
    setFieldErrors(next)
    if (Object.keys(next).length) {
      focusFirstError(next)
      return null
    }
    return saveMutation.mutateAsync(tabPayload(form, tab))
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    void saveCurrentTab()
  }

  async function improveAbout() {
    if (!form) {
      return
    }
    setImproving('about')
    setError('')
    setMessage('')
    try {
      const data = await improveDescription({ kind: 'about', text: form.about })
      setForm({ ...form, about: data.text })
      clearFieldError('about')
      setMessage('About text updated. Review it, then save this section.')
    } catch (err) {
      setError(apiErrorMessage(err, 'Unable to improve this description.'))
    } finally {
      setImproving('')
    }
  }

  async function improveExperience(index: number) {
    if (!form) {
      return
    }
    const item = form.experiences[index]
    setImproving(`experience-${index}`)
    setError('')
    setMessage('')
    try {
      const data = await improveDescription({
        kind: 'experience',
        text: item.description,
        company_name: item.company_name,
        job_title: item.job_title,
      })
      setForm((current) => {
        if (!current) {
          return current
        }
        return {
          ...current,
          experiences: current.experiences.map((experience, itemIndex) =>
            itemIndex === index ? { ...experience, description: data.text } : experience,
          ),
        }
      })
      clearFieldError(`experiences.${index}.description`)
      setMessage('Experience description updated. Review it, then save this section.')
    } catch (err) {
      setError(apiErrorMessage(err, 'Unable to improve this description.'))
    } finally {
      setImproving('')
    }
  }

  async function goNext() {
    const saved = saveCurrentTab()
    if (!saved) {
      return
    }
    try {
      await saved
      const index = TABS.findIndex((item) => item.id === tab)
      const nextIndex = Math.min(index + 1, TABS.length - 1)
      setFurthestTab((current) => Math.max(current, nextIndex))
      setTab(TABS[nextIndex].id)
      setMessage('')
    } catch {
      return
    }
  }

  function openTab(next: ProfileTab, index: number) {
    if (!freeTabs && index > furthestTab) {
      return
    }
    setTab(next)
    setMessage('')
    setError('')
  }

  function clearFieldError(field: string) {
    setFieldErrors((current) => {
      if (!current[field]) {
        return current
      }
      const next = { ...current }
      delete next[field]
      return next
    })
  }

  function clearPrefixErrors(prefix: string) {
    setFieldErrors((current) => {
      const next = Object.fromEntries(Object.entries(current).filter(([key]) => !key.startsWith(prefix)))
      return Object.keys(next).length === Object.keys(current).length ? current : next
    })
  }

  function addSkill() {
    if (!form) {
      return
    }
    const skill = skillDraft.trim()
    if (!skill) {
      return
    }
    if (form.skills.some((item) => item.toLowerCase() === skill.toLowerCase())) {
      setSkillDraft('')
      return
    }
    setForm({ ...form, skills: [...form.skills, skill] })
    setSkillDraft('')
    clearFieldError('skills')
  }

  if (profile.isLoading || !form) {
    return <p className="page-status">Loading profile…</p>
  }
  if (profile.isError) {
    return <p className="error">Unable to load the profile.</p>
  }

  const tabIndex = TABS.findIndex((item) => item.id === tab)

  return (
    <form className="card form-grid wide" onSubmit={onSubmit}>
      <h1>Application profile</h1>
      <p>
        The extension uses this profile to fill job forms. You review every form before submitting it.
      </p>
      {!form.is_complete && (
        <p className="error">Still needed: {form.missing_fields.join(', ')}</p>
      )}
      <div className="profile-tabs" role="tablist" aria-label="Profile sections">
        {TABS.map((item, index) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            className={tab === item.id ? 'active' : undefined}
            disabled={!freeTabs && index > furthestTab}
            onClick={() => openTab(item.id, index)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'personal' && (
        <>
          <label>
            First name
            <input
              name="first_name"
              className={invalidClass(fieldErrors, 'first_name')}
              aria-invalid={Boolean(fieldErrors.first_name)}
              value={form.first_name}
              onChange={(e) => {
                setForm({ ...form, first_name: e.target.value })
                clearFieldError('first_name')
              }}
            />
            <FieldError message={fieldErrors.first_name} />
          </label>
          <label>
            Last name
            <input
              name="last_name"
              className={invalidClass(fieldErrors, 'last_name')}
              aria-invalid={Boolean(fieldErrors.last_name)}
              value={form.last_name}
              onChange={(e) => {
                setForm({ ...form, last_name: e.target.value })
                clearFieldError('last_name')
              }}
            />
            <FieldError message={fieldErrors.last_name} />
          </label>
          <label>
            Email
            <input value={form.email} readOnly />
          </label>
          <label>
            Phone
            <input
              name="phone"
              className={invalidClass(fieldErrors, 'phone')}
              aria-invalid={Boolean(fieldErrors.phone)}
              value={form.phone}
              onChange={(e) => {
                setForm({ ...form, phone: e.target.value })
                clearFieldError('phone')
              }}
            />
            <FieldError message={fieldErrors.phone} />
          </label>
          <label>
            Location
            <input
              name="location"
              className={invalidClass(fieldErrors, 'location')}
              aria-invalid={Boolean(fieldErrors.location)}
              value={form.location}
              onChange={(e) => {
                setForm({ ...form, location: e.target.value })
                clearFieldError('location')
              }}
            />
            <FieldError message={fieldErrors.location} />
          </label>
          <label>
            Current title
            <input
              name="current_title"
              className={invalidClass(fieldErrors, 'current_title')}
              aria-invalid={Boolean(fieldErrors.current_title)}
              value={form.current_title}
              onChange={(e) => {
                setForm({ ...form, current_title: e.target.value })
                clearFieldError('current_title')
              }}
            />
            <FieldError message={fieldErrors.current_title} />
          </label>
          <label>
            Current salary
            <input
              name="current_salary"
              className={invalidClass(fieldErrors, 'current_salary')}
              aria-invalid={Boolean(fieldErrors.current_salary)}
              type="number"
              min="0"
              step="0.01"
              value={form.current_salary ?? ''}
              onChange={(e) => {
                setForm({ ...form, current_salary: e.target.value || null })
                clearFieldError('current_salary')
              }}
            />
            <FieldError message={fieldErrors.current_salary} />
          </label>
          <label>
            Expected salary
            <input
              name="expected_salary"
              className={invalidClass(fieldErrors, 'expected_salary')}
              aria-invalid={Boolean(fieldErrors.expected_salary)}
              type="number"
              min="0"
              step="0.01"
              value={form.expected_salary ?? ''}
              onChange={(e) => {
                setForm({ ...form, expected_salary: e.target.value || null })
                clearFieldError('expected_salary')
              }}
            />
            <FieldError message={fieldErrors.expected_salary} />
          </label>
          <label>
            About
            <textarea
              name="about"
              className={invalidClass(fieldErrors, 'about')}
              aria-invalid={Boolean(fieldErrors.about)}
              value={form.about}
              onChange={(e) => {
                setForm({ ...form, about: e.target.value })
                clearFieldError('about')
              }}
            />
            <FieldError message={fieldErrors.about} />
          </label>
          <button type="button" className="ghost ai-action" onClick={() => void improveAbout()} disabled={Boolean(improving)}>
            {improving === 'about' ? 'Improving…' : 'Improve with AI'}
          </button>
        </>
      )}

      {tab === 'links' && (
        <>
          <label>
            LinkedIn URL
            <input
              name="linkedin_url"
              className={invalidClass(fieldErrors, 'linkedin_url')}
              aria-invalid={Boolean(fieldErrors.linkedin_url)}
              placeholder="https://linkedin.com/in/you"
              value={form.linkedin_url}
              onChange={(e) => {
                setForm({ ...form, linkedin_url: e.target.value })
                clearFieldError('linkedin_url')
              }}
            />
            <FieldError message={fieldErrors.linkedin_url} />
          </label>
          <label>
            GitHub URL
            <input
              name="github_url"
              className={invalidClass(fieldErrors, 'github_url')}
              aria-invalid={Boolean(fieldErrors.github_url)}
              placeholder="https://github.com/you"
              value={form.github_url}
              onChange={(e) => {
                setForm({ ...form, github_url: e.target.value })
                clearFieldError('github_url')
              }}
            />
            <FieldError message={fieldErrors.github_url} />
          </label>
          <label>
            Portfolio URL
            <input
              name="portfolio_url"
              className={invalidClass(fieldErrors, 'portfolio_url')}
              aria-invalid={Boolean(fieldErrors.portfolio_url)}
              placeholder="https://your-site.com"
              value={form.portfolio_url}
              onChange={(e) => {
                setForm({ ...form, portfolio_url: e.target.value })
                clearFieldError('portfolio_url')
              }}
            />
            <FieldError message={fieldErrors.portfolio_url} />
          </label>
          <label>
            Resume (PDF, DOC, or DOCX, up to 5 MB)
            <input
              name="resume"
              className={invalidClass(fieldErrors, 'resume')}
              aria-invalid={Boolean(fieldErrors.resume)}
              type="file"
              accept=".pdf,.doc,.docx,application/pdf"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) {
                  setError('')
                  clearFieldError('resume')
                  resumeMutation.mutate(file)
                }
              }}
            />
            <FieldError message={fieldErrors.resume} />
          </label>
          {form.resume_name && <p>Current resume: {form.resume_name}</p>}
        </>
      )}

      {tab === 'experience' && (
        <>
          <label>
            Years of experience
            <input type="number" readOnly value={yearsFromExperiences(form.experiences) ?? ''} />
          </label>
          <FieldError message={fieldErrors.experiences} />
          {form.experiences.map((item, index) => (
            <div className="nested" key={item.id || index}>
              <FieldError message={fieldErrors[`experiences.${index}.non_field_errors`]} />
              <div>
                <input
                  name={`experiences.${index}.company_name`}
                  className={invalidClass(fieldErrors, `experiences.${index}.company_name`)}
                  aria-invalid={Boolean(fieldErrors[`experiences.${index}.company_name`])}
                  placeholder="Company"
                  value={item.company_name}
                  onChange={(e) => updateExperience(index, { company_name: e.target.value })}
                />
                <FieldError message={fieldErrors[`experiences.${index}.company_name`]} />
              </div>
              <div>
                <input
                  name={`experiences.${index}.job_title`}
                  className={invalidClass(fieldErrors, `experiences.${index}.job_title`)}
                  aria-invalid={Boolean(fieldErrors[`experiences.${index}.job_title`])}
                  placeholder="Title"
                  value={item.job_title}
                  onChange={(e) => updateExperience(index, { job_title: e.target.value })}
                />
                <FieldError message={fieldErrors[`experiences.${index}.job_title`]} />
              </div>
              <div>
                <input
                  name={`experiences.${index}.location`}
                  className={invalidClass(fieldErrors, `experiences.${index}.location`)}
                  aria-invalid={Boolean(fieldErrors[`experiences.${index}.location`])}
                  placeholder="Location"
                  value={item.location}
                  onChange={(e) => updateExperience(index, { location: e.target.value })}
                />
                <FieldError message={fieldErrors[`experiences.${index}.location`]} />
              </div>
              <label>
                Started from
                <input
                  name={`experiences.${index}.start_date`}
                  className={invalidClass(fieldErrors, `experiences.${index}.start_date`)}
                  aria-invalid={Boolean(fieldErrors[`experiences.${index}.start_date`])}
                  type="date"
                  value={item.start_date ?? ''}
                  onChange={(e) => updateExperience(index, { start_date: e.target.value || null })}
                />
                <FieldError message={fieldErrors[`experiences.${index}.start_date`]} />
              </label>
              <label>
                Ended from
                {item.is_current ? (
                  <input value="Present" disabled readOnly />
                ) : (
                  <input
                    name={`experiences.${index}.end_date`}
                    className={invalidClass(fieldErrors, `experiences.${index}.end_date`)}
                    aria-invalid={Boolean(fieldErrors[`experiences.${index}.end_date`])}
                    type="date"
                    value={item.end_date ?? ''}
                    onChange={(e) => updateExperience(index, { end_date: e.target.value || null })}
                  />
                )}
                <FieldError message={fieldErrors[`experiences.${index}.end_date`]} />
              </label>
              <Toggle
                label="Currently working"
                checked={item.is_current}
                onChange={(is_current) => updateExperience(index, { is_current, end_date: is_current ? null : item.end_date })}
              />
              <div>
                <textarea
                  name={`experiences.${index}.description`}
                  className={invalidClass(fieldErrors, `experiences.${index}.description`)}
                  aria-invalid={Boolean(fieldErrors[`experiences.${index}.description`])}
                  placeholder="What you did"
                  value={item.description}
                  onChange={(e) => updateExperience(index, { description: e.target.value })}
                />
                <FieldError message={fieldErrors[`experiences.${index}.description`]} />
              </div>
              <button
                type="button"
                className="ghost ai-action"
                onClick={() => void improveExperience(index)}
                disabled={Boolean(improving)}
              >
                {improving === `experience-${index}` ? 'Improving…' : 'Improve with AI'}
              </button>
              <button type="button" className="ghost" onClick={() => removeExperience(index)}>Remove</button>
            </div>
          ))}
          <button
            type="button"
            className="ghost"
            onClick={() => {
              setForm({ ...form, experiences: [...form.experiences, emptyExperience()] })
              clearPrefixErrors('experiences.')
            }}
          >
            Add experience
          </button>
        </>
      )}

      {tab === 'education' && (
        <>
          <FieldError message={fieldErrors.education} />
          {form.education.map((item, index) => (
            <div className="nested" key={item.id || index}>
              <FieldError message={fieldErrors[`education.${index}.non_field_errors`]} />
              <div>
                <input
                  name={`education.${index}.school`}
                  className={invalidClass(fieldErrors, `education.${index}.school`)}
                  aria-invalid={Boolean(fieldErrors[`education.${index}.school`])}
                  placeholder="School"
                  value={item.school}
                  onChange={(e) => updateEducation(index, { school: e.target.value })}
                />
                <FieldError message={fieldErrors[`education.${index}.school`]} />
              </div>
              <div>
                <input
                  name={`education.${index}.degree`}
                  className={invalidClass(fieldErrors, `education.${index}.degree`)}
                  aria-invalid={Boolean(fieldErrors[`education.${index}.degree`])}
                  placeholder="Degree"
                  value={item.degree}
                  onChange={(e) => updateEducation(index, { degree: e.target.value })}
                />
                <FieldError message={fieldErrors[`education.${index}.degree`]} />
              </div>
              <div>
                <input
                  name={`education.${index}.field_of_study`}
                  className={invalidClass(fieldErrors, `education.${index}.field_of_study`)}
                  aria-invalid={Boolean(fieldErrors[`education.${index}.field_of_study`])}
                  placeholder="Field of study"
                  value={item.field_of_study}
                  onChange={(e) => updateEducation(index, { field_of_study: e.target.value })}
                />
                <FieldError message={fieldErrors[`education.${index}.field_of_study`]} />
              </div>
              <button type="button" className="ghost" onClick={() => removeEducation(index)}>Remove</button>
            </div>
          ))}
          <button
            type="button"
            className="ghost"
            onClick={() => {
              setForm({ ...form, education: [...form.education, emptyEducation()] })
              clearPrefixErrors('education.')
            }}
          >
            Add education
          </button>
        </>
      )}

      {tab === 'skills' && (
        <>
          <p>Add the languages, frameworks, and tools you want job forms to use.</p>
          <div className="skill-list">
            {form.skills.map((skill) => (
              <span className="skill-chip" key={skill}>
                {skill}
                <button
                  type="button"
                  className="ghost"
                  aria-label={`Remove ${skill}`}
                  onClick={() => setForm({ ...form, skills: form.skills.filter((item) => item !== skill) })}
                >
                  Remove
                </button>
              </span>
            ))}
          </div>
          <div className="skill-add">
            <input
              name="skills"
              className={invalidClass(fieldErrors, 'skills')}
              aria-invalid={Boolean(fieldErrors.skills)}
              placeholder="Python, React, PostgreSQL"
              value={skillDraft}
              onChange={(e) => setSkillDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  addSkill()
                }
              }}
            />
            <button type="button" className="ghost" onClick={addSkill}>Add</button>
          </div>
          <FieldError message={fieldErrors.skills} />
        </>
      )}

      {error && <p className="error">{error}</p>}
      {message && <p>{message}</p>}
      <div className="profile-actions">
        {tabIndex > 0 && (
          <button type="button" className="ghost" onClick={() => openTab(TABS[tabIndex - 1].id, tabIndex - 1)}>
            Back
          </button>
        )}
        <button type="submit" disabled={saveMutation.isPending}>
          {saveMutation.isPending ? 'Saving…' : message === 'Section saved.' ? 'Saved' : 'Save section'}
        </button>
        {tabIndex < TABS.length - 1 && (
          <button type="button" onClick={() => void goNext()} disabled={saveMutation.isPending}>
            Next
          </button>
        )}
      </div>
    </form>
  )

  function updateExperience(index: number, patch: Partial<WorkExperience>) {
    if (!form) {
      return
    }
    const experiences = form.experiences.map((item, itemIndex) => (itemIndex === index ? { ...item, ...patch } : item))
    setForm({ ...form, experiences })
    for (const key of Object.keys(patch)) {
      clearFieldError(`experiences.${index}.${key}`)
    }
    if ('is_current' in patch) {
      clearFieldError(`experiences.${index}.end_date`)
    }
  }

  function removeExperience(index: number) {
    if (!form) {
      return
    }
    setForm({ ...form, experiences: form.experiences.filter((_, itemIndex) => itemIndex !== index) })
    clearPrefixErrors('experiences.')
  }

  function updateEducation(index: number, patch: Partial<Education>) {
    if (!form) {
      return
    }
    const education = form.education.map((item, itemIndex) => (itemIndex === index ? { ...item, ...patch } : item))
    setForm({ ...form, education })
    for (const key of Object.keys(patch)) {
      clearFieldError(`education.${index}.${key}`)
    }
  }

  function removeEducation(index: number) {
    if (!form) {
      return
    }
    setForm({ ...form, education: form.education.filter((_, itemIndex) => itemIndex !== index) })
    clearPrefixErrors('education.')
  }
}
