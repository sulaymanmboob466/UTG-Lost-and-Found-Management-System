import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import AlertBanner from '../components/AlertBanner.jsx';
import EmptyState from '../components/EmptyState.jsx';
import LoadingSpinner from '../components/LoadingSpinner.jsx';
import { ItemStatusBadge, ReportTypeBadge } from '../components/StatusBadge.jsx';
import UtgLogo from '../components/UtgLogo.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { adminApi, itemApi, lookupApi } from '../services/api.js';
import { formatDate, isValidUtgEmail } from '../utils/constants.js';

export default function AdminDashboardPage() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('officers');

  const [campuses, setCampuses] = useState([]);
  const [faculties, setFaculties] = useState([]);
  const [summary, setSummary] = useState(null);
  const [officers, setOfficers] = useState([]);
  const [items, setItems] = useState([]);

  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState({ type: '', message: '' });

  // Create officer form
  const [newOfficer, setNewOfficer] = useState({
    name: '',
    email: '',
    studentOrStaffId: '',
    password: '',
    campus: '',
    faculty: '',
  });
  const [creating, setCreating] = useState(false);

  // Officer editing state
  const [editingOfficerId, setEditingOfficerId] = useState('');
  const [editOfficerForm, setEditOfficerForm] = useState({
    name: '',
    campus: '',
    faculty: '',
  });
  const [savingOfficer, setSavingOfficer] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [campRes, facRes, sumRes, offRes, itemsRes] = await Promise.all([
        lookupApi.getCampuses(),
        lookupApi.getFaculties(),
        adminApi.getSummary(),
        adminApi.listOfficers(),
        itemApi.listItems({ limit: 50 }),
      ]);

      const campusList = campRes.campuses || [];
      const facultyList = facRes.faculties || [];
      setCampuses(campusList);
      setFaculties(facultyList);
      setSummary(sumRes.summary);
      setOfficers(offRes.officers || []);
      setItems(itemsRes.items || []);

      setNewOfficer((prev) => ({
        ...prev,
        campus: prev.campus || campusList[0]?._id || '',
        faculty: prev.faculty || facultyList[0]?._id || '',
      }));
    } catch (err) {
      setNotice({ type: 'error', message: err.message || 'Could not load admin dashboard.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  function getFacultiesForCampus(campusId) {
    if (!campusId) return faculties;
    return faculties.filter((f) =>
      (f.campuses || []).some((c) => (c._id || c) === campusId)
    );
  }

  async function handleCreateOfficer(e) {
    e.preventDefault();
    setNotice({ type: '', message: '' });

    if (newOfficer.name.trim().length < 2) {
      setNotice({ type: 'error', message: 'Officer name must be at least 2 characters.' });
      return;
    }
    if (!isValidUtgEmail(newOfficer.email)) {
      setNotice({ type: 'error', message: 'Officer email must use the @utg.edu.gm domain.' });
      return;
    }
    if (!newOfficer.studentOrStaffId.trim()) {
      setNotice({ type: 'error', message: 'Staff ID is required.' });
      return;
    }
    if (newOfficer.password.length < 6) {
      setNotice({ type: 'error', message: 'Password must be at least 6 characters.' });
      return;
    }
    if (!newOfficer.campus || !newOfficer.faculty) {
      setNotice({ type: 'error', message: 'Please assign both a campus and a faculty.' });
      return;
    }

    setCreating(true);
    try {
      const res = await adminApi.createOfficer({
        name: newOfficer.name.trim(),
        email: newOfficer.email.trim().toLowerCase(),
        studentOrStaffId: newOfficer.studentOrStaffId.trim().toUpperCase(),
        password: newOfficer.password,
        campus: newOfficer.campus,
        faculty: newOfficer.faculty,
      });
      setNotice({ type: 'success', message: res.message });
      setNewOfficer((prev) => ({
        ...prev,
        name: '',
        email: '',
        studentOrStaffId: '',
        password: '',
      }));
      await loadAll();
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setCreating(false);
    }
  }

  function startEditOfficer(officer) {
    setEditingOfficerId(officer._id);
    setEditOfficerForm({
      name: officer.name,
      campus: officer.campus?._id || '',
      faculty: officer.faculty?._id || '',
    });
  }

  async function handleSaveOfficer(officerId) {
    setSavingOfficer(true);
    setNotice({ type: '', message: '' });
    try {
      const res = await adminApi.updateOfficer(officerId, editOfficerForm);
      setNotice({ type: 'success', message: res.message });
      setEditingOfficerId('');
      await loadAll();
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setSavingOfficer(false);
    }
  }

  async function handleToggleActive(officer) {
    setSavingOfficer(true);
    setNotice({ type: '', message: '' });
    try {
      const res = await adminApi.updateOfficer(officer._id, {
        isActive: !officer.isActive,
      });
      setNotice({ type: 'success', message: res.message });
      await loadAll();
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setSavingOfficer(false);
    }
  }

  const createCampusFaculties = getFacultiesForCampus(newOfficer.campus);
  const editCampusFaculties = getFacultiesForCampus(editOfficerForm.campus);

  const systemStats = [
    { label: 'Total Items', value: summary?.totalItems ?? 0 },
    { label: 'Pending Handovers', value: summary?.pendingHandovers ?? 0 },
    { label: 'Received Items', value: summary?.receivedItems ?? 0 },
    { label: 'Pending Claims', value: summary?.pendingClaims ?? 0 },
    { label: 'Returned Items', value: summary?.returnedItems ?? 0 },
    { label: 'Active Officers', value: `${summary?.activeOfficers ?? 0}/${summary?.totalOfficers ?? 0}` },
    { label: 'Students', value: summary?.totalStudents ?? 0 },
    { label: 'Campuses / Faculties', value: `${summary?.totalCampuses ?? 0} / ${summary?.totalFaculties ?? 0}` },
  ];

  return (
    <div className="animate-fade-in-up space-y-6">
      <section className="flex items-center gap-4 rounded-2xl border border-slate-200/90 bg-gradient-to-r from-white via-white to-slate-50 p-5 shadow-xs sm:p-6">
        <UtgLogo size="lg" className="hidden sm:inline-flex" />
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
            Administrator Console · {user?.studentOrStaffId}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            UTG System-Wide Oversight &amp; Officer Management
          </h1>
          <p className="mt-0.5 text-sm text-slate-600">
            Monitor lost &amp; found recovery activity across all UTG campuses and provision or
            assign faculty officer accounts.
          </p>
        </div>
      </section>

      <AlertBanner
        type={notice.type}
        message={notice.message}
        onDismiss={() => setNotice({ type: '', message: '' })}
      />

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {systemStats.map((stat) => (
          <div
            key={stat.label}
            className="rounded-2xl border border-slate-200/90 border-t-[3px] border-t-[#0F2744] bg-white p-4 shadow-xs"
          >
            <p className="text-xs font-semibold text-slate-500">{stat.label}</p>
            <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-[#0F2744]">
              {stat.value}
            </p>
          </div>
        ))}
      </section>

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2" role="tablist">
        {[
          { id: 'officers', label: `Faculty Officers (${officers.length})` },
          { id: 'items', label: `All System Reports (${items.length})` },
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
        <LoadingSpinner label="Loading administration data..." />
      ) : (
        <>
          {activeTab === 'officers' && (
            <div className="grid gap-6 lg:grid-cols-3">
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-1">
                <h2 className="text-lg font-bold text-slate-900">Create Faculty Officer</h2>
                <p className="mt-1 text-xs text-slate-600">
                  Officers cannot self-register; create and assign accounts here.
                </p>

                <form onSubmit={handleCreateOfficer} className="mt-4 space-y-3">
                  <div>
                    <label htmlFor="off-name" className="block text-xs font-semibold text-slate-700">
                      Full Name
                    </label>
                    <input
                      id="off-name"
                      type="text"
                      required
                      value={newOfficer.name}
                      onChange={(e) => setNewOfficer((p) => ({ ...p, name: e.target.value }))}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>

                  <div>
                    <label htmlFor="off-email" className="block text-xs font-semibold text-slate-700">
                      UTG Email
                    </label>
                    <input
                      id="off-email"
                      type="email"
                      required
                      value={newOfficer.email}
                      onChange={(e) => setNewOfficer((p) => ({ ...p, email: e.target.value }))}
                      placeholder="officer@utg.edu.gm"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>

                  <div>
                    <label htmlFor="off-id" className="block text-xs font-semibold text-slate-700">
                      Staff ID
                    </label>
                    <input
                      id="off-id"
                      type="text"
                      required
                      value={newOfficer.studentOrStaffId}
                      onChange={(e) =>
                        setNewOfficer((p) => ({ ...p, studentOrStaffId: e.target.value }))
                      }
                      placeholder="STF001"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase"
                    />
                  </div>

                  <div>
                    <label htmlFor="off-pass" className="block text-xs font-semibold text-slate-700">
                      Temporary Password
                    </label>
                    <input
                      id="off-pass"
                      type="password"
                      required
                      minLength={6}
                      value={newOfficer.password}
                      onChange={(e) => setNewOfficer((p) => ({ ...p, password: e.target.value }))}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="off-campus"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Assign Campus
                    </label>
                    <select
                      id="off-campus"
                      required
                      value={newOfficer.campus}
                      onChange={(e) => {
                        const campusId = e.target.value;
                        const matching = getFacultiesForCampus(campusId);
                        setNewOfficer((p) => ({
                          ...p,
                          campus: campusId,
                          faculty: matching[0]?._id || '',
                        }));
                      }}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      <option value="">Select campus</option>
                      {campuses.map((c) => (
                        <option key={c._id} value={c._id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="off-faculty"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Assign Faculty
                    </label>
                    <select
                      id="off-faculty"
                      required
                      value={newOfficer.faculty}
                      onChange={(e) => setNewOfficer((p) => ({ ...p, faculty: e.target.value }))}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      <option value="">Select faculty</option>
                      {createCampusFaculties.map((f) => (
                        <option key={f._id} value={f._id}>
                          {f.code} — {f.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="submit"
                    disabled={creating}
                    className="w-full rounded-lg bg-[#0F2744] px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-900 disabled:opacity-60"
                  >
                    {creating ? 'Creating Officer...' : 'Create Faculty Officer'}
                  </button>
                </form>
              </section>

              <section className="space-y-3 lg:col-span-2">
                <h2 className="text-lg font-bold text-slate-900">
                  Existing Faculty Officers ({officers.length})
                </h2>

                {officers.length === 0 ? (
                  <EmptyState
                    title="No faculty officers created yet"
                    description="Use the form to create and assign a faculty officer to a UTG campus and school."
                  />
                ) : (
                  officers.map((officer) => {
                    const isEditing = editingOfficerId === officer._id;
                    return (
                      <div
                        key={officer._id}
                        className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-base font-semibold text-slate-900">
                                {officer.name}
                              </h3>
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                  officer.isActive
                                    ? 'bg-emerald-50 text-emerald-800'
                                    : 'bg-slate-200 text-slate-700'
                                }`}
                              >
                                {officer.isActive ? 'Active' : 'Inactive'}
                              </span>
                            </div>
                            <p className="text-xs text-slate-600">
                              {officer.email} · ID: {officer.studentOrStaffId}
                            </p>
                            <p className="mt-1 text-xs font-medium text-slate-800">
                              Assigned: {officer.campus?.name} · {officer.faculty?.code} (
                              {officer.faculty?.name})
                            </p>
                          </div>

                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                isEditing ? setEditingOfficerId('') : startEditOfficer(officer)
                              }
                              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              {isEditing ? 'Cancel' : 'Reassign'}
                            </button>
                            <button
                              type="button"
                              disabled={savingOfficer}
                              onClick={() => handleToggleActive(officer)}
                              className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                                officer.isActive
                                  ? 'border border-rose-200 bg-rose-50 text-rose-800 hover:bg-rose-100'
                                  : 'bg-emerald-700 text-white hover:bg-emerald-800'
                              }`}
                            >
                              {officer.isActive ? 'Deactivate' : 'Activate'}
                            </button>
                          </div>
                        </div>

                        {isEditing && (
                          <div className="mt-4 grid gap-3 border-t border-slate-100 pt-3 sm:grid-cols-3">
                            <input
                              type="text"
                              value={editOfficerForm.name}
                              onChange={(e) =>
                                setEditOfficerForm((p) => ({ ...p, name: e.target.value }))
                              }
                              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                            />
                            <select
                              value={editOfficerForm.campus}
                              onChange={(e) => {
                                const cId = e.target.value;
                                const match = getFacultiesForCampus(cId);
                                setEditOfficerForm((p) => ({
                                  ...p,
                                  campus: cId,
                                  faculty: match[0]?._id || '',
                                }));
                              }}
                              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                            >
                              {campuses.map((c) => (
                                <option key={c._id} value={c._id}>
                                  {c.name}
                                </option>
                              ))}
                            </select>
                            <select
                              value={editOfficerForm.faculty}
                              onChange={(e) =>
                                setEditOfficerForm((p) => ({ ...p, faculty: e.target.value }))
                              }
                              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                            >
                              {editCampusFaculties.map((f) => (
                                <option key={f._id} value={f._id}>
                                  {f.code} — {f.name}
                                </option>
                              ))}
                            </select>
                            <div className="sm:col-span-3 flex justify-end">
                              <button
                                type="button"
                                disabled={savingOfficer}
                                onClick={() => handleSaveOfficer(officer._id)}
                                className="rounded-lg bg-[#0F2744] px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-900"
                              >
                                Save Assignment
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </section>
            </div>
          )}

          {activeTab === 'items' && (
            <div className="space-y-4">
              {items.length === 0 ? (
                <EmptyState
                  title="No item reports in the system"
                  description="Lost and found reports across all campuses and faculties will appear here."
                />
              ) : (
                <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
                  <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                    <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-600">
                      <tr>
                        <th className="px-4 py-3">Item</th>
                        <th className="px-4 py-3">Type</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Campus / Faculty</th>
                        <th className="px-4 py-3">Date</th>
                        <th className="px-4 py-3 text-right">Oversight</th>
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
                          <td className="px-4 py-3 text-slate-600">
                            {item.campus?.name} · {item.faculty?.code}
                          </td>
                          <td className="px-4 py-3 text-slate-600">
                            {formatDate(item.dateOccurred)}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <Link
                              to={`/items/${item._id}`}
                              className="font-semibold text-[#0F2744] hover:underline"
                            >
                              Inspect / Manage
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
