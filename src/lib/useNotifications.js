import { useState, useCallback, useEffect } from 'react';

let globalDispatch = null;

export function setGlobalDispatch(fn) {
  globalDispatch = fn;
}

export function notify(message, type = 'info', duration = 4000) {
  if (globalDispatch) {
    globalDispatch({ message, type, duration, id: Date.now() + Math.random() });
  }
}

export function useNotifications() {
  const [toasts, setToasts] = useState([]);

  const dispatch = useCallback(({ message, type, duration, id }) => {
    setToasts(prev => [...prev, { message, type, duration, id }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, duration);
  }, []);

  useEffect(() => {
    setGlobalDispatch(dispatch);
    return () => { globalDispatch = null; };
  }, [dispatch]);

  const remove = useCallback((id) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  return { toasts, remove };
}