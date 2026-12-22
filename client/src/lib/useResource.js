import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { api } from './api.js';

// Shared TanStack Query hooks for plain CRUD collections
// (units, suppliers, products, warehouses).
export function useResourceList(resource, params = {}) {
  const query = new URLSearchParams(
    Object.fromEntries(Object.entries(params).filter(([, value]) => value)),
  ).toString();

  return useQuery({
    queryKey: [resource, 'list', params],
    queryFn: () => api.get(`/${resource}${query ? `?${query}` : ''}`),
    select: (data) => data.items ?? [],
  });
}

export function useResourceMutations(resource) {
  const queryClient = useQueryClient();

  const invalidate = () => queryClient.invalidateQueries({ queryKey: [resource] });

  const create = useMutation({
    mutationFn: (body) => api.post(`/${resource}`, body),
    onSuccess: invalidate,
  });

  const update = useMutation({
    mutationFn: ({ id, ...body }) => api.patch(`/${resource}/${id}`, body),
    onSuccess: invalidate,
  });

  const remove = useMutation({
    mutationFn: (id) => api.delete(`/${resource}/${id}`),
    onSuccess: invalidate,
  });

  return { create, update, remove };
}
