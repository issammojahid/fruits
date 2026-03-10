import { fetch } from "expo/fetch";
import { QueryClient, QueryFunction } from "@tanstack/react-query";

import { Platform } from "react-native";

/**
 * Gets the base URL for the Express API server
 * Uses EXPO_PUBLIC_DOMAIN if available (Expo Go dev), fallback to current origin on web,
 * or the hardcoded production URL for APK.
 * @returns {string} The API base URL
 */
export function getApiUrl(): string {
  // 1. Check for environment variable (used in Expo Go and development)
  if (process.env.EXPO_PUBLIC_DOMAIN) {
    const host = process.env.EXPO_PUBLIC_DOMAIN;
    const hasPort = host.includes(":");
    // In Replit dev, we usually need port 5000 for the backend
    const fullHost = hasPort ? host : `${host}:5000`;
    return `https://${fullHost}`;
  }

  // 2. On Web, if we're in production (no EXPO_PUBLIC_DOMAIN), 
  // we usually serve the frontend from the same domain as the API.
  if (Platform.OS === "web" && typeof window !== "undefined") {
    return window.location.origin;
  }

  // 3. Fallback for APK/Native production build
  // IMPORTANT: Update this to your latest Railway URL
  return "https://hurouf-l-magherib-production.up.railway.app";
}

async function throwIfResNotOk(res: Response) {
  if (!res.ok) {
    const text = (await res.text()) || res.statusText;
    throw new Error(`${res.status}: ${text}`);
  }
}

export async function apiRequest(
  method: string,
  route: string,
  data?: unknown | undefined,
): Promise<Response> {
  const baseUrl = getApiUrl();
  const url = new URL(route, baseUrl);

  const res = await fetch(url.toString(), {
    method,
    headers: data ? { "Content-Type": "application/json" } : {},
    body: data ? JSON.stringify(data) : undefined,
    credentials: "include",
  });

  await throwIfResNotOk(res);
  return res;
}

type UnauthorizedBehavior = "returnNull" | "throw";
export const getQueryFn: <T>(options: {
  on401: UnauthorizedBehavior;
}) => QueryFunction<T> =
  ({ on401: unauthorizedBehavior }) =>
  async ({ queryKey }) => {
    const baseUrl = getApiUrl();
    const url = new URL(queryKey.join("/") as string, baseUrl);

    const res = await fetch(url.toString(), {
      credentials: "include",
    });

    if (unauthorizedBehavior === "returnNull" && res.status === 401) {
      return null;
    }

    await throwIfResNotOk(res);
    return await res.json();
  };

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      queryFn: getQueryFn({ on401: "throw" }),
      refetchInterval: false,
      refetchOnWindowFocus: false,
      staleTime: Infinity,
      retry: false,
    },
    mutations: {
      retry: false,
    },
  },
});
