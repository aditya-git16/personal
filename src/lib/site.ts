// Site-wide constants. Only real details; anything unknown is left out rather than faked.
export const SITE = {
  name: 'Aditya Anand',
  description:
    'Aditya Anand: computational plasma physics, plasma–materials interaction and machine learning. Energy Science and Engineering, IIT Delhi.',
  github: 'https://github.com/aditya-git16',
  email: 'aditya16anand@gmail.com',
  cv: null as string | null, // set to '/cv.pdf' once public/cv.pdf exists
};

/** Prefix a site path with the configured base ("/personal"). */
export function url(p = '/'): string {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  if (/^[a-z]+:/.test(p)) return p;
  return `${base}${p.startsWith('/') ? p : `/${p}`}`;
}

export const fmtDate = (d: Date) =>
  d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
export const isoDate = (d: Date) => d.toISOString().slice(0, 10);
