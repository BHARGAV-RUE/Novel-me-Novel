import React, { useState } from 'react';
import { BookMarked } from 'lucide-react';

interface CoverArtProps {
  title: string;
  author: string;
  coverImage?: string;
  coverGradient: string;
  className?: string;
}

export const CoverArt: React.FC<CoverArtProps> = ({
  title,
  author,
  coverImage,
  coverGradient,
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  if (coverImage && !imgFailed) {
    return (
      <div
        className={`relative overflow-hidden rounded-lg border border-stone-200/80 bg-stone-900 ${className}`}
      >
        <img
          src={coverImage}
          alt={`Cover illustration for ${title}`}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
      </div>
    );
  }

  return (
    <div
      style={{ background: coverGradient }}
      className={`relative flex flex-col justify-between overflow-hidden rounded-lg border border-stone-800/20 p-3 text-white ${className}`}
    >
      <div className="flex items-start justify-between gap-1 opacity-85">
        <span className="text-[7px] font-semibold uppercase leading-tight tracking-wide">
          Novel-me-Novel Edition
        </span>
        <BookMarked className="h-3 w-3 shrink-0" aria-hidden="true" />
      </div>
      <div className="my-auto py-1">
        <h3 className="font-display text-sm font-semibold leading-tight tracking-tight text-white line-clamp-3">
          {title}
        </h3>
      </div>
      <div className="border-t border-white/20 pt-1.5 text-[9px] text-white/85 truncate">
        by {author}
      </div>
    </div>
  );
};
