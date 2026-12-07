import apiClient from './apiClient';

export const websiteContentService = {
  /**
   * Fetch both draft and published homepage states + live calculated statistics
   */
  async getContent() {
    const res = await apiClient.get('/website-content');
    return res.data?.data || res.data;
  },

  /**
   * Save changes to Draft without affecting the live public website
   */
  async updateDraft(draft) {
    const res = await apiClient.put('/website-content/draft', draft);
    return res.data?.data || res.data;
  },

  /**
   * Publish Draft changes to the live public homepage
   * @param {Object} options - { section: 'all' | 'hero' | 'about' | ... }
   */
  async publishContent(options = { section: 'all' }) {
    const res = await apiClient.post('/website-content/publish', options);
    return res.data?.data || res.data;
  },

  /**
   * Revert draft back to current published version
   */
  async revertDraft() {
    const res = await apiClient.post('/website-content/revert');
    return res.data?.data || res.data;
  },

  /**
   * Toggle visibility of a specific section
   */
  async toggleSectionVisibility(section, isVisible, publishImmediately = false) {
    const res = await apiClient.post('/website-content/toggle-section', {
      section,
      isVisible,
      publishImmediately,
    });
    return res.data?.data || res.data;
  },

  /**
   * Fetch available courses from the database for the homepage course selector
   */
  async getAvailableCourses() {
    const res = await apiClient.get('/website-content/courses');
    return res.data?.data || res.data;
  },

  /**
   * Upload an image or video file
   */
  async uploadMedia(file) {
    const formData = new FormData();
    formData.append('file', file);
    const res = await apiClient.post('/website-content/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return res.data?.data || res.data;
  },

  /**
   * Public fetch for live site or preview
   */
  async getPublicContent() {
    const res = await apiClient.get('/website-content/public');
    return res.data?.data || res.data;
  },
};

export default websiteContentService;

