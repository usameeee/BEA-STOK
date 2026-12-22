import { LogOut, Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { LanguageSwitcher } from '../LanguageSwitcher.jsx';
import { useAuth } from '../../features/auth/AuthContext.jsx';

export function Topbar() {
  const { t } = useTranslation();
  const { user, logout } = useAuth();

  return (
    <header className="topbar">
      <div className="search" role="search">
        <Search size={16} strokeWidth={1.6} aria-hidden="true" />
        <input type="search" placeholder={t('common.search')} aria-label={t('common.search')} disabled />
      </div>
      <div className="topbar__spacer" />
      <LanguageSwitcher />
      {user ? (
        <div className="topbar__user">
          <span className="topbar__user-name">{user.displayName || user.username}</span>
          <button type="button" className="icon-btn" onClick={logout} title={t('auth.signOut')}>
            <LogOut size={15} strokeWidth={1.7} aria-hidden="true" />
            <span>{t('auth.signOut')}</span>
          </button>
        </div>
      ) : null}
    </header>
  );
}
