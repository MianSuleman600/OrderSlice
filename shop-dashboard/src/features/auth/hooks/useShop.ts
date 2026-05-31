import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { authService } from "../services/authService";
import type { AuthUser } from "../services/authService";

export type ShopContext = {
  id: string;
  name: string;
  email?: string;
  role: string;
  footerNote: string;
};

export function useShop() {
  const {
    data: authUser,
    isLoading,
    isFetching,
    error,
  } = useQuery({
    queryKey: ["auth-user"],
    queryFn: authService.fetchAuthUser,
    retry: false,
    staleTime: 5 * 60 * 1_000,
  });

  const shop = useMemo((): ShopContext | null => {
    if (!authUser) return null;
    return {
      id: authUser.shopId ?? "",
      name: authUser.shopName ?? "My Shop",
      email: authUser.email ?? undefined,
      role: authUser.role,
      footerNote: "Thank you for your order!",
    };
  }, [authUser]);

  return {
    shop,
    user: authUser ?? null,
    isLoading: isLoading || isFetching,
    isAuthenticated: Boolean(authUser),
    error,
  };
}
