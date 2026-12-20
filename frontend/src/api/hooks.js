import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { api } from "./client";

export function useGet(path, params, options = {}) {
  return useQuery({
    queryKey: [path, params || {}],
    queryFn: () => api.get(path, { params }).then((r) => r.data),
    placeholderData: keepPreviousData,
    ...options,
  });
}

export const useSettings = () => useGet("/settings/", null, { staleTime: 5 * 60 * 1000 });

/** DRF lists are either a plain array or { results, count }. */
export const listOf = (data) => (Array.isArray(data) ? data : data?.results || []);
