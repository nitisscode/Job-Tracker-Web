import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState, type FormEvent } from 'react'
import { getSettings, updateMe, updateSettings } from '../api/auth'
import { apiErrorMessage } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import { Toggle } from '../components/Toggle'
import { useTheme } from '../theme/ThemeContext'
import type { ThemePreference, UserSettings } from '../types'

export function SettingsPage() {
  const { user } = useAuth()
  const { setPreference } = useTheme()
  const queryClient = useQueryClient()
  const settings = useQuery({ queryKey: ['settings'], queryFn: getSettings })
  const [firstName, setFirstName] = useState(user?.first_name ?? '')
  const [lastName, setLastName] = useState(user?.last_name ?? '')
  const [form, setForm] = useState<UserSettings | null>(null)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (settings.data) {
      setForm(settings.data)
    }
  }, [settings.data])

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!form) {
        return
      }
      await updateMe({ first_name: firstName, last_name: lastName })
      return updateSettings(form)
    },
    onSuccess: (data) => {
      if (data) {
        setPreference(data.theme)
        queryClient.setQueryData(['settings'], data)
      }
      setMessage('Settings saved.')
    },
    onError: (err) => setError(apiErrorMessage(err, 'Unable to save settings.')),
  })

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    setMessage('')
    setError('')
    saveMutation.mutate()
  }

  if (settings.isLoading || !form) {
    return <p className="page-status">Loading settings…</p>
  }
  if (settings.isError) {
    return <p className="error">Unable to load settings.</p>
  }

  return (
    <form className="card form-grid" onSubmit={onSubmit}>
      <h1>Settings</h1>
      <label>
        First name
        <input value={firstName} onChange={(e) => { setMessage(''); setFirstName(e.target.value) }} />
      </label>
      <label>
        Last name
        <input value={lastName} onChange={(e) => { setMessage(''); setLastName(e.target.value) }} />
      </label>
      <label>
        Theme
        <select
          value={form.theme}
          onChange={(e) => { setMessage(''); setForm({ ...form, theme: e.target.value as ThemePreference }) }}
        >
          <option value="system">System</option>
          <option value="light">Light</option>
          <option value="dark">Dark</option>
        </select>
      </label>
      <label>
        Timezone
        <input value={form.timezone} onChange={(e) => { setMessage(''); setForm({ ...form, timezone: e.target.value }) }} />
      </label>
      <label>
        Default page size
        <input
          type="number"
          min={5}
          max={100}
          value={form.default_page_size}
          onChange={(e) => { setMessage(''); setForm({ ...form, default_page_size: Number(e.target.value) }) }}
        />
      </label>
      <Toggle
        label="Email notifications"
        checked={form.email_notifications}
        onChange={(email_notifications) => { setMessage(''); setForm({ ...form, email_notifications }) }}
      />
      <Toggle
        label="Autofill job applications from my profile"
        checked={Boolean(form.autofill_enabled)}
        onChange={(autofill_enabled) => { setMessage(''); setForm({ ...form, autofill_enabled }) }}
      />
      <p>When autofill is on, the extension can fill empty application fields. You still review and submit the form.</p>
      {error && <p className="error">{error}</p>}
      {message && <p>{message}</p>}
      <button type="submit" disabled={saveMutation.isPending}>
        {saveMutation.isPending ? 'Saving…' : message ? 'Saved' : 'Save settings'}
      </button>
    </form>
  )
}
