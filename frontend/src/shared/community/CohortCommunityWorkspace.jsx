import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Alert, Badge, Button, Form, Modal, Spinner } from 'react-bootstrap';
import { createCommunityApi } from './communityApi';
import { initGlobalSocket } from '../socket/socketClient';
import { useI18n } from '../i18n/I18nContext.jsx';
import s from './CohortCommunityWorkspace.module.css';

function getInitials(name) {
  return String(name || 'U')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');
}

function fmtTime(dt) {
  if (!dt) return '';
  try {
    return new Intl.DateTimeFormat('en-GB', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(dt));
  } catch {
    return '';
  }
}

function SecureAttachment({ api, communityId, att }) {
  const [downloading, setDownloading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState('');

  useEffect(() => {
    let active = true;
    let objUrl = '';
    if (att?.isImage && att?.attachmentId && communityId) {
      api
        .fetchFileBlob(communityId, att.attachmentId)
        .then((blob) => {
          if (!active) return;
          objUrl = URL.createObjectURL(blob);
          setPreviewUrl(objUrl);
        })
        .catch(() => {});
    }
    return () => {
      active = false;
      if (objUrl) URL.revokeObjectURL(objUrl);
    };
  }, [api, communityId, att?.attachmentId, att?.isImage]);

  const handleDownload = async () => {
    if (!att?.attachmentId) return;
    setDownloading(true);
    try {
      const blob = await api.fetchFileBlob(communityId, att.attachmentId);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = att.originalName || att.filename || 'attachment';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (_) {
    } finally {
      setDownloading(false);
    }
  };

  if (att?.isImage && previewUrl) {
    return (
      <div className="mt-2">
        <img
          src={previewUrl}
          alt={att.originalName}
          style={{ maxWidth: 240, maxHeight: 170, borderRadius: 8, border: '1px solid #d0dde5', objectFit: 'cover', cursor: 'pointer' }}
          onClick={handleDownload}
          title="Click to download full image"
        />
      </div>
    );
  }

  return (
    <button type="button" className={s.attachmentChip} onClick={handleDownload} disabled={downloading}>
      <i className={`fa-solid ${att?.isImage ? 'fa-image' : 'fa-file-arrow-down'}`} aria-hidden="true" />
      <span>{downloading ? 'Loading…' : (att?.originalName || 'Download file')}</span>
    </button>
  );
}

function getSavedStorageKey(email) {
  return `egsa_community_saved:${String(email || 'guest').toLowerCase().trim() || 'guest'}`;
}

function readSavedItems(email) {
  try {
    const raw = window.localStorage.getItem(getSavedStorageKey(email));
    const parsed = JSON.parse(raw || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function CohortCommunityWorkspace({
  portal = 'student',
  currentUserEmail = '',
  initialTab = 'chat',
  initialCommunityId = '',
  initialDiscussionId = '',
}) {
  const { t, tx, fmtDateTime } = useI18n();
  const api = useMemo(() => createCommunityApi(portal), [portal]);
  const myEmail = String(currentUserEmail || '').toLowerCase().trim();

  const [communities, setCommunities] = useState([]);
  const [selectedId, setSelectedId] = useState(initialCommunityId || '');
  const [detail, setDetail] = useState(null);
  const [loadingList, setLoadingList] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState(initialTab || 'chat');
  const [showMembersModal, setShowMembersModal] = useState(false);

  // Real-time connection
  const [socketConnected, setSocketConnected] = useState(false);
  const [typingUser, setTypingUser] = useState(null);

  // Chat state
  const [messages, setMessages] = useState([]);
  const [msgLoading, setMsgLoading] = useState(false);
  const [msgHasMore, setMsgHasMore] = useState(false);
  const [msgInput, setMsgInput] = useState('');
  const [msgFiles, setMsgFiles] = useState([]);
  const [replyTo, setReplyTo] = useState(null);
  const [sendingMsg, setSendingMsg] = useState(false);
  const [msgError, setMsgError] = useState('');
  const streamRef = useRef(null);
  const fileInputRef = useRef(null);

  // Discussions state
  const [discussions, setDiscussions] = useState([]);
  const [discLoading, setDiscLoading] = useState(false);
  const [discTopic, setDiscTopic] = useState('ALL');
  const [discSearch, setDiscSearch] = useState('');
  const [showNewDisc, setShowNewDisc] = useState(false);
  const [newDisc, setNewDisc] = useState({ title: '', topic: 'QUESTION', body: '', files: [] });
  const [savingDisc, setSavingDisc] = useState(false);
  const [activeDiscussion, setActiveDiscussion] = useState(null);
  const [discComments, setDiscComments] = useState([]);
  const [commentBody, setCommentBody] = useState('');
  const [replyParentComment, setReplyParentComment] = useState(null);

  // Announcements state
  const [announcements, setAnnouncements] = useState([]);
  const [annLoading, setAnnLoading] = useState(false);
  const [showNewAnn, setShowNewAnn] = useState(false);
  const [newAnn, setNewAnn] = useState({ title: '', category: 'INSTRUCTION', priority: 'IMPORTANT', body: '', isPinned: true });
  const [savingAnn, setSavingAnn] = useState(false);

  // Resources state
  const [resources, setResources] = useState([]);
  const [resLoading, setResLoading] = useState(false);
  const [showNewRes, setShowNewRes] = useState(false);
  const [newRes, setNewRes] = useState({ title: '', description: '', resourceType: 'FILE', externalUrl: '', file: null });
  const [savingRes, setSavingRes] = useState(false);

  // Report modal state
  const [reportTarget, setReportTarget] = useState(null);
  const [reportReason, setReportReason] = useState('');
  const [reportDetails, setReportDetails] = useState('');
  const [reportStatusMsg, setReportStatusMsg] = useState('');

  // Saved posts state (persisted per user in browser storage)
  const [savedItems, setSavedItems] = useState(() => readSavedItems(myEmail));
  const [savedFilter, setSavedFilter] = useState('ALL');

  useEffect(() => {
    setSavedItems(readSavedItems(myEmail));
  }, [myEmail]);

  const persistSavedItems = useCallback(
    (next) => {
      setSavedItems(next);
      try {
        window.localStorage.setItem(getSavedStorageKey(myEmail), JSON.stringify(next));
      } catch (_) {}
    },
    [myEmail]
  );

  const isItemSaved = useCallback(
    (targetType, targetId) =>
      savedItems.some(
        (item) =>
          String(item.communityId) === String(selectedId) &&
          item.targetType === targetType &&
          String(item.targetId) === String(targetId)
      ),
    [savedItems, selectedId]
  );

  const toggleSaveItem = useCallback(
    (payload) => {
      if (!selectedId || !payload?.targetId) return;
      const exists = savedItems.some(
        (item) =>
          String(item.communityId) === String(selectedId) &&
          item.targetType === payload.targetType &&
          String(item.targetId) === String(payload.targetId)
      );
      if (exists) {
        persistSavedItems(
          savedItems.filter(
            (item) =>
              !(
                String(item.communityId) === String(selectedId) &&
                item.targetType === payload.targetType &&
                String(item.targetId) === String(payload.targetId)
              )
          )
        );
      } else {
        const entry = {
          communityId: String(selectedId),
          cohortName: detail?.community?.cohortName || '',
          courseTitle: detail?.community?.courseTitle || '',
          targetType: payload.targetType,
          targetId: String(payload.targetId),
          tab: payload.tab || 'discussions',
          title: payload.title || 'Community Post',
          preview: String(payload.preview || '').slice(0, 260),
          authorName: payload.authorName || 'Member',
          authorRole: payload.authorRole || 'student',
          createdAt: payload.createdAt || new Date().toISOString(),
          savedAt: new Date().toISOString(),
        };
        persistSavedItems([entry, ...savedItems]);
      }
    },
    [savedItems, selectedId, detail, persistSavedItems]
  );

  useEffect(() => {
    if (initialTab) setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (initialCommunityId) setSelectedId(initialCommunityId);
  }, [initialCommunityId]);

  const loadCommunities = useCallback(async () => {
    setLoadingList(true);
    setError('');
    try {
      const res = await api.listMyCommunities();
      const list = res.data || [];
      setCommunities(list);
      if (list.length > 0) {
        setSelectedId((prev) => {
          if (prev && list.some((c) => String(c._id) === String(prev))) return prev;
          return String(list[0]._id);
        });
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Unable to load cohort communities.');
    } finally {
      setLoadingList(false);
    }
  }, [api]);

  useEffect(() => {
    loadCommunities();
  }, [loadCommunities]);

  const loadDetailAndTab = useCallback(
    async (commId) => {
      if (!commId) return;
      try {
        const dRes = await api.getCommunityDetail(commId);
        setDetail(dRes.data);
      } catch (err) {
        setError(err.response?.data?.message || 'Access denied or failed to load community.');
      }
    },
    [api]
  );

  const loadMessages = useCallback(
    async (commId, before = null) => {
      if (!commId) return;
      setMsgLoading(true);
      setMsgError('');
      try {
        const res = await api.listMessages(commId, { limit: 35, ...(before ? { before } : {}) });
        const incoming = res.data || [];
        setMsgHasMore(Boolean(res.pagination?.hasMore));
        if (before) {
          setMessages((prev) => [...incoming, ...prev]);
        } else {
          setMessages(incoming);
          setTimeout(() => {
            if (streamRef.current) {
              streamRef.current.scrollTop = streamRef.current.scrollHeight;
            }
          }, 50);
          api.markRead(commId).catch(() => {});
          setCommunities((prev) =>
            prev.map((c) => (String(c._id) === String(commId) ? { ...c, unreadCount: 0 } : c))
          );
        }
      } catch (err) {
        setMsgError(err.response?.data?.message || 'Failed to load messages.');
      } finally {
        setMsgLoading(false);
      }
    },
    [api]
  );

  const loadDiscussions = useCallback(
    async (commId) => {
      if (!commId) return;
      setDiscLoading(true);
      try {
        const res = await api.listDiscussions(commId, { topic: discTopic, search: discSearch });
        setDiscussions(res.data || []);
      } catch (_) {
      } finally {
        setDiscLoading(false);
      }
    },
    [api, discTopic, discSearch]
  );

  const loadAnnouncements = useCallback(
    async (commId) => {
      if (!commId) return;
      setAnnLoading(true);
      try {
        const res = await api.listAnnouncements(commId);
        setAnnouncements(res.data || []);
      } catch (_) {
      } finally {
        setAnnLoading(false);
      }
    },
    [api]
  );

  const loadResources = useCallback(
    async (commId) => {
      if (!commId) return;
      setResLoading(true);
      try {
        const res = await api.listResources(commId);
        setResources(res.data || []);
      } catch (_) {
      } finally {
        setResLoading(false);
      }
    },
    [api]
  );

  useEffect(() => {
    if (!selectedId) return;
    loadDetailAndTab(selectedId);
    loadMessages(selectedId);
    loadDiscussions(selectedId);
    loadAnnouncements(selectedId);
    loadResources(selectedId);
  }, [selectedId, loadDetailAndTab, loadMessages, loadDiscussions, loadAnnouncements, loadResources]);

  useEffect(() => {
    if (selectedId && activeTab === 'discussions') {
      loadDiscussions(selectedId);
    }
  }, [selectedId, activeTab, discTopic, discSearch, loadDiscussions]);

  // Real-time Socket.IO room subscription
  useEffect(() => {
    if (!selectedId) return;
    const token = api.getToken();
    const sock = initGlobalSocket(token);
    if (!sock) return;

    const joinRoom = () => {
      setSocketConnected(true);
      sock.emit('community:join', { communityId: selectedId }, () => {});
    };

    if (sock.connected) joinRoom();
    sock.on('connect', joinRoom);

    const onNewMessage = (payload) => {
      if (String(payload?.communityId) !== String(selectedId) || !payload?.message) return;
      setMessages((prev) => {
        if (prev.some((m) => String(m._id) === String(payload.message._id))) return prev;
        return [...prev, payload.message];
      });
      setTimeout(() => {
        if (streamRef.current) {
          streamRef.current.scrollTop = streamRef.current.scrollHeight;
        }
      }, 40);
      if (activeTab === 'chat') {
        api.markRead(selectedId).catch(() => {});
      }
    };

    const onNewAnnouncement = (payload) => {
      if (String(payload?.communityId) !== String(selectedId) || !payload?.announcement) return;
      setAnnouncements((prev) => {
        if (prev.some((a) => String(a._id) === String(payload.announcement._id))) return prev;
        return [payload.announcement, ...prev];
      });
    };

    const onNewDiscussion = (payload) => {
      if (String(payload?.communityId) !== String(selectedId) || !payload?.discussion) return;
      setDiscussions((prev) => {
        if (prev.some((d) => String(d._id) === String(payload.discussion._id))) return prev;
        return [payload.discussion, ...prev];
      });
    };

    const onNewComment = (payload) => {
      if (String(payload?.communityId) !== String(selectedId) || !payload?.comment) return;
      if (activeDiscussion && String(activeDiscussion._id) === String(payload.discussionId)) {
        setDiscComments((prev) => {
          if (prev.some((c) => String(c._id) === String(payload.comment._id))) return prev;
          return [...prev, payload.comment];
        });
      }
    };

    const onNewResource = (payload) => {
      if (String(payload?.communityId) !== String(selectedId) || !payload?.resource) return;
      setResources((prev) => {
        const filtered = prev.filter((r) => String(r._id) !== String(payload.resource._id));
        return [payload.resource, ...filtered];
      });
    };

    const onModeration = (payload) => {
      if (String(payload?.communityId) !== String(selectedId)) return;
      if (payload.targetType === 'MESSAGE') {
        setMessages((prev) => prev.filter((m) => String(m._id) !== String(payload.targetId)));
      } else if (payload.targetType === 'DISCUSSION') {
        setDiscussions((prev) => prev.filter((d) => String(d._id) !== String(payload.targetId)));
      } else if (payload.targetType === 'ANNOUNCEMENT') {
        setAnnouncements((prev) => prev.filter((a) => String(a._id) !== String(payload.targetId)));
      } else if (payload.targetType === 'RESOURCE') {
        setResources((prev) => prev.filter((r) => String(r._id) !== String(payload.targetId)));
      }
    };

    const onTyping = (payload) => {
      if (String(payload?.communityId) !== String(selectedId)) return;
      setTypingUser(payload.isTyping ? payload.userName : null);
    };

    sock.on('community:message:new', onNewMessage);
    sock.on('community:announcement:new', onNewAnnouncement);
    sock.on('community:discussion:new', onNewDiscussion);
    sock.on('community:discussion:comment', onNewComment);
    sock.on('community:resource:new', onNewResource);
    sock.on('community:moderation', onModeration);
    sock.on('community:typing', onTyping);

    return () => {
      sock.emit('community:leave', { communityId: selectedId });
      sock.off('connect', joinRoom);
      sock.off('community:message:new', onNewMessage);
      sock.off('community:announcement:new', onNewAnnouncement);
      sock.off('community:discussion:new', onNewDiscussion);
      sock.off('community:discussion:comment', onNewComment);
      sock.off('community:resource:new', onNewResource);
      sock.off('community:moderation', onModeration);
      sock.off('community:typing', onTyping);
    };
  }, [selectedId, api, activeTab, activeDiscussion]);

  const effectiveRole = detail?.effectiveRole || portal;
  const canManage = effectiveRole === 'instructor' || effectiveRole === 'admin';
  const activeCommunity = detail?.community || communities.find((c) => String(c._id) === String(selectedId));

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!selectedId || sendingMsg) return;
    if (!msgInput.trim() && msgFiles.length === 0) return;

    setSendingMsg(true);
    setMsgError('');
    try {
      const res = await api.sendMessage(selectedId, {
        body: msgInput,
        replyToMessageId: replyTo?._id || null,
        files: msgFiles,
      });
      const created = res.data;
      if (created) {
        setMessages((prev) => {
          if (prev.some((m) => String(m._id) === String(created._id))) return prev;
          return [...prev, created];
        });
      }
      setMsgInput('');
      setMsgFiles([]);
      setReplyTo(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      setTimeout(() => {
        if (streamRef.current) streamRef.current.scrollTop = streamRef.current.scrollHeight;
      }, 40);
    } catch (err) {
      setMsgError(err.response?.data?.message || 'Failed to send message.');
    } finally {
      setSendingMsg(false);
    }
  };

  const handleCreateDiscussion = async (e) => {
    e.preventDefault();
    if (!selectedId) return;
    setSavingDisc(true);
    try {
      await api.createDiscussion(selectedId, newDisc);
      setNewDisc({ title: '', topic: 'QUESTION', body: '', files: [] });
      setShowNewDisc(false);
      await loadDiscussions(selectedId);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to publish discussion');
    } finally {
      setSavingDisc(false);
    }
  };

  const openDiscussionThread = useCallback(
    async (discId) => {
      if (!selectedId || !discId) return;
      try {
        const res = await api.getDiscussionDetail(selectedId, discId);
        setActiveDiscussion(res.data?.discussion);
        setDiscComments(res.data?.comments || []);
      } catch (_) {}
    },
    [api, selectedId]
  );

  useEffect(() => {
    if (selectedId && initialDiscussionId) {
      setActiveTab('discussions');
      openDiscussionThread(initialDiscussionId);
    }
  }, [selectedId, initialDiscussionId, openDiscussionThread]);

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!commentBody.trim() || !activeDiscussion) return;
    try {
      const res = await api.addDiscussionComment(selectedId, activeDiscussion._id, {
        body: commentBody,
        parentCommentId: replyParentComment?._id || null,
      });
      setDiscComments((prev) => {
        if (prev.some((c) => String(c._id) === String(res.data?._id))) return prev;
        return [...prev, res.data];
      });
      setCommentBody('');
      setReplyParentComment(null);
      loadDiscussions(selectedId);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to post reply');
    }
  };

  const handleDiscussionAction = async (discId, payload) => {
    try {
      const res = await api.moderateDiscussion(selectedId, discId, payload);
      setDiscussions((prev) => prev.map((d) => (String(d._id) === String(discId) ? res.data : d)));
      if (activeDiscussion && String(activeDiscussion._id) === String(discId)) {
        await openDiscussionThread(discId);
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Action failed');
    }
  };

  const handleCreateAnnouncement = async (e) => {
    e.preventDefault();
    setSavingAnn(true);
    try {
      await api.createAnnouncement(selectedId, newAnn);
      setNewAnn({ title: '', category: 'INSTRUCTION', priority: 'IMPORTANT', body: '', isPinned: true });
      setShowNewAnn(false);
      await loadAnnouncements(selectedId);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to publish announcement');
    } finally {
      setSavingAnn(false);
    }
  };

  const handleCreateResource = async (e) => {
    e.preventDefault();
    setSavingRes(true);
    try {
      await api.createResource(selectedId, newRes);
      setNewRes({ title: '', description: '', resourceType: 'FILE', externalUrl: '', file: null });
      setShowNewRes(false);
      await loadResources(selectedId);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to upload resource');
    } finally {
      setSavingRes(false);
    }
  };

  const handleReviewResource = async (resId, status) => {
    try {
      await api.reviewResource(selectedId, resId, { status });
      await loadResources(selectedId);
    } catch (err) {
      alert(err.response?.data?.message || 'Review failed');
    }
  };

  const handleSubmitReport = async (e) => {
    e.preventDefault();
    if (!reportTarget || !reportReason.trim()) return;
    try {
      await api.reportContent(selectedId, {
        targetType: reportTarget.targetType,
        targetId: reportTarget.targetId,
        reason: reportReason,
        details: reportDetails,
      });
      setReportTarget(null);
      setReportReason('');
      setReportDetails('');
      setReportStatusMsg('Report submitted for administrator review.');
      setTimeout(() => setReportStatusMsg(''), 4000);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to submit report');
    }
  };

  if (loadingList) {
    return (
      <div className="p-5 text-center">
        <Spinner animation="border" variant="primary" />
        <p className="text-muted small mt-2">{t('community.loading')}</p>
      </div>
    );
  }

  if (error) {
    return (
      <Alert variant="danger" className="m-3">
        <i className="fa-solid fa-triangle-exclamation me-2" />
        {error}
      </Alert>
    );
  }

  if (communities.length === 0) {
    return (
      <div className="p-4">
        <div className={`${s.panelCard} p-5 text-center`}>
          <i className="fa-solid fa-users-rectangle fa-3x text-secondary mb-3" />
          <h4 className="fw-bold">{t('community.emptyTitle')}</h4>
          <p className="text-muted mb-0" style={{ maxWidth: 520, margin: '0 auto' }}>
            {portal === 'student'
              ? t('community.emptyStudent')
              : t('community.emptyStaff')}
          </p>
        </div>
      </div>
    );
  }

  const instructorResources = resources.filter((r) => r.contributorRole !== 'student');
  const studentResources = resources.filter((r) => r.contributorRole === 'student');
  const cohortSavedItems = savedItems.filter((item) => String(item.communityId) === String(selectedId));
  const filteredSavedItems =
    savedFilter === 'ALL'
      ? cohortSavedItems
      : cohortSavedItems.filter((item) => item.targetType === savedFilter);

  return (
    <div className={s.shell}>
      {reportStatusMsg && (
        <Alert variant="success" className="py-2 px-3 mb-0 small">
          <i className="fa-solid fa-shield-check me-2" />
          {reportStatusMsg}
        </Alert>
      )}

      <div className={s.layoutGrid}>
        {/* Cohort Switcher Rail */}
        <aside className={s.cohortRail} aria-label="Authorized Cohort Communities">
          <div className={s.railHeader}>
            <span>
              <i className="fa-solid fa-satellite-dish me-2" />
              {t('community.myCohorts')} ({communities.length})
            </span>
            <span className="small opacity-75">
              <i className={`fa-solid fa-circle me-1 ${socketConnected ? 'text-success' : 'text-warning'}`} style={{ fontSize: '0.55rem' }} />
              {socketConnected ? t('community.live') : t('community.sync')}
            </span>
          </div>
          <div className={s.railList}>
            {communities.map((c) => {
              const active = String(c._id) === String(selectedId);
              return (
                <button
                  key={c._id}
                  type="button"
                  className={`${s.cohortItem} ${active ? s.cohortItemActive : ''}`}
                  onClick={() => {
                    setSelectedId(String(c._id));
                    setActiveDiscussion(null);
                  }}
                >
                  <div className={s.cohortItemCourse}>{c.courseTitle}</div>
                  <div className={s.cohortItemName}>
                    <span className="text-truncate">{c.cohortName}</span>
                    {c.unreadCount > 0 && <span className={s.unreadBadge}>{c.unreadCount}</span>}
                  </div>
                  <div className={s.cohortItemMeta}>
                    <span>
                      <i className="fa-solid fa-users me-1" />
                      {c.stats?.studentCount || 0} {t('community.studentsCount')}
                    </span>
                    <span>{c.division === 'PRE_UNIVERSITY' ? tx('Pre-Uni', 'ما قبل الجامعة') : tx('University', 'الجامعي')}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Active Cohort Workspace */}
        <div className={s.mainWorkspace}>
          {activeCommunity && (
            <header className={s.headerCard}>
              <div className={s.headerTop}>
                <div>
                  <div className={s.eyebrow}>
                    {tx('EGSA COHORT COMMUNITY', 'مجتمع دفعة أكاديمية الفضاء')} • {activeCommunity.courseTitle}
                  </div>
                  <h2 className={s.cohortHeading}>{activeCommunity.cohortName}</h2>
                  <p className={s.headerDesc}>{activeCommunity.description}</p>
                </div>
                <div className="d-flex align-items-center gap-2">
                  <span className={`${s.statusPill} ${activeCommunity.status !== 'ACTIVE' ? s.statusLocked : ''}`}>
                    <i className="fa-solid fa-shield-halved" />
                    {activeCommunity.status === 'ACTIVE' ? t('status.active') : t('status.locked')}
                  </span>
                  <Button
                    size="sm"
                    variant="outline-light"
                    onClick={() => setShowMembersModal(true)}
                  >
                    <i className="fa-solid fa-user-group me-1" />
                    {t('community.members')} ({activeCommunity.stats?.memberCount || detail?.members?.length || 0})
                  </Button>
                </div>
              </div>

              <div className={s.headerMetaRow}>
                <span className={s.metaStat}>
                  <i className="fa-solid fa-chalkboard-user text-info" />
                  <strong>{t('community.assignedInstructor')}:</strong>{' '}
                  {activeCommunity.assignedInstructors?.length
                    ? activeCommunity.assignedInstructors.map((i) => i.fullName).join(', ')
                    : t('community.assignedFaculty')}
                </span>
                <span className={s.metaStat}>
                  <i className="fa-solid fa-user-graduate text-info" />
                  <strong>{t('community.enrolledStudents')}:</strong> {activeCommunity.stats?.studentCount || 0}
                </span>
                <span className={s.metaStat}>
                  <i className="fa-solid fa-comments text-info" />
                  <strong>{t('community.messages')}:</strong> {activeCommunity.stats?.messageCount || messages.length}
                </span>
                <span className={s.metaStat}>
                  <i className="fa-solid fa-bullhorn text-info" />
                  <strong>{t('community.announcements')}:</strong> {announcements.length}
                </span>
              </div>
            </header>
          )}

          {/* Workspace Navigation Tabs */}
          <div className={s.tabsBar} role="tablist" aria-label={tx('Community sections', 'أقسام المجتمع')}>
            {[
              { id: 'chat', icon: 'fa-comments', label: t('community.tabs.chat') },
              { id: 'discussions', icon: 'fa-message', label: `${t('community.tabs.discussions')} (${discussions.length})` },
              { id: 'announcements', icon: 'fa-bullhorn', label: `${t('community.tabs.announcements')} (${announcements.length})` },
              { id: 'resources', icon: 'fa-folder-open', label: `${t('community.tabs.resources')} (${resources.length})` },
              { id: 'saved', icon: 'fa-bookmark', label: `${t('community.tabs.saved')} (${cohortSavedItems.length})` },
            ].map((tb) => (
              <button
                key={tb.id}
                id={`community-tab-${tb.id}`}
                type="button"
                role="tab"
                aria-selected={activeTab === tb.id}
                className={`${s.tabBtn} ${activeTab === tb.id ? s.tabBtnActive : ''}`}
                onClick={() => setActiveTab(tb.id)}
              >
                <i className={`fa-solid ${tb.icon}`} />
                <span>{tb.label}</span>
              </button>
            ))}
          </div>

          {/* TAB 1: GROUP CHAT */}
          {activeTab === 'chat' && (
            <section className={s.panelCard}>
              <div className={s.chatContainer}>
                <div className={s.chatToolbar}>
                  <span>
                    <i className="fa-solid fa-lock me-1 text-teal" />
                    {t('community.chatNotice')}
                  </span>
                  {msgHasMore && (
                    <Button
                      size="sm"
                      variant="outline-secondary"
                      onClick={() => loadMessages(selectedId, messages[0]?.createdAt)}
                      disabled={msgLoading}
                    >
                      {msgLoading ? t('common.loading') : t('community.loadOlder')}
                    </Button>
                  )}
                </div>

                <div className={s.messagesStream} ref={streamRef}>
                  {msgLoading && messages.length === 0 ? (
                    <div className="text-center py-5 text-muted">
                      <Spinner size="sm" className="me-2" />
                      {t('common.loading')}
                    </div>
                  ) : messages.length === 0 ? (
                    <div className="text-center py-5 text-muted">
                      <i className="fa-regular fa-comments fa-2x mb-2 d-block" />
                      {t('community.noMessages')}
                    </div>
                  ) : (
                    messages.map((m) => {
                      const isMine = m.senderEmail === myEmail;
                      const isInst = m.senderRole === 'instructor';
                      const isAdm = m.senderRole === 'admin';
                      return (
                        <div key={m._id} className={`${s.msgRow} ${isMine ? s.msgRowMine : ''}`}>
                          <div
                            className={`${s.avatarCircle} ${isInst ? s.avatarInstructor : ''}`}
                            title={m.senderName}
                          >
                            {m.senderAvatar ? (
                              <img src={m.senderAvatar} alt={m.senderName} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                            ) : (
                              getInitials(m.senderName)
                            )}
                          </div>
                          <div
                            className={`${s.msgBubble} ${isMine ? s.msgBubbleMine : ''} ${
                              !isMine && isInst ? s.msgBubbleInstructor : ''
                            }`}
                          >
                            <div className={s.msgHeader}>
                              <span className={s.senderName}>{m.senderName}</span>
                              <span
                                className={`${s.roleTag} ${
                                  isInst ? s.roleInstructor : isAdm ? s.roleAdmin : s.roleStudent
                                }`}
                              >
                                {m.senderRole}
                              </span>
                              <span className={s.msgTime}>{fmtDateTime(m.createdAt)}</span>
                            </div>

                            {m.replyTo?.messageId && (
                              <div className={s.replyPreview}>
                                <strong>{m.replyTo.senderName}:</strong> {m.replyTo.snippet}
                              </div>
                            )}

                            {m.isModerated ? (
                              <div className="fst-italic opacity-75 small">
                                {t('community.moderatedMsg')}
                              </div>
                            ) : (
                              <>
                                {m.body && <div className={s.msgText}>{m.body}</div>}
                                {Array.isArray(m.attachments) &&
                                  m.attachments.map((att) => (
                                    <SecureAttachment
                                      key={att.attachmentId}
                                      api={api}
                                      communityId={selectedId}
                                      att={att}
                                    />
                                  ))}
                              </>
                            )}

                            <div className={s.msgActions}>
                              <button
                                type="button"
                                className={s.msgActionBtn}
                                onClick={() => setReplyTo(m)}
                              >
                                <i className="fa-solid fa-reply me-1" />
                                {t('community.reply')}
                              </button>
                              {!m.isModerated && (
                                <button
                                  type="button"
                                  className={s.msgActionBtn}
                                  aria-pressed={isItemSaved('MESSAGE', m._id)}
                                  onClick={() =>
                                    toggleSaveItem({
                                      targetType: 'MESSAGE',
                                      targetId: m._id,
                                      tab: 'chat',
                                      title: tx(`Message from ${m.senderName}`, `رسالة من ${m.senderName}`),
                                      preview: m.body || (m.attachments?.length ? tx('Message attachment', 'مرفق رسالة') : ''),
                                      authorName: m.senderName,
                                      authorRole: m.senderRole,
                                      createdAt: m.createdAt,
                                    })
                                  }
                                >
                                  <i className={`${isItemSaved('MESSAGE', m._id) ? 'fa-solid' : 'fa-regular'} fa-bookmark me-1`} />
                                  {isItemSaved('MESSAGE', m._id) ? t('community.saved') : t('community.save')}
                                </button>
                              )}
                              {!isMine && !m.isModerated && (
                                <button
                                  type="button"
                                  className={s.msgActionBtn}
                                  onClick={() =>
                                    setReportTarget({ targetType: 'MESSAGE', targetId: m._id })
                                  }
                                >
                                  <i className="fa-solid fa-flag me-1" />
                                  {t('community.report')}
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                  {typingUser && (
                    <div className="small text-muted fst-italic">
                      {typingUser} {t('community.isTyping')}
                    </div>
                  )}
                </div>

                {msgError && (
                  <Alert variant="danger" className="m-2 py-1 px-3 small mb-0">
                    {msgError}
                  </Alert>
                )}

                <form className={s.composerWrap} onSubmit={handleSendMessage}>
                  {replyTo && (
                    <div className={s.replyBanner}>
                      <span className="text-truncate">
                        {t('community.replyingTo')} <strong>{replyTo.senderName}</strong>:{' '}
                        {(replyTo.body || tx('Attachment', 'مرفق')).slice(0, 70)}
                      </span>
                      <button
                        type="button"
                        className="btn-close btn-sm"
                        aria-label={t('common.cancel')}
                        onClick={() => setReplyTo(null)}
                      />
                    </div>
                  )}

                  {msgFiles.length > 0 && (
                    <div className="d-flex flex-wrap gap-2 mb-2">
                      {msgFiles.map((f, idx) => (
                        <Badge key={idx} bg="secondary" className="d-flex align-items-center gap-2 py-1 px-2">
                          <span>{f.name}</span>
                          <span
                            style={{ cursor: 'pointer' }}
                            onClick={() => setMsgFiles((prev) => prev.filter((_, i) => i !== idx))}
                          >
                            ×
                          </span>
                        </Badge>
                      ))}
                    </div>
                  )}

                  <div className="d-flex gap-2 align-items-center">
                    <input
                      ref={fileInputRef}
                      type="file"
                      multiple
                      accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.png,.jpg,.jpeg,.webp"
                      style={{ display: 'none' }}
                      onChange={(e) => setMsgFiles(Array.from(e.target.files || []))}
                    />
                    <Button
                      type="button"
                      variant="outline-secondary"
                      title="Attach image or document"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={activeCommunity?.status !== 'ACTIVE' && !canManage}
                    >
                      <i className="fa-solid fa-paperclip" />
                    </Button>
                    <Form.Control
                      type="text"
                      placeholder={
                        activeCommunity?.status !== 'ACTIVE' && !canManage
                          ? t('community.lockedPlaceholder')
                          : t('community.messagePlaceholder')
                      }
                      value={msgInput}
                      onChange={(e) => setMsgInput(e.target.value)}
                      disabled={sendingMsg || (activeCommunity?.status !== 'ACTIVE' && !canManage)}
                    />
                    <Button
                      type="submit"
                      variant="primary"
                      disabled={sendingMsg || (!msgInput.trim() && msgFiles.length === 0)}
                    >
                      {sendingMsg ? <Spinner size="sm" /> : <i className="fa-solid fa-paper-plane" />}
                    </Button>
                  </div>
                </form>
              </div>
            </section>
          )}

          {/* TAB 2: GROUP DISCUSSIONS */}
          {activeTab === 'discussions' && (
            <section className={`${s.panelCard} ${s.sectionBody}`}>
              {activeDiscussion ? (
                <div>
                  <Button
                    size="sm"
                    variant="outline-secondary"
                    className="mb-3"
                    onClick={() => setActiveDiscussion(null)}
                  >
                    <i className="fa-solid fa-arrow-left me-1" /> {t('community.backDiscussions')}
                  </Button>

                  <div className={`${s.itemCard} ${activeDiscussion.isPinned ? s.itemCardPinned : ''}`}>
                    <div className="d-flex justify-content-between align-items-start flex-wrap gap-2 mb-2">
                      <div>
                        <Badge bg="info" className="me-2">{activeDiscussion.topic}</Badge>
                        {activeDiscussion.isPinned && <Badge bg="dark" className="me-2">Pinned</Badge>}
                        {activeDiscussion.isLocked && <Badge bg="warning" text="dark">Locked</Badge>}
                        <h5 className="fw-bold mt-2 mb-1">{activeDiscussion.title}</h5>
                        <div className="small text-muted">
                          By <strong>{activeDiscussion.authorName}</strong> ({activeDiscussion.authorRole}) •{' '}
                          {fmtTime(activeDiscussion.createdAt)}
                        </div>
                      </div>
                      <div className="d-flex gap-2 align-items-center">
                        <Button
                          size="sm"
                          variant={isItemSaved('DISCUSSION', activeDiscussion._id) ? 'dark' : 'outline-secondary'}
                          aria-pressed={isItemSaved('DISCUSSION', activeDiscussion._id)}
                          onClick={() =>
                            toggleSaveItem({
                              targetType: 'DISCUSSION',
                              targetId: activeDiscussion._id,
                              tab: 'discussions',
                              title: activeDiscussion.title,
                              preview: activeDiscussion.body,
                              authorName: activeDiscussion.authorName,
                              authorRole: activeDiscussion.authorRole,
                              createdAt: activeDiscussion.createdAt,
                            })
                          }
                        >
                          <i className={`${isItemSaved('DISCUSSION', activeDiscussion._id) ? 'fa-solid' : 'fa-regular'} fa-bookmark me-1`} />
                          {isItemSaved('DISCUSSION', activeDiscussion._id) ? 'Saved' : 'Save'}
                        </Button>
                        {canManage && (
                          <>
                            <Button
                              size="sm"
                              variant="outline-primary"
                              onClick={() =>
                                handleDiscussionAction(activeDiscussion._id, { isPinned: !activeDiscussion.isPinned })
                              }
                            >
                              {activeDiscussion.isPinned ? 'Unpin' : 'Pin'}
                            </Button>
                            <Button
                              size="sm"
                              variant="outline-warning"
                              onClick={() =>
                                handleDiscussionAction(activeDiscussion._id, { isLocked: !activeDiscussion.isLocked })
                              }
                            >
                              {activeDiscussion.isLocked ? 'Unlock' : 'Lock'}
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                    <p className="mb-2" style={{ whiteSpace: 'pre-wrap' }}>{activeDiscussion.body}</p>
                    {activeDiscussion.attachments?.map((att) => (
                      <SecureAttachment key={att.attachmentId} api={api} communityId={selectedId} att={att} />
                    ))}
                  </div>

                  <h6 className="fw-bold mt-3 mb-2">Replies & Answers ({discComments.length})</h6>
                  {discComments.map((c) => (
                    <div
                      key={c._id}
                      className={s.itemCard}
                      style={{
                        marginLeft: c.parentCommentId ? 24 : 0,
                        borderColor: c.isAccepted ? '#198754' : undefined,
                        background: c.isAccepted ? '#f2fbf5' : undefined,
                      }}
                    >
                      <div className="d-flex justify-content-between align-items-center mb-1">
                        <div className="small">
                          <strong>{c.authorName}</strong>{' '}
                          <Badge bg={c.authorRole === 'instructor' ? 'primary' : 'secondary'}>
                            {c.authorRole}
                          </Badge>{' '}
                          {c.isAccepted && <Badge bg="success">Accepted Answer</Badge>}
                          <span className="text-muted ms-2">{fmtTime(c.createdAt)}</span>
                        </div>
                        <div className="d-flex gap-2">
                          {canManage && (
                            <Button
                              size="sm"
                              variant={c.isAccepted ? 'success' : 'outline-success'}
                              onClick={() =>
                                handleDiscussionAction(activeDiscussion._id, {
                                  acceptedCommentId: c.isAccepted ? null : c._id,
                                })
                              }
                            >
                              {c.isAccepted ? 'Accepted' : 'Accept Answer'}
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="link"
                            className="p-0 text-decoration-none"
                            onClick={() => setReplyParentComment(c)}
                          >
                            Reply
                          </Button>
                        </div>
                      </div>
                      <div style={{ whiteSpace: 'pre-wrap' }}>{c.body}</div>
                    </div>
                  ))}

                  {(!activeDiscussion.isLocked || canManage) && (
                    <Form onSubmit={handleAddComment} className="mt-3">
                      {replyParentComment && (
                        <div className={s.replyBanner}>
                          <span>Replying to {replyParentComment.authorName}</span>
                          <button type="button" className="btn-close btn-sm" onClick={() => setReplyParentComment(null)} />
                        </div>
                      )}
                      <Form.Control
                        as="textarea"
                        rows={2}
                        placeholder="Write a helpful response or explanation…"
                        value={commentBody}
                        onChange={(e) => setCommentBody(e.target.value)}
                        required
                      />
                      <Button type="submit" size="sm" variant="primary" className="mt-2">
                        Post Reply
                      </Button>
                    </Form>
                  )}
                </div>
              ) : (
                <div>
                  <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                    <div className="d-flex flex-wrap gap-2">
                      <Form.Select
                        size="sm"
                        style={{ width: 170 }}
                        value={discTopic}
                        onChange={(e) => setDiscTopic(e.target.value)}
                      >
                        <option value="ALL">{t('community.allTopics')}</option>
                        <option value="QUESTION">{tx('Questions', 'أسئلة')}</option>
                        <option value="ASSIGNMENT">{tx('Assignments', 'التكليفات')}</option>
                        <option value="PROJECT">{tx('Project Progress', 'تقدّم المشروع')}</option>
                        <option value="IDEA">{tx('Ideas', 'أفكار')}</option>
                        <option value="EXPLANATION">{tx('Instructor Explanations', 'شروحات المدرب')}</option>
                      </Form.Select>
                      <Form.Control
                        size="sm"
                        style={{ width: 220 }}
                        placeholder={t('community.searchDiscussions')}
                        value={discSearch}
                        onChange={(e) => setDiscSearch(e.target.value)}
                      />
                    </div>
                    <Button size="sm" variant="primary" onClick={() => setShowNewDisc(!showNewDisc)}>
                      <i className="fa-solid fa-plus me-1" /> {t('community.newDiscussion')}
                    </Button>
                  </div>

                  {showNewDisc && (
                    <Form onSubmit={handleCreateDiscussion} className={`${s.itemCard} bg-light mb-3`}>
                      <div className="row g-2">
                        <div className="col-md-8">
                          <Form.Control
                            placeholder="Discussion Title"
                            value={newDisc.title}
                            onChange={(e) => setNewDisc({ ...newDisc, title: e.target.value })}
                            required
                          />
                        </div>
                        <div className="col-md-4">
                          <Form.Select
                            value={newDisc.topic}
                            onChange={(e) => setNewDisc({ ...newDisc, topic: e.target.value })}
                          >
                            <option value="QUESTION">Question</option>
                            <option value="ASSIGNMENT">Assignment Discussion</option>
                            <option value="PROJECT">Project Progress</option>
                            <option value="IDEA">Idea / Study Note</option>
                            {canManage && <option value="EXPLANATION">Official Explanation</option>}
                          </Form.Select>
                        </div>
                        <div className="col-12">
                          <Form.Control
                            as="textarea"
                            rows={3}
                            placeholder="Describe your question, assignment detail, or project update…"
                            value={newDisc.body}
                            onChange={(e) => setNewDisc({ ...newDisc, body: e.target.value })}
                            required
                          />
                        </div>
                        <div className="col-12 d-flex justify-content-between align-items-center">
                          <Form.Control
                            type="file"
                            size="sm"
                            style={{ maxWidth: 320 }}
                            multiple
                            onChange={(e) =>
                              setNewDisc({ ...newDisc, files: Array.from(e.target.files || []) })
                            }
                          />
                          <div className="d-flex gap-2">
                            <Button size="sm" variant="secondary" onClick={() => setShowNewDisc(false)}>Cancel</Button>
                            <Button size="sm" type="submit" variant="primary" disabled={savingDisc}>
                              {savingDisc ? 'Publishing…' : 'Publish Discussion'}
                            </Button>
                          </div>
                        </div>
                      </div>
                    </Form>
                  )}

                  {discLoading ? (
                    <div className="text-center py-4"><Spinner size="sm" /></div>
                  ) : discussions.length === 0 ? (
                    <div className="text-center text-muted py-4">No cohort discussions yet.</div>
                  ) : (
                    discussions.map((d) => {
                      const helpfulCount = (d.reactions || []).filter((r) => r.type === 'helpful').length;
                      return (
                        <div key={d._id} className={`${s.itemCard} ${d.isPinned ? s.itemCardPinned : ''}`}>
                          <div className="d-flex justify-content-between align-items-start gap-2">
                            <div>
                              <Badge bg="info" className="me-2">{d.topic}</Badge>
                              {d.isPinned && <Badge bg="dark" className="me-2">Pinned</Badge>}
                              {d.acceptedCommentId && <Badge bg="success" className="me-2">Solved</Badge>}
                              {d.isLocked && <Badge bg="warning" text="dark">Locked</Badge>}
                              <h6
                                className="fw-bold mt-2 mb-1"
                                style={{ cursor: 'pointer', color: '#102634' }}
                                onClick={() => openDiscussionThread(d._id)}
                              >
                                {d.title}
                              </h6>
                              <div className="small text-muted">
                                {d.authorName} ({d.authorRole}) • {fmtTime(d.createdAt)} • {d.commentCount || 0} replies
                              </div>
                            </div>
                            <div className="d-flex gap-2">
                              <Button
                                size="sm"
                                variant={isItemSaved('DISCUSSION', d._id) ? 'dark' : 'outline-secondary'}
                                aria-pressed={isItemSaved('DISCUSSION', d._id)}
                                onClick={() =>
                                  toggleSaveItem({
                                    targetType: 'DISCUSSION',
                                    targetId: d._id,
                                    tab: 'discussions',
                                    title: d.title,
                                    preview: d.body,
                                    authorName: d.authorName,
                                    authorRole: d.authorRole,
                                    createdAt: d.createdAt,
                                  })
                                }
                              >
                                <i className={`${isItemSaved('DISCUSSION', d._id) ? 'fa-solid' : 'fa-regular'} fa-bookmark me-1`} />
                                {isItemSaved('DISCUSSION', d._id) ? 'Saved' : 'Save'}
                              </Button>
                              <Button
                                size="sm"
                                variant="outline-secondary"
                                onClick={async () => {
                                  const res = await api.toggleReaction(selectedId, {
                                    targetType: 'DISCUSSION',
                                    targetId: d._id,
                                    reactionType: 'helpful',
                                  });
                                  setDiscussions((prev) => prev.map((x) => (String(x._id) === String(d._id) ? res.data : x)));
                                }}
                              >
                                <i className="fa-regular fa-thumbs-up me-1" />
                                {helpfulCount}
                              </Button>
                              <Button size="sm" variant="outline-primary" onClick={() => openDiscussionThread(d._id)}>
                                Open
                              </Button>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </section>
          )}

          {/* TAB 3: ANNOUNCEMENTS */}
          {activeTab === 'announcements' && (
            <section className={`${s.panelCard} ${s.sectionBody}`}>
              <div className="d-flex justify-content-between align-items-center mb-3">
                <div>
                  <h5 className="fw-bold mb-0">{t('community.officialAnnouncements')}</h5>
                  <div className="small text-muted">{t('community.announcementsSub')}</div>
                </div>
                {canManage && (
                  <Button size="sm" variant="primary" onClick={() => setShowNewAnn(!showNewAnn)}>
                    <i className="fa-solid fa-bullhorn me-1" /> {t('community.publishAnnouncement')}
                  </Button>
                )}
              </div>

              {canManage && showNewAnn && (
                <Form onSubmit={handleCreateAnnouncement} className={`${s.itemCard} bg-light mb-3`}>
                  <div className="row g-2">
                    <div className="col-md-6">
                      <Form.Control
                        placeholder="Announcement Title"
                        value={newAnn.title}
                        onChange={(e) => setNewAnn({ ...newAnn, title: e.target.value })}
                        required
                      />
                    </div>
                    <div className="col-md-3">
                      <Form.Select
                        value={newAnn.category}
                        onChange={(e) => setNewAnn({ ...newAnn, category: e.target.value })}
                      >
                        <option value="INSTRUCTION">Instruction</option>
                        <option value="SCHEDULE">Schedule Change</option>
                        <option value="DEADLINE">Assignment Deadline</option>
                        <option value="EXAM">Exam Announcement</option>
                        <option value="REMINDER">Training Reminder</option>
                      </Form.Select>
                    </div>
                    <div className="col-md-3">
                      <Form.Select
                        value={newAnn.priority}
                        onChange={(e) => setNewAnn({ ...newAnn, priority: e.target.value })}
                      >
                        <option value="IMPORTANT">Important</option>
                        <option value="URGENT">Urgent</option>
                        <option value="NORMAL">Normal</option>
                      </Form.Select>
                    </div>
                    <div className="col-12">
                      <Form.Control
                        as="textarea"
                        rows={3}
                        placeholder="Official announcement details…"
                        value={newAnn.body}
                        onChange={(e) => setNewAnn({ ...newAnn, body: e.target.value })}
                        required
                      />
                    </div>
                    <div className="col-12 d-flex justify-content-end gap-2">
                      <Button size="sm" variant="secondary" onClick={() => setShowNewAnn(false)}>Cancel</Button>
                      <Button size="sm" type="submit" variant="primary" disabled={savingAnn}>
                        {savingAnn ? 'Publishing…' : 'Publish & Notify Cohort'}
                      </Button>
                    </div>
                  </div>
                </Form>
              )}

              {annLoading ? (
                <div className="text-center py-4"><Spinner size="sm" /></div>
              ) : announcements.length === 0 ? (
                <div className="text-center text-muted py-4">No official announcements yet.</div>
              ) : (
                announcements.map((a) => (
                  <div
                    key={a._id}
                    className={`${s.itemCard} ${
                      a.priority === 'URGENT' ? s.announcementUrgent : s.announcementImportant
                    }`}
                  >
                    <div className="d-flex justify-content-between align-items-center mb-1 flex-wrap gap-2">
                      <div className="d-flex align-items-center gap-2">
                        <Badge bg={a.priority === 'URGENT' ? 'danger' : 'primary'}>{a.priority}</Badge>
                        <Badge bg="secondary">{a.category}</Badge>
                        <h6 className="fw-bold mb-0">{a.title}</h6>
                      </div>
                      <div className="d-flex align-items-center gap-2">
                        <span className="small text-muted">{fmtTime(a.createdAt)}</span>
                        <Button
                          size="sm"
                          variant={isItemSaved('ANNOUNCEMENT', a._id) ? 'dark' : 'outline-secondary'}
                          aria-pressed={isItemSaved('ANNOUNCEMENT', a._id)}
                          onClick={() =>
                            toggleSaveItem({
                              targetType: 'ANNOUNCEMENT',
                              targetId: a._id,
                              tab: 'announcements',
                              title: a.title,
                              preview: a.body,
                              authorName: a.authorName,
                              authorRole: a.authorRole,
                              createdAt: a.createdAt,
                            })
                          }
                        >
                          <i className={`${isItemSaved('ANNOUNCEMENT', a._id) ? 'fa-solid' : 'fa-regular'} fa-bookmark me-1`} />
                          {isItemSaved('ANNOUNCEMENT', a._id) ? 'Saved' : 'Save'}
                        </Button>
                      </div>
                    </div>
                    <p className="mb-1" style={{ whiteSpace: 'pre-wrap' }}>{a.body}</p>
                    <div className="small text-muted">Published by {a.authorName} ({a.authorRole})</div>
                  </div>
                ))
              )}
            </section>
          )}

          {/* TAB 4: SHARED LEARNING RESOURCES */}
          {activeTab === 'resources' && (
            <section className={`${s.panelCard} ${s.sectionBody}`}>
              <div className="d-flex justify-content-between align-items-center mb-3">
                <div>
                  <h5 className="fw-bold mb-0">{t('community.sharedResourcesTitle')}</h5>
                  <div className="small text-muted">
                    {t('community.sharedResourcesSub')}
                  </div>
                </div>
                <Button size="sm" variant="primary" onClick={() => setShowNewRes(!showNewRes)}>
                  <i className="fa-solid fa-upload me-1" /> {t('community.shareResource')}
                </Button>
              </div>

              {showNewRes && (
                <Form onSubmit={handleCreateResource} className={`${s.itemCard} bg-light mb-3`}>
                  <div className="row g-2">
                    <div className="col-md-7">
                      <Form.Control
                        placeholder="Resource Title"
                        value={newRes.title}
                        onChange={(e) => setNewRes({ ...newRes, title: e.target.value })}
                        required
                      />
                    </div>
                    <div className="col-md-5">
                      <Form.Select
                        value={newRes.resourceType}
                        onChange={(e) => setNewRes({ ...newRes, resourceType: e.target.value })}
                      >
                        <option value="FILE">Upload File (PDF / Doc / Image)</option>
                        <option value="LINK">Educational Link (HTTPS)</option>
                      </Form.Select>
                    </div>
                    <div className="col-12">
                      <Form.Control
                        placeholder="Brief description of this material"
                        value={newRes.description}
                        onChange={(e) => setNewRes({ ...newRes, description: e.target.value })}
                      />
                    </div>
                    {newRes.resourceType === 'LINK' ? (
                      <div className="col-12">
                        <Form.Control
                          type="url"
                          placeholder="https://..."
                          value={newRes.externalUrl}
                          onChange={(e) => setNewRes({ ...newRes, externalUrl: e.target.value })}
                          required
                        />
                      </div>
                    ) : (
                      <div className="col-12">
                        <Form.Control
                          type="file"
                          accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.png,.jpg,.jpeg,.webp"
                          onChange={(e) => setNewRes({ ...newRes, file: e.target.files?.[0] || null })}
                          required
                        />
                      </div>
                    )}
                    <div className="col-12 d-flex justify-content-between align-items-center">
                      {!canManage && (
                        <span className="small text-muted">
                          Student-contributed resources require instructor approval before appearing to the cohort.
                        </span>
                      )}
                      <div className="d-flex gap-2 ms-auto">
                        <Button size="sm" variant="secondary" onClick={() => setShowNewRes(false)}>Cancel</Button>
                        <Button size="sm" type="submit" variant="primary" disabled={savingRes}>
                          {savingRes ? 'Submitting…' : 'Submit Resource'}
                        </Button>
                      </div>
                    </div>
                  </div>
                </Form>
              )}

              {resLoading ? (
                <div className="text-center py-4"><Spinner size="sm" /></div>
              ) : (
                <>
                  <h6 className="fw-bold text-primary mb-2">
                    <i className="fa-solid fa-chalkboard-user me-2" />
                    Instructor-Provided Materials ({instructorResources.length})
                  </h6>
                  {instructorResources.length === 0 ? (
                    <div className="small text-muted mb-3">No instructor materials uploaded yet.</div>
                  ) : (
                    instructorResources.map((r) => (
                      <div key={r._id} className={`${s.itemCard} ${s.itemCardPinned}`}>
                        <div className="d-flex justify-content-between align-items-start gap-2">
                          <div>
                            <Badge bg="primary" className="me-2">Instructor Material</Badge>
                            <Badge bg="secondary">{r.resourceType}</Badge>
                            <h6 className="fw-bold mt-2 mb-1">{r.title}</h6>
                            {r.description && <p className="small text-muted mb-1">{r.description}</p>}
                            <div className="small text-muted">
                              By {r.contributorName} • {fmtTime(r.createdAt)}
                            </div>
                            {r.resourceType === 'LINK' ? (
                              <a href={r.url} target="_blank" rel="noopener noreferrer" className="btn btn-sm btn-outline-primary mt-2">
                                <i className="fa-solid fa-arrow-up-right-from-square me-1" /> Open Educational Link
                              </a>
                            ) : r.file?.attachmentId ? (
                              <SecureAttachment api={api} communityId={selectedId} att={r.file} />
                            ) : null}
                          </div>
                          <Button
                            size="sm"
                            variant={isItemSaved('RESOURCE', r._id) ? 'dark' : 'outline-secondary'}
                            aria-pressed={isItemSaved('RESOURCE', r._id)}
                            onClick={() =>
                              toggleSaveItem({
                                targetType: 'RESOURCE',
                                targetId: r._id,
                                tab: 'resources',
                                title: r.title,
                                preview: r.description || r.url || r.file?.originalName || 'Shared learning material',
                                authorName: r.contributorName,
                                authorRole: r.contributorRole || 'instructor',
                                createdAt: r.createdAt,
                              })
                            }
                          >
                            <i className={`${isItemSaved('RESOURCE', r._id) ? 'fa-solid' : 'fa-regular'} fa-bookmark me-1`} />
                            {isItemSaved('RESOURCE', r._id) ? 'Saved' : 'Save'}
                          </Button>
                        </div>
                      </div>
                    ))
                  )}

                  <h6 className="fw-bold mt-4 mb-2">
                    <i className="fa-solid fa-user-graduate me-2" />
                    Student Contributions ({studentResources.length})
                  </h6>
                  {studentResources.length === 0 ? (
                    <div className="small text-muted">No student contributions yet.</div>
                  ) : (
                    studentResources.map((r) => (
                      <div key={r._id} className={s.itemCard}>
                        <div className="d-flex justify-content-between align-items-start flex-wrap gap-2">
                          <div>
                            <Badge bg="info" className="me-2">Student Contribution</Badge>
                            <Badge
                              bg={
                                r.approvalStatus === 'APPROVED'
                                  ? 'success'
                                  : r.approvalStatus === 'REJECTED'
                                    ? 'danger'
                                    : 'warning'
                              }
                            >
                              {r.approvalStatus}
                            </Badge>
                            <h6 className="fw-bold mt-2 mb-1">{r.title}</h6>
                            {r.description && <p className="small text-muted mb-1">{r.description}</p>}
                            <div className="small text-muted">
                              Contributed by {r.contributorName} • {fmtTime(r.createdAt)}
                            </div>
                            {r.resourceType === 'LINK' ? (
                              <a href={r.url} target="_blank" rel="noopener noreferrer" className="btn btn-sm btn-outline-primary mt-2">
                                Open Link
                              </a>
                            ) : r.file?.attachmentId ? (
                              <SecureAttachment api={api} communityId={selectedId} att={r.file} />
                            ) : null}
                          </div>
                          <div className="d-flex gap-2">
                            <Button
                              size="sm"
                              variant={isItemSaved('RESOURCE', r._id) ? 'dark' : 'outline-secondary'}
                              aria-pressed={isItemSaved('RESOURCE', r._id)}
                              onClick={() =>
                                toggleSaveItem({
                                  targetType: 'RESOURCE',
                                  targetId: r._id,
                                  tab: 'resources',
                                  title: r.title,
                                  preview: r.description || r.url || r.file?.originalName || 'Student study contribution',
                                  authorName: r.contributorName,
                                  authorRole: r.contributorRole || 'student',
                                  createdAt: r.createdAt,
                                })
                              }
                            >
                              <i className={`${isItemSaved('RESOURCE', r._id) ? 'fa-solid' : 'fa-regular'} fa-bookmark me-1`} />
                              {isItemSaved('RESOURCE', r._id) ? 'Saved' : 'Save'}
                            </Button>
                            {canManage && r.approvalStatus === 'PENDING' && (
                              <>
                                <Button
                                  size="sm"
                                  variant="success"
                                  onClick={() => handleReviewResource(r._id, 'APPROVED')}
                                >
                                  Approve
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline-danger"
                                  onClick={() => handleReviewResource(r._id, 'REJECTED')}
                                >
                                  Reject
                                </Button>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </>
              )}
            </section>
          )}

          {/* TAB 5: SAVED POSTS */}
          {activeTab === 'saved' && (
            <section
              role="tabpanel"
              aria-labelledby="community-tab-saved"
              tabIndex={0}
              className={`${s.panelCard} ${s.sectionBody}`}
            >
              <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                <div>
                  <h5 className="fw-bold mb-0">{t('community.savedPostsTitle')}</h5>
                  <div className="small text-muted">
                    {t('community.savedPostsSub')}
                  </div>
                </div>
                <Form.Select
                  size="sm"
                  style={{ width: 190 }}
                  aria-label={tx('Filter saved posts by type', 'تصفية المنشورات المحفوظة')}
                  value={savedFilter}
                  onChange={(e) => setSavedFilter(e.target.value)}
                >
                  <option value="ALL">{tx('All Saved', 'كل المحفوظات')} ({cohortSavedItems.length})</option>
                  <option value="DISCUSSION">{tx('Discussions', 'المناقشات')}</option>
                  <option value="ANNOUNCEMENT">{tx('Announcements', 'الإعلانات')}</option>
                  <option value="RESOURCE">{tx('Shared Resources', 'المصادر المشتركة')}</option>
                  <option value="MESSAGE">{tx('Chat Messages', 'رسائل المحادثة')}</option>
                </Form.Select>
              </div>

              {filteredSavedItems.length === 0 ? (
                <div className="text-center text-muted py-5">
                  <i className="fa-regular fa-bookmark fa-2x mb-2 d-block" />
                  <div className="fw-semibold mb-1">{t('community.noSavedTitle')}</div>
                  <div className="small">
                    {t('community.noSavedSub')}
                  </div>
                </div>
              ) : (
                filteredSavedItems.map((item) => (
                  <div key={`${item.targetType}-${item.targetId}`} className={s.itemCard}>
                    <div className="d-flex justify-content-between align-items-start flex-wrap gap-2">
                      <div>
                        <Badge bg="secondary" className="me-2">{item.targetType}</Badge>
                        <span className="small text-muted">
                          {item.authorName} ({item.authorRole}) • {fmtTime(item.createdAt)}
                        </span>
                        <h6 className="fw-bold mt-2 mb-1">{item.title}</h6>
                        {item.preview && (
                          <p className="small text-muted mb-0" style={{ whiteSpace: 'pre-wrap' }}>
                            {item.preview}
                          </p>
                        )}
                      </div>
                      <div className="d-flex gap-2">
                        <Button
                          size="sm"
                          variant="outline-primary"
                          onClick={() => {
                            if (item.targetType === 'DISCUSSION') {
                              setActiveTab('discussions');
                              openDiscussionThread(item.targetId);
                            } else {
                              setActiveTab(item.tab || 'chat');
                            }
                          }}
                        >
                          Open
                        </Button>
                        <Button
                          size="sm"
                          variant="outline-danger"
                          aria-label={`Remove ${item.title} from saved posts`}
                          onClick={() => toggleSaveItem(item)}
                        >
                          <i className="fa-solid fa-trash-can me-1" />
                          Remove
                        </Button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </section>
          )}
        </div>
      </div>

      {/* Members Modal */}
      <Modal show={showMembersModal} onHide={() => setShowMembersModal(false)} centered>
        <Modal.Header closeButton>
          <Modal.Title className="fs-6 fw-bold">
            {t('community.membersModalTitle')} ({detail?.members?.length || 0})
          </Modal.Title>
        </Modal.Header>
        <Modal.Body style={{ maxHeight: 400, overflowY: 'auto' }}>
          {(detail?.members || []).map((m) => (
            <div key={m.email} className="d-flex align-items-center justify-content-between py-2 border-bottom">
              <div>
                <div className="fw-semibold small">{m.fullName}</div>
                <div className="text-muted" style={{ fontSize: '0.75rem' }}>{m.email}</div>
              </div>
              <Badge bg={m.memberRole === 'instructor' ? 'primary' : 'secondary'}>
                {m.memberRole}
              </Badge>
            </div>
          ))}
        </Modal.Body>
      </Modal>

      {/* Report Content Modal */}
      <Modal show={Boolean(reportTarget)} onHide={() => setReportTarget(null)} centered>
        <Modal.Header closeButton>
          <Modal.Title className="fs-6 fw-bold">{t('community.reportModalTitle')}</Modal.Title>
        </Modal.Header>
        <Form onSubmit={handleSubmitReport}>
          <Modal.Body>
            <Form.Group className="mb-2">
              <Form.Label className="small fw-semibold">{t('community.reportReason')}</Form.Label>
              <Form.Control
                placeholder={tx('e.g. Off-topic spam, inappropriate conduct', 'مثال: محتوى غير مناسب أو خارج السياق')}
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                required
              />
            </Form.Group>
            <Form.Group>
              <Form.Label className="small fw-semibold">{t('community.reportDetails')}</Form.Label>
              <Form.Control
                as="textarea"
                rows={2}
                value={reportDetails}
                onChange={(e) => setReportDetails(e.target.value)}
              />
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <Button size="sm" variant="secondary" onClick={() => setReportTarget(null)}>{t('common.cancel')}</Button>
            <Button size="sm" type="submit" variant="danger">{t('community.submitReport')}</Button>
          </Modal.Footer>
        </Form>
      </Modal>
    </div>
  );
}
