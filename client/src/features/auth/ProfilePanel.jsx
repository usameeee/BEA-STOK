import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Field, TextInput } from '../../components/ui/Field.jsx';
import { api } from '../../lib/api.js';
import { useAuth } from './AuthContext.jsx';

// Lets the signed-in user change their display name and password (§5.13).
export function ProfilePanel() {
  const { t } = useTranslation();
  const { user, applyUser } = useAuth();

  const [displayName, setDisplayName] = useState(user?.displayName ?? '');
  const [profileStatus, setProfileStatus] = useState(null);
  const [savingProfile, setSavingProfile] = useState(false);

  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [passwordStatus, setPasswordStatus] = useState(null);
  const [savingPassword, setSavingPassword] = useState(false);

  const saveProfile = async (event) => {
    event.preventDefault();
    setProfileStatus(null);
    setSavingProfile(true);
    try {
      const { user: updated } = await api.patch('/auth/profile', { displayName });
      applyUser(updated);
      setProfileStatus({ type: 'ok', message: t('catalog.profile.saved') });
    } catch (error) {
      setProfileStatus({ type: 'error', message: error.message });
    } finally {
      setSavingProfile(false);
    }
  };

  const savePassword = async (event) => {
    event.preventDefault();
    setPasswordStatus(null);

    if (passwords.newPassword !== passwords.confirm) {
      setPasswordStatus({ type: 'error', message: t('catalog.profile.passwordMismatch') });
      return;
    }

    setSavingPassword(true);
    try {
      await api.patch('/auth/password', {
        currentPassword: passwords.currentPassword,
        newPassword: passwords.newPassword,
      });
      setPasswords({ currentPassword: '', newPassword: '', confirm: '' });
      setPasswordStatus({ type: 'ok', message: t('catalog.profile.passwordSaved') });
    } catch (error) {
      setPasswordStatus({ type: 'error', message: error.message });
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <section className="card">
      <div className="card__head">
        <div>
          <span className="card__title">{t('catalog.profile.title')}</span>
          <p className="card__desc">{t('catalog.profile.description')}</p>
        </div>
      </div>

      <form className="profile" onSubmit={saveProfile}>
        <Field label={t('catalog.profile.username')}>
          <TextInput value={user?.username ?? ''} readOnly disabled />
        </Field>
        <Field label={t('catalog.profile.displayName')}>
          <TextInput
            value={displayName}
            maxLength={80}
            onChange={(event) => setDisplayName(event.target.value)}
          />
        </Field>
        <div className="profile__actions">
          <button type="submit" className="btn btn--primary" disabled={savingProfile}>
            {savingProfile ? t('catalog.actions.saving') : t('catalog.actions.save')}
          </button>
        </div>
        {profileStatus ? (
          <p className={`profile__status profile__status--${profileStatus.type}`}>{profileStatus.message}</p>
        ) : null}
      </form>

      <form className="profile profile--password" onSubmit={savePassword}>
        <h3 className="profile__title">{t('catalog.profile.passwordTitle')}</h3>
        <Field label={t('catalog.profile.currentPassword')}>
          <TextInput
            type="password"
            autoComplete="current-password"
            value={passwords.currentPassword}
            onChange={(event) => setPasswords((prev) => ({ ...prev, currentPassword: event.target.value }))}
          />
        </Field>
        <Field label={t('catalog.profile.newPassword')}>
          <TextInput
            type="password"
            autoComplete="new-password"
            value={passwords.newPassword}
            onChange={(event) => setPasswords((prev) => ({ ...prev, newPassword: event.target.value }))}
          />
        </Field>
        <Field label={t('catalog.profile.confirmPassword')}>
          <TextInput
            type="password"
            autoComplete="new-password"
            value={passwords.confirm}
            onChange={(event) => setPasswords((prev) => ({ ...prev, confirm: event.target.value }))}
          />
        </Field>
        <div className="profile__actions">
          <button type="submit" className="btn" disabled={savingPassword}>
            {savingPassword ? t('catalog.actions.saving') : t('catalog.profile.changePassword')}
          </button>
        </div>
        {passwordStatus ? (
          <p className={`profile__status profile__status--${passwordStatus.type}`}>{passwordStatus.message}</p>
        ) : null}
      </form>
    </section>
  );
}
