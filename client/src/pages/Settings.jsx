import { useTranslation } from 'react-i18next';

import { PageHeader } from '../components/ui/PageHeader.jsx';
import { ProfilePanel } from '../features/auth/ProfilePanel.jsx';
import { BackupPanel } from '../features/catalog/BackupPanel.jsx';
import { UnitsPanel } from '../features/catalog/UnitsPanel.jsx';
import { WarehousesPanel } from '../features/catalog/WarehousesPanel.jsx';

export default function Settings() {
  const { t } = useTranslation();

  return (
    <>
      <PageHeader
        meta={t('pages.settings.meta')}
        title={t('pages.settings.title')}
        subtitle={t('pages.settings.subtitle')}
      />

      <ProfilePanel />
      <UnitsPanel />
      <WarehousesPanel />
      <BackupPanel />
    </>
  );
}
