import { getApiConfig } from "../../../shared/api/apiConfig";
import * as accountApi from "../api/accountApi";
import { useEffect, useRef, useState } from "react";

const readCache = (key) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const writeCache = (key, value) => {
  try {
    localStorage.setItem(key, String(value));
  } catch {
    /* Account storage remains authoritative. */
  }
};
function valid(name, value, fallback) {
  if (name === "reminder-days")
    return value != null &&
      Number.isInteger(Number(value)) &&
      Number(value) >= 0 &&
      Number(value) <= 30
      ? Number(value)
      : fallback;
  if (name === "budget")
    return value === "" || /^[0-9]{1,15}$/.test(String(value)) ? String(value) : fallback;
  return value;
}
export function useAccountSetting(user, name, fallback) {
  const key = `routineslim:${name}:${user}`;
  const [draft, setValue] = useState(null),
    [savedValue, setSavedValue] = useState(fallback),
    [ready, setReady] = useState(false),
    [error, setError] = useState(""),
    [saving, setSaving] = useState(false);
  const currentKey = useRef(key);
  currentKey.current = key;
  const writeVersion = useRef(0);
  const pendingWrite = useRef(null);
  const serverMode = getApiConfig().mode === "server-dev";
  const value = draft ?? savedValue;
  useEffect(() => {
    let active = true;
    let loading = false;
    setReady(false);
    setError("");
    setValue(null);
    setSavedValue(fallback);
    setSaving(false);

    async function load() {
      if (loading || pendingWrite.current === key) return;
      loading = true;
      const version = writeVersion.current;
      const isCurrent = () => active && version === writeVersion.current;
      try {
        const result = await accountApi.getSetting(name);
        let current = JSON.parse(result.json);
        if (!serverMode && current === null) {
          const cached = readCache(key);
          current = valid(name, cached ?? fallback, fallback);
          if (cached !== null && isCurrent()) await accountApi.saveSetting(name, current);
        }
        if (isCurrent()) {
          current = valid(name, current, fallback);
          setSavedValue(current);
          writeCache(key, current);
          setReady(true);
          setError("");
        }
      } catch (error) {
        if (isCurrent()) setError(error.message);
      } finally {
        loading = false;
      }
    }

    function refresh() {
      if (!document.hidden) void load();
    }
    void load();
    const interval = serverMode ? window.setInterval(refresh, 30000) : null;
    if (serverMode) window.addEventListener("focus", refresh);
    return () => {
      active = false;
      if (interval !== null) window.clearInterval(interval);
      window.removeEventListener("focus", refresh);
    };
  }, [key, name, fallback, serverMode]);

  async function save(next = value) {
    if (pendingWrite.current === key) return;
    pendingWrite.current = key;
    writeVersion.current++;
    setSaving(true);
    try {
      await accountApi.saveSetting(name, next);
      writeCache(key, next);
      if (currentKey.current === key) {
        setValue(null);
        setSavedValue(next);
        setError("");
      }
    } finally {
      if (pendingWrite.current === key) pendingWrite.current = null;
      if (currentKey.current === key) setSaving(false);
    }
  }
  return { value, savedValue, setValue, ready, error, save, saving };
}
