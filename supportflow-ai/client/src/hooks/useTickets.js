import { useState, useEffect, useCallback } from 'react';
import { api } from '../services/api';

/**
 * Hook for fetching tickets list with filtering.
 * Calls GET /api/tickets (MongoDB-backed).
 */
export function useTickets(filters = {}) {
  const [tickets, setTickets] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchTickets = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await api.tickets.list(filters);
      setTickets(data.tickets || []);
      setTotal(data.total || 0);
    } catch (err) {
      setError(err.message);
      setTickets([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [JSON.stringify(filters)]);

  useEffect(() => {
    fetchTickets();
  }, [fetchTickets]);

  return { tickets, total, loading, error, refetch: fetchTickets };
}

/**
 * Hook for a single ticket by ID.
 * Calls GET /api/tickets/:id (MongoDB-backed).
 */
export function useTicket(id) {
  const [ticket, setTicket] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [fetchKey, setFetchKey] = useState(0);

  useEffect(() => {
    if (!id) {
      setTicket(null);
      setLoading(false);
      return;
    }

    let cancelled = false;

    (async () => {
      try {
        setLoading(true);
        setError(null);
        const data = await api.tickets.get(id);
        if (!cancelled) setTicket(data);
      } catch (err) {
        if (!cancelled) {
          setError(err.message);
          setTicket(null);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => { cancelled = true; };
  }, [id, fetchKey]);

  return { ticket, loading, error, refetch: () => setFetchKey((k) => k + 1), setTicket };
}
