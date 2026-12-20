import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { tituloDaRota } from "@/lib/page-title";

/** Põe o título da aba conforme a rota. Montado uma vez, dentro do BrowserRouter. */
export const RouteTitle = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    document.title = tituloDaRota(pathname);
  }, [pathname]);
  return null;
};
