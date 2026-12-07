"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import Footer from "@/components/layout/footer";
import Navigation from "@/components/layout/navigation";
import ScrollIndicator from "@/components/layout/scroll-indicator";
import SmoothScroll from "@/components/layout/smooth-scroll";

export default function SiteFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isBirthdayExperience = pathname?.startsWith("/sorpresa-tania");

  if (isBirthdayExperience) return children;

  return (
    <>
      <SmoothScroll />
      <Navigation />
      <ScrollIndicator />
      {children}
      <Footer />
    </>
  );
}
