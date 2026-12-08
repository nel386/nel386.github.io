import type { Metadata } from "next";
import PhotoImportClient from "./photo-import-client";

export const metadata: Metadata = {
  title: "Importar recuerdos",
  description: "Importación temporal de fotos seleccionadas en Google Fotos.",
  robots: { index: false, follow: false },
};

export default function PhotoImportPage() {
  return <PhotoImportClient />;
}
