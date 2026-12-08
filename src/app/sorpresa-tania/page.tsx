import type { Metadata } from "next";
import BirthdayExperience from "./experience";

export const metadata: Metadata = {
  title: "Una sorpresa para Tania",
  description: "Un pequeño archivo de recuerdos para descubrir.",
  robots: { index: false, follow: false },
  openGraph: {
    title: "Una sorpresa para Tania",
    description: "Un pequeño archivo de recuerdos para descubrir.",
    type: "website",
  },
};

export default function BirthdayPage() {
  return <BirthdayExperience />;
}
