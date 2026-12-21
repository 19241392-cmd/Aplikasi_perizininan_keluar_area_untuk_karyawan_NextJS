import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

// [PANDUAN:UTIL-UI] Helper penggabung class CSS Tailwind (clsx + tailwind-merge).
export function cn(...inputs) {
  return twMerge(clsx(inputs));
}
