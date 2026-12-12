import React, { useEffect, useState } from 'react';
import { resolveMediaUrl } from '../../utils/api';

interface UserAvatarProps {
  src?: string | null;
  name?: string | null;
  sizeClass?: string;
  textClass?: string;
  roundedClass?: string;
  variant?: 'soft' | 'solid';
  className?: string;
}

export function getUserInitials(name?: string | null, fallback = 'U'): string {
  const clean = (name || '').trim();
  if (!clean) return fallback;
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  return parts[0].slice(0, 2).toUpperCase();
}

export const UserAvatar: React.FC<UserAvatarProps> = ({
  src,
  name,
  sizeClass = 'w-10 h-10',
  textClass = 'text-xs',
  roundedClass = 'rounded-full',
  variant = 'soft',
  className = '',
}) => {
  const resolved = resolveMediaUrl(src);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [resolved]);

  const bgClass =
    variant === 'solid'
      ? 'bg-gradient-to-br from-flyora-teal to-teal-600 text-white'
      : 'bg-teal-100 text-teal-800';

  if (resolved && !imgFailed) {
    return (
      <img
        src={resolved}
        alt={name || 'User'}
        onError={() => setImgFailed(true)}
        className={`${sizeClass} ${roundedClass} object-cover shrink-0 bg-slate-100 ${className}`.trim()}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} ${roundedClass} ${bgClass} flex items-center justify-center font-black ${textClass} shrink-0 ${className}`.trim()}
    >
      {getUserInitials(name)}
    </div>
  );
};
