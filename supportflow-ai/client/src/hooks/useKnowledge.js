import { useState, useEffect, useCallback } from 'react';
import { api } from '../services/api';

/**
 * Hook for fetching knowledge documents with filtering.
 * Calls GET /api/knowledge (MongoDB-backed).
 */
export function useKnowledge(filters = {}) {
  const [documents, setDocuments] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchDocuments = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await api.knowledge.list(filters);
      setDocuments(data.documents || []);
      setTotal(data.total || 0);
    } catch (err) {
      setError(err.message);
      setDocuments([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [JSON.stringify(filters)]);

  useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments]);

  return { documents, total, loading, error, refetch: fetchDocuments };
}
