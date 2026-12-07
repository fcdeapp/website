"use client";
import { useCallback, useEffect, useState } from "react";
export function useLoad<T>(loader: () => Promise<T>, key: string) {
  const [value, setValue] = useState<T>();
  const [error, setError] = useState<unknown>();
  const [version, setVersion] = useState(0);
  const retry = useCallback(() => setVersion((v) => v + 1), []);
  useEffect(() => {
    let active = true;
    setValue(undefined);
    setError(undefined);
    loader().then((v) => { if (active) setValue(v); }).catch((e) => { if (active) setError(e); });
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, version]);
  return { value, error, retry };
}
