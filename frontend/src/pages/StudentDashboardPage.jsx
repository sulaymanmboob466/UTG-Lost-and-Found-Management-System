import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import AlertBanner from '../components/AlertBanner.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { PlusIcon, SearchIcon } from '../components/Icons.jsx';
import ItemCard from '../components/ItemCard.jsx';
import LoadingSpinner from '../components/LoadingSpinner.jsx';
import {
  ClaimStatusBadge,
  ItemStatusBadge,
  ReportTypeBadge,
} from '../components/StatusBadge.jsx';
import UtgLogo from '../components/UtgLogo.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { claimApi, itemApi, lookupApi } from '../services/api.js';
import { formatDate, ITEM_CATEGORIES, ITEM_STATUSES, ITEM_STATUS_META } from '../utils/constants.js';

const STUDENT_EDITABLE = new Set(['lost', 'reported_found', 'awaiting_handover']);

const INITIAL_FILTERS = {
  q: '',
  reportType: '',
  category: '',
  status: '',
  campus: '',
  faculty: '',
  from: '',
  to: '',
};

export default function StudentDashboardPage() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('browse');

  // Lookups
  const [campuses, setCampuses] = useState([]);
  const [faculties, setFaculties] = useState([]);

  // Browse state
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [appliedFilters, setAppliedFilters] = useState(INITIAL_FILTERS);
  const [page, setPage] = useState(1);
  const [browseData, setBrowseData] = useState({ items: [], total: 0, totalPages: 1 });
  const [loadingBrowse, setLoadingBrowse] = useState(true);

  // My Reports & Claims
  const [myItems, setMyItems] = useState([]);
  const [myClaims, setMyClaims] = useState([]);
  const [loadingMine, setLoadingMine] = useState(false);

  const [notice, setNotice] = useState({ type: '', message: '' });

  useEffect(() => {
    let active = true;
    async function loadLookups() {
      try {
        const [campRes, facRes] = await Promise.all([
          lookupApi.getCampuses(),
          lookupApi.getFaculties(),
        ]);
        if (!active) return;
        setCampuses(campRes.campuses || []);
        setFaculties(facRes.faculties || []);
      } catch {
        // Non-blocking for browse filters
      }
    }
    loadLookups();
    return () => {
      active = false;
    };
  }, []);

  const loadBrowseItems = useCallback(async () => {
    setLoadingBrowse(true);
    try {
      const res = await itemApi.listItems({
        ...appliedFilters,
        page,
        limit: 6,
      });
      setBrowseData({
        items: res.items || [],
        total: res.total || 0,
        totalPages: res.totalPages || 1,
      });
    } catch (err) {
      setNotice({ type: 'error', message: err.message || 'Could not load items.' });
    } finally {
      setLoadingBrowse(false);
    }
  }, [appliedFilters, page]);

  useEffect(() => {
    if (activeTab === 'browse') {
      loadBrowseItems();
    }
  }, [activeTab, loadBrowseItems]);

  const loadMyActivity = useCallback(async () => {
    setLoadingMine(true);
    try {
      const [itemsRes, claimsRes] = await Promise.all([
        itemApi.getMyItems(),
        claimApi.getMyClaims(),
      ]);
      setMyItems(itemsRes.items || []);
      setMyClaims(claimsRes.claims || []);
    } catch (err) {
      setNotice({ type: 'error', message: err.message || 'Could not load your activity.' });
    } finally {
      setLoadingMine(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'my-reports' || activeTab === 'my-claims') {
      loadMyActivity();
    }
  }, [activeTab, loadMyActivity]);

  function handleApplyFilters(e) {
    e.preventDefault();
    setPage(1);
    setAppliedFilters({ ...filters });
  }

  function handleResetFilters() {
    setFilters(INITIAL_FILTERS);
    setAppliedFilters(INITIAL_FILTERS);
    setPage(1);
  }

  async function handleDeleteReport(itemId) {
    try {
      await itemApi.deleteItem(itemId);
      setNotice({ type: 'success', message: 'Item report deleted successfully.' });
      await loadMyActivity();
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    }
  }

  async function handleAwaitHandover(itemId) {
    try {
      await itemApi.awaitHandover(itemId);
      setNotice({
        type: 'success',
        message: 'Marked as awaiting drop-off at your faculty office.',
      });
      await loadMyActivity();
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    }
  }

  async function handleCloseLost(itemId) {
    try {
      await itemApi.closeItem(itemId);
      setNotice({ type: 'success', message: 'Lost item report closed.' });
      await loadMyActivity();
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    }
  }

  return (
    <div className="animate-fade-in-up space-y-6">
      <section className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/90 bg-gradient-to-r from-white via-white to-slate-50 p-5 shadow-xs sm:flex-row sm:items-center sm:p-6">
        <div className="flex items-center gap-4">
          <UtgLogo size="lg" className="hidden sm:inline-flex" />
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
              Student Portal · {user?.studentOrStaffId}
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
              Welcome, {user?.name}
            </h1>
            <p className="mt-0.5 text-sm text-slate-600">
              {user?.campus?.name || 'UTG'} · {user?.faculty?.name || 'Student'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Link
            to="/items/new?type=lost"
            className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-rose-700 active:scale-[0.99]"
          >
            <PlusIcon className="h-4 w-4" />
            <span>Report Lost Item</span>
          </Link>
          <Link
            to="/items/new?type=found"
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-teal-800 active:scale-[0.99]"
          >
            <PlusIcon className="h-4 w-4" />
            <span>Report Found Item</span>
          </Link>
        </div>
      </section>

      <AlertBanner
        type={notice.type}
        message={notice.message}
        onDismiss={() => setNotice({ type: '', message: '' })}
      />

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2" role="tablist">
        {[
          { id: 'browse', label: 'Browse & Search Items' },
          { id: 'my-reports', label: 'My Reports' },
          { id: 'my-claims', label: 'My Ownership Claims' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
              activeTab === tab.id
                ? 'bg-[#0F2744] text-white'
                : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'browse' && (
        <div className="space-y-6">
          <form
            onSubmit={handleApplyFilters}
            className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
          >
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="sm:col-span-2">
                <label htmlFor="search-q" className="block text-xs font-semibold text-slate-700">
                  Keyword Search
                </label>
                <div className="relative mt-1">
                  <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="search-q"
                    type="text"
                    value={filters.q}
                    onChange={(e) => setFilters((p) => ({ ...p, q: e.target.value }))}
                    placeholder="Search title, description, or campus location..."
                    className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-[#0F2744] focus:outline-none focus:ring-2 focus:ring-[#0F2744]/15"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="filter-type" className="block text-xs font-semibold text-slate-700">
                  Report Type
                </label>
                <select
                  id="filter-type"
                  value={filters.reportType}
                  onChange={(e) => setFilters((p) => ({ ...p, reportType: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="">All types</option>
                  <option value="lost">Lost</option>
                  <option value="found">Found</option>
                </select>
              </div>

              <div>
                <label htmlFor="filter-cat" className="block text-xs font-semibold text-slate-700">
                  Category
                </label>
                <select
                  id="filter-cat"
                  value={filters.category}
                  onChange={(e) => setFilters((p) => ({ ...p, category: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="">All categories</option>
                  {ITEM_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="filter-campus"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Campus
                </label>
                <select
                  id="filter-campus"
                  value={filters.campus}
                  onChange={(e) => setFilters((p) => ({ ...p, campus: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="">All campuses</option>
                  {campuses.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="filter-faculty"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Faculty / School
                </label>
                <select
                  id="filter-faculty"
                  value={filters.faculty}
                  onChange={(e) => setFilters((p) => ({ ...p, faculty: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="">All faculties</option>
                  {faculties.map((f) => (
                    <option key={f._id} value={f._id}>
                      {f.code} — {f.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="filter-status"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Status
                </label>
                <select
                  id="filter-status"
                  value={filters.status}
                  onChange={(e) => setFilters((p) => ({ ...p, status: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="">All active statuses</option>
                  {ITEM_STATUSES.filter((s) => s !== 'closed').map((status) => (
                    <option key={status} value={status}>
                      {ITEM_STATUS_META[status]?.label || status}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="filter-from" className="block text-xs font-semibold text-slate-700">
                    From
                  </label>
                  <input
                    id="filter-from"
                    type="date"
                    value={filters.from}
                    onChange={(e) => setFilters((p) => ({ ...p, from: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-2 text-xs"
                  />
                </div>
                <div>
                  <label htmlFor="filter-to" className="block text-xs font-semibold text-slate-700">
                    To
                  </label>
                  <input
                    id="filter-to"
                    type="date"
                    value={filters.to}
                    onChange={(e) => setFilters((p) => ({ ...p, to: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-2 text-xs"
                  />
                </div>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
              <p className="text-xs text-slate-500">
                Showing {browseData.items.length} of {browseData.total} matching item(s)
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Reset
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#0F2744] px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-900"
                >
                  Apply Filters
                </button>
              </div>
            </div>
          </form>

          {loadingBrowse ? (
            <LoadingSpinner label="Searching lost & found items..." />
          ) : browseData.items.length === 0 ? (
            <EmptyState
              title="No matching items found"
              description="Try clearing some search filters or report a missing item so others can help locate it."
              action={
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Clear All Filters
                </button>
              }
            />
          ) : (
            <>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {browseData.items.map((item) => (
                  <ItemCard key={item._id} item={item} />
                ))}
              </div>

              {browseData.totalPages > 1 && (
                <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <span className="text-xs font-medium text-slate-600">
                    Page {page} of {browseData.totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={page >= browseData.totalPages}
                    onClick={() => setPage((p) => Math.min(browseData.totalPages, p + 1))}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {activeTab === 'my-reports' && (
        <div>
          {loadingMine ? (
            <LoadingSpinner label="Loading your item reports..." />
          ) : myItems.length === 0 ? (
            <EmptyState
              title="You have not reported any items yet"
              description="Report a lost item you are looking for, or log an item you found on campus."
              action={
                <Link
                  to="/items/new"
                  className="inline-flex rounded-lg bg-[#0F2744] px-4 py-2 text-sm font-semibold text-white"
                >
                  Create Item Report
                </Link>
              }
            />
          ) : (
            <div className="space-y-3">
              {myItems.map((item) => {
                const canEdit = STUDENT_EDITABLE.has(item.status);
                return (
                  <div
                    key={item._id}
                    className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <ReportTypeBadge reportType={item.reportType} />
                        <ItemStatusBadge status={item.status} />
                        <span className="text-xs text-slate-500">{formatDate(item.dateOccurred)}</span>
                      </div>
                      <h3 className="text-base font-semibold text-slate-900">{item.title}</h3>
                      <p className="text-xs text-slate-600">
                        {item.campus?.name} · {item.faculty?.code} · {item.locationDetails}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <Link
                        to={`/items/${item._id}`}
                        className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        View
                      </Link>
                      {item.reportType === 'found' && item.status === 'reported_found' && (
                        <button
                          type="button"
                          onClick={() => handleAwaitHandover(item._id)}
                          className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
                        >
                          Schedule Drop-off
                        </button>
                      )}
                      {item.status === 'lost' && (
                        <button
                          type="button"
                          onClick={() => handleCloseLost(item._id)}
                          className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          Close
                        </button>
                      )}
                      {canEdit && (
                        <>
                          <Link
                            to={`/items/${item._id}/edit`}
                            className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-900 hover:bg-blue-100"
                          >
                            Edit
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleDeleteReport(item._id)}
                            className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-800 hover:bg-rose-100"
                          >
                            Delete
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {activeTab === 'my-claims' && (
        <div>
          {loadingMine ? (
            <LoadingSpinner label="Loading your ownership claims..." />
          ) : myClaims.length === 0 ? (
            <EmptyState
              title="No ownership claims submitted yet"
              description="Browse found items and submit proof of ownership on an item that belongs to you."
            />
          ) : (
            <div className="space-y-3">
              {myClaims.map((claim) => (
                <div
                  key={claim._id}
                  className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <ClaimStatusBadge status={claim.status} />
                        {claim.item?.status && <ItemStatusBadge status={claim.item.status} />}
                      </div>
                      <h3 className="mt-2 text-base font-semibold text-slate-900">
                        {claim.item?.title || 'Item'}
                      </h3>
                      <p className="text-xs text-slate-600">
                        {claim.item?.campus?.name} · {claim.item?.faculty?.name}
                      </p>
                    </div>
                    {claim.item?._id && (
                      <Link
                        to={`/items/${claim.item._id}`}
                        className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        View Item
                      </Link>
                    )}
                  </div>

                  <p className="mt-3 rounded-lg bg-slate-50 p-3 text-sm text-slate-700">
                    <span className="font-semibold text-slate-900">Your Proof: </span>
                    {claim.proofDescription}
                  </p>

                  {claim.reviewNotes && (
                    <p className="mt-2 text-xs text-slate-600">
                      <span className="font-semibold text-slate-800">Officer Notes: </span>
                      {claim.reviewNotes}
                    </p>
                  )}

                  {claim.status === 'approved' && claim.item?.status === 'ready_for_collection' && (
                    <p className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-900">
                      Your claim is approved! Please visit the {claim.item?.faculty?.name} office
                      with your UTG ID ({user?.studentOrStaffId}) to collect the item.
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
