import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext.jsx';
import { errorFields } from '../api.js';
import AuthLayout from '../components/AuthLayout.jsx';

export default function Signup() {
  const { user, loading, signup } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [pending, setPending] = useState(false);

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
      await signup(form.name, form.email, form.password);
      navigate('/readings', { replace: true });
    } catch (error) {
      setErrors(errorFields(error));
      setPending(false);
    }
  }

  return (
    <AuthLayout
      eyebrow="Start fresh"
      title="Create your account"
      subtitle="A few details and you’re ready to begin tracking your readings, one calm check-in at a time."
    >
      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        {errors.form && (
          <div className="form-alert" role="alert">
            {errors.form}
          </div>
        )}

        <div className="field">
          <label htmlFor="signup-name">Name</label>
          <input
            id="signup-name"
            name="name"
            type="text"
            autoComplete="name"
            placeholder="Your name"
            value={form.name}
            onChange={handleChange}
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? 'signup-name-error' : undefined}
          />
          {errors.name && (
            <p className="field-error" id="signup-name-error" role="alert">
              {errors.name}
            </p>
          )}
        </div>

        <div className="field">
          <label htmlFor="signup-email">Email</label>
          <input
            id="signup-email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={form.email}
            onChange={handleChange}
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? 'signup-email-error' : undefined}
          />
          {errors.email && (
            <p className="field-error" id="signup-email-error" role="alert">
              {errors.email}
            </p>
          )}
        </div>

        <div className="field">
          <label htmlFor="signup-password">Password</label>
          <input
            id="signup-password"
            name="password"
            type="password"
            autoComplete="new-password"
            placeholder="At least 8 characters"
            value={form.password}
            onChange={handleChange}
            aria-invalid={Boolean(errors.password)}
            aria-describedby={
              errors.password ? 'signup-password-error' : 'signup-password-hint'
            }
          />
          {errors.password ? (
            <p className="field-error" id="signup-password-error" role="alert">
              {errors.password}
            </p>
          ) : (
            <p className="field-hint" id="signup-password-hint">
              Use at least 8 characters.
            </p>
          )}
        </div>

        <button className="btn btn-primary btn-full" type="submit" disabled={pending}>
          {pending ? 'Creating account…' : 'Create account'}
        </button>
      </form>

      <p className="auth-switch">
        Already have an account? <Link to="/login">Log in</Link>
      </p>
    </AuthLayout>
  );
}
