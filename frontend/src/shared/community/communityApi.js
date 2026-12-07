import axios from 'axios';

export function getPortalToken(portal) {
  try {
    if (portal === 'instructor') {
      return localStorage.getItem('instructor_token') || null;
    }
    if (portal === 'admin') {
      return localStorage.getItem('esa_token') || null;
    }
    if (portal === 'student') {
      return localStorage.getItem('egsa_access_token') || localStorage.getItem('egsa_token') || null;
    }
    return (
      localStorage.getItem('instructor_token') ||
      localStorage.getItem('esa_token') ||
      localStorage.getItem('egsa_access_token') ||
      localStorage.getItem('egsa_token') ||
      null
    );
  } catch {
    return null;
  }
}

export function createCommunityApi(portal) {
  const baseUrl = portal === 'admin' ? '/admin-api/community' : '/api/community';

  const request = async (method, url, { params, data, isMultipart = false, responseType = 'json' } = {}) => {
    const token = getPortalToken(portal);
    const headers = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    if (!isMultipart && data !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
    const res = await axios({
      method,
      url: `${baseUrl}${url}`,
      params,
      data,
      headers,
      responseType,
    });
    return res.data;
  };

  return {
    getToken: () => getPortalToken(portal),
    listMyCommunities: () => request('GET', '/my'),
    getCommunityDetail: (communityId) => request('GET', `/${communityId}`),
    listMessages: (communityId, params = {}) => request('GET', `/${communityId}/messages`, { params }),
    sendMessage: (communityId, { body = '', replyToMessageId = null, files = [] }) => {
      if (files && files.length > 0) {
        const fd = new FormData();
        if (body) fd.append('body', body);
        if (replyToMessageId) fd.append('replyToMessageId', replyToMessageId);
        files.forEach((f) => fd.append('files', f));
        return request('POST', `/${communityId}/messages`, { data: fd, isMultipart: true });
      }
      return request('POST', `/${communityId}/messages`, { data: { body, replyToMessageId } });
    },
    markRead: (communityId) => request('POST', `/${communityId}/messages/read`),

    listDiscussions: (communityId, params = {}) => request('GET', `/${communityId}/discussions`, { params }),
    createDiscussion: (communityId, { title, body, topic, files = [] }) => {
      if (files && files.length > 0) {
        const fd = new FormData();
        fd.append('title', title);
        fd.append('body', body);
        fd.append('topic', topic || 'QUESTION');
        files.forEach((f) => fd.append('files', f));
        return request('POST', `/${communityId}/discussions`, { data: fd, isMultipart: true });
      }
      return request('POST', `/${communityId}/discussions`, { data: { title, body, topic } });
    },
    getDiscussionDetail: (communityId, discussionId) =>
      request('GET', `/${communityId}/discussions/${discussionId}`),
    addComment: (communityId, discussionId, payload) =>
      request('POST', `/${communityId}/discussions/${discussionId}/comments`, { data: payload }),
    toggleReaction: (communityId, payload) =>
      request('POST', `/${communityId}/reactions`, { data: payload }),
    moderateDiscussion: (communityId, discussionId, payload) =>
      request('PATCH', `/${communityId}/discussions/${discussionId}/moderate`, { data: payload }),

    listAnnouncements: (communityId) => request('GET', `/${communityId}/announcements`),
    createAnnouncement: (communityId, payload) =>
      request('POST', `/${communityId}/announcements`, { data: payload }),

    listResources: (communityId) => request('GET', `/${communityId}/resources`),
    createResource: (communityId, { title, description, category, resourceType, externalUrl, file }) => {
      if (file) {
        const fd = new FormData();
        fd.append('title', title);
        if (description) fd.append('description', description);
        if (category) fd.append('category', category);
        fd.append('resourceType', 'FILE');
        fd.append('file', file);
        return request('POST', `/${communityId}/resources`, { data: fd, isMultipart: true });
      }
      return request('POST', `/${communityId}/resources`, {
        data: { title, description, category, resourceType: resourceType || 'LINK', externalUrl },
      });
    },
    reviewResource: (communityId, resourceId, payload) =>
      request('PATCH', `/${communityId}/resources/${resourceId}/review`, { data: payload }),

    fetchFileBlob: (communityId, attachmentId) =>
      request('GET', `/${communityId}/files/${attachmentId}`, { responseType: 'blob' }),

    reportContent: (communityId, payload) =>
      request('POST', `/${communityId}/report`, { data: payload }),

    // Admin oversight APIs
    adminListAll: (params = {}) => request('GET', '/admin/all', { params }),
    adminListReports: (params = {}) => request('GET', '/admin/reports', { params }),
    adminGetOversight: (communityId) => request('GET', `/admin/${communityId}/oversight`),
    adminUpdateStatus: (communityId, payload) => request('PATCH', `/admin/${communityId}/status`, { data: payload }),
    adminManageAccess: (communityId, payload) => request('POST', `/admin/${communityId}/access`, { data: payload }),
    adminModerateContent: (communityId, payload) => request('POST', `/admin/${communityId}/moderate`, { data: payload }),
  };
}
