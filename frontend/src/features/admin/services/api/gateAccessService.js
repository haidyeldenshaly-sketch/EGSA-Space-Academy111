import apiClient from './apiClient';

export const gateAccessService = {
  /**
   * Fetch eligible students for Gate Access List with filters and statistics
   */
  async getCadets(params = {}) {
    const res = await apiClient.get('/gate-access', { params });
    return res.data?.data || res.data;
  },

  /**
   * Retrieve filter options (courses, cohorts, training dates)
   */
  async getFilterOptions(division = null) {
    const params = division ? { division } : {};
    const res = await apiClient.get('/gate-access/filter-options', { params });
    return res.data?.data || res.data;
  },

  /**
   * Reveal full unmasked 14-digit National ID (strictly logged for security audit)
   */
  async revealNationalId(studentId) {
    const res = await apiClient.get(`/gate-access/reveal-id/${studentId}`);
    return res.data?.data || res.data;
  },

  /**
   * Generate and download the official Gate Access Excel Workbook (.xlsx)
   */
  async exportToExcel(payload = {}) {
    const res = await apiClient.post('/gate-access/export', payload, {
      responseType: 'blob',
    });

    // Derive filename from response headers or default
    const contentDisposition = res.headers['content-disposition'] || '';
    let fileName = `EGSA_Gate_Access_List_${new Date().toISOString().split('T')[0]}.xlsx`;

    const match = contentDisposition.match(/filename="?([^"]+)"?/);
    if (match && match[1]) {
      fileName = match[1];
    }

    // Trigger browser file download
    const blob = new Blob([res.data], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const downloadUrl = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(downloadUrl);

    const batchId = res.headers['x-export-batch-id'] || 'BATCH-UNKNOWN';
    return { success: true, fileName, batchId };
  },

  /**
   * Fetch export batch history
   */
  async getExportHistory(params = {}) {
    const res = await apiClient.get('/gate-access/exports', { params });
    return res.data?.data || res.data;
  },

  /**
   * Transition document status: PREPARED -> REVIEWED -> SENT_TO_SECURITY
   */
  async updateExportStatus(exportId, statusData) {
    const res = await apiClient.patch(`/gate-access/exports/${exportId}/status`, statusData);
    return res.data?.data || res.data;
  },
};

export default gateAccessService;
