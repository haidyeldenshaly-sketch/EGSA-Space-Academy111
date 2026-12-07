import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { PageHeader } from '../components/ui.jsx';
import { useI18n } from '../../../shared/i18n/I18nContext.jsx';
import CohortCommunityWorkspace from '../../../shared/community/CohortCommunityWorkspace.jsx';

export default function CommunityPage() {
  const { user } = useAuth();
  const { t } = useI18n();
  const [searchParams] = useSearchParams();

  return (
    <div>
      <PageHeader
        title={t('community.instructorTitle')}
        subtitle={t('community.instructorSubtitle')}
      />
      <CohortCommunityWorkspace
        portal="instructor"
        currentUserEmail={user?.email || ''}
        initialTab={searchParams.get('tab') || 'chat'}
        initialCommunityId={searchParams.get('id') || ''}
      />
    </div>
  );
}
