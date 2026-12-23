import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

const COMPARE_KEY = 'tw_compare';
const MAX_COMPARE = 3;
const CompareContext = createContext(null);

function readStoredCompare() {
  try {
    const raw = sessionStorage.getItem(COMPARE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.slice(0, MAX_COMPARE) : [];
  } catch {
    return [];
  }
}

export function CompareProvider({ children }) {
  const [compareTours, setCompareTours] = useState(readStoredCompare);
  const [compareOpen, setCompareOpen] = useState(false);

  useEffect(() => {
    try {
      sessionStorage.setItem(COMPARE_KEY, JSON.stringify(compareTours));
    } catch {
      // Ignore storage quota errors
    }
  }, [compareTours]);

  const toggleCompare = useCallback((tour) => {
    if (!tour?._id) return;
    setCompareTours((prev) => {
      const exists = prev.some((item) => item._id === tour._id);
      if (exists) {
        return prev.filter((item) => item._id !== tour._id);
      }
      if (prev.length >= MAX_COMPARE) {
        return [...prev.slice(1), tour];
      }
      return [...prev, tour];
    });
  }, []);

  const removeCompare = useCallback((tourId) => {
    setCompareTours((prev) => prev.filter((item) => item._id !== tourId));
  }, []);

  const clearCompare = useCallback(() => {
    setCompareTours([]);
    setCompareOpen(false);
  }, []);

  const isCompared = useCallback(
    (tourId) => compareTours.some((item) => item._id === tourId),
    [compareTours]
  );

  const value = useMemo(
    () => ({
      compareTours,
      compareOpen,
      setCompareOpen,
      toggleCompare,
      removeCompare,
      clearCompare,
      isCompared,
      maxCompare: MAX_COMPARE,
    }),
    [
      compareTours,
      compareOpen,
      toggleCompare,
      removeCompare,
      clearCompare,
      isCompared,
    ]
  );

  return (
    <CompareContext.Provider value={value}>{children}</CompareContext.Provider>
  );
}

export function useCompare() {
  const ctx = useContext(CompareContext);
  if (!ctx) {
    throw new Error('useCompare must be used inside CompareProvider');
  }
  return ctx;
}
