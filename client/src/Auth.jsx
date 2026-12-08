import { useState } from 'react'
import { useApolloClient, useMutation, useQuery } from '@apollo/client/react'
import { LOGIN, ME, REGISTER } from './queries'

const EMPTY_FORM = { name: '', email: '', password: '' }

function Auth() {
  const client = useApolloClient()
  const { data, loading } = useQuery(ME)
  const [mode, setMode] = useState(null) // null (closed), 'login' or 'register'
  const [form, setForm] = useState(EMPTY_FORM)
  const [login, loginResult] = useMutation(LOGIN)
  const [register, registerResult] = useMutation(REGISTER)

  const isRegister = mode === 'register'
  const result = isRegister ? registerResult : loginResult

  function openForm(nextMode) {
    setMode(nextMode)
    setForm(EMPTY_FORM)
    loginResult.reset()
    registerResult.reset()
  }

  function handleChange(event) {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    const { name, email, password } = form
    let token

    try {
      if (isRegister) {
        const response = await register({ variables: { name, email, password } })
        token = response.data.register.token
      } else {
        const response = await login({ variables: { email, password } })
        token = response.data.login.token
      }
    } catch {
      return // the form shows the error from the mutation result
    }

    localStorage.setItem('token', token)
    openForm(null)
    // Clear the previous user's cached data and refetch with the new token
    await client.resetStore()
  }

  async function handleLogout() {
    localStorage.removeItem('token')
    await client.resetStore()
  }

  if (loading) return null

  if (data?.me) {
    return (
      <div className="auth-bar">
        <span>{data.me.email}{data.me.role === 'admin' && ' (admin)'}</span>
        <button className="secondary-button" type="button" onClick={handleLogout}>Log out</button>
      </div>
    )
  }

  return (
    <div className="auth-bar">
      <button className="secondary-button" type="button" onClick={() => openForm('login')}>Log in</button>
      <button className="primary-button" type="button" onClick={() => openForm('register')}>Register</button>

      {mode && (
        <div className="overlay" role="presentation" onMouseDown={() => openForm(null)}>
          <section
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="auth-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <button className="close-button" type="button" aria-label="Close" onClick={() => openForm(null)}>×</button>
            <h2 id="auth-title">{isRegister ? 'Create an account' : 'Log in'}</h2>

            <form className="device-form" onSubmit={handleSubmit}>
              {isRegister && (
                <label>
                  Name
                  <input name="name" type="text" value={form.name} onChange={handleChange} autoComplete="name" maxLength={60} required />
                </label>
              )}
              <label>
                Email
                <input name="email" type="email" value={form.email} onChange={handleChange} autoComplete="email" required />
              </label>
              <label>
                Password
                <input
                  name="password"
                  type="password"
                  value={form.password}
                  onChange={handleChange}
                  autoComplete={isRegister ? 'new-password' : 'current-password'}
                  minLength={isRegister ? 8 : undefined}
                  required
                />
              </label>
              {result.error && <p className="form-error" role="alert">{result.error.message}</p>}
              <div className="form-actions">
                <button className="secondary-button" type="button" onClick={() => openForm(isRegister ? 'login' : 'register')}>
                  {isRegister ? 'I have an account' : 'Create an account'}
                </button>
                <button className="primary-button" type="submit" disabled={result.loading}>
                  {isRegister ? 'Register' : 'Log in'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  )
}

export default Auth
