import { useState, useEffect, useCallback, useMemo } from 'react';
import { useParams } from 'react-router-dom';
import { Alert, Badge, Button, Form, Modal, Spinner, Table } from 'react-bootstrap';
import PageHeader from '../../components/common/PageHeader';
import { useAuth } from '../../hooks/useAuth';
import { createCommunityApi } from '../../../../shared/community/communityApi';
import CohortCommunityWorkspace from '../../../../shared/community/CohortCommunityWorkspace.jsx';
import { useI18n } from '../../../../shared/i18n/I18nContext.jsx';

export default function AdminCommunitiesPage() {
  const { user } = useAuth();
  const { tx, fmtDateTime } = useI18n();
  const fmtDate = (dt) => fmtDateTime(dt);
  const params = useParams();
  const api = useMemo(() => createCommunityApi('admin'), []);

  const [viewMode, setViewMode] = useState('communities'); // communities | reports | workspace
  const [communities, setCommunities] = useState([]);
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [selectedOversight, setSelectedOversight] = useState(null);
  const [oversightLoading, setOversightLoading] = useState(false);
  const [historyMember, setHistoryMember] = useState(null);

  // Manual Access Grant Form
  const [grantForm, setGrantForm] = useState({ email: '', fullName: '', memberRole: 'instructor', reason: '' });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [cRes, rRes] = await Promise.all([
        api.adminListAll({ division: params.division || 'all', search, status: statusFilter }),
        api.adminListReports({ status: 'ALL' }),
      ]);
      setCommunities(cRes.data || []);
      setReports(rRes.data || []);
    } catch (err) {
      setError(err.response?.data?.message || err.message || tx('Failed to load cohort communities.', 'تعذر تحميل مجتمعات المجموعات.'));
    } finally {
      setLoading(false);
    }
  }, [api, params.division, search, statusFilter, tx]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openOversight = async (communityId) => {
    setOversightLoading(true);
    try {
      const res = await api.adminGetOversight(communityId);
      setSelectedOversight(res.data);
    } catch (err) {
      alert(err.response?.data?.message || tx('Failed to load community oversight', 'تعذر تحميل تفاصيل إشراف المجتمع'));
    } finally {
      setOversightLoading(false);
    }
  };

  const handleStatusChange = async (communityId, nextStatus) => {
    try {
      await api.adminUpdateStatus(communityId, {
        status: nextStatus,
        reason: `Status changed to ${nextStatus} via Admin Oversight`,
      });
      setNotice(tx(`Community status updated to ${nextStatus}.`, `تم تحديث حالة المجتمع إلى ${nextStatus === 'LOCKED' ? 'مقفل' : nextStatus === 'ACTIVE' ? 'نشط' : 'مؤرشف'}.`));
      await loadData();
      if (selectedOversight?.community?._id === communityId) {
        await openOversight(communityId);
      }
    } catch (err) {
      alert(err.response?.data?.message || tx('Failed to update status', 'تعذر تحديث الحالة'));
    }
  };

  const handleAccessAction = async (communityId, email, action, memberRole = 'student', fullName = '', reason = '') => {
    try {
      await api.adminManageAccess(communityId, { email, memberRole, fullName, action, reason });
      setNotice(tx(`Access ${action} applied for ${email}. Audit log recorded.`, `تم تطبيق إجراء الوصول (${action}) على ${email} وتسجيله في سجل التدقيق.`));
      await loadData();
      await openOversight(communityId);
    } catch (err) {
      alert(err.response?.data?.message || tx('Access update failed', 'فشل تحديث صلاحية الوصول'));
    }
  };

  const handleGrantSubmit = async (e) => {
    e.preventDefault();
    if (!selectedOversight?.community?._id || !grantForm.email.trim()) return;
    await handleAccessAction(
      selectedOversight.community._id,
      grantForm.email.trim(),
      'GRANT',
      grantForm.memberRole,
      grantForm.fullName.trim(),
      grantForm.reason.trim() || 'Authorized by Admin'
    );
    setGrantForm({ email: '', fullName: '', memberRole: 'instructor', reason: '' });
  };

  const handleModerate = async (communityId, payload) => {
    try {
      await api.adminModerateContent(communityId, payload);
      setNotice(tx('Moderation action completed and logged to security audit trail.', 'تم تنفيذ إجراء الإشراف وتسجيله في سجل التدقيق الأمني.'));
      await loadData();
      if (selectedOversight?.community?._id === communityId) {
        await openOversight(communityId);
      }
    } catch (err) {
      alert(err.response?.data?.message || tx('Moderation failed', 'فشل تنفيذ إجراء الإشراف'));
    }
  };

  const pendingReportCount = reports.filter((r) => r.status === 'PENDING').length;
  const statusLabel = (st) => st === 'ACTIVE' ? tx('ACTIVE', 'نشط') : st === 'LOCKED' ? tx('LOCKED', 'مقفل') : st === 'ARCHIVED' ? tx('ARCHIVED', 'مؤرشف') : st === 'PENDING' ? tx('PENDING', 'قيد الانتظار') : st === 'RESOLVED_REMOVED' ? tx('RESOLVED REMOVED', 'تمت الإزالة') : st === 'DISMISSED' ? tx('DISMISSED', 'مرفوض') : st;

  return (
    <div>
      <PageHeader
        title={tx('Cohort Communities & Moderation', 'مجتمعات المجموعات والإشراف')}
        subtitle={tx('Inspect all private cohort communities, verify membership & instructor assignments, moderate reported content, and audit access overrides.', 'فحص جميع مجتمعات المجموعات الخاصة، والتحقق من العضوية وتعيينات المدربين، والإشراف على المحتوى المُبلّغ عنه، ومراجعة تجاوزات الوصول.')}
      />

      {notice && (
        <Alert variant="success" dismissible onClose={() => setNotice('')} className="py-2 small">
          {notice}
        </Alert>
      )}
      {error && (
        <Alert variant="danger" className="py-2 small">
          {error}
        </Alert>
      )}

      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div className="btn-group">
          <Button
            size="sm"
            variant={viewMode === 'communities' ? 'primary' : 'outline-primary'}
            onClick={() => setViewMode('communities')}
          >
            {tx(`All Cohort Communities (${communities.length})`, `جميع مجتمعات المجموعات (${communities.length})`)}
          </Button>
          <Button
            size="sm"
            variant={viewMode === 'reports' ? 'primary' : 'outline-primary'}
            onClick={() => setViewMode('reports')}
          >
            {tx('Reported Content Queue', 'قائمة المحتوى المُبلّغ عنه')} {pendingReportCount > 0 && <Badge bg="danger" className="ms-1">{pendingReportCount}</Badge>}
          </Button>
          <Button
            size="sm"
            variant={viewMode === 'workspace' ? 'primary' : 'outline-primary'}
            onClick={() => setViewMode('workspace')}
          >
            {tx('Live Community View', 'عرض المجتمع المباشر')}
          </Button>
        </div>

        {viewMode === 'communities' && (
          <div className="d-flex gap-2">
            <Form.Control
              size="sm"
              style={{ width: 220 }}
              placeholder={tx('Search cohort or course…', 'ابحث عن مجموعة أو دورة…')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <Form.Select
              size="sm"
              style={{ width: 150 }}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="ALL">{tx('All Statuses', 'جميع الحالات')}</option>
              <option value="ACTIVE">{tx('Active', 'نشط')}</option>
              <option value="LOCKED">{tx('Locked', 'مقفل')}</option>
              <option value="ARCHIVED">{tx('Archived', 'مؤرشف')}</option>
            </Form.Select>
          </div>
        )}
      </div>

      {viewMode === 'workspace' ? (
        <CohortCommunityWorkspace
          portal="admin"
          currentUserEmail={user?.email || ''}
          initialTab="chat"
        />
      ) : viewMode === 'reports' ? (
        <div className="card border-0 shadow-sm p-3">
          <h6 className="fw-bold mb-3">{tx('Reported Community Content', 'المحتوى المُبلّغ عنه في المجتمع')}</h6>
          {reports.length === 0 ? (
            <div className="text-muted small py-3">{tx('No content reports recorded.', 'لا توجد بلاغات محتوى مسجلة.')}</div>
          ) : (
            <Table responsive hover size="sm" className="align-middle mb-0">
              <thead>
                <tr>
                  <th>{tx('Cohort', 'المجموعة')}</th>
                  <th>{tx('Type', 'النوع')}</th>
                  <th>{tx('Content Preview', 'معاينة المحتوى')}</th>
                  <th>{tx('Reporter', 'المُبلِّغ')}</th>
                  <th>{tx('Reason', 'السبب')}</th>
                  <th>{tx('Status', 'الحالة')}</th>
                  <th>{tx('Actions', 'الإجراءات')}</th>
                </tr>
              </thead>
              <tbody>
                {reports.map((r) => (
                  <tr key={r._id}>
                    <td>
                      <div className="fw-semibold small">{r.communityInfo?.cohortName || tx('Cohort', 'مجموعة')}</div>
                      <div className="text-muted" style={{ fontSize: '0.72rem' }}>{r.communityInfo?.courseTitle}</div>
                    </td>
                    <td><Badge bg="secondary">{r.targetType}</Badge></td>
                    <td className="small" style={{ maxWidth: 260 }}>{r.targetPreview}</td>
                    <td className="small">{r.reporterName} ({r.reporterRole})</td>
                    <td className="small">{r.reason}</td>
                    <td>
                      <Badge bg={r.status === 'PENDING' ? 'warning' : r.status === 'RESOLVED_REMOVED' ? 'danger' : 'secondary'}>
                        {statusLabel(r.status)}
                      </Badge>
                    </td>
                    <td>
                      {r.status === 'PENDING' ? (
                        <div className="d-flex gap-1">
                          <Button
                            size="sm"
                            variant="danger"
                            onClick={() =>
                              handleModerate(r.community, {
                                targetType: r.targetType,
                                targetId: r.targetId,
                                action: 'REMOVE',
                                reason: r.reason,
                                reportId: r._id,
                              })
                            }
                          >
                            {tx('Remove Content', 'حذف المحتوى')}
                          </Button>
                          <Button
                            size="sm"
                            variant="outline-secondary"
                            onClick={() =>
                              handleModerate(r.community, {
                                action: 'DISMISS',
                                reason: 'Reviewed and dismissed',
                                reportId: r._id,
                              })
                            }
                          >
                            {tx('Dismiss', 'تجاهل')}
                          </Button>
                        </div>
                      ) : (
                        <span className="small text-muted">{fmtDate(r.reviewedAt)}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </div>
      ) : loading ? (
        <div className="text-center py-5"><Spinner size="sm" /></div>
      ) : (
        <div className="card border-0 shadow-sm p-3">
          <Table responsive hover size="sm" className="align-middle mb-0">
            <thead>
              <tr>
                <th>{tx('Cohort & Course', 'المجموعة والدورة')}</th>
                <th>{tx('Division', 'القطاع')}</th>
                <th>{tx('Assigned Instructor(s)', 'المدربون المعينون')}</th>
                <th>{tx('Members', 'الأعضاء')}</th>
                <th>{tx('Activity', 'النشاط')}</th>
                <th>{tx('Status', 'الحالة')}</th>
                <th>{tx('Actions', 'الإجراءات')}</th>
              </tr>
            </thead>
            <tbody>
              {communities.map((c) => (
                <tr key={c._id}>
                  <td>
                    <div className="fw-bold small">{c.cohortName}</div>
                    <div className="text-muted" style={{ fontSize: '0.75rem' }}>{c.courseTitle}</div>
                  </td>
                  <td><Badge bg="light" text="dark">{c.division}</Badge></td>
                  <td className="small">
                    {c.assignedInstructors?.length
                      ? c.assignedInstructors.map((i) => i.fullName).join(', ')
                      : <span className="text-muted">{tx('Unassigned', 'غير معيّن')}</span>}
                  </td>
                  <td className="small">
                    {tx(`${c.stats?.studentCount || 0} students • ${c.stats?.instructorCount || 0} instructors`, `${c.stats?.studentCount || 0} طلاب • ${c.stats?.instructorCount || 0} مدربين`)}
                  </td>
                  <td className="small">
                    {tx(`${c.stats?.messageCount || 0} msgs • ${c.stats?.discussionCount || 0} disc • ${c.stats?.announcementCount || 0} ann`, `${c.stats?.messageCount || 0} رسالة • ${c.stats?.discussionCount || 0} نقاش • ${c.stats?.announcementCount || 0} إعلان`)}
                    {c.pendingReportCount > 0 && (
                      <div><Badge bg="danger">{tx(`${c.pendingReportCount} pending reports`, `${c.pendingReportCount} بلاغات معلقة`)}</Badge></div>
                    )}
                  </td>
                  <td>
                    <Badge bg={c.status === 'ACTIVE' ? 'success' : c.status === 'LOCKED' ? 'warning' : 'secondary'}>
                      {statusLabel(c.status)}
                    </Badge>
                  </td>
                  <td>
                    <div className="d-flex gap-1 flex-wrap">
                      <Button size="sm" variant="outline-primary" onClick={() => openOversight(c._id)}>
                        {tx('Manage & Inspect', 'إدارة وفحص')}
                      </Button>
                      <Button
                        size="sm"
                        variant={c.status === 'LOCKED' ? 'outline-success' : 'outline-warning'}
                        onClick={() => handleStatusChange(c._id, c.status === 'LOCKED' ? 'ACTIVE' : 'LOCKED')}
                      >
                        {c.status === 'LOCKED' ? tx('Unlock', 'فتح القفل') : tx('Lock', 'قفل')}
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        </div>
      )}

      {/* Community Oversight & Access Management Modal */}
      <Modal
        show={Boolean(selectedOversight) || oversightLoading}
        onHide={() => setSelectedOversight(null)}
        size="xl"
        centered
      >
        <Modal.Header closeButton>
          <Modal.Title className="fs-6 fw-bold">
            {tx('Oversight', 'الإشراف')}: {selectedOversight?.community?.cohortName} ({selectedOversight?.community?.courseTitle})
          </Modal.Title>
        </Modal.Header>
        <Modal.Body style={{ maxHeight: '75vh', overflowY: 'auto' }}>
          {oversightLoading ? (
            <div className="text-center py-4"><Spinner size="sm" /></div>
          ) : selectedOversight && (
            <>
              <div className="mb-3 p-3 bg-light rounded border">
                <h6 className="fw-bold mb-2">{tx('Grant Explicit Community Access (Instructor / Student Override)', 'منح صلاحية وصول صريحة للمجتمع (تجاوز للمدرب / الطالب)')}</h6>
                <Form onSubmit={handleGrantSubmit} className="row g-2 align-items-end">
                  <div className="col-md-3">
                    <Form.Label className="small mb-1">{tx('Email', 'البريد الإلكتروني')}</Form.Label>
                    <Form.Control
                      size="sm"
                      type="email"
                      placeholder="user@egsa.invalid"
                      value={grantForm.email}
                      onChange={(e) => setGrantForm({ ...grantForm, email: e.target.value })}
                      required
                    />
                  </div>
                  <div className="col-md-3">
                    <Form.Label className="small mb-1">{tx('Full Name', 'الاسم الكامل')}</Form.Label>
                    <Form.Control
                      size="sm"
                      placeholder={tx('Full Name', 'الاسم الكامل')}
                      value={grantForm.fullName}
                      onChange={(e) => setGrantForm({ ...grantForm, fullName: e.target.value })}
                    />
                  </div>
                  <div className="col-md-2">
                    <Form.Label className="small mb-1">{tx('Role', 'الدور')}</Form.Label>
                    <Form.Select
                      size="sm"
                      value={grantForm.memberRole}
                      onChange={(e) => setGrantForm({ ...grantForm, memberRole: e.target.value })}
                    >
                      <option value="instructor">{tx('Instructor', 'مدرب')}</option>
                      <option value="student">{tx('Student', 'طالب')}</option>
                    </Form.Select>
                  </div>
                  <div className="col-md-2">
                    <Form.Label className="small mb-1">{tx('Audit Reason', 'سبب التدقيق')}</Form.Label>
                    <Form.Control
                      size="sm"
                      placeholder={tx('Reason', 'السبب')}
                      value={grantForm.reason}
                      onChange={(e) => setGrantForm({ ...grantForm, reason: e.target.value })}
                    />
                  </div>
                  <div className="col-md-2">
                    <Button size="sm" type="submit" variant="primary" className="w-100">{tx('Grant Access', 'منح الوصول')}</Button>
                  </div>
                </Form>
              </div>

              <h6 className="fw-bold mb-2">{tx('Membership Roster', 'قائمة الأعضاء')} ({selectedOversight.memberships?.length || 0})</h6>
              <Table size="sm" responsive className="align-middle mb-4">
                <thead>
                  <tr>
                    <th>{tx('Member', 'العضو')}</th>
                    <th>{tx('Role', 'الدور')}</th>
                    <th>{tx('Source Eligibility', 'أهلية المصدر')}</th>
                    <th>{tx('Manual Override', 'تجاوز يدوي')}</th>
                    <th>{tx('Active', 'الحالة')}</th>
                    <th>{tx('Actions', 'الإجراءات')}</th>
                  </tr>
                </thead>
                <tbody>
                  {(selectedOversight.memberships || []).map((m) => (
                    <tr key={m._id}>
                      <td>
                        <div className="fw-semibold small">{m.fullName}</div>
                        <div className="text-muted" style={{ fontSize: '0.72rem' }}>{m.email}</div>
                      </td>
                      <td><Badge bg={m.memberRole === 'instructor' ? 'primary' : 'secondary'}>{m.memberRole === 'instructor' ? tx('instructor', 'مدرب') : tx('student', 'طالب')}</Badge></td>
                      <td className="small">{m.sourceStatus}</td>
                      <td className="small">{m.manualOverride}</td>
                      <td><Badge bg={m.isActive ? 'success' : 'danger'}>{m.isActive ? tx('Active', 'نشط') : tx('Blocked', 'محظور')}</Badge></td>
                      <td>
                        <div className="d-flex gap-1 flex-wrap">
                          {m.isActive ? (
                            <Button
                              size="sm"
                              variant="outline-danger"
                              onClick={() =>
                                handleAccessAction(selectedOversight.community._id, m.email, 'REVOKE', m.memberRole, m.fullName, 'Revoked via Admin Oversight')
                              }
                            >
                              {tx('Revoke', 'سحب')}
                            </Button>
                          ) : (
                            <Button
                              size="sm"
                              variant="outline-success"
                              onClick={() =>
                                handleAccessAction(selectedOversight.community._id, m.email, 'GRANT', m.memberRole, m.fullName, 'Granted via Admin Oversight')
                              }
                            >
                              {tx('Grant', 'منح')}
                            </Button>
                          )}
                          {m.manualOverride !== 'NONE' && (
                            <Button
                              size="sm"
                              variant="outline-secondary"
                              onClick={() =>
                                handleAccessAction(selectedOversight.community._id, m.email, 'RESET_TO_AUTO', m.memberRole)
                              }
                            >
                              {tx('Auto', 'تلقائي')}
                            </Button>
                          )}
                          <Button size="sm" variant="link" className="p-0 ms-1" onClick={() => setHistoryMember(m)}>
                            {tx('History', 'السجل')} ({m.history?.length || 0})
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>

              <h6 className="fw-bold mb-2">{tx('Recent Group Messages Moderation', 'الإشراف على رسائل المجموعة الأخيرة')} ({selectedOversight.recentMessages?.length || 0})</h6>
              <Table size="sm" responsive className="align-middle mb-0">
                <thead>
                  <tr>
                    <th>{tx('Sender', 'المرسل')}</th>
                    <th>{tx('Message', 'الرسالة')}</th>
                    <th>{tx('Time', 'الوقت')}</th>
                    <th>{tx('Action', 'إجراء')}</th>
                  </tr>
                </thead>
                <tbody>
                  {(selectedOversight.recentMessages || []).map((msg) => (
                    <tr key={msg._id}>
                      <td className="small fw-semibold">{msg.senderName} ({msg.senderRole})</td>
                      <td className="small">
                        {msg.isModerated ? <em className="text-danger">[{tx('Moderated', 'تمت المراجعة')}: {msg.moderatedReason}]</em> : (msg.body || tx('[Attachment]', '[مرفق]'))}
                      </td>
                      <td className="small text-muted">{fmtDate(msg.createdAt)}</td>
                      <td>
                        {!msg.isModerated && (
                          <Button
                            size="sm"
                            variant="outline-danger"
                            onClick={() =>
                              handleModerate(selectedOversight.community._id, {
                                targetType: 'MESSAGE',
                                targetId: msg._id,
                                action: 'REMOVE',
                                reason: 'Moderated by administrator',
                              })
                            }
                          >
                            {tx('Remove', 'حذف')}
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </>
          )}
        </Modal.Body>
      </Modal>

      {/* Membership History Modal */}
      <Modal show={Boolean(historyMember)} onHide={() => setHistoryMember(null)} centered>
        <Modal.Header closeButton>
          <Modal.Title className="fs-6 fw-bold">
            {tx('Membership History', 'سجل العضوية')}: {historyMember?.fullName}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body style={{ maxHeight: 360, overflowY: 'auto' }}>
          {(historyMember?.history || []).slice().reverse().map((h, i) => (
            <div key={i} className="border-bottom py-2 small">
              <div className="fw-bold">{h.action}</div>
              <div>{h.reason}</div>
              <div className="text-muted" style={{ fontSize: '0.72rem' }}>
                {tx('By', 'بواسطة')} {h.actorEmail} ({h.actorRole}) • {fmtDate(h.timestamp)}
              </div>
            </div>
          ))}
        </Modal.Body>
      </Modal>
    </div>
  );
}
