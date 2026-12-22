import { useCallback, useEffect, useMemo, useState } from 'react';
import { getCategories, getFeedback, updateFeedbackStatus } from '../services/feedbackService.js';
import { supabase } from '../services/supabaseClient.js';

const STATUSES = ['Pending', 'Under Review', 'Resolved'];

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-PH', {
    month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit',
  }).format(date);
}

function StatusBadge({ status }) {
  return <span className={`status-badge status-${status?.toLowerCase().replaceAll(' ', '-')}`}>{status || 'Pending'}</span>;
}

function AdminDashboardPage({ session, onLogout }) {
  const [feedback, setFeedback] = useState([]);
  const [dashboardStats, setDashboardStats] = useState(null);
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [archivedView, setArchivedView] = useState(false);
  const [archiveDialog, setArchiveDialog] = useState(false);
  const [archiveReason, setArchiveReason] = useState('');
  const [selected, setSelected] = useState(null);
  const [statusUpdate, setStatusUpdate] = useState('');
  const [adminNote, setAdminNote] = useState('');
  const [categoryUpdate, setCategoryUpdate] = useState('');
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState('');

  const accessToken = session?.access_token;

  const loadDashboard = useCallback(async (filters = {}) => {
    if (!accessToken) return;
    setLoading(true);
    setError('');
    try {
      const [categoryResult, feedbackResult] = await Promise.all([
        getCategories(),
        getFeedback(accessToken, filters),
      ]);
      setCategories(categoryResult.categories || []);
      setFeedback(feedbackResult.feedback || []);
      setDashboardStats(feedbackResult.stats || null);
    } catch (requestError) {
      if (requestError.status === 401 || requestError.status === 403) {
        setError('Your administrator session is no longer valid. Please sign in again.');
        await supabase?.auth.signOut();
        onLogout();
        return;
      }
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, [accessToken, onLogout]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const stats = useMemo(() => dashboardStats ? ({
    total: dashboardStats.total,
    pending: dashboardStats.Pending,
    review: dashboardStats['Under Review'],
    resolved: dashboardStats.Resolved,
  }) : ({
    total: feedback.length,
    pending: feedback.filter((item) => item.status === 'Pending').length,
    review: feedback.filter((item) => item.status === 'Under Review').length,
    resolved: feedback.filter((item) => item.status === 'Resolved').length,
  }), [dashboardStats, feedback]);

  function applyFilters(event) {
    event?.preventDefault();
    loadDashboard({ search, status: statusFilter, categoryId: categoryFilter, archived: archivedView });
  }

  function clearFilters() {
    setSearch('');
    setStatusFilter('');
    setCategoryFilter('');
    loadDashboard({ archived: archivedView });
  }

  function openDetails(item) {
    setSelected(item);
    setStatusUpdate(item.status || 'Pending');
    setAdminNote('');
    setCategoryUpdate(item.category?.id || categories.find((category) => category.name === item.category?.name)?.id || '');
  }

  async function saveUpdate(event) {
    event.preventDefault();
    if (!selected || !statusUpdate) return;

    setUpdating(true);
    setError('');
    try {
      const body = { status: statusUpdate, admin_note: adminNote.trim() || null };
      if (categoryUpdate) body.category_id = categoryUpdate;
      await updateFeedbackStatus(accessToken, selected.id, body);
      await loadDashboard({ search, status: statusFilter, categoryId: categoryFilter });
      setSelected((current) => current ? {
        ...current,
        status: statusUpdate,
        category: categories.find((category) => category.id === categoryUpdate) || current.category,
        history: [
          ...(current.history || []),
          { id: `local-${Date.now()}`, status: statusUpdate, admin_note: adminNote.trim() || null, created_at: new Date().toISOString() },
        ],
      } : null);
      setAdminNote('');
    } catch (requestError) {
      if (requestError.status === 401 || requestError.status === 403) {
        await supabase?.auth.signOut();
        onLogout();
      } else {
        setError(requestError.message);
      }
    } finally {
      setUpdating(false);
    }
  }

  function switchView(isArchived) {
    setArchivedView(isArchived);
    setSelected(null);
    setSearch('');
    setStatusFilter('');
    setCategoryFilter('');
    loadDashboard({ archived: isArchived });
  }

  async function confirmArchive() {
    const reason = archiveReason.trim();
    if (!selected || !reason) {
      setError('An archive reason is required.');
      return;
    }

    setUpdating(true);
    setError('');
    try {
      await updateFeedbackStatus(accessToken, selected.id, { action: 'archive', reason });
      setArchiveDialog(false);
      setArchiveReason('');
      await loadDashboard({ search, status: statusFilter, categoryId: categoryFilter, archived: false });
      setSelected(null);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setUpdating(false);
    }
  }

  async function restoreFeedback() {
    if (!selected) return;
    if (!window.confirm('Restore this feedback to the active list?')) return;

    setUpdating(true);
    setError('');
    try {
      await updateFeedbackStatus(accessToken, selected.id, { action: 'restore' });
      await loadDashboard({ search, status: statusFilter, categoryId: categoryFilter, archived: true });
      setSelected(null);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setUpdating(false);
    }
  }

  async function handleLogout() {
    await supabase?.auth.signOut();
    onLogout();
  }

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <div className="admin-brand"><span>CV</span><strong>CampusVoice</strong></div>
        <nav className="admin-nav" aria-label="Administrator navigation">
          <button className="admin-nav-item active" type="button"><span aria-hidden="true">▦</span> Dashboard</button>
        </nav>
        <div className="admin-sidebar-footer">
          <div className="admin-user">
            <span>{session?.user?.email?.charAt(0)?.toUpperCase() || 'A'}</span>
            <div><strong>Administrator</strong><small>{session?.user?.email || ''}</small></div>
          </div>
          <button className="logout-button" type="button" onClick={handleLogout}>Logout</button>
        </div>
      </aside>

      <main className="admin-main">
        <header className="admin-topbar">
          <div>
            <p className="admin-eyebrow">MEDINA COLLEGE</p>
            <h1>Feedback Dashboard</h1>
          </div>
          <button className="admin-mobile-logout" type="button" onClick={handleLogout}>Logout</button>
        </header>

        {error && <div className="admin-alert" role="alert">{error}</div>}

        <section className="stat-grid" aria-label="Feedback statistics">
          <article className="stat-card"><span className="stat-icon total">≡</span><div><p>Total feedback</p><strong>{stats.total}</strong></div></article>
          <article className="stat-card"><span className="stat-icon pending">◷</span><div><p>Pending</p><strong>{stats.pending}</strong></div></article>
          <article className="stat-card"><span className="stat-icon review">◉</span><div><p>Under Review</p><strong>{stats.review}</strong></div></article>
          <article className="stat-card"><span className="stat-icon resolved">✓</span><div><p>Resolved</p><strong>{stats.resolved}</strong></div></article>
        </section>

        <section className="feedback-panel">
          <div className="feedback-panel-heading">
            <div><p>SUBMISSIONS</p><h2>Feedback list</h2></div>
            <span>{feedback.length} {feedback.length === 1 ? 'record' : 'records'}</span>
          </div>

          <div className="archive-tabs" role="tablist" aria-label="Feedback view">
            <button type="button" role="tab" aria-selected={!archivedView} className={!archivedView ? 'active' : ''} onClick={() => switchView(false)}>Active feedback</button>
            <button type="button" role="tab" aria-selected={archivedView} className={archivedView ? 'active' : ''} onClick={() => switchView(true)}>Archived feedback</button>
          </div>

          <form className="filter-bar" onSubmit={applyFilters}>
            <label className="search-field">
              <span aria-hidden="true">⌕</span>
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search feedback…" />
            </label>
            <select value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)} aria-label="Filter by category">
              <option value="">All categories</option>
              {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
            </select>
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} aria-label="Filter by status">
              <option value="">All statuses</option>
              {STATUSES.map((status) => <option key={status} value={status}>{status}</option>)}
            </select>
            <button className="filter-button" type="submit">Apply</button>
            {(search || statusFilter || categoryFilter) && <button className="clear-button" type="button" onClick={clearFilters}>Clear</button>}
          </form>

          <div className="feedback-table-wrap">
            {loading ? (
              <div className="table-state">Loading feedback…</div>
            ) : feedback.length === 0 ? (
              <div className="table-state">No feedback matches the selected filters.</div>
            ) : (
              <table className="feedback-table">
                <thead><tr><th>Feedback</th><th>Category</th><th>Status</th><th>Submitted</th><th><span className="sr-only">Actions</span></th></tr></thead>
                <tbody>
                  {feedback.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <button className="feedback-message-button" type="button" onClick={() => openDetails(item)}>
                          <strong>{item.type === 'complaint' ? 'Concern' : 'Suggestion'}</strong>
                          <span>{item.message}</span>
                        </button>
                      </td>
                      <td>{item.category?.name || '—'}</td>
                      <td><StatusBadge status={item.status} />{item.is_archived && <span className="archive-label">Archived</span>}</td>
                      <td>{formatDate(item.created_at)}</td>
                      <td><button className="view-button" type="button" onClick={() => openDetails(item)}>View</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>
      </main>

      {selected && (
        <div className="detail-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null); }}>
          <aside className="detail-panel" role="dialog" aria-modal="true" aria-labelledby="detail-title">
            <div className="detail-header">
              <div><p>FEEDBACK DETAILS</p><h2 id="detail-title">Submission review</h2></div>
              <button type="button" onClick={() => setSelected(null)} aria-label="Close details">×</button>
            </div>

            <div className="detail-content">
              <div className="detail-meta">
                <div><span>Type</span><strong>{selected.type === 'complaint' ? 'Concern' : 'Suggestion'}</strong></div>
                <div><span>Submitted</span><strong>{formatDate(selected.created_at)}</strong></div>
                <div><span>Category</span><strong>{selected.category?.name || '—'}</strong></div>
                <div><span>Current status</span><StatusBadge status={selected.status} /></div>
                <div><span>Moderation</span><strong>{selected.is_archived ? 'Archived' : 'Active'}</strong></div>
              </div>

              <section className="detail-message">
                <h3>Student message</h3>
                <p>{selected.message}</p>
              </section>

              {selected.is_archived ? (
                <div className="moderation-actions">
                  <button className="button restore-button" type="button" onClick={restoreFeedback} disabled={updating}>Restore feedback</button>
                </div>
              ) : (
                <>
                  <form className="update-form" onSubmit={saveUpdate}> 
                    <h3>Update feedback</h3>
                    <label htmlFor="update-status">Status</label>
                    <select id="update-status" value={statusUpdate} onChange={(event) => setStatusUpdate(event.target.value)}>
                      {STATUSES.map((status) => <option key={status} value={status}>{status}</option>)}
                    </select>

                    <label htmlFor="update-category">Category correction</label>
                    <select id="update-category" value={categoryUpdate} onChange={(event) => setCategoryUpdate(event.target.value)}>
                      {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
                    </select>

                    <label htmlFor="admin-note">Administrative note <span>Optional</span></label>
                    <textarea id="admin-note" value={adminNote} onChange={(event) => setAdminNote(event.target.value)} maxLength={2000} placeholder="Record an internal update or next step…" />

                    <button className="button update-button" type="submit" disabled={updating}>{updating ? 'Saving…' : 'Save update'}</button>
                  </form>
                  <div className="moderation-actions">
                    <button className="button archive-button" type="button" onClick={() => { setArchiveReason(''); setArchiveDialog(true); }}>Archive feedback</button>
                  </div>
                </>
              )}

              <section className="history-section">
                <h3>Status update history</h3>
                {!selected.history?.length ? (
                  <p className="history-empty">No status updates have been recorded.</p>
                ) : (
                  <ol className="history-list">
                    {[...selected.history].sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).map((item) => (
                      <li key={item.id}>
                        <span className="history-dot" />
                        <div><StatusBadge status={item.status} /><time>{formatDate(item.created_at)}</time>{item.admin_note && <p>{item.admin_note}</p>}</div>
                      </li>
                    ))}
                  </ol>
                )}
              </section>
            </div>
          </aside>
        </div>
      )}

      {archiveDialog && selected && (
        <div className="archive-dialog-overlay" role="presentation">
          <div className="archive-dialog" role="dialog" aria-modal="true" aria-labelledby="archive-title">
            <p className="archive-dialog-kicker">CONFIRM MODERATION</p>
            <h2 id="archive-title">Archive this feedback?</h2>
            <p>The message will remain saved but will be removed from active feedback and statistics.</p>
            <label htmlFor="archive-reason">Archive reason <span>Required</span></label>
            <textarea id="archive-reason" value={archiveReason} onChange={(event) => setArchiveReason(event.target.value)} maxLength={2000} placeholder="Explain why this feedback is being archived…" />
            {error && <p className="archive-dialog-error" role="alert">{error}</p>}
            <div className="archive-dialog-actions">
              <button type="button" className="clear-button" onClick={() => { setArchiveDialog(false); setArchiveReason(''); setError(''); }} disabled={updating}>Cancel</button>
              <button type="button" className="button archive-confirm-button" onClick={confirmArchive} disabled={updating || !archiveReason.trim()}>{updating ? 'Archiving…' : 'Archive feedback'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminDashboardPage;
