import React from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { useI18n } from '../../../../shared/i18n/I18nContext.jsx';
import CohortCommunityWorkspace from '../../../../shared/community/CohortCommunityWorkspace.jsx';

const VALID_TABS = new Set(['chat', 'discussions', 'announcements', 'resources', 'saved']);

export default function CommunityPage({ initialTab = 'chat' }) {
  const { user } = useAuth();
  const { t } = useI18n();
  const { communityId, discussionId } = useParams();
  const [searchParams] = useSearchParams();
  const queryTab = searchParams.get('tab');
  const resolvedTab = queryTab && VALID_TABS.has(queryTab) ? queryTab : initialTab;

  return (
    <div className="container-fluid py-3 px-2 px-md-3">
      <div className="mb-3">
        <h3 className="fw-bold mb-1" style={{ color: '#0f2430' }}>
          <i className="fa-solid fa-users-rectangle me-2 text-primary" />
          {t('community.pageTitle')}
        </h3>
        <p className="text-muted small mb-0">
          {t('community.studentSubtitle')}
        </p>
      </div>

      <CohortCommunityWorkspace
        portal="student"
        currentUserEmail={user?.email || ''}
        initialTab={resolvedTab}
        initialCommunityId={communityId || ''}
        initialDiscussionId={discussionId || ''}
      />
    </div>
  );
}
