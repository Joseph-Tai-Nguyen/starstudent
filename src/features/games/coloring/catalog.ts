import rawCatalog from "./catalog.json";

export type ColoringCategoryId = "animals" | "fairytales" | "vehicles" | "nature";

export type ColoringPageEntry = {
  id: string;
  titleEn: string;
  titleFr: string;
  category: ColoringCategoryId;
  file: string;
  sourcePage: string;
  author: string;
  license: "CC0-1.0" | "PD";
};

export const COLORING_CATEGORIES: ReadonlyArray<{
  id: ColoringCategoryId;
  icon: string;
  labelEn: string;
  labelFr: string;
}> = [
  { id: "animals", icon: "🐾", labelEn: "Animals", labelFr: "Animaux" },
  { id: "fairytales", icon: "🏰", labelEn: "Fairy Tales & Magic", labelFr: "Contes & Magie" },
  { id: "vehicles", icon: "🚀", labelEn: "Vehicles & Space", labelFr: "Véhicules & Espace" },
  { id: "nature", icon: "🦕", labelEn: "Nature & Dinos", labelFr: "Nature & Dinos" },
];

export const COLORING_PAGES: readonly ColoringPageEntry[] = rawCatalog as ColoringPageEntry[];

export function getColoringPage(id: string): ColoringPageEntry | undefined {
  return COLORING_PAGES.find((p) => p.id === id);
}
