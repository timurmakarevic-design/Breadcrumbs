"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Dok se neki link obrađuje, osvježavaj listu svake 3 sekunde. */
export function AutoRefresh() {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => router.refresh(), 3000);
    return () => clearInterval(t);
  }, [router]);
  return null;
}
