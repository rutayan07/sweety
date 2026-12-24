import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext.jsx';
import { errorFields } from '../api.js';
import AuthLayout from '../components/AuthLayout.jsx';

export default function Login() {
  const { user, loading, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [pending, setPending] = useState(false);

  const rawFrom = location.state?.from;
  const from =
    typeof rawFrom === 'string' &&
    rawFrom.startsWith('/') &&
    !rawFrom.startsWith('/login') &&
    !rawFrom.startsWith('/signup')
      ? rawFrom
      : '/readings';

  if (loading) {
    return (
      <div className="page-loading" role="status" aria-live="polite">
        <span className="spinner" aria-hidden="true" />
        <span>Checking your session…</span>
      </div>
    );
  }

  if (user) {
    return <Navigate to="/readings" replace />;
  }

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    if (errors[name] || errors.form) {
      setErrors((current) => {
        const next = { ...current };
        delete next[name];
        delete next.form;
        return next;
      });
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setErrors({});
    setPending(true);

    try {
      await login(form.email, form.password);
      navigate(from, { replace: true });
    } catch (error) {
      setErrors(errorFields(error));
      setPending(false);
    }
  }

  return (
    <AuthLayout
      eyebrow="Welcome back"
      title="Log in to Sweety"
      subtitle="Pick up where you left off and keep your daily check-ins gentle and consistent."
    >
      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        {errors.form && (
          <div className="form-alert" role="alert">
            {errors.form}
          </div>
        )}

        <div className="field">
          <label htmlFor="login-email">Email</label>
          <input
            id="login-email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={form.email}
            onChange={handleChange}
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? 'login-email-error' : undefined}
          />
          {errors.email && (
            <p className="field-error" id="login-email-error" role="alert">
              {errors.email}
            </p>
          )}
        </div>

        <div className="field">
          <label htmlFor="login-password">Password</label>
          <input
            id="login-password"
            name="password"
            type="password"
            autoComplete="current-password"
            placeholder="Your password"
            value={form.password}
            onChange={handleChange}
            aria-invalid={Boolean(errors.password)}
            aria-describedby={errors.password ? 'login-password-error' : undefined}
          />
          {errors.password && (
            <p className="field-error" id="login-password-error" role="alert">
              {errors.password}
            </p>
          )}
        </div>

        <button className="btn btn-primary btn-full" type="submit" disabled={pending}>
          {pending ? 'Logging in…' : 'Log in'}
        </button>
      </form>

      <div className="demo-hint">
        <span className="demo-hint-label">Demo login</span>
        <code>demo@sweety.app</code>
        <span aria-hidden="true">·</span>
        <code>Demo@1234</code>
      </div>

      <p className="auth-switch">
        New to Sweety? <Link to="/signup">Create an account</Link>
      </p>
    </AuthLayout>
  );
}
