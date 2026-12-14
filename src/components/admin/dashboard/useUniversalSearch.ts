import { useEffect, useState } from "react";
import type { SearchResult } from "@/types/bingo";

/**
 * Estado del buscador universal (facturas y cartones) vía `/api/search`.
 *
 * - Busca con debounce de 300 ms a partir de 2 caracteres.
 * - Cierra la lista de resultados al hacer clic fuera de `.search-container`.
 */
export function useUniversalSearch() {
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showSearchResults, setShowSearchResults] = useState(false);

  useEffect(() => {
    let isMounted = true;
    const timer = setTimeout(async () => {
      if (searchQuery.trim().length >= 2) {
        setIsSearching(true);
        const res = await fetch(`/api/search?q=${encodeURIComponent(searchQuery)}`);
        const json = await res.json();
        if (isMounted) {
          if (json.success && json.results) {
            setSearchResults(json.results);
            setShowSearchResults(true);
          }
          setIsSearching(false);
        }
      } else {
        setSearchResults([]);
        setShowSearchResults(false);
      }
    }, 300);

    return () => {
      isMounted = false;
      clearTimeout(timer);
    };
  }, [searchQuery]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (!target.closest(".search-container")) {
        setShowSearchResults(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  /** Cierra la lista y limpia el texto (al elegir un resultado). */
  const resetSearch = () => {
    setShowSearchResults(false);
    setSearchQuery("");
  };

  return {
    searchQuery,
    setSearchQuery,
    searchResults,
    isSearching,
    showSearchResults,
    resetSearch,
  };
}
