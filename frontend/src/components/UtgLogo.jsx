import utgCrest from '../assets/utg-crest.png';

const SIZE_CLASSES = {
  xs: 'h-7 w-7 p-0.5 rounded-lg',
  sm: 'h-9 w-9 p-1 rounded-xl',
  md: 'h-11 w-11 p-1 rounded-xl',
  lg: 'h-14 w-14 p-1.5 rounded-2xl',
  xl: 'h-16 w-16 p-1.5 rounded-2xl',
};

export default function UtgLogo({
  size = 'md',
  className = '',
  framed = true,
  alt = 'University of The Gambia official crest',
}) {
  const sizeClass = SIZE_CLASSES[size] || SIZE_CLASSES.md;

  if (!framed) {
    return (
      <img
        src={utgCrest}
        alt={alt}
        className={`object-contain select-none ${sizeClass} ${className}`}
      />
    );
  }

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center bg-white shadow-sm ring-1 ring-slate-900/10 ${sizeClass} ${className}`}
    >
      <img
        src={utgCrest}
        alt={alt}
        className="h-full w-full object-contain select-none"
      />
    </span>
  );
}
