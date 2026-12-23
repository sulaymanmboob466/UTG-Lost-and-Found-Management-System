import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import AlertBanner from '../components/AlertBanner.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { PlusIcon } from '../components/Icons.jsx';
import LoadingSpinner from '../components/LoadingSpinner.jsx';
import {
  ClaimStatusBadge,
  ItemStatusBadge,
  ReportTypeBadge,
} from '../components/StatusBadge.jsx';
import UtgLogo from '../components/UtgLogo.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { claimApi, itemApi, officerApi } from '../services/api.js';
import { formatDate, ITEM_STATUSES, ITEM_STATUS_META } from '../utils/constants.js';

export default function OfficerDashboardPage() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('handovers');

  const [summary, setSummary] = useState(null);
  const [items, setItems] = useState([]);
  const [itemStatusFilter, setItemStatusFilter] = useState('');
  const [claims, setClaims] = useState([]);
  const [claimStatusFilter, setClaimStatusFilter] = useState('pending');
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState({ type: '', message: '' });

  // Inline action inputs keyed by item/claim ID
  const [intakeNotesMap, setIntakeNotesMap] = useState({});
  const [releaseFormMap, setReleaseFormMap] = useState({});
  const [reviewNotesMap, setReviewNotesMap] = useState({});
  const [busyId, setBusyId] = useState('');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const [summaryRes, itemsRes, claimsRes] = await Promise.all([
        officerApi.getSummary(),
        itemApi.listItems({ limit: 50, status: itemStatusFilter }),
        claimApi.listClaims({ status: claimStatusFilter }),
      ]);
      setSummary(summaryRes.summary);
      setItems(itemsRes.items || []);
      setClaims(claimsRes.claims || []);
    } catch (err) {
      setNotice({ type: 'error', message: err.message || 'Failed to load officer dashboard.' });
    } finally {
      setLoading(false);
    }
  }, [claimStatusFilter, itemStatusFilter]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  async function handleConfirmReceipt(itemId) {
    setBusyId(itemId);
    setNotice({ type: '', message: '' });
    try {
      const res = await itemApi.receiveItem(itemId, intakeNotesMap[itemId] || '');
      setNotice({ type: 'success', message: res.message });
      await loadDashboard();
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setBusyId('');
    }
  }

  async function handleReleaseItem(itemId) {
    const form = releaseFormMap[itemId] || {};
    if (!form.verifiedIdNumber?.trim()) {
      setNotice({
        type: 'error',
        message: "Enter the claimant's verified UTG student/staff ID before confirming collection.",
      });
      return;
    }

    setBusyId(itemId);
    setNotice({ type: '', message: '' });
    try {
      const res = await itemApi.releaseItem(itemId, {
        verifiedIdNumber: form.verifiedIdNumber.trim(),
        handoverNotes: form.handoverNotes || '',
      });
      setNotice({ type: 'success', message: res.message });
      await loadDashboard();
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setBusyId('');
    }
  }

  async function handleReviewClaim(claimId, decision) {
    setBusyId(claimId);
    setNotice({ type: '', message: '' });
    try {
      const res = await claimApi.reviewClaim(claimId, {
        decision,
        reviewNotes: reviewNotesMap[claimId] || '',
      });
      setNotice({ type: 'success', message: res.message });
      await loadDashboard();
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setBusyId('');
    }
  }

  const pendingIntakeItems = items.filter(
    (item) =>
      item.reportType === 'found' &&
      !item.finderHandover?.receivedAt &&
      ['reported_found', 'awaiting_handover', 'claim_pending'].includes(item.status)
  );
  const readyCollectionItems = items.filter((item) => item.status === 'ready_for_collection');

  const statCards = [
    {
      label: 'Pending Handovers',
      value: summary?.pendingHandovers ?? 0,
      tone: 'text-amber-700',
      border: 'border-t-amber-500',
    },
    {
      label: 'Received Items',
      value: summary?.receivedItems ?? 0,
      tone: 'text-teal-700',
      border: 'border-t-teal-600',
    },
    {
      label: 'Pending Claims',
      value: summary?.pendingClaims ?? 0,
      tone: 'text-indigo-700',
      border: 'border-t-indigo-600',
    },
    {
      label: 'Ready for Collection',
      value: summary?.readyForCollection ?? 0,
      tone: 'text-emerald-700',
      border: 'border-t-emerald-600',
    },
    {
      label: 'Returned Items',
      value: summary?.returnedItems ?? 0,
      tone: 'text-green-800',
      border: 'border-t-green-700',
    },
    {
      label: 'Open Lost Reports',
      value: summary?.openLostItems ?? 0,
      tone: 'text-rose-700',
      border: 'border-t-rose-600',
    },
  ];

  return (
    <div className="animate-fade-in-up space-y-6">
      <section className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/90 bg-gradient-to-r from-white via-white to-slate-50 p-5 shadow-xs sm:flex-row sm:items-center sm:p-6">
        <div className="flex items-center gap-4">
          <UtgLogo size="lg" className="hidden sm:inline-flex" />
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
              Faculty Officer Desk · {user?.studentOrStaffId}
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
              {user?.faculty?.name || 'Faculty'} Recovery Dashboard
            </h1>
            <p className="mt-0.5 text-sm text-slate-600">
              Assigned Campus: <span className="font-semibold">{user?.campus?.name}</span> · Faculty
              Code: <span className="font-semibold">{user?.faculty?.code}</span>
            </p>
          </div>
        </div>

        <Link
          to="/items/new?type=found"
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0F2744] px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-[#163963] active:scale-[0.99]"
        >
          <PlusIcon className="h-4 w-4" />
          <span>Log Found Item</span>
        </Link>
      </section>

      <AlertBanner
        type={notice.type}
        message={notice.message}
        onDismiss={() => setNotice({ type: '', message: '' })}
      />

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {statCards.map((card) => (
          <div
            key={card.label}
            className={`rounded-2xl border border-slate-200/90 border-t-[3px] ${card.border} bg-white p-4 shadow-xs`}
          >
            <p className="text-xs font-semibold text-slate-500">{card.label}</p>
            <p className={`mt-1.5 text-2xl font-extrabold tabular-nums ${card.tone}`}>
              {card.value}
            </p>
          </div>
        ))}
      </section>

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2" role="tablist">
        {[
          {
            id: 'handovers',
            label: `Handovers (${pendingIntakeItems.length + readyCollectionItems.length})`,
          },
          { id: 'claims', label: `Claims Review (${claims.length})` },
          { id: 'items', label: `Faculty Items (${items.length})` },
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

      {loading ? (
        <LoadingSpinner label="Loading faculty workflow queues..." />
      ) : (
        <>
          {activeTab === 'handovers' && (
            <div className="grid gap-6 lg:grid-cols-2">
              <section className="space-y-3">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    Stage 1: Confirm Physical Receipt ({pendingIntakeItems.length})
                  </h2>
                  <p className="text-xs text-slate-600">
                    Log items physically handed in by finders to your faculty office.
                  </p>
                </div>

                {pendingIntakeItems.length === 0 ? (
                  <EmptyState
                    title="No pending finder drop-offs"
                    description="All reported found items in your faculty have been received."
                  />
                ) : (
                  pendingIntakeItems.map((item) => (
                    <div
                      key={item._id}
                      className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <ItemStatusBadge status={item.status} />
                            <span className="text-xs text-slate-500">
                              {formatDate(item.dateOccurred)}
                            </span>
                          </div>
                          <h3 className="mt-1.5 text-base font-semibold text-slate-900">
                            {item.title}
                          </h3>
                          <p className="text-xs text-slate-600">
                            Finder: {item.reportedBy?.name} ({item.reportedBy?.studentOrStaffId}) ·{' '}
                            {item.locationDetails}
                          </p>
                        </div>
                        <Link
                          to={`/items/${item._id}`}
                          className="text-xs font-semibold text-[#0F2744] hover:underline"
                        >
                          Details
                        </Link>
                      </div>

                      <div className="mt-3 space-y-2 border-t border-slate-100 pt-3">
                        <input
                          type="text"
                          placeholder="Intake condition notes (optional)"
                          value={intakeNotesMap[item._id] || ''}
                          onChange={(e) =>
                            setIntakeNotesMap((p) => ({ ...p, [item._id]: e.target.value }))
                          }
                          className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                        />
                        <button
                          type="button"
                          disabled={busyId === item._id}
                          onClick={() => handleConfirmReceipt(item._id)}
                          className="w-full rounded-lg bg-teal-700 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
                        >
                          {busyId === item._id ? 'Confirming...' : 'Confirm Physical Receipt'}
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </section>

              <section className="space-y-3">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    Stage 2: Final Owner Collection ({readyCollectionItems.length})
                  </h2>
                  <p className="text-xs text-slate-600">
                    Verify the approved claimant&apos;s UTG ID before releasing the item.
                  </p>
                </div>

                {readyCollectionItems.length === 0 ? (
                  <EmptyState
                    title="No items awaiting owner collection"
                    description="Approve an ownership claim first to prepare an item for collection."
                  />
                ) : (
                  readyCollectionItems.map((item) => {
                    const releaseForm = releaseFormMap[item._id] || {};
                    return (
                      <div
                        key={item._id}
                        className="rounded-xl border border-emerald-200 bg-white p-4 shadow-sm"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <ItemStatusBadge status={item.status} />
                            <h3 className="mt-1.5 text-base font-semibold text-slate-900">
                              {item.title}
                            </h3>
                            <p className="text-xs text-slate-600">{item.locationDetails}</p>
                          </div>
                          <Link
                            to={`/items/${item._id}`}
                            className="text-xs font-semibold text-[#0F2744] hover:underline"
                          >
                            Details
                          </Link>
                        </div>

                        <div className="mt-3 space-y-2 border-t border-slate-100 pt-3">
                          <input
                            type="text"
                            placeholder="Enter claimant's UTG ID (e.g., UTG2026001)"
                            value={releaseForm.verifiedIdNumber || ''}
                            onChange={(e) =>
                              setReleaseFormMap((p) => ({
                                ...p,
                                [item._id]: { ...releaseForm, verifiedIdNumber: e.target.value },
                              }))
                            }
                            className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs uppercase"
                          />
                          <input
                            type="text"
                            placeholder="Handover notes (optional)"
                            value={releaseForm.handoverNotes || ''}
                            onChange={(e) =>
                              setReleaseFormMap((p) => ({
                                ...p,
                                [item._id]: { ...releaseForm, handoverNotes: e.target.value },
                              }))
                            }
                            className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                          />
                          <button
                            type="button"
                            disabled={busyId === item._id}
                            onClick={() => handleReleaseItem(item._id)}
                            className="w-full rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                          >
                            {busyId === item._id
                              ? 'Completing Handover...'
                              : 'Verify ID & Mark Returned'}
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </section>
            </div>
          )}

          {activeTab === 'claims' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-bold text-slate-900">Faculty Ownership Claims</h2>
                <select
                  value={claimStatusFilter}
                  onChange={(e) => setClaimStatusFilter(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                >
                  <option value="pending">Pending Review</option>
                  <option value="approved">Approved</option>
                  <option value="rejected">Rejected</option>
                  <option value="">All Claims</option>
                </select>
              </div>

              {claims.length === 0 ? (
                <EmptyState
                  title="No claims matching this filter"
                  description="Ownership claims submitted for your faculty's items will appear here."
                />
              ) : (
                <div className="space-y-3">
                  {claims.map((claim) => (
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
                          <h3 className="mt-1.5 text-base font-semibold text-slate-900">
                            {claim.item?.title || 'Item'}
                          </h3>
                          <p className="text-xs text-slate-600">
                            Claimant: <span className="font-semibold">{claim.claimant?.name}</span>{' '}
                            ({claim.claimant?.studentOrStaffId} · {claim.claimant?.email})
                          </p>
                        </div>

                        {claim.item?._id && (
                          <Link
                            to={`/items/${claim.item._id}`}
                            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            Inspect Item
                          </Link>
                        )}
                      </div>

                      <p className="mt-3 rounded-lg bg-slate-50 p-3 text-sm text-slate-800">
                        <span className="font-semibold">Claimant Proof: </span>
                        {claim.proofDescription}
                      </p>

                      {claim.status === 'pending' ? (
                        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                          <input
                            type="text"
                            placeholder="Review notes (optional)"
                            value={reviewNotesMap[claim._id] || ''}
                            onChange={(e) =>
                              setReviewNotesMap((p) => ({ ...p, [claim._id]: e.target.value }))
                            }
                            className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                          />
                          <div className="flex gap-2">
                            <button
                              type="button"
                              disabled={busyId === claim._id}
                              onClick={() => handleReviewClaim(claim._id, 'approved')}
                              className="rounded-lg bg-emerald-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                            >
                              Approve Claim
                            </button>
                            <button
                              type="button"
                              disabled={busyId === claim._id}
                              onClick={() => handleReviewClaim(claim._id, 'rejected')}
                              className="rounded-lg bg-rose-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
                            >
                              Reject Claim
                            </button>
                          </div>
                        </div>
                      ) : (
                        claim.reviewNotes && (
                          <p className="mt-2 text-xs text-slate-600">
                            <span className="font-semibold">Review Notes: </span>
                            {claim.reviewNotes}
                          </p>
                        )
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'items' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-bold text-slate-900">All Assigned Faculty Reports</h2>
                <select
                  value={itemStatusFilter}
                  onChange={(e) => setItemStatusFilter(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                >
                  <option value="">All statuses</option>
                  {ITEM_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {ITEM_STATUS_META[s]?.label || s}
                    </option>
                  ))}
                </select>
              </div>

              {items.length === 0 ? (
                <EmptyState
                  title="No item reports in your faculty"
                  description="Reports assigned to your campus and faculty will appear here."
                />
              ) : (
                <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
                  <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                    <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-600">
                      <tr>
                        <th className="px-4 py-3">Item</th>
                        <th className="px-4 py-3">Type</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Location</th>
                        <th className="px-4 py-3">Date</th>
                        <th className="px-4 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {items.map((item) => (
                        <tr key={item._id} className="hover:bg-slate-50">
                          <td className="px-4 py-3 font-medium text-slate-900">{item.title}</td>
                          <td className="px-4 py-3">
                            <ReportTypeBadge reportType={item.reportType} />
                          </td>
                          <td className="px-4 py-3">
                            <ItemStatusBadge status={item.status} />
                          </td>
                          <td className="px-4 py-3 text-slate-600">{item.locationDetails}</td>
                          <td className="px-4 py-3 text-slate-600">
                            {formatDate(item.dateOccurred)}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <Link
                              to={`/items/${item._id}`}
                              className="font-semibold text-[#0F2744] hover:underline"
                            >
                              Manage
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
