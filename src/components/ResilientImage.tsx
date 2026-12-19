import { useEffect, useState } from 'react';
import { Shirt } from 'lucide-react';
import { sanitizeSafeImageUrl } from '../lib/urlSafety';

interface ResilientImageProps {
  src: string;
  alt: string;
  className?: string;
}

export function ResilientImage({ src, alt, className = '' }: ResilientImageProps) {
  const [hasError, setHasError] = useState(false);
  const safeSrc = sanitizeSafeImageUrl(src);

  useEffect(() => {
    setHasError(false);
  }, [safeSrc]);

  if (hasError || !safeSrc) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#F2F0EC] text-[#57534E] p-4 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <Shirt className="w-8 h-8 mb-2 opacity-50" strokeWidth={1.5} />
        <span className="text-xs font-medium line-clamp-2 max-w-[180px]">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={safeSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={className}
      loading="lazy"
    />
  );
}
