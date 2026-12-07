import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import styles from './AuthForm.module.css';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [form, setForm] = useState(
    import.meta.env.DEV
      ? { email: 'superadmin@esa.dev', password: 'Password123!' }
      : { email: '', password: '' }
  );
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await login(form);
      const role = (user.role || '').toUpperCase();
      if (role === 'STUDENT' || role === 'INSTRUCTOR') {
        throw new Error('Access denied. Non-administrator accounts cannot access the Egyptian Space Agency Admin portal.');
      }
      const defaultPath =
        role === 'SUPER_ADMIN' || user.role === 'admin'
          ? '/admin'
          : role === 'PRE_UNIVERSITY_ADMIN'
          ? '/admin/PRE_UNIVERSITY'
          : role === 'UNIVERSITY_ADMIN'
          ? '/admin/UNIVERSITY'
          : '/admin';
      const redirectTo = location.state?.from?.pathname || defaultPath;
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(err.message || 'Login failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <div className={styles.title}>Sign in</div>
      <div className={styles.subtitle}>Access your Academy account</div>

      {error && <div className={`alert alert-danger ${styles.alert}`}>{error}</div>}

      <form onSubmit={handleSubmit}>
        <div className={styles.field}>
          <label className="form-label">Email address</label>
          <input
            type="email"
            name="email"
            className="form-control"
            value={form.email}
            onChange={handleChange}
            required
          />
        </div>
        <div className={styles.field}>
          <label className="form-label">Password</label>
          <div className={styles.passwordWrap}>
            <input
              type={showPassword ? 'text' : 'password'}
              name="password"
              className={`form-control ${styles.passwordInput}`}
              value={form.password}
              onChange={handleChange}
              required
            />
            <button
              type="button"
              className={styles.toggleBtn}
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              title={showPassword ? 'Hide password' : 'Show password'}
            >
              <i className={showPassword ? 'fa-solid fa-eye-slash' : 'fa-solid fa-eye'} aria-hidden="true" />
            </button>
          </div>
        </div>
        <button type="submit" className="btn btn-primary w-100" disabled={submitting}>
          {submitting ? 'Signing in...' : 'Sign in'}
        </button>
      </form>

      <div className={styles.footerLink}>
        Don't have an account? <Link to="/register">Create one</Link>
      </div>
    </>
  );
}
