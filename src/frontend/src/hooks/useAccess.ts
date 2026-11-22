import { useQuery } from "@tanstack/react-query";
import { type Level, api, getSession, levelFor } from "../api/client";

/** Hak akses modul untuk peran yang sedang login (Admin: penuh). */
export function useMyAccess() {
  const role = getSession()?.r;
  return useQuery({
    queryKey: ["myAccess", role],
    queryFn: () => api.myAccess(),
    enabled: !!role && role !== "admin",
    staleTime: 20_000,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });
}

/** Tingkat akses ke satu halaman dashboard; `ready` false selama hak akses belum dimuat. */
export function usePathLevel(path: string): { level: Level; ready: boolean } {
  const role = getSession()?.r;
  const { data, isLoading } = useMyAccess();
  return {
    level: levelFor(role, data, path),
    ready: role === "admin" || !isLoading,
  };
}
