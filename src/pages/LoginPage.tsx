import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { requestOtp } from '../api/auth'
import { apiErrorMessage } from '../api/client'
import { useAuth } from '../auth/AuthContext'

export function LoginPage() {
  const { loginWithPassword } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setPending(true)
    setError('')
    try {
      await loginWithPassword(email, password)
      navigate('/')
    } catch (err) {
      setError(apiErrorMessage(err, 'Unable to log in.'))
    } finally {
      setPending(false)
    }
  }

  async function sendOtp() {
    setPending(true)
    setError('')
    try {
      await requestOtp(email)
      navigate('/otp', { state: { email } })
    } catch (err) {
      setError(apiErrorMessage(err, 'Unable to send a login code.'))
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="auth-page">
      <form className="card auth-card" onSubmit={onSubmit}>
        <h1>Log in</h1>
        <label>
          Email
          <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" required />
        </label>
        <label>
          Password
          <input
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            type="password"
            required
          />
        </label>
        {error && <p className="error">{error}</p>}
        <button type="submit" disabled={pending}>
          Log in
        </button>
        <button type="button" className="ghost" disabled={pending || !email} onClick={sendOtp}>
          Email me a login code
        </button>
        <p>
          No account? <Link to="/register">Sign up</Link>
        </p>
      </form>
    </div>
  )
}
