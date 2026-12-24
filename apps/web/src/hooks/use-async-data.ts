"use client";

import { useEffect, useState } from "react";

interface AsyncState<T> {
  key: string;
  data: T | null;
  error: string | null;
}

/**
 * Request-keyed async data hook: loading is derived from the key, so effects
 * never call setState synchronously and stale responses are discarded.
 * Pass a memoized `fetch` function so changing filters triggers exactly one call.
 */
export function useAsyncData<T>(key: string, fetch: () => Promise<T>) {
  const [state, setState] = useState<AsyncState<T> | null>(null);

  useEffect(() => {
    let active = true;
    fetch()
      .then((data) => {
        if (active) setState({ key, data, error: null });
      })
      .catch((cause: unknown) => {
        if (active) {
          setState({
            key,
            data: null,
            error: cause instanceof Error ? cause.message : "The request could not be completed",
          });
        }
      });
    return () => {
      active = false;
    };
  }, [key, fetch]);

  const current = state?.key === key ? state : null;
  return {
    data: current?.data ?? null,
    error: current?.error ?? null,
    loading: current === null,
  };
}
