import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import AlertBanner from '../components/AlertBanner.jsx';
import { PhotoIcon, ShieldCheckIcon } from '../components/Icons.jsx';
import LoadingSpinner from '../components/LoadingSpinner.jsx';
import {
  ClaimStatusBadge,
  ItemStatusBadge,
  ReportTypeBadge,
} from '../components/StatusBadge.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { claimApi, itemApi } from '../services/api.js';
import {
  formatDate,
  formatDateTime,
  getRoleHomePath,
  resolveAssetUrl,
} from '../utils/constants.js';

const CLAIMABLE_FOUND = new Set([
  'reported_found',
  'awaiting_handover',
  'received',
  'claim_pending',
]);
const STUDENT_EDITABLE = new Set(['lost', 'reported_found', 'awaiting_handover']);

export default function ItemDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [item, setItem] = useState(null);
  const [claims, setClaims] = useState([]);
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState({ type: '', message: '' });

  // Student claim form
  const [proofDescription, setProofDescription] = useState('');
  const [submittingClaim, setSubmittingClaim] = useState(false);

  // Officer handover forms
  const [intakeNotes, setIntakeNotes] = useState('');
  const [verifiedIdNumber, setVerifiedIdNumber] = useState('');
  const [handoverNotes, setHandoverNotes] = useState('');
  const [reviewNotesMap, setReviewNotesMap] = useState({});
  const [actionLoading, setActionLoading] = useState(false);

  const isOfficerOrAdmin = user?.role === 'faculty_officer' || user?.role === 'admin';

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const itemRes = await itemApi.getItemById(id);
      setItem(itemRes.item);

      if (isOfficerOrAdmin) {
        const claimsRes = await itemApi.getItemClaims(id);
        setClaims(claimsRes.claims || []);
      }
    } catch (err) {
      setNotice({ type: 'error', message: err.message || 'Could not load item details.' });
    } finally {
      setLoading(false);
    }
  }, [id, isOfficerOrAdmin]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (loading) {
    return <LoadingSpinner label="Loading item details..." />;
  }

  if (!item) {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <AlertBanner type="error" message={notice.message || 'Item not found.'} />
        <Link
          to={getRoleHomePath(user?.role)}
          className="inline-flex rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700"
        >
          Back to Dashboard
        </Link>
      </div>
    );
  }

  const isOwner = item.reportedBy?._id === user?._id || item.reportedBy === user?._id;
  const canStudentClaim =
    user?.role === 'student' &&
    item.reportType === 'found' &&
    !isOwner &&
    CLAIMABLE_FOUND.has(item.status);
  const canEditOrDelete =
    user?.role === 'admin' ||
    user?.role === 'faculty_officer' ||
    (user?.role === 'student' && isOwner && STUDENT_EDITABLE.has(item.status));

  const images = item.images || [];
  const activeImage = images[selectedImageIdx] || images[0];

  async function handleSubmitClaim(e) {
    e.preventDefault();
    setNotice({ type: '', message: '' });

    if (proofDescription.trim().length < 10) {
      setNotice({
        type: 'error',
        message: 'Please provide at least 10 characters explaining how you can prove ownership.',
      });
      return;
    }

    setSubmittingClaim(true);
    try {
      const res = await claimApi.submitClaim({
        itemId: item._id,
        proofDescription: proofDescription.trim(),
      });
      setNotice({ type: 'success', message: res.message });
      setProofDescription('');
      await loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setSubmittingClaim(false);
    }
  }

  async function handleAwaitHandover() {
    setActionLoading(true);
    try {
      const res = await itemApi.awaitHandover(item._id);
      setNotice({ type: 'success', message: res.message });
      await loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setActionLoading(false);
    }
  }

  async function handleReceiveItem(e) {
    e.preventDefault();
    setActionLoading(true);
    try {
      const res = await itemApi.receiveItem(item._id, intakeNotes);
      setNotice({ type: 'success', message: res.message });
      setIntakeNotes('');
      await loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setActionLoading(false);
    }
  }

  async function handleReviewClaim(claimId, decision) {
    setActionLoading(true);
    try {
      const res = await claimApi.reviewClaim(claimId, {
        decision,
        reviewNotes: reviewNotesMap[claimId] || '',
      });
      setNotice({ type: 'success', message: res.message });
      await loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setActionLoading(false);
    }
  }

  async function handleReleaseItem(e) {
    e.preventDefault();
    if (!verifiedIdNumber.trim()) {
      setNotice({
        type: 'error',
        message: "Please enter the claimant's verified student/staff ID before releasing.",
      });
      return;
    }

    setActionLoading(true);
    try {
      const res = await itemApi.releaseItem(item._id, {
        verifiedIdNumber: verifiedIdNumber.trim(),
        handoverNotes,
      });
      setNotice({ type: 'success', message: res.message });
      setVerifiedIdNumber('');
      setHandoverNotes('');
      await loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setActionLoading(false);
    }
  }

  async function handleCloseItem() {
    setActionLoading(true);
    try {
      const res = await itemApi.closeItem(item._id);
      setNotice({ type: 'success', message: res.message });
      await loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setActionLoading(false);
    }
  }

  async function handleDeleteItem() {
    setActionLoading(true);
    try {
      await itemApi.deleteItem(item._id);
      navigate(getRoleHomePath(user?.role), { replace: true });
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
      setActionLoading(false);
    }
  }

  const canOfficerReceive =
    isOfficerOrAdmin &&
    item.reportType === 'found' &&
    !item.finderHandover?.receivedAt &&
    ['reported_found', 'awaiting_handover', 'claim_pending'].includes(item.status);

  const canOfficerRelease = isOfficerOrAdmin && item.status === 'ready_for_collection';

  return (
    <div className="animate-fade-in-up space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to={getRoleHomePath(user?.role)}
          className="text-sm font-semibold text-[#0F2744] hover:underline"
        >
          ← Back to Dashboard
        </Link>

        <div className="flex flex-wrap gap-2">
          {item.reportType === 'found' &&
            item.status === 'reported_found' &&
            (isOwner || isOfficerOrAdmin) && (
              <button
                type="button"
                disabled={actionLoading}
                onClick={handleAwaitHandover}
                className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
              >
                Mark Awaiting Drop-off
              </button>
            )}
          {((user?.role === 'student' && isOwner && item.status === 'lost') ||
            (isOfficerOrAdmin &&
              ['lost', 'reported_found', 'awaiting_handover', 'received', 'returned'].includes(
                item.status
              ))) && (
            <button
              type="button"
              disabled={actionLoading}
              onClick={handleCloseItem}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Close Report
            </button>
          )}
          {canEditOrDelete && (
            <>
              <Link
                to={`/items/${item._id}/edit`}
                className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-900 hover:bg-blue-100"
              >
                Edit
              </Link>
              <button
                type="button"
                disabled={actionLoading}
                onClick={handleDeleteItem}
                className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-800 hover:bg-rose-100"
              >
                Delete
              </button>
            </>
          )}
        </div>
      </div>

      <AlertBanner
        type={notice.type}
        message={notice.message}
        onDismiss={() => setNotice({ type: '', message: '' })}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            {activeImage ? (
              <div>
                <div className="h-72 w-full bg-slate-100 sm:h-96">
                  <img
                    src={resolveAssetUrl(activeImage.url)}
                    alt={item.title}
                    className="h-full w-full object-contain"
                  />
                </div>
                {images.length > 1 && (
                  <div className="flex gap-2 border-t border-slate-100 bg-slate-50 p-3">
                    {images.map((img, idx) => (
                      <button
                        key={img.filename}
                        type="button"
                        onClick={() => setSelectedImageIdx(idx)}
                        className={`h-16 w-20 overflow-hidden rounded-lg border-2 ${
                          idx === selectedImageIdx ? 'border-[#0F2744]' : 'border-transparent'
                        }`}
                      >
                        <img
                          src={resolveAssetUrl(img.url)}
                          alt={`${item.title} thumbnail ${idx + 1}`}
                          className="h-full w-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center gap-2 bg-slate-100 py-14 text-slate-400">
                <PhotoIcon className="h-9 w-9" />
                <span className="text-sm font-medium text-slate-500">
                  No photos uploaded for this item
                </span>
              </div>
            )}

            <div className="p-6">
              <div className="flex flex-wrap items-center gap-2">
                <ReportTypeBadge reportType={item.reportType} />
                <ItemStatusBadge status={item.status} />
                <span className="rounded-md bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                  {item.category}
                </span>
              </div>

              <h1 className="mt-3 text-2xl font-bold text-slate-900">{item.title}</h1>
              <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-700">
                {item.description}
              </p>

              <dl className="mt-6 grid gap-4 border-t border-slate-100 pt-5 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Campus &amp; Faculty
                  </dt>
                  <dd className="mt-1 font-medium text-slate-900">
                    {item.campus?.name} · {item.faculty?.name}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Specific Location
                  </dt>
                  <dd className="mt-1 font-medium text-slate-900">{item.locationDetails}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Date {item.reportType === 'found' ? 'Found' : 'Lost'}
                  </dt>
                  <dd className="mt-1 font-medium text-slate-900">
                    {formatDate(item.dateOccurred)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Reported By
                  </dt>
                  <dd className="mt-1 font-medium text-slate-900">
                    {item.reportedBy?.name || 'UTG Member'} ({item.reportedBy?.studentOrStaffId})
                  </dd>
                </div>
              </dl>
            </div>
          </section>

          {item.reportType === 'found' && (
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center gap-2">
                <ShieldCheckIcon className="h-5 w-5 text-teal-700" />
                <h2 className="text-lg font-bold text-slate-900">Handover &amp; Custody Records</h2>
              </div>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-xs font-bold uppercase tracking-wide text-teal-800">
                    Stage 1: Finder → Faculty Office
                  </p>
                  {item.finderHandover?.receivedAt ? (
                    <dl className="mt-2 space-y-1 text-xs text-slate-700">
                      <div>
                        <dt className="inline font-semibold">Received At: </dt>
                        <dd className="inline">{formatDateTime(item.finderHandover.receivedAt)}</dd>
                      </div>
                      {item.finderHandover.intakeNotes && (
                        <div>
                          <dt className="inline font-semibold">Intake Notes: </dt>
                          <dd className="inline">{item.finderHandover.intakeNotes}</dd>
                        </div>
                      )}
                    </dl>
                  ) : (
                    <p className="mt-2 text-xs text-slate-600">
                      Not yet physically received by the faculty office.
                      {item.finderHandover?.expectedOffice
                        ? ` Drop-off desk: ${item.finderHandover.expectedOffice}.`
                        : ''}
                    </p>
                  )}
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-xs font-bold uppercase tracking-wide text-[#0F2744]">
                    Stage 2: Officer → Verified Owner
                  </p>
                  {item.ownerHandover?.returnedAt ? (
                    <dl className="mt-2 space-y-1 text-xs text-slate-700">
                      <div>
                        <dt className="inline font-semibold">Returned At: </dt>
                        <dd className="inline">{formatDateTime(item.ownerHandover.returnedAt)}</dd>
                      </div>
                      {item.ownerHandover.verifiedIdNumber && (
                        <div>
                          <dt className="inline font-semibold">Verified ID: </dt>
                          <dd className="inline">{item.ownerHandover.verifiedIdNumber}</dd>
                        </div>
                      )}
                      {item.ownerHandover.handoverNotes && (
                        <div>
                          <dt className="inline font-semibold">Notes: </dt>
                          <dd className="inline">{item.ownerHandover.handoverNotes}</dd>
                        </div>
                      )}
                    </dl>
                  ) : (
                    <p className="mt-2 text-xs text-slate-600">
                      Pending claim approval and owner ID verification.
                    </p>
                  )}
                </div>
              </div>
            </section>
          )}
        </div>

        <div className="space-y-6">
          {canStudentClaim && (
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-bold text-slate-900">Submit Ownership Claim</h2>
              <p className="mt-1 text-xs text-slate-600">
                Describe unique features, contents, serial numbers, or identifying marks that only
                the owner would know.
              </p>

              <form onSubmit={handleSubmitClaim} className="mt-4 space-y-3">
                <textarea
                  rows={4}
                  required
                  minLength={10}
                  maxLength={1000}
                  value={proofDescription}
                  onChange={(e) => setProofDescription(e.target.value)}
                  placeholder="Explain how you can prove this item belongs to you..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-800 focus:outline-none focus:ring-1 focus:ring-blue-800"
                />
                <button
                  type="submit"
                  disabled={submittingClaim}
                  className="w-full rounded-lg bg-[#0F2744] px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-900 disabled:opacity-60"
                >
                  {submittingClaim ? 'Submitting Claim...' : 'Submit Ownership Claim'}
                </button>
              </form>
            </section>
          )}

          {canOfficerReceive && (
            <section className="rounded-2xl border border-teal-200 bg-white p-6 shadow-sm">
              <h2 className="text-base font-bold text-slate-900">
                Confirm Physical Receipt (Stage 1)
              </h2>
              <p className="mt-1 text-xs text-slate-600">
                Confirm the finder has physically handed this item over to the faculty office.
              </p>
              <form onSubmit={handleReceiveItem} className="mt-4 space-y-3">
                <textarea
                  rows={3}
                  maxLength={500}
                  value={intakeNotes}
                  onChange={(e) => setIntakeNotes(e.target.value)}
                  placeholder="Optional intake condition notes..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="w-full rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
                >
                  Confirm Office Receipt
                </button>
              </form>
            </section>
          )}

          {canOfficerRelease && (
            <section className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm">
              <h2 className="text-base font-bold text-slate-900">
                Final Owner Handover (Stage 2)
              </h2>
              <p className="mt-1 text-xs text-slate-600">
                Verify the approved claimant&apos;s UTG Student/Staff ID before releasing the item.
              </p>
              <form onSubmit={handleReleaseItem} className="mt-4 space-y-3">
                <div>
                  <label
                    htmlFor="verify-claimant-id"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Claimant UTG ID Number
                  </label>
                  <input
                    id="verify-claimant-id"
                    type="text"
                    required
                    value={verifiedIdNumber}
                    onChange={(e) => setVerifiedIdNumber(e.target.value)}
                    placeholder="e.g., UTG2026001"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase"
                  />
                </div>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={handoverNotes}
                  onChange={(e) => setHandoverNotes(e.target.value)}
                  placeholder="Optional collection notes..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="w-full rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                >
                  Complete Handover &amp; Mark Returned
                </button>
              </form>
            </section>
          )}

          {isOfficerOrAdmin && (
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-base font-bold text-slate-900">
                Ownership Claims ({claims.length})
              </h2>
              {claims.length === 0 ? (
                <p className="mt-2 text-xs text-slate-500">
                  No ownership claims have been submitted for this item yet.
                </p>
              ) : (
                <div className="mt-3 space-y-3">
                  {claims.map((claim) => (
                    <div
                      key={claim._id}
                      className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900">
                          {claim.claimant?.name} ({claim.claimant?.studentOrStaffId})
                        </span>
                        <ClaimStatusBadge status={claim.status} />
                      </div>
                      <p className="mt-2 text-slate-700">{claim.proofDescription}</p>

                      {claim.status === 'pending' && (
                        <div className="mt-3 space-y-2 border-t border-slate-200 pt-2">
                          <input
                            type="text"
                            placeholder="Review notes (optional)"
                            value={reviewNotesMap[claim._id] || ''}
                            onChange={(e) =>
                              setReviewNotesMap((p) => ({ ...p, [claim._id]: e.target.value }))
                            }
                            className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                          />
                          <div className="flex gap-2">
                            <button
                              type="button"
                              disabled={actionLoading}
                              onClick={() => handleReviewClaim(claim._id, 'approved')}
                              className="flex-1 rounded bg-emerald-700 px-2.5 py-1.5 font-semibold text-white hover:bg-emerald-800"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              disabled={actionLoading}
                              onClick={() => handleReviewClaim(claim._id, 'rejected')}
                              className="flex-1 rounded bg-rose-600 px-2.5 py-1.5 font-semibold text-white hover:bg-rose-700"
                            >
                              Reject
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
