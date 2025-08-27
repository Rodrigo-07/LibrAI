import { useEffect, useState } from 'react';

export function useContent(trail, group) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch(`/content/${trail}/${group}.json`)
      .then(res => res.json())
      .then(setData)
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [trail, group]);

  return { data, loading };
}
