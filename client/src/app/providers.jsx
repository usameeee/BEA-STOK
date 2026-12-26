import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';

import i18n from '../i18n/index.js';
import { toast } from '../lib/toast.js';

// Reads failing in the background surface a single toast with the server's
// own explanation; the calling page can still render its inline state.
function onQueryError(error) {
  toast.error(error?.message ?? i18n.t('catalog.toast.genericError'));
}

// Every mutation reports itself: successes use the optional
// `meta.successMessage` supplied by the caller, failures fall back to the
// server message so the user always gets a clear explanation.
function onMutationSuccess(_data, _variables, _context, mutation) {
  if (mutation.meta?.successMessage) toast.success(mutation.meta.successMessage);
}

function onMutationError(error, _variables, _context, mutation) {
  toast.error(mutation.meta?.errorMessage ?? error?.message ?? i18n.t('catalog.toast.genericError'));
}

const queryClient = new QueryClient({
  queryCache: new QueryCache({ onError: onQueryError }),
  mutationCache: new MutationCache({
    onSuccess: onMutationSuccess,
    onError: onMutationError,
  }),
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
      staleTime: 30_000,
    },
  },
});

export function Providers({ children }) {
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
