import { useEffect, useState } from 'react';
import { lookupApi } from '../services/api.js';
import {
  ITEM_CATEGORIES,
  MAX_IMAGE_COUNT,
  resolveAssetUrl,
  validateImageFiles,
} from '../utils/constants.js';
import AlertBanner from './AlertBanner.jsx';

export default function ItemForm({
  mode = 'create',
  initialType = 'lost',
  initialItem = null,
  defaultCampusId = '',
  defaultFacultyId = '',
  submitting = false,
  onSubmit,
  onCancel,
}) {
  const isEdit = mode === 'edit';

  const [campuses, setCampuses] = useState([]);
  const [faculties, setFaculties] = useState([]);
  const [loadingLookups, setLoadingLookups] = useState(true);

  const [reportType, setReportType] = useState(initialItem?.reportType || initialType);
  const [title, setTitle] = useState(initialItem?.title || '');
  const [category, setCategory] = useState(initialItem?.category || ITEM_CATEGORIES[0]);
  const [campus, setCampus] = useState(
    initialItem?.campus?._id || initialItem?.campus || defaultCampusId
  );
  const [faculty, setFaculty] = useState(
    initialItem?.faculty?._id || initialItem?.faculty || defaultFacultyId
  );
  const [locationDetails, setLocationDetails] = useState(initialItem?.locationDetails || '');
  const [dateOccurred, setDateOccurred] = useState(() => {
    if (initialItem?.dateOccurred) {
      return new Date(initialItem.dateOccurred).toISOString().slice(0, 10);
    }
    return new Date().toISOString().slice(0, 10);
  });
  const [description, setDescription] = useState(initialItem?.description || '');

  const [existingImages, setExistingImages] = useState(initialItem?.images || []);
  const [removedFilenames, setRemovedFilenames] = useState([]);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isEdit) {
      setReportType(initialType);
    }
  }, [initialType, isEdit]);

  useEffect(() => {
    let active = true;
    async function loadCampuses() {
      try {
        const res = await lookupApi.getCampuses();
        if (!active) return;
        setCampuses(res.campuses || []);
        if (!campus && res.campuses?.length === 1) {
          setCampus(res.campuses[0]._id);
        }
      } catch (err) {
        if (active) setError(err.message);
      } finally {
        if (active) setLoadingLookups(false);
      }
    }
    loadCampuses();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    if (!campus) {
      setFaculties([]);
      return;
    }
    async function loadFaculties() {
      try {
        const res = await lookupApi.getFaculties(campus);
        if (!active) return;
        const list = res.faculties || [];
        setFaculties(list);
        if (!list.some((f) => f._id === faculty)) {
          setFaculty(list[0]?._id || '');
        }
      } catch (err) {
        if (active) setError(err.message);
      }
    }
    loadFaculties();
    return () => {
      active = false;
    };
  }, [campus]);

  function handleFilesChange(e) {
    setError('');
    const files = Array.from(e.target.files || []);
    const keptCount = existingImages.length - removedFilenames.length;
    const validationError = validateImageFiles(files, keptCount);
    if (validationError) {
      setError(validationError);
      e.target.value = '';
      return;
    }
    setSelectedFiles(files);
  }

  function toggleRemoveExisting(filename) {
    setRemovedFilenames((prev) =>
      prev.includes(filename) ? prev.filter((name) => name !== filename) : [...prev, filename]
    );
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (title.trim().length < 3) {
      setError('Item title must be at least 3 characters.');
      return;
    }
    if (description.trim().length < 10) {
      setError('Description must be at least 10 characters.');
      return;
    }
    if (!campus || !faculty) {
      setError('Please select both a campus and a faculty/school.');
      return;
    }
    if (!locationDetails.trim()) {
      setError('Please provide where on campus the item was lost or found.');
      return;
    }
    if (!dateOccurred) {
      setError('Please provide the date the item was lost or found.');
      return;
    }

    const keptCount = existingImages.length - removedFilenames.length;
    const fileError = validateImageFiles(selectedFiles, keptCount);
    if (fileError) {
      setError(fileError);
      return;
    }

    const formData = new FormData();
    formData.append('title', title.trim());
    formData.append('description', description.trim());
    formData.append('category', category);
    if (!isEdit) {
      formData.append('reportType', reportType);
    }
    formData.append('campus', campus);
    formData.append('faculty', faculty);
    formData.append('locationDetails', locationDetails.trim());
    formData.append('dateOccurred', new Date(dateOccurred).toISOString());

    if (isEdit && removedFilenames.length > 0) {
      formData.append('removeImages', JSON.stringify(removedFilenames));
    }

    selectedFiles.forEach((file) => {
      formData.append('images', file);
    });

    try {
      await onSubmit(formData);
    } catch (err) {
      setError(err.message || 'Failed to save item report.');
    }
  }

  const remainingSlots = MAX_IMAGE_COUNT - (existingImages.length - removedFilenames.length);

  return (
    <form onSubmit={handleSubmit} className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <AlertBanner type="error" message={error} onDismiss={() => setError('')} />

      {!isEdit && (
        <div>
          <label className="block text-sm font-semibold text-slate-800">Report Type</label>
          <div className="mt-2 grid grid-cols-2 gap-3">
            {[
              { value: 'lost', title: 'Lost Item', hint: 'I misplaced an item on campus' },
              { value: 'found', title: 'Found Item', hint: 'I found an item to log/return' },
            ].map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setReportType(option.value)}
                className={`rounded-lg border p-3 text-left transition ${
                  reportType === option.value
                    ? 'border-[#0F2744] bg-blue-50/70 ring-1 ring-[#0F2744]'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <p className="text-sm font-semibold text-slate-900">{option.title}</p>
                <p className="mt-0.5 text-xs text-slate-600">{option.hint}</p>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="item-title" className="block text-sm font-semibold text-slate-800">
            Item Title
          </label>
          <input
            id="item-title"
            type="text"
            required
            maxLength={120}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Black HP Laptop Charger or UTG Student ID Card"
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-800 focus:outline-none focus:ring-1 focus:ring-blue-800"
          />
        </div>

        <div>
          <label htmlFor="item-category" className="block text-sm font-semibold text-slate-800">
            Category
          </label>
          <select
            id="item-category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-800 focus:outline-none focus:ring-1 focus:ring-blue-800"
          >
            {ITEM_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="item-date" className="block text-sm font-semibold text-slate-800">
            Date {reportType === 'found' ? 'Found' : 'Lost'}
          </label>
          <input
            id="item-date"
            type="date"
            required
            max={new Date().toISOString().slice(0, 10)}
            value={dateOccurred}
            onChange={(e) => setDateOccurred(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-800 focus:outline-none focus:ring-1 focus:ring-blue-800"
          />
        </div>

        <div>
          <label htmlFor="item-campus" className="block text-sm font-semibold text-slate-800">
            UTG Campus
          </label>
          <select
            id="item-campus"
            required
            disabled={loadingLookups}
            value={campus}
            onChange={(e) => setCampus(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-800 focus:outline-none focus:ring-1 focus:ring-blue-800 disabled:bg-slate-100"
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
          <label htmlFor="item-faculty" className="block text-sm font-semibold text-slate-800">
            School / Faculty
          </label>
          <select
            id="item-faculty"
            required
            disabled={!campus || faculties.length === 0}
            value={faculty}
            onChange={(e) => setFaculty(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-800 focus:outline-none focus:ring-1 focus:ring-blue-800 disabled:bg-slate-100"
          >
            <option value="">Select faculty</option>
            {faculties.map((f) => (
              <option key={f._id} value={f._id}>
                {f.code} — {f.name}
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="item-location" className="block text-sm font-semibold text-slate-800">
            Specific Campus Location
          </label>
          <input
            id="item-location"
            type="text"
            required
            maxLength={250}
            value={locationDetails}
            onChange={(e) => setLocationDetails(e.target.value)}
            placeholder="e.g., ICT Lecture Room 2, Main Library Ground Floor"
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-800 focus:outline-none focus:ring-1 focus:ring-blue-800"
          />
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="item-description" className="block text-sm font-semibold text-slate-800">
            Detailed Description
          </label>
          <textarea
            id="item-description"
            rows={4}
            required
            maxLength={2000}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe color, brand, distinguishing marks, or context (avoid posting full sensitive ID numbers publicly)."
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-800 focus:outline-none focus:ring-1 focus:ring-blue-800"
          />
        </div>
      </div>

      {isEdit && existingImages.length > 0 && (
        <div>
          <p className="text-sm font-semibold text-slate-800">Existing Photos</p>
          <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {existingImages.map((img) => {
              const markedForRemoval = removedFilenames.includes(img.filename);
              return (
                <div
                  key={img.filename}
                  className={`relative overflow-hidden rounded-lg border p-1.5 ${
                    markedForRemoval ? 'border-rose-300 bg-rose-50 opacity-60' : 'border-slate-200'
                  }`}
                >
                  <img
                    src={resolveAssetUrl(img.url)}
                    alt="Uploaded item"
                    className="h-24 w-full rounded object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => toggleRemoveExisting(img.filename)}
                    className="mt-1.5 w-full rounded bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-200"
                  >
                    {markedForRemoval ? 'Keep Photo' : 'Remove Photo'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div>
        <label htmlFor="item-images" className="block text-sm font-semibold text-slate-800">
          Item Photos (Optional — JPEG, PNG, or WebP, max {MAX_IMAGE_COUNT} total, 3MB each)
        </label>
        <input
          id="item-images"
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp"
          disabled={remainingSlots <= 0}
          onChange={handleFilesChange}
          className="mt-1.5 block w-full text-sm text-slate-600 file:mr-4 file:rounded-lg file:border-0 file:bg-slate-100 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-slate-800 hover:file:bg-slate-200 disabled:opacity-50"
        />
        {remainingSlots <= 0 && (
          <p className="mt-1 text-xs text-amber-700">
            Maximum of 3 photos reached. Remove an existing photo to upload a new one.
          </p>
        )}
        {selectedFiles.length > 0 && (
          <ul className="mt-2 space-y-1 text-xs text-slate-600">
            {selectedFiles.map((file) => (
              <li key={file.name}>
                Selected: <span className="font-medium text-slate-800">{file.name}</span> (
                {(file.size / 1024).toFixed(1)} KB)
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-100 pt-4">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={submitting}
          className="rounded-lg bg-[#0F2744] px-5 py-2 text-sm font-semibold text-white transition hover:bg-blue-900 disabled:opacity-60"
        >
          {submitting
            ? 'Saving...'
            : isEdit
              ? 'Save Changes'
              : reportType === 'found'
                ? 'Submit Found Report'
                : 'Submit Lost Report'}
        </button>
      </div>
    </form>
  );
}
