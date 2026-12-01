import { useEffect, useState } from 'react';

// The tag never changes while the app runs, so it is fetched once and shared across remounts.
let cached: string | null = null;

export const resetVersionTagCache = () => {
  cached = null;
};

export default function useVersionTag() {
  const [tag, setTag] = useState(cached);

  useEffect(() => {
    if (cached) return;

    let active = true;

    fetch('/api/version')
      .then((res) => (res.ok ? res.json() : { tag: null }))
      .then((data) => {
        cached = data.tag;
        if (active) setTag(data.tag);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  return tag;
}
