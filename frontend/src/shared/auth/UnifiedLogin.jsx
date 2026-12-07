import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { Alert, Button, Form, Spinner } from 'react-bootstrap';
import axios from 'axios';
import { tokens as instructorTokens } from '../../features/instructor/services/api.js';
import { useI18n } from '../i18n/I18nContext.jsx';
import AuthShell from './AuthShell.jsx';
import s from './auth.module.css';

export default function UnifiedLogin() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const { lang, setLang, isAr } = useI18n();

  // Pre-fill demo accounts in local development/demo mode (strictly excluded in production builds)
  const roleDefaults = import.meta.env.DEV
    ? {
        student: { email: 'demo.student@egsa.invalid', password: 'EgsaDemoStudent2026!' },
        instructor: { email: 'demo.instructor@egsa.invalid', password: 'EgsaDemoInstructor2026!' },
        admin: { email: 'superadmin@esa.dev', password: 'Password123!' },
      }
    : {
        student: { email: '', password: '' },
        instructor: { email: '', password: '' },
        admin: { email: '', password: '' },
      };

  const [selectedRole, setSelectedRole] = useState(() => {
    // Check state or URL param or default to student
    const paramRole = searchParams.get('role');
    if (paramRole === 'instructor' || paramRole === 'admin' || paramRole === 'student') return paramRole;
    if (location.pathname.includes('/instructor')) return 'instructor';
    if (location.pathname.includes('/admin')) return 'admin';
    return 'student';
  });

  const [form, setForm] = useState(() => {
    const paramRole = searchParams.get('role');
    const initRole = (paramRole === 'instructor' || paramRole === 'admin' || paramRole === 'student')
      ? paramRole
      : location.pathname.includes('/instructor')
        ? 'instructor'
        : location.pathname.includes('/admin')
          ? 'admin'
          : 'student';
    return roleDefaults[initRole] || { email: '', password: '' };
  });

  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(location.state?.message || '');

  // Synchronize role tab and pre-filled credentials if URL query param or route changes
  useEffect(() => {
    const paramRole = searchParams.get('role');
    const roleFromUrl = (paramRole === 'instructor' || paramRole === 'admin' || paramRole === 'student')
      ? paramRole
      : location.pathname.includes('/instructor')
        ? 'instructor'
        : location.pathname.includes('/admin')
          ? 'admin'
          : null;
    if (roleFromUrl && roleFromUrl !== selectedRole) {
      setSelectedRole(roleFromUrl);
      if (import.meta.env.DEV && roleDefaults[roleFromUrl]) {
        setForm(roleDefaults[roleFromUrl]);
      }
    }
  }, [searchParams, location.pathname, selectedRole]);

  // Global language state synced by I18nProvider

  useEffect(() => {
    if (location.state?.message) {
      setSuccessMsg(location.state.message);
    }
    if (location.state?.email) {
      setForm((prev) => ({ ...prev, email: location.state.email }));
    }
  }, [location.state]);

  useEffect(() => {
    if (searchParams.get('session_expired') === '1') {
      setError(
        isAr
          ? 'انتهت صلاحية جلستك الأمنية. يرجى تسجيل الدخول مجدداً.'
          : 'Your security session has expired. Please sign in again.'
      );
    }
  }, [searchParams, isAr]);

  const handleRoleSelect = (roleKey) => {
    setSelectedRole(roleKey);
    setError(null);
    setSuccessMsg('');
    // Pre-fill demo sample credentials in development/demo mode only
    if (import.meta.env.DEV && roleDefaults[roleKey]) {
      setForm(roleDefaults[roleKey]);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setTouched(true);
    setError(null);
    setSuccessMsg('');

    const trimmedEmail = (form.email || '').trim();
    if (!trimmedEmail || !form.password) {
      setError(isAr ? 'يرجى إدخال البريد الإلكتروني وكلمة المرور.' : 'Please enter your email and password.');
      return;
    }

    setBusy(true);

    const ADMIN_ROLES = new Set([
      'SUPER_ADMIN',
      'PRE_UNIVERSITY_ADMIN',
      'UNIVERSITY_ADMIN',
      'ADMIN',
      'SUPERADMIN',
    ]);

    const clearAllPortalSessions = () => {
      localStorage.removeItem('egsa_access_token');
      localStorage.removeItem('egsa_token');
      localStorage.removeItem('egsa_refresh_token');
      localStorage.removeItem('egsa_user');

      instructorTokens.clear();
      try {
        localStorage.removeItem('egsa_refresh');
        localStorage.removeItem('instructor_token');
        localStorage.removeItem('egsa_instructor_user');
      } catch {}

      localStorage.removeItem('esa_token');
      localStorage.removeItem('esa_user');
    };

    const redirectParam = searchParams.get('redirect');
    const fromPath = location.state?.from?.pathname;

    const attemptPortalLogin = async (portal) => {
      if (portal === 'student') {
        const response = await axios.post('/api/auth/login', {
          email: trimmedEmail,
          password: form.password,
        });
        const resData = response.data?.data || response.data;
        const effectiveAccess = resData.accessToken || resData.token;
        const userData = resData.user;
        const refresh = resData.refreshToken;
        const role = String(userData?.role || '').trim().toLowerCase();

        if (effectiveAccess && userData && role === 'student') {
          clearAllPortalSessions();
          localStorage.setItem('egsa_access_token', effectiveAccess);
          localStorage.setItem('egsa_token', effectiveAccess);
          if (refresh) localStorage.setItem('egsa_refresh_token', refresh);
          localStorage.setItem('egsa_user', JSON.stringify(userData));

          const validRedirect =
            redirectParam && (redirectParam.startsWith('/student') || redirectParam.startsWith('/portal')) && !redirectParam.startsWith('/student/login')
              ? redirectParam
              : null;
          const validFrom =
            fromPath && (fromPath.startsWith('/student') || fromPath.startsWith('/portal')) && !fromPath.startsWith('/student/login')
              ? fromPath
              : null;
          navigate(validRedirect || validFrom || '/student/dashboard', { replace: true });
          return true;
        }
        return false;
      }

      if (portal === 'instructor') {
        const response = await axios.post('/api/v1/auth/login', {
          email: trimmedEmail,
          password: form.password,
        });
        const resData = response.data?.data || response.data;
        const userData = resData.user;
        const role = String(userData?.role || '').trim().toLowerCase();

        if (resData.accessToken && userData && role === 'instructor') {
          clearAllPortalSessions();
          instructorTokens.set(resData.accessToken, resData.refreshToken);
          try {
            localStorage.setItem('egsa_instructor_user', JSON.stringify(userData));
          } catch {}

          const validFrom =
            fromPath && fromPath.startsWith('/instructor') && !fromPath.startsWith('/instructor/login')
              ? fromPath
              : null;
          navigate(validFrom || '/instructor/dashboard', { replace: true });
          return true;
        }
        return false;
      }

      if (portal === 'admin') {
        const response = await axios.post('/admin-api/auth/login', {
          email: trimmedEmail,
          password: form.password,
        });
        const resData = response.data?.data || response.data;
        const userData = resData.user;
        const upperRole = String(userData?.role || '').trim().toUpperCase();

        if (resData.token && userData && ADMIN_ROLES.has(upperRole)) {
          clearAllPortalSessions();
          localStorage.setItem('esa_token', resData.token);
          localStorage.setItem('esa_user', JSON.stringify(userData));

          const validFrom =
            fromPath && fromPath.startsWith('/admin') && !fromPath.startsWith('/admin/login') && !fromPath.startsWith('/admin/unauthorized')
              ? fromPath
              : null;
          const defaultAdminPath =
            upperRole === 'PRE_UNIVERSITY_ADMIN'
              ? '/admin/PRE_UNIVERSITY'
              : upperRole === 'UNIVERSITY_ADMIN'
                ? '/admin/UNIVERSITY'
                : '/admin';
          navigate(validFrom || defaultAdminPath, { replace: true });
          return true;
        }
        return false;
      }

      return false;
    };

    try {
      const attemptOrder = [
        selectedRole,
        ...['student', 'instructor', 'admin'].filter((r) => r !== selectedRole),
      ];

      let authenticated = false;
      let lastAuthError = null;
      let deactivationError = null;

      for (const portal of attemptOrder) {
        try {
          const ok = await attemptPortalLogin(portal);
          if (ok) {
            authenticated = true;
            break;
          }
        } catch (portalErr) {
          const res = portalErr.response;
          if (!res) {
            throw portalErr;
          }
          if (res.status === 429) {
            throw portalErr;
          }
          if (res.status === 403) {
            const msg = String(res.data?.message || res.data?.error?.message || '').toLowerCase();
            if (msg.includes('deactivated') || msg.includes('suspended') || msg.includes('not active')) {
              deactivationError = portalErr;
            } else {
              lastAuthError = portalErr;
            }
          } else {
            lastAuthError = portalErr;
          }
        }
      }

      if (!authenticated) {
        if (deactivationError) throw deactivationError;
        if (lastAuthError) throw lastAuthError;
        throw {
          response: {
            status: 401,
            data: { message: isAr ? 'البريد الإلكتروني أو كلمة المرور غير صحيحة.' : 'Invalid email or password.' },
          },
        };
      }
    } catch (err) {
      console.error('[UnifiedLogin] Authentication error:', err);
      const res = err.response;

      if (!res) {
        setError(
          isAr
            ? 'تعذر الاتصال بخادم البوابة المحددة. يرجى التأكد من تشغيل الخدمة.'
            : 'Unable to connect to the authentication service. Please ensure the backend server is running.'
        );
      } else if (res.status === 401 || res.status === 400) {
        setError(
          res.data?.message ||
          res.data?.error?.message ||
          (isAr
            ? 'البريد الإلكتروني أو كلمة المرور غير صحيحة.'
            : 'Invalid email or password.')
        );
      } else if (res.status === 403) {
        setError(
          res.data?.message ||
          res.data?.error?.message ||
          (isAr
            ? 'هذا الحساب معطل أو غير مفعل. يرجى التواصل مع إدارة الأكاديمية.'
            : 'This account is deactivated or unauthorized for this portal.')
        );
      } else if (res.status === 429) {
        setError(
          isAr
            ? 'تم تجاوز حد المحاولات المسموح به. يرجى الانتظار بضع دقائق.'
            : 'Too many login attempts. Please wait a few minutes and try again.'
        );
      } else {
        setError(
          res.data?.message ||
          res.data?.error?.message ||
          (isAr ? 'حدث خطأ أثناء تسجيل الدخول.' : 'An error occurred during authentication.')
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const titleText = isAr ? 'تسجيل الدخول الموحد' : 'Unified Space Portal';
  const subText = isAr
    ? 'سجّل الدخول للوصول إلى منصات التدريب والمهمات الفضائية.'
    : 'Sign in to access space missions, cohorts, and instructional cockpits.';

  return (
    <AuthShell
      title={titleText}
      sub={subText}
      lang={lang}
      setLang={setLang}
      backTo="/"
      backLabel={isAr ? 'الرئيسية' : 'Academy Home'}
    >
      {/* Success Notification (e.g. redirected from registration) */}
      {successMsg && (
        <Alert variant="success" className="py-2 px-3 mb-3 small d-flex align-items-center" role="alert">
          <i className="fa-solid fa-circle-check me-2 flex-shrink-0" aria-hidden="true" />
          <div>{successMsg}</div>
        </Alert>
      )}

      {/* Error Alert */}
      {error && (
        <Alert variant="danger" className="py-2 px-3 mb-3 small d-flex align-items-center" role="alert">
          <i className="fa-solid fa-circle-exclamation me-2 flex-shrink-0" aria-hidden="true" />
          <div>{error}</div>
        </Alert>
      )}

      {/* Role Segmented Buttons */}
      <div className={s.roleGroup} role="tablist" aria-label="Portal Selection">
        <button
          type="button"
          role="tab"
          aria-selected={selectedRole === 'student'}
          className={`${s.roleToggleBtn} ${selectedRole === 'student' ? s.roleToggleActive : ''}`}
          onClick={() => handleRoleSelect('student')}
        >
          <i className="fa-solid fa-user-graduate" aria-hidden="true" />
          <span>{isAr ? 'متدرب' : 'Trainee'}</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={selectedRole === 'instructor'}
          className={`${s.roleToggleBtn} ${selectedRole === 'instructor' ? s.roleToggleActive : ''}`}
          onClick={() => handleRoleSelect('instructor')}
        >
          <i className="fa-solid fa-chalkboard-user" aria-hidden="true" />
          <span>{isAr ? 'مدرب' : 'Instructor'}</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={selectedRole === 'admin'}
          className={`${s.roleToggleBtn} ${selectedRole === 'admin' ? s.roleToggleActive : ''}`}
          onClick={() => handleRoleSelect('admin')}
        >
          <i className="fa-solid fa-shield-halved" aria-hidden="true" />
          <span>{isAr ? 'مسؤول' : 'Admin'}</span>
        </button>
      </div>

      <Form onSubmit={handleSubmit} noValidate>
        {/* Email Address */}
        <Form.Group className="mb-3" controlId="auth-email">
          <Form.Label className="small fw-semibold text-secondary mb-1">
            {isAr ? 'البريد الإلكتروني' : 'Email Address'}
          </Form.Label>
          <div className={s.inputGroupWrap}>
            <i className={`fa-solid fa-envelope ${s.inputIcon}`} aria-hidden="true" />
            <Form.Control
              type="email"
              autoComplete="username"
              placeholder={
                selectedRole === 'student'
                  ? 'trainee@egsa.gov.eg'
                  : selectedRole === 'instructor'
                  ? 'instructor@agency.gov'
                  : 'admin@egsa.gov.eg'
              }
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              isInvalid={touched && (!form.email || !form.email.includes('@'))}
              className={s.controlWithIcon}
              required
            />
          </div>
          <Form.Control.Feedback type="invalid">
            {isAr ? 'يرجى إدخال بريد إلكتروني صالح.' : 'Valid email is required.'}
          </Form.Control.Feedback>
        </Form.Group>

        {/* Password */}
        <Form.Group className="mb-3" controlId="auth-password">
          <div className="d-flex justify-content-between align-items-center mb-1">
            <Form.Label className="small fw-semibold text-secondary mb-0">
              {isAr ? 'كلمة المرور' : 'Password'}
            </Form.Label>
            {selectedRole === 'instructor' ? (
              <Link to="/instructor/forgot-password" className="small text-muted text-decoration-none">
                {isAr ? 'نسيت كلمة المرور؟' : 'Forgot password?'}
              </Link>
            ) : selectedRole === 'student' ? (
              <Link to="/student/login" className="small text-muted text-decoration-none">
                {isAr ? 'المساعدة؟' : 'Account Help'}
              </Link>
            ) : null}
          </div>
          <div className={s.inputGroupWrap}>
            <i className={`fa-solid fa-lock ${s.inputIcon}`} aria-hidden="true" />
            <Form.Control
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="••••••••••••"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              isInvalid={touched && !form.password}
              className={s.controlWithIcon}
              required
            />
            <button
              type="button"
              className={s.togglePassBtn}
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              title={showPassword ? 'Hide password' : 'Show password'}
            >
              <i className={showPassword ? 'fa-solid fa-eye-slash' : 'fa-solid fa-eye'} aria-hidden="true" />
            </button>
          </div>
          <Form.Control.Feedback type="invalid">
            {isAr ? 'كلمة المرور مطلوبة.' : 'Password is required.'}
          </Form.Control.Feedback>
        </Form.Group>

        {/* Submit Button */}
        <Button type="submit" className={`btn-egsa ${s.submitBtn}`} disabled={busy}>
          {busy ? (
            <>
              <Spinner size="sm" className="me-2" />
              <span>{isAr ? 'جارٍ التحقق والولوج…' : 'Authenticating…'}</span>
            </>
          ) : (
            <>
              <i className="fa-solid fa-arrow-right-to-bracket me-2" aria-hidden="true" />
              <span>
                {selectedRole === 'student'
                  ? (isAr ? 'دخول بوابة المتدربين' : 'Sign In as Trainee')
                  : selectedRole === 'instructor'
                  ? (isAr ? 'دخول قمرة القيادة' : 'Sign In as Instructor')
                  : (isAr ? 'دخول منصة الإدارة' : 'Sign In as Administrator')}
              </span>
            </>
          )}
        </Button>
      </Form>

      {/* Link to Registration */}
      <div className={s.authSwitch}>
        <span>{isAr ? 'ليس لديك حساب تدريبي بعد؟' : "Don't have an academy account?"}</span>
        <Link to="/register" className={s.authSwitchLink}>
          {isAr ? 'إنشاء حساب جديد' : 'Register Here'}
        </Link>
      </div>
    </AuthShell>
  );
}
