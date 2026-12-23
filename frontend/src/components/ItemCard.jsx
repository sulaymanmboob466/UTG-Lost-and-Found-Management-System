import { Link } from 'react-router-dom';
import { formatDate, resolveAssetUrl } from '../utils/constants.js';
import {
  ArrowRightIcon,
  BuildingIcon,
  CalendarIcon,
  MapPinIcon,
  PhotoIcon,
} from './Icons.jsx';
import { ItemStatusBadge, ReportTypeBadge } from './StatusBadge.jsx';

export default function ItemCard({ item }) {
  const firstImage = item.images?.[0];

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md">
      <div className="relative h-46 w-full overflow-hidden bg-slate-100">
        {firstImage ? (
          <img
            src={resolveAssetUrl(firstImage.url)}
            alt={item.title}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            loading="lazy"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-gradient-to-br from-slate-100 to-slate-200/80 text-slate-400">
            <PhotoIcon className="h-7 w-7" />
            <span className="text-xs font-medium text-slate-500">No photo uploaded</span>
          </div>
        )}
        <div className="absolute left-3 top-3 flex items-center gap-2">
          <ReportTypeBadge reportType={item.reportType} />
        </div>
        {item.images?.length > 1 && (
          <span className="absolute bottom-2.5 right-2.5 rounded-md bg-slate-900/75 px-2 py-0.5 text-[11px] font-medium text-white backdrop-blur-xs">
            {item.images.length} photos
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            {item.category}
          </span>
          <ItemStatusBadge status={item.status} />
        </div>

        <h3 className="mt-2.5 line-clamp-1 text-base font-bold text-slate-900 group-hover:text-[#0F2744]">
          {item.title}
        </h3>
        <p className="mt-1.5 line-clamp-2 flex-1 text-sm leading-relaxed text-slate-600">
          {item.description}
        </p>

        <dl className="mt-4 space-y-2 border-t border-slate-100 pt-3.5 text-xs text-slate-600">
          <div className="flex items-center justify-between gap-2">
            <dt className="inline-flex items-center gap-1.5 font-medium text-slate-500">
              <BuildingIcon className="h-3.5 w-3.5 text-slate-400" />
              <span>Faculty</span>
            </dt>
            <dd className="text-right font-semibold text-slate-800">
              {item.campus?.name || '—'} · {item.faculty?.code || item.faculty?.name || '—'}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="inline-flex items-center gap-1.5 font-medium text-slate-500">
              <MapPinIcon className="h-3.5 w-3.5 text-slate-400" />
              <span>Location</span>
            </dt>
            <dd className="truncate text-right text-slate-700">{item.locationDetails}</dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="inline-flex items-center gap-1.5 font-medium text-slate-500">
              <CalendarIcon className="h-3.5 w-3.5 text-slate-400" />
              <span>Date</span>
            </dt>
            <dd className="text-right text-slate-700">{formatDate(item.dateOccurred)}</dd>
          </div>
        </dl>

        <Link
          to={`/items/${item._id}`}
          className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#0F2744] px-3.5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#163963] active:scale-[0.99]"
        >
          <span>View Details</span>
          <ArrowRightIcon className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5" />
        </Link>
      </div>
    </article>
  );
}
