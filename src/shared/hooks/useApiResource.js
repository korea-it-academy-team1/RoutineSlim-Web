import { useCallback, useEffect, useRef, useState } from "react";
import { apiRequest } from "../api/apiClient";
export function useApiResource(path, { live = false } = {}) {
  const [result, setResult] = useState({ path: null, data: null });
  const data = result.path === path ? result.data : null;
  const setData = (value) =>
    setResult((previous) => ({
      path,
      data:
        typeof value === "function" ? value(previous.path === path ? previous.data : null) : value,
    }));
  const [error, setError] = useState(""),
    [retryable, setRetryable] = useState(true),
    [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false);
  const sequence = useRef(0),
    locked = useRef(false);
  const reload = useCallback(
    async ({ background = false } = {}) => {
      const current = ++sequence.current;
      if (!background) {
        setError("");
        setRetryable(true);
      }
      if (!path) {
        setData(null);
        setLoading(false);
        return;
      }
      if (!background) setLoading(true);
      try {
        const value = await apiRequest(path);
        if (current === sequence.current) {
          setData(value);
          setError("");
          setRetryable(true);
        }
        return value;
      } catch (e) {
        if (current === sequence.current) {
          setError(e.message);
          setRetryable(e.code !== "API_NOT_AVAILABLE");
        }
        throw e;
      } finally {
        if (current === sequence.current) setLoading(false);
      }
    },
    [path],
  );
  useEffect(() => {
    let refreshing = true;
    reload()
      .catch(() => {})
      .finally(() => {
        refreshing = false;
      });
    function refresh() {
      if (!path || locked.current || refreshing || (live && document.hidden)) return;
      refreshing = true;
      reload({ background: live })
        .catch(() => {})
        .finally(() => {
          refreshing = false;
        });
    }
    const interval = live && path ? window.setInterval(refresh, 30000) : null;
    if (live) document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      sequence.current++;
      if (interval !== null) window.clearInterval(interval);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [path, reload, live]);
  async function run(work) {
    if (locked.current) return false;
    locked.current = true;
    sequence.current++;
    setLoading(false);
    setBusy(true);
    setError("");
    setRetryable(true);
    try {
      await work();
      return true;
    } catch (e) {
      setError(e.message);
      setRetryable(e.code !== "API_NOT_AVAILABLE");
      return false;
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  return { data, setData, error, setError, retryable, loading, busy, reload, run };
}
