import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';

import { useAuth } from '../features/auth/AuthContext.jsx';
import { LanguageSwitcher } from '../components/LanguageSwitcher.jsx';

export default function Login() {
  const { t } = useTranslation();
  const { login, status } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const from = location.state?.from ?? '/dashboard';

  if (status === 'authenticated') {
    return <Navigate to={from} replace />;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      await login(username, password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err.message || t('auth.invalidCredentials'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth">
      <aside className="auth__panel">
        <div className="auth__brand">
          <div className="auth__wordmark">
            BEA<span>-</span>STOK
          </div>
          <div className="auth__eyebrow">{t('app.railEyebrow')}</div>
        </div>
        <div className="auth__panel-body">
          <h1 className="auth__headline">{t('auth.welcome')}</h1>
          <p className="auth__lead">{t('auth.lead')}</p>
        </div>
        <div className="auth__panel-foot">MVP · v0.1.0</div>
      </aside>

      <main className="auth__main">
        <div className="auth__toolbar">
          <LanguageSwitcher />
        </div>

        <motion.form
          className="auth__form"
          onSubmit={handleSubmit}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="auth__form-head">
            <span className="auth__form-eyebrow">{t('auth.eyebrow')}</span>
            <h2 className="auth__form-title">{t('auth.signIn')}</h2>
          </div>

          <label className="field">
            <span className="field__label">{t('auth.username')}</span>
            <input
              className="field__input"
              type="text"
              autoComplete="username"
              autoFocus
              required
              value={username}
              placeholder={t('auth.usernamePlaceholder')}
              onChange={(event) => setUsername(event.target.value)}
            />
          </label>

          <label className="field">
            <span className="field__label">{t('auth.password')}</span>
            <input
              className="field__input"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              placeholder={t('auth.passwordPlaceholder')}
              onChange={(event) => setPassword(event.target.value)}
            />
          </label>

          {error ? (
            <p className="auth__error" role="alert">
              {error}
            </p>
          ) : null}

          <button className="btn btn--primary auth__submit" type="submit" disabled={submitting}>
            {submitting ? t('auth.signingIn') : t('auth.signIn')}
          </button>
        </motion.form>
      </main>
    </div>
  );
}
