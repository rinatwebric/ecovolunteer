import { QueryClient } from "@tanstack/react-query";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchInterval: false,
      refetchOnWindowFocus: false,
      // Finite staleness: Infinity made offline/500 states indistinguishable
      // from empty results and could leak one user's cached data to the next
      // user on the same device. The auth context also clears the cache on
      // login/logout.
      staleTime: 30_000,
      retry: 1,
    },
    mutations: {
      retry: false,
    },
  },
});
