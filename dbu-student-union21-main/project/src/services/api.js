import axios from 'axios';

// In production the VITE_API_URL env var points to the Render backend.
// In development, dynamically resolve from window.location.hostname so that
// mobile phones and other devices on the same network don't drop to localhost.
// Clean and normalize API_BASE_URL: ensure no trailing slash, and ensure it ends with /api
const normalizeApiUrl = (url) => {
  if (!url) return '/api';
  let cleaned = url.trim().replace(/\/+$/, '');
  if (cleaned.startsWith('http') && !cleaned.endsWith('/api')) {
    cleaned = `${cleaned}/api`;
  }
  return cleaned;
};

export const CANONICAL_PROD_API_URL = 'https://dbu-student-union-api.onrender.com/api';

const rawApiUrl =
  import.meta.env.VITE_API_URL ||
  (import.meta.env.PROD ? CANONICAL_PROD_API_URL : '/api');

export const API_BASE_URL = normalizeApiUrl(rawApiUrl);

// Canonical backend origin (without /api) for asset URLs (/uploads/*) and fetch callers
export const API_ORIGIN = (
  import.meta.env.VITE_API_URL ||
  (import.meta.env.PROD
    ? CANONICAL_PROD_API_URL
    : `http://${typeof window !== 'undefined' ? window.location.hostname : 'localhost'}:5000/api`)
)
  .trim()
  .replace(/\/+$/, '')
  .replace(/\/api$/, '');

export const resolveAssetUrl = (url) => {
  if (!url) return '';
  const trimmed = String(url).trim();
  if (/^(https?:|data:|blob:)/i.test(trimmed)) return trimmed;
  if (trimmed.startsWith('/')) return `${API_ORIGIN}${trimmed}`;
  return `${API_ORIGIN}/${trimmed}`;
};

// Global Axios configuration and instance
axios.defaults.headers.common['bypass-tunnel-reminder'] = 'true';
axios.defaults.headers.common['Content-Type'] = 'application/json';

export const axiosInstance = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'bypass-tunnel-reminder': 'true',
    'Content-Type': 'application/json'
  }
});

axiosInstance.interceptors.request.use((config) => {
  try {
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    const token = localStorage.getItem('token') || user.token;
    if (token) {
      config.headers['Authorization'] = `Bearer ${token}`;
    }
  } catch {}
  config.headers['bypass-tunnel-reminder'] = 'true';
  return config;
});

class ApiService {
  constructor() {
    this.baseURL = API_BASE_URL;
  }

  getAuthHeaders() {
    try {
      const user = JSON.parse(localStorage.getItem('user') || '{}');
      const token = localStorage.getItem('token') || user.token;
      return {
        'Content-Type': 'application/json',
        'bypass-tunnel-reminder': 'true',
        ...(token && { Authorization: `Bearer ${token}` })
      };
    } catch {
      return {
        'Content-Type': 'application/json',
        'bypass-tunnel-reminder': 'true'
      };
    }
  }

  async request(endpoint, options = {}) {
    const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
    const url = `${this.baseURL}${cleanEndpoint}`;
    const headers = {
      'bypass-tunnel-reminder': 'true',
      ...this.getAuthHeaders(),
      ...(options.headers || {})
    };

    const isFormData = options.body && typeof options.body.append === 'function';
    if (isFormData) {
      delete headers['Content-Type'];
    }

    const config = {
      ...options,
      headers
    };

    try {
      const response = await fetch(url, config);
      const text = await response.text();
      
      let data = {};
      if (text) {
        try {
          data = JSON.parse(text);
        } catch (err) {
          // If response is not ok, we can just treat the raw text as the error message
          if (!response.ok) {
            data = { message: text || `HTTP error! status: ${response.status}` };
          } else {
            throw new Error(`Server returned invalid data: ${text.substring(0, 50)}...`);
          }
        }
      }

      if (!response.ok) {
        let msg = data.message || `HTTP error! status: ${response.status}`;
        if (data.errors && Array.isArray(data.errors) && data.errors.length > 0) {
          const details = data.errors
            .map((err) => (typeof err === "string" ? err : err.msg || err.message || ""))
            .filter(Boolean)
            .join(", ");
          if (details) {
            msg = `${msg}: ${details}`;
          }
        } else if (data.error) {
          msg += ` - Detail: ${data.error}`;
        }
        // Handle unauthorized globally - force logout immediately
        if (response.status === 401) {
          console.warn("Session invalid or expired (401) - forcing logout");
          localStorage.removeItem("user");
          localStorage.removeItem("token");
          sessionStorage.removeItem("user");
          sessionStorage.removeItem("token");
          sessionStorage.clear();
          // Only redirect if not already on login page or proposal submission page to avoid loops
          if (
            !window.location.pathname.includes('/login') &&
            !window.location.pathname.includes('/submit-proposal') &&
            !window.location.pathname.includes('/proposal-submission')
          ) {
            window.location.href = "/login";
          }
        }

        // Handle globally restricted accounts - kick out instantly
        if (response.status === 403 && data.isRestricted) {
          console.warn("Account restricted - redirecting to blocked page");
          // Update the stored user object to mark as restricted so the page shows the reason
          try {
            const storedUser = JSON.parse(localStorage.getItem('user') || '{}');
            storedUser.isRestricted = true;
            storedUser.restrictionReason = data.reason;
            localStorage.setItem('user', JSON.stringify(storedUser));
          } catch (e) { /* ignore */ }
          if (!window.location.pathname.includes('/blocked')) {
            window.location.href = "/blocked";
          }
        }

        const error = new Error(msg);
        error.status = response.status;
        error.response = { data };
        if (data.errors) {
          console.error('Validation errors:', data.errors);
        }
        throw error;
      }

      return data;
    } catch (error) {
      // Normalize TypeError (e.g. CORS / network failures) into a proper Error object
      if (!(error instanceof Error)) {
        const normalized = new Error('Network error or CORS issue. Please check the server.');
        normalized.original = error;
        throw normalized;
      }
      // TypeError with name 'TypeError' typically means network/CORS failure
      if (error.name === 'TypeError' && !error.status) {
        const normalized = new Error(`Network error: Unable to reach the server. (${endpoint})`);
        normalized.original = error;
        throw normalized;
      }
      throw error;
    }
  }

  // Auth endpoints
  async login(credentials) {
    return this.request('/auth/login', {
      method: 'POST',
      headers: {
        'bypass-tunnel-reminder': 'true',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(credentials)
    });
  }

  async adminLogin(credentials) {
    return this.request('/auth/admin-login', {
      method: 'POST',
      headers: {
        'bypass-tunnel-reminder': 'true',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(credentials)
    });
  }

  async register(userData) {
    return this.request('/auth/register', {
      method: 'POST',
      headers: {
        'bypass-tunnel-reminder': 'true',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(userData)
    });
  }

  async getProfile() {
    return this.request('/auth/profile');
  }

  async updateProfile(profileData) {
    // Accept both FormData (multipart/form-data) and plain objects (JSON)
    const isFormData = profileData instanceof FormData;
    return this.request('/auth/profile', {
      method: 'PUT',
      body: isFormData ? profileData : JSON.stringify(profileData)
    });
  }

  async changePassword(passwordData) {
    return this.request('/auth/change-password', {
      method: 'PUT',
      body: JSON.stringify(passwordData)
    });
  }

  // ── Cross-Campus Student Club Network ────────────────────────────────────────

  async getUniversities() {
    return this.request('/cross-campus/universities');
  }

  async getCrossCampusClubs(params = {}) {
    const qs = new URLSearchParams(params).toString();
    return this.request(`/cross-campus/clubs${qs ? `?${qs}` : ''}`);
  }

  async getJointEvents(params = {}) {
    const qs = new URLSearchParams(params).toString();
    return this.request(`/cross-campus/events${qs ? `?${qs}` : ''}`);
  }

  async proposeJointEvent(eventData) {
    return this.request('/cross-campus/events', {
      method: 'POST',
      body: JSON.stringify(eventData),
    });
  }

  async registerForJointEvent(eventId) {
    return this.request(`/cross-campus/events/${eventId}/register`, {
      method: 'POST',
      body: JSON.stringify({ universityCode: 'DBU' }),
    });
  }

  async cancelJointEventRegistration(eventId) {
    return this.request(`/cross-campus/events/${eventId}/register`, {
      method: 'DELETE',
    });
  }

  // ── Co-Curricular Transcript & QR Attendance ───────────────────────────────────

  async getClubAttendanceEvents(clubId) {
    return this.request(`/attendance/events/${clubId}`);
  }

  async startEventAttendance(clubId, eventId, options = {}) {
    return this.request(`/attendance/events/${clubId}/${eventId}/start`, {
      method: 'POST',
      body: JSON.stringify(options),
    });
  }

  async closeAttendanceSession(sessionToken) {
    return this.request(`/attendance/sessions/${sessionToken}/close`, {
      method: 'POST',
    });
  }

  async getAttendanceSummary(sessionToken) {
    return this.request(`/attendance/sessions/${sessionToken}/summary`);
  }

  async generateAttendanceQR(sessionData) {
    return this.request('/attendance/generate-qr', {
      method: 'POST',
      body: JSON.stringify(sessionData),
    });
  }

  async scanAttendance(scanData) {
    return this.request('/attendance/scan', {
      method: 'POST',
      body: JSON.stringify(scanData),
    });
  }

  async getMyAttendance() {
    return this.request('/attendance/my-attendance');
  }

  async getHostedSessions() {
    return this.request('/attendance/hosted-sessions');
  }

  async getAttendanceRoster(sessionToken) {
    return this.request(`/attendance/sessions/${sessionToken}/roster`);
  }

  async getStudentTranscript(studentId) {
    return this.request(`/students/${studentId}/transcript`);
  }

  async getMyTranscript() {
    return this.request('/transcripts/me');
  }

  async recordTranscriptActivity(activityData) {
    return this.request('/transcripts/record', {
      method: 'POST',
      body: JSON.stringify(activityData),
    });
  }

  // ── Transparent Budgeting & Micro-Grants ──────────────────────────────────────

  async getBudgetLedger(params = {}) {
    const qs = new URLSearchParams(params).toString();
    return this.request(`/budget/ledger${qs ? `?${qs}` : ''}`);
  }

  async recordBudgetTransaction(transactionData) {
    return this.request('/budget/transactions', {
      method: 'POST',
      body: JSON.stringify(transactionData),
    });
  }

  async requestBudgetFunds(requestData) {
    return this.request('/budget/request-funds', {
      method: 'POST',
      body: JSON.stringify(requestData),
    });
  }

  async updateBudgetTransactionStatus(id, statusData) {
    return this.request(`/budget/transactions/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify(statusData),
    });
  }

  async getBudgetStats() {
    return this.request('/budget/stats');
  }

  async getMicroGrants(params = {}) {
    const qs = new URLSearchParams(params).toString();
    return this.request(`/grants${qs ? `?${qs}` : ''}`);
  }

  async getMyGrants() {
    return this.request('/grants/my-grants');
  }

  async applyForMicroGrant(grantData) {
    return this.request('/grants/apply', {
      method: 'POST',
      body: JSON.stringify(grantData),
    });
  }

  async updateGrantStatus(grantId, statusData) {
    return this.request(`/grants/${grantId}/status`, {
      method: 'PATCH',
      body: JSON.stringify(statusData),
    });
  }

  async getMicroGrantById(grantId) {
    return this.request(`/grants/${grantId}`);
  }


  // Complaints endpoints
  async getComplaints(params = {}) {
    const queryString = new URLSearchParams(params).toString();
    const endpoint = `/complaints${queryString ? `?${queryString}` : ''}`;
    const response = await this.request(endpoint);
    return response.complaints || response.data || response;
  }

  async getComplaint(id) {
    return this.request(`/complaints/${id}`);
  }

  async createComplaint(complaintData) {
    return this.request('/complaints', {
      method: 'POST',
      body: JSON.stringify(complaintData)
    });
  }

  async updateComplaintStatus(id, status) {
    return this.request(`/complaints/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status })
    });
  }

  async addComplaintResponse(id, responseData) {
    return this.request(`/complaints/${id}/responses`, {
      method: 'POST',
      body: JSON.stringify(responseData)
    });
  }

  async deleteComplaint(id) {
    if (!id || id === 'undefined') {
      throw new Error('Invalid complaint ID');
    }
    return this.request(`/complaints/${id}`, {
      method: 'DELETE'
    });
  }
  async getComplaintStats() {
    return this.request('/complaints/stats/overview');
  }

  // Public stats for student dashboard
  async getComplaintPublicStats() {
    return this.request('/complaints/public-stats');
  }

  async getBranches() {
    return this.request('/complaints/branches');
  }

  // Clubs endpoints
  async getClubs(params = {}) {
    const queryString = new URLSearchParams(params).toString();
    const endpoint = `/clubs${queryString ? `?${queryString}` : ''}`;
    const response = await this.request(endpoint);
    return response.clubs || response.data || response;
  }

  async getClub(id) {
    if (typeof id === 'string' && id.startsWith('fallback-')) {
      return null;
    }
    const response = await this.request(`/clubs/${id}`);
    return response.club || response;
  }

  async createClub(clubData) {
    return this.request('/clubs', {
      method: 'POST',
      body: JSON.stringify(clubData)
    });
  }

  async updateClub(id, clubData) {
    return this.request(`/clubs/${id}`, {
      method: 'PUT',
      body: JSON.stringify(clubData)
    });
  }

  async deleteClub(id) {
    return this.request(`/clubs/${id}`, {
      method: 'DELETE'
    });
  }

  async getClubCount() {
    const response = await this.request('/clubs?limit=1');
    return response.total || 0;
  }

  async joinClub(id, joinData) {
    return this.request(`/clubs/${id}/join`, {
      method: 'POST',
      body: JSON.stringify(joinData)
    });
  }

  async leaveClub(id) {
    return this.request(`/clubs/${id}/leave`, {
      method: 'POST'
    });
  }

  async withdrawClubApplication(id) {
    return this.request(`/clubs/${id}/withdraw`, {
      method: 'POST'
    });
  }

  async getMyClubMemberships() {
    return this.request('/clubs/my-memberships');
  }

  async getClubJoinRequests(id) {
    return this.request(`/clubs/${id}/join-requests`);
  }

  async toggleClubApproval(id, requireApproval) {
    return this.request(`/clubs/${id}/toggle-approval`, {
      method: 'PATCH',
      body: JSON.stringify(requireApproval !== undefined ? { requireApproval } : {})
    });
  }

  // ── Club Proposals API ──
  async submitClubProposal(data) {
    return this.request('/club-proposals', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  async getClubProposalStatus(referenceId) {
    return this.request(`/club-proposals/status/${encodeURIComponent(referenceId)}`);
  }

  async getClubProposals(params = {}) {
    const searchParams = new URLSearchParams();
    if (params.status) searchParams.append('status', params.status);
    if (params.category) searchParams.append('category', params.category);
    if (params.search) searchParams.append('search', params.search);
    if (params.page) searchParams.append('page', params.page);
    if (params.limit) searchParams.append('limit', params.limit);
    const queryString = searchParams.toString();
    return this.request(`/club-proposals${queryString ? '?' + queryString : ''}`);
  }

  async getClubProposal(id) {
    return this.request(`/club-proposals/${id}`);
  }

  async updateClubProposalStatus(id, updateData) {
    return this.request(`/club-proposals/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify(updateData)
    });
  }

  async addClubProposalNote(id, note) {
    return this.request(`/club-proposals/${id}/notes`, {
      method: 'POST',
      body: JSON.stringify({ note })
    });
  }

  async createClubFromProposal(id, clubData = {}) {
    return this.request(`/club-proposals/${id}/create-club`, {
      method: 'POST',
      body: JSON.stringify(clubData)
    });
  }

  async approveClubMember(clubId, memberId) {
    return this.request(`/clubs/${clubId}/members/${memberId}/approve`, {
      method: 'PATCH'
    });
  }

  async rejectClubMember(clubId, memberId, reason = '') {
    return this.request(`/clubs/${clubId}/members/${memberId}/reject`, {
      method: 'PATCH',
      ...(reason && reason.trim() ? { body: JSON.stringify({ reason: reason.trim() }) } : {})
    });
  }

  async restrictClubMember(clubId, memberId, status, reason) {
    return this.request(`/clubs/${clubId}/members/${memberId}/restrict`, {
      method: 'PATCH',
      body: JSON.stringify({ status, reason })
    });
  }

  async removeClubMember(clubId, memberId) {
    return this.request(`/clubs/${clubId}/members/${memberId}`, {
      method: 'DELETE'
    });
  }

  async getClubStats() {
    return this.request('/clubs/stats/overview');
  }

  async getClubPerformance() {
    return this.request('/clubs/performance');
  }

  async assignClubLeader(clubId, userId) {
    return this.request(`/clubs/${clubId}/assign-leader`, {
      method: 'PATCH',
      body: JSON.stringify({ userId })
    });
  }

  async assignClubOfficerRole(clubId, roleKey, userId) {
    return this.request(`/clubs/${clubId}/leadership-roles`, {
      method: 'PATCH',
      body: JSON.stringify({ roleKey, userId: userId || null })
    });
  }

  // ── Club Projects ──────────────────────────────────────────────────────────

  async getClubProjects(clubId) {
    const response = await this.request(`/clubs/${clubId}/projects`);
    return response.projects || [];
  }

  async getClubProject(clubId, projectId) {
    const response = await this.request(`/clubs/${clubId}/projects/${projectId}`);
    return response.project || response;
  }

  async createClubProject(clubId, projectData) {
    const response = await this.request(`/clubs/${clubId}/projects`, {
      method: 'POST',
      body: JSON.stringify(projectData),
    });
    return response.project || response;
  }

  async updateClubProject(clubId, projectId, projectData) {
    const response = await this.request(`/clubs/${clubId}/projects/${projectId}`, {
      method: 'PATCH',
      body: JSON.stringify(projectData),
    });
    return response.project || response;
  }

  async deleteClubProject(clubId, projectId) {
    return this.request(`/clubs/${clubId}/projects/${projectId}`, {
      method: 'DELETE',
    });
  }

  // ── Project Tasks ──────────────────────────────────────────────────────────

  async getProjectTasks(clubId, projectId) {
    const response = await this.request(`/clubs/${clubId}/projects/${projectId}/tasks`);
    return response.tasks || [];
  }

  async getProjectTask(clubId, projectId, taskId) {
    const response = await this.request(`/clubs/${clubId}/projects/${projectId}/tasks/${taskId}`);
    return response.task || response;
  }

  async createProjectTask(clubId, projectId, taskData) {
    const response = await this.request(`/clubs/${clubId}/projects/${projectId}/tasks`, {
      method: 'POST',
      body: JSON.stringify(taskData),
    });
    return response.task || response;
  }

  async updateProjectTask(clubId, projectId, taskId, taskData) {
    const response = await this.request(`/clubs/${clubId}/projects/${projectId}/tasks/${taskId}`, {
      method: 'PATCH',
      body: JSON.stringify(taskData),
    });
    return response.task || response;
  }

  async deleteProjectTask(clubId, projectId, taskId) {
    return this.request(`/clubs/${clubId}/projects/${projectId}/tasks/${taskId}`, {
      method: 'DELETE',
    });
  }


  async submitClubReport(clubId, reportData) {
    const isFormData = reportData && typeof reportData.append === 'function';
    return this.request(`/reports/club/${clubId}`, {
      method: 'POST',
      body: isFormData ? reportData : JSON.stringify(reportData)
    });
  }

  async getClubReports(clubId) {
    const response = await this.request(`/reports/club/${clubId}`);
    return response.reports || [];
  }

  async getPendingReports() {
    const response = await this.request('/reports/pending');
    return response.reports || [];
  }

  async getPendingManagerReports(clubId) {
    const response = await this.request(`/reports/club/${clubId}/pending-manager`);
    return response.reports || [];
  }

  async reviewReport(reportId, reviewData) {
    return this.request(`/reports/${reportId}/review`, {
      method: 'PATCH',
      body: JSON.stringify(reviewData)
    });
  }

  async approveReport(reportId, reviewData) {
    return this.request(`/reports/${reportId}/approve`, {
      method: 'PUT',
      body: JSON.stringify(reviewData)
    });
  }

  async returnReport(reportId, reviewData) {
    return this.request(`/reports/${reportId}/return`, {
      method: 'PUT',
      body: JSON.stringify(reviewData)
    });
  }

  async getInboxReports() {
    const response = await this.request('/reports/inbox');
    return response.reports || [];
  }

  async deleteReport(reportId) {
    return this.request(`/reports/${reportId}`, {
      method: 'DELETE'
    });
  }

  // ── Event Evidence & Impact ───────────────────────────────────────────────
  
  async updateEventOutcomeReport(reportId, reportData) {
    const isFormData = reportData && typeof reportData.append === 'function';
    return this.request(`/reports/${reportId}`, {
      method: 'PATCH',
      body: isFormData ? reportData : JSON.stringify(reportData)
    });
  }

  async submitEventOutcomeReport(reportId) {
    return this.request(`/reports/${reportId}/submit`, {
      method: 'PATCH'
    });
  }

  async getEventTransactions(clubId, eventId) {
    const response = await this.request(`/clubs/${clubId}/events/${eventId}/transactions`);
    return response.transactions || [];
  }

  // Public stats for student dashboard
  async getClubPublicStats() {
    return this.request('/clubs/public-stats');
  }

  // Elections endpoints
  async getElections(params = {}) {
    const queryString = new URLSearchParams(params).toString();
    const endpoint = `/elections${queryString ? `?${queryString}` : ''}`;
    const response = await this.request(endpoint);
    return response.elections || response.data || response;
  }

  async getElection(id) {
    return this.request(`/elections/${id}`);
  }

  async createElection(electionData) {
    return this.request('/elections', {
      method: 'POST',
      body: JSON.stringify(electionData)
    });
  }

  async updateElection(id, electionData) {
    return this.request(`/elections/${id}`, {
      method: 'PUT',
      body: JSON.stringify(electionData)
    });
  }

  async deleteElection(id) {
    return this.request(`/elections/${id}`, {
      method: 'DELETE'
    });
  }

  // Messaging Endpoints
  async submitClubMessage(clubId, content) {
    return this.request(`/messages/club/${clubId}`, {
      method: 'POST',
      body: JSON.stringify({ content })
    });
  }

  async getClubInbox(clubId) {
    const response = await this.request(`/messages/club/${clubId}`);
    return response.messages || [];
  }

  async replyToClubMessage(msgId, responseText) {
    return this.request(`/messages/${msgId}/reply`, {
      method: 'PATCH',
      body: JSON.stringify({ response: responseText })
    });
  }

  async getCommunicationLog() {
    const response = await this.request('/messages/log');
    return response.messages || [];
  }

  async voteInElection(electionId, candidateId) {
    return this.request(`/elections/${electionId}/vote`, {
      method: 'POST',
      body: JSON.stringify({ candidateId })
    });
  }

  async announceElectionResults(id) {
    return this.request(`/elections/${id}/announce`, {
      method: 'POST'
    });
  }

  async getElectionStats() {
    return this.request('/elections/stats/overview');
  }

  // Public stats for student dashboard
  async getElectionPublicStats() {
    return this.request('/elections/public-stats');
  }

  // Posts endpoints
  async getPosts(params = {}) {
    const queryString = new URLSearchParams(params).toString();
    const endpoint = `/posts${queryString ? `?${queryString}` : ''}`;
    const response = await this.request(endpoint);
    return response.posts || response.data || response;
  }

  async getPost(id) {
    return this.request(`/posts/${id}`);
  }

  async createPost(postData) {
    return this.request('/posts', {
      method: 'POST',
      body: JSON.stringify(postData)
    });
  }

  async updatePost(id, postData) {
    return this.request(`/posts/${id}`, {
      method: 'PUT',
      body: JSON.stringify(postData)
    });
  }

  async deletePost(id) {
    return this.request(`/posts/${id}`, {
      method: 'DELETE'
    });
  }

  async likePost(id) {
    return this.request(`/posts/${id}/like`, {
      method: 'POST'
    });
  }

  async addComment(id, commentData) {
    return this.request(`/posts/${id}/comments`, {
      method: 'POST',
      body: JSON.stringify(commentData)
    });
  }

  async registerForEvent(id) {
    return this.request(`/posts/${id}/register`, {
      method: 'POST'
    });
  }

  async getPostStats() {
    return this.request('/posts/stats/overview');
  }

  // Contact endpoints
  async submitContact(contactData) {
    return this.request('/contact', {
      method: 'POST',
      body: JSON.stringify(contactData)
    });
  }

  async getContacts(params = {}) {
    const queryString = new URLSearchParams(params).toString();
    const endpoint = `/contact${queryString ? `?${queryString}` : ''}`;
    return this.request(endpoint);
  }

  async getContact(id) {
    return this.request(`/contact/${id}`);
  }

  async updateContactStatus(id, statusData) {
    return this.request(`/contact/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify(statusData)
    });
  }

  async replyToContact(id, replyData) {
    return this.request(`/contact/${id}/reply`, {
      method: 'POST',
      body: JSON.stringify(replyData)
    });
  }

  async getContactStats() {
    return this.request('/contact/stats/overview');
  }

  // Users endpoints (Admin only)
  async getUsers(params = {}) {
    const queryString = new URLSearchParams(params).toString();
    const endpoint = `/users${queryString ? `?${queryString}` : ''}`;
    return this.request(endpoint);
  }

  async getUser(id) {
    return this.request(`/users/${id}`);
  }

  async updateUser(id, userData) {
    return this.request(`/users/${id}`, {
      method: 'PUT',
      body: JSON.stringify(userData)
    });
  }

  async assignCampusAdmin(id, payload) {
    return this.request(`/users/${id}/campus-admin`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    });
  }

  async createUser(userData) {
    return this.request('/users', {
      method: 'POST',
      body: JSON.stringify(userData)
    });
  }

  async deleteUser(id) {
    return this.request(`/users/${id}`, {
      method: 'DELETE'
    });
  }

  async getUserStats() {
    return this.request('/users/stats/overview');
  }

  // Public stats for student dashboard
  async getUserPublicStats() {
    return this.request('/users/public-stats');
  }

  async resetUserPassword(id, passwordData) {
    return this.request(`/users/${id}/reset-password`, {
      method: 'POST',
      body: JSON.stringify(passwordData)
    });
  }

  async unlockUser(id) {
    return this.request(`/users/${id}/unlock`, {
      method: 'POST'
    });
  }

  // Contact form submission
  async submitContactForm(contactData) {
    return this.request('/contact', {
      method: 'POST',
      body: JSON.stringify(contactData)
    });
  }

  // AI Assistant Endpoints
  async sendChatMessage(message, conversationId = null) {
    const payload = { message };
    if (conversationId) payload.conversationId = conversationId;
    return this.request('/ai/chat', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  // ── CLUB LIVE CHECK-IN & CERTIFICATION UPGRADE ──
  async checkInClub(checkInData) {
    return this.request('/clubs/checkin', {
      method: 'POST',
      body: JSON.stringify(checkInData)
    });
  }

  async createClubEvent(clubId, eventData) {
    return this.request(`/clubs/${clubId}/events`, {
      method: 'POST',
      body: JSON.stringify(eventData)
    });
  }

  async updateClubEvent(clubId, eventId, eventData) {
    return this.request(`/clubs/${clubId}/events/${eventId}`, {
      method: 'PATCH',
      body: JSON.stringify(eventData)
    });
  }

  async submitClubEvent(clubId, eventId) {
    return this.request(`/clubs/${clubId}/events/${eventId}/submit`, {
      method: 'PATCH'
    });
  }

  async reviewClubEvent(clubId, eventId, status, rejectionReason = null) {
    return this.request(`/clubs/${clubId}/events/${eventId}/review`, {
      method: 'PATCH',
      body: JSON.stringify({ status, rejectionReason })
    });
  }

  async startCheckInSession(clubId, eventId) {
    return this.request(`/clubs/${clubId}/events/${eventId}/checkin/start`, {
      method: 'POST'
    });
  }

  async endCheckInSession(clubId, eventId) {
    return this.request(`/clubs/${clubId}/events/${eventId}/checkin/end`, {
      method: 'POST'
    });
  }

  async verifyCertificateEligibility(clubId, userId) {
    const query = userId ? `?userId=${userId}` : '';
    return this.request(`/clubs/${clubId}/certificate/verify${query}`);
  }

  async toggleCertificateDownload(clubId, enabled) {
    return this.request(`/clubs/${clubId}/toggle-certificates`, {
      method: 'POST',
      body: JSON.stringify(typeof enabled === 'boolean' ? { enabled } : {})
    });
  }

  async setClubCertificateIssuanceEnabled(clubId, enabled) {
    return this.toggleCertificateDownload(clubId, enabled);
  }

  // ── Global Admin Template Repository ──────────────────────────────────────

  /** Fetch all uploaded admin templates (accessible to all logged-in users) */
  async getTemplates() {
    return this.request('/templates');
  }

  /**
   * Upload a new template PDF (Admin only).
   * @param {FormData} formData  Must contain: file (PDF), title, description, category
   */
  async uploadTemplate(formData) {
    return this.request('/templates/upload', {
      method: 'POST',
      body: formData,
    });
  }

  /** Delete a template by ID (Admin only) */
  async deleteTemplate(id) {
    return this.request(`/templates/${id}`, { method: 'DELETE' });
  }

  /** Delete a directive by ID (Admin/Coordinator only) */
  async deleteDirective(id) {
    return this.deletePost(id);
  }

  // ── Leadership Departments ─────────────────────────────────────────────────

  /** Fetch all top-level leadership departments (public) */
  async getDepartments() {
    return this.request('/departments');
  }

  /** Create a new top-level leadership branch (Admin only) */
  async createDepartment(data) {
    return this.request('/departments', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  /** Delete a leadership department by ID (Admin only) */
  async deleteDepartment(id) {
    return this.request(`/departments/${id}`, { method: 'DELETE' });
  }

  /** Fetch the current Student Union President (priority=1 in student_union group) */
  async getStudentUnionPresident() {
    const res = await this.request('/leadership/group/student_union');
    if (res?.success && Array.isArray(res.profiles)) {
      // Sorted by priority asc — priority 1 = President
      return res.profiles.find(p => p.priority === 1) || res.profiles[0] || null;
    }
    return null;
  }

  /** Fetch all active Student Union officers sorted by priority (1=President, 2=VP, 3=Secretary…) */
  async getStudentUnionOfficers() {
    const res = await this.request('/leadership/group/student_union');
    if (res?.success && Array.isArray(res.profiles)) {
      return res.profiles
        .filter(p => p.isActive !== false)
        .sort((a, b) => (a.priority || 99) - (b.priority || 99));
    }
    return [];
  }

  /** Fetch active staff records from the Student Services directory. */
  async getStudentServiceOfficers() {
    const res = await this.request('/leadership/group/student_services');
    if (res?.success && Array.isArray(res.profiles)) {
      return res.profiles
        .filter(p => p.isActive !== false)
        .sort((a, b) => (a.priority || 99) - (b.priority || 99));
    }
    return [];
  }

  // ── System Configuration ──────────────────────────────────────────────────

  /** Fetch global system config (public — no auth needed) */
  async getSystemConfig() {
    return this.request('/config');
  }

  /** Toggle election portal visibility (Admin only) */
  async toggleElectionVisibility() {
    return this.request('/config/toggle-election', { method: 'POST' });
  }

  /** Toggle any feature visibility (Admin only) */
  async toggleFeatureVisibility(key) {
    return this.request(`/config/toggle/${key}`, { method: 'POST' });
  }


  /** Toggle a certificate rule (Required ↔ Optional) (Club Admin only) */
  async toggleCertRule(key) {
    return this.request(`/config/toggle-cert-rule/${key}`, { method: 'POST' });
  }

  // ── Certificate Verification System ───────────────────────────────────────

  /**
   * Submit a certificate request (or return an existing request/certificate).
   * An administrator must review and release new requests before member access.
   */
  async issueCertificate(payload) {
    try {
      return await this.request('/certificates/issue', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    } catch (error) {
      const missing = error?.response?.data?.missing;
      if (Array.isArray(missing) && missing.length > 0) {
        error.message = `${error.message}: ${missing.join('; ')}`;
      }
      throw error;
    }
  }

  /**
   * Public verification — no auth headers sent.
   * Called from the /verify page; safe for public use.
   */
  async verifyCertificatePublic(certNumber) {
    const url = `${this.baseURL}/certificates/verify/${encodeURIComponent(certNumber)}`;
    const res = await fetch(url, {
      headers: {
        'bypass-tunnel-reminder': 'true'
      }
    });
    return res.json();
  }

  /** Admin: list all certificates with optional filters */
  async getCertificates({ search = '', status = '', page = 1, limit = 30 } = {}) {
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (status) params.set('status', status);
    params.set('page', page);
    params.set('limit', limit);
    return this.request(`/certificates?${params.toString()}`);
  }

  /** Admin: revoke a certificate */
  async revokeCertificate(certificateNumber, reason = '') {
    return this.request('/certificates/revoke', {
      method: 'POST',
      body: JSON.stringify({ certificateNumber, reason }),
    });
  }

  /** Admin: release a reviewed pending certificate to its member */
  async releaseCertificate(certificateNumber) {
    return this.request('/certificates/release', {
      method: 'POST',
      body: JSON.stringify({ certificateNumber }),
    });
  }

  /** Admin: reactivate a revoked certificate */
  async reactivateCertificate(certificateNumber) {
    return this.request('/certificates/reactivate', {
      method: 'POST',
      body: JSON.stringify({ certificateNumber }),
    });
  }

  /** Get all certificates for a specific student (own or admin) */
  async getStudentCertificates(studentId) {
    return this.request(`/certificates/student/${studentId}`);
  }

  /** Get certificate records for a club the current user is authorized to manage */
  async getClubCertificates(clubId) {
    return this.request(`/certificates/club/${clubId}`);
  }

  // ── Club Announcements ────────────────────────────────────────────────────
  
  async getClubAnnouncements(clubId, params = {}) {
    const qs = new URLSearchParams(params).toString();
    return this.request(`/clubs/${clubId}/announcements${qs ? `?${qs}` : ''}`);
  }

  async createClubAnnouncement(clubId, announcementData) {
    return this.request(`/clubs/${clubId}/announcements`, {
      method: 'POST',
      body: JSON.stringify(announcementData),
    });
  }

  async updateClubAnnouncement(clubId, announcementId, updateData) {
    return this.request(`/clubs/${clubId}/announcements/${announcementId}`, {
      method: 'PATCH',
      body: JSON.stringify(updateData),
    });
  }

  async deleteClubAnnouncement(clubId, announcementId) {
    return this.request(`/clubs/${clubId}/announcements/${announcementId}`, {
      method: 'DELETE',
    });
  }

  async acknowledgeAnnouncement(clubId, announcementId) {
    return this.request(`/clubs/${clubId}/announcements/${announcementId}/acknowledge`, {
      method: 'PATCH',
    });
  }

  // ── Club Posts (Publishing System) ──────────────────────────────────────────

  async createClubPost(clubId, postData) {
    const isFormData = postData && typeof postData.append === 'function';
    return this.request(`/clubs/${clubId}/posts`, {
      method: 'POST',
      body: isFormData ? postData : JSON.stringify(postData),
    });
  }

  async getClubPosts(clubId, params = {}) {
    const qs = new URLSearchParams(params).toString();
    return this.request(`/clubs/${clubId}/posts${qs ? `?${qs}` : ''}`);
  }

  async editClubPost(clubId, postId, postData) {
    const isFormData = postData && typeof postData.append === 'function';
    return this.request(`/clubs/${clubId}/posts/${postId}`, {
      method: 'PUT',
      body: isFormData ? postData : JSON.stringify(postData),
    });
  }

  async deleteClubPost(clubId, postId) {
    return this.request(`/clubs/${clubId}/posts/${postId}`, {
      method: 'DELETE',
    });
  }

  async publishClubPost(clubId, postId) {
    return this.request(`/clubs/${clubId}/posts/${postId}/publish`, {
      method: 'PUT',
    });
  }

  async unpublishClubPost(clubId, postId) {
    return this.request(`/clubs/${clubId}/posts/${postId}/unpublish`, {
      method: 'PUT',
    });
  }

  async requestClubPostFeature(clubId, postId) {
    return this.request(`/clubs/${clubId}/posts/${postId}/request-feature`, {
      method: 'PUT',
    });
  }

  // ── Carousel & Moderation ──────────────────────────────────────────────────

  async getCarouselSlides() {
    return this.request('/carousel/get');
  }

  async getAllCarouselSlides() {
    return this.request('/carousel/all');
  }

  async createCarouselSlide(slideData) {
    const isFormData = slideData && typeof slideData.append === 'function';
    return this.request('/carousel/upload', {
      method: 'POST',
      body: isFormData ? slideData : JSON.stringify(slideData),
    });
  }

  async updateCarouselSlide(id, slideData) {
    const isFormData = slideData && typeof slideData.append === 'function';
    return this.request(`/carousel/${id}`, {
      method: 'PATCH',
      body: isFormData ? slideData : JSON.stringify(slideData),
    });
  }

  async reorderCarouselSlides(slideIds) {
    return this.request('/carousel/reorder', {
      method: 'PATCH',
      body: JSON.stringify({ slideIds }),
    });
  }

  async deleteCarouselSlide(id) {
    return this.request(`/carousel/${id}`, {
      method: 'DELETE',
    });
  }

  async getPostModerationQueue(status = 'all') {
    const qs = status && status !== 'all' ? `?status=${encodeURIComponent(status)}` : '';
    return this.request(`/posts/moderation/queue${qs}`);
  }

  async moderatePost(postId, action, note = '') {
    return this.request(`/posts/${postId}/moderate`, {
      method: 'PATCH',
      body: JSON.stringify({ action, note }),
    });
  }

  // --- HANDOVER ---
  async getClubHandovers(clubId) {
    return this.request(`/handover/club/${clubId}`);
  }

  async getHandover(id) {
    return this.request(`/handover/${id}`);
  }

  async createHandover(clubId, data) {
    return this.request(`/handover/club/${clubId}`, {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  async updateHandover(id, data) {
    return this.request(`/handover/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data)
    });
  }

  async submitHandover(id) {
    return this.request(`/handover/${id}/submit`, {
      method: 'PATCH'
    });
  }

  async acceptHandover(id) {
    return this.request(`/handover/${id}/accept`, {
      method: 'PATCH'
    });
  }

  // --- RENEWALS ---
  async getAllRenewals() {
    return this.request('/renewals');
  }

  async getClubRenewals(clubId) {
    return this.request(`/renewals/club/${clubId}`);
  }

  async getRenewal(id) {
    return this.request(`/renewals/${id}`);
  }

  async createRenewal(clubId, data) {
    return this.request(`/renewals/club/${clubId}`, {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  async updateRenewal(id, data) {
    return this.request(`/renewals/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data)
    });
  }

  async submitRenewal(id) {
    return this.request(`/renewals/${id}/submit`, {
      method: 'PATCH'
    });
  }

  async approveRenewal(id) {
    return this.request(`/renewals/${id}/approve`, {
      method: 'PATCH'
    });
  }

  async returnRenewal(id, coordinatorFeedback) {
    return this.request(`/renewals/${id}/return`, {
      method: 'PATCH',
      body: JSON.stringify({ coordinatorFeedback })
    });
  }

  // --- RESOURCES (Priority #7) ---
  async getResources() {
    return this.request('/resources');
  }

  async checkResourceAvailability(resourceId, startTime, endTime) {
    const params = new URLSearchParams({ startTime, endTime });
    return this.request(`/resources/${resourceId}/availability?${params.toString()}`);
  }

  // --- CAMPUS EVENTS & STUDENT DISCOVERY (Priority #9) ---
  async getUpcomingEvents() {
    return this.request('/clubs/events/upcoming');
  }

  async getMyUpcomingEvents() {
    return this.request('/clubs/events/my-upcoming');
  }

  // --- PROPOSAL SUBMISSION & PRESIDENT MANAGEMENT ---
  async getProposalStatus() {
    return this.request('/proposals/my-status');
  }

  async verifyCandidateExamCode(examCode, position = 'Sira Asfetsami', studentId = null) {
    return this.request('/proposals/verify-candidate', {
      method: 'POST',
      body: JSON.stringify({
        examCode,
        position: position || 'Sira Asfetsami',
        studentId: studentId || undefined,
      }),
    });
  }

  async getProposalDeadline() {
    return this.request('/proposals/deadline');
  }

  async submitProposal(formData) {
    return this.request('/proposals', {
      method: 'POST',
      body: formData,
    });
  }

  async updateProposalDeadline(deadlineData) {
    return this.request('/proposals/president/deadline', {
      method: 'PUT',
      body: JSON.stringify(deadlineData),
    });
  }

  async getPresidentProposalDashboard() {
    return this.request('/proposals/president/dashboard');
  }

  async downloadReportFile(fileUrlOrName, fileName) {
    const rawName = String(fileUrlOrName || '').split('/').pop();
    if (!rawName) throw new Error('No report file available.');
    const url = `${this.baseURL}/reports/download/${encodeURIComponent(rawName)}`;
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    const token = localStorage.getItem('token') || user.token;
    const response = await fetch(url, {
      headers: {
        'bypass-tunnel-reminder': 'true',
        ...(token && { Authorization: `Bearer ${token}` }),
      },
    });
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.message || 'Failed to download report file.');
    }
    const blob = await response.blob();
    const downloadUrl = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = fileName || rawName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(downloadUrl);
  }

  async downloadProposalFile(proposalId, version, fileName) {
    const url = `${this.baseURL}/proposals/download/${proposalId}${version ? `?version=${version}` : ''}`;
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    const token = localStorage.getItem('token') || user.token;
    const response = await fetch(url, {
      headers: {
        'bypass-tunnel-reminder': 'true',
        ...(token && { Authorization: `Bearer ${token}` }),
      },
    });
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.message || 'Failed to download proposal PDF file.');
    }
    const blob = await response.blob();
    const downloadUrl = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = fileName || 'candidate-proposal.pdf';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(downloadUrl);
  }

  async deleteProposal(proposalId) {
    return this.request(`/proposals/${proposalId}`, {
      method: 'DELETE',
    });
  }

  async toggleCandidateStatus(examCodeOrData, active) {
    let payload = {};
    if (typeof examCodeOrData === 'object' && examCodeOrData !== null) {
      payload = examCodeOrData;
    } else {
      payload = { examCode: examCodeOrData, active };
    }
    return this.request('/proposals/president/candidate-status', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  }

  async toggleCandidateResubmitPermission(data) {
    return this.request('/proposals/president/candidate-resubmit-permission', {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async editCandidateMapping(mappingData) {
    return this.request('/proposals/president/candidate-mapping', {
      method: 'PUT',
      body: JSON.stringify(mappingData),
    });
  }

  async evaluateProposalWithAi(proposalId) {
    return this.request(`/proposals/${proposalId}/ai-evaluate`, {
      method: 'POST',
    });
  }

  async saveProposalScore(proposalId, scoreData) {
    return this.request(`/proposals/${proposalId}/score`, {
      method: 'PUT',
      body: JSON.stringify(scoreData),
    });
  }
}

export const apiService = new ApiService();
