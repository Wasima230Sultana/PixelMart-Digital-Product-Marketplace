"use client";

import { useEffect, useState } from "react";
import { publicGet } from "@/lib/public-api";

/** One reusable loading/error/data state for every public section. */
export function usePublicData<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loadedPath, setLoadedPath] = useState<string | null>(null);

  const loading = path !== null && loadedPath !== path;

  useEffect(() => {
    if (!path) return;
    let active = true;
    publicGet<T>(path)
      .then((result) => {
        if (!active) return;
        setData(result);
        setError(null);
        setLoadedPath(path);
      })
      .catch((cause: unknown) => {
        if (!active) return;
        setData(null);
        setError(cause instanceof Error ? cause.message : "Could not load this section");
        setLoadedPath(path);
      });
    return () => {
      active = false;
    };
  }, [path]);

  return { data, error, loading };
}
