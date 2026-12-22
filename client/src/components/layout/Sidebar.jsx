import { NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

import { NAV_GROUPS } from '../../app/navigation.js';

export function Sidebar() {
  const { t } = useTranslation();

  return (
    <aside className="rail">
      <div className="rail__brand">
        <div className="rail__wordmark">
          BEA<span>-</span>STOK
        </div>
        <div className="rail__eyebrow">{t('app.railEyebrow')}</div>
      </div>

      <nav className="rail__nav">
        {NAV_GROUPS.map((group) => (
          <div className="nav-group" key={group.key}>
            <div className="nav-group__label">{t(group.labelKey)}</div>
            <div className="nav-group__items">
              {group.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) => `nav-item${isActive ? ' is-active' : ''}`}
                >
                  <span className="nav-item__icon">
                    <item.icon size={17} strokeWidth={1.6} />
                  </span>
                  <span className="nav-item__label">{t(item.labelKey)}</span>
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className="rail__foot">
        <span>MVP</span>
        <span>v0.1.0</span>
      </div>
    </aside>
  );
}
