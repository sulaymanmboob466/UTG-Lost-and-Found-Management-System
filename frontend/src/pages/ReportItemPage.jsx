import { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import AlertBanner from '../components/AlertBanner.jsx';
import ItemForm from '../components/ItemForm.jsx';
import LoadingSpinner from '../components/LoadingSpinner.jsx';
import UtgLogo from '../components/UtgLogo.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { itemApi } from '../services/api.js';
import { getRoleHomePath } from '../utils/constants.js';

export default function ReportItemPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const [searchParams] = useSearchParams();
  const initialType = searchParams.get('type') === 'found' ? 'found' : 'lost';

  const { user } = useAuth();
  const navigate = useNavigate();

  const [initialItem, setInitialItem] = useState(null);
  const [loading, setLoading] = useState(isEdit);
  const [loadError, setLoadError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isEdit) return;
    let active = true;

    async function loadItem() {
      try {
        const res = await itemApi.getItemById(id);
        if (active) setInitialItem(res.item);
      } catch (err) {
        if (active) setLoadError(err.message || 'Could not load item report.');
      } finally {
        if (active) setLoading(false);
      }
    }

    loadItem();
    return () => {
      active = false;
    };
  }, [id, isEdit]);

  async function handleSubmit(formData) {
    setSubmitting(true);
    try {
      if (isEdit) {
        const res = await itemApi.updateItem(id, formData);
        navigate(`/items/${res.item._id}`, { replace: true });
      } else {
        const res = await itemApi.createItem(formData);
        navigate(`/items/${res.item._id}`, { replace: true });
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return <LoadingSpinner label="Loading item report..." />;
  }

  if (loadError) {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <AlertBanner type="error" message={loadError} />
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700"
        >
          Go Back
        </button>
      </div>
    );
  }

  return (
    <div className="animate-fade-in-up mx-auto max-w-3xl space-y-5">
      <div className="flex items-center gap-4 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
        <UtgLogo size="md" />
        <div>
          <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
            {isEdit ? 'Edit Item Report' : 'Report a Lost or Found Item'}
          </h1>
          <p className="mt-0.5 text-xs text-slate-600 sm:text-sm">
            {isEdit
              ? 'Update item details or photos while the item has not entered office custody.'
              : 'Provide accurate campus, faculty, and item details so it can be matched and recovered.'}
          </p>
        </div>
      </div>

      <ItemForm
        mode={isEdit ? 'edit' : 'create'}
        initialType={initialType}
        initialItem={initialItem}
        defaultCampusId={user?.campus?._id || user?.campus || ''}
        defaultFacultyId={user?.faculty?._id || user?.faculty || ''}
        submitting={submitting}
        onSubmit={handleSubmit}
        onCancel={() => navigate(isEdit ? `/items/${id}` : getRoleHomePath(user?.role))}
      />
    </div>
  );
}
