import { useEffect, useState } from 'react';

export function useLoad(loader) {
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState(null);
  useEffect(() => {
    let active = true;
    Promise.resolve().then(loader).then(data => {
      if (active) setResult({ loader, revision, data, error: '' });
    }).catch(error => {
      if (active) setResult({ loader, revision, data: null, error: error.message });
    });
    return () => { active = false; };
  }, [loader, revision]);
  const loading = !result || result.loader !== loader || result.revision !== revision;
  return {
    data: loading ? null : result.data,
    error: loading ? '' : result.error,
    loading,
    reload: () => setRevision(value => value + 1),
  };
}
