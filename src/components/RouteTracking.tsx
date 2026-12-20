import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { aoMudarDeRota } from "@/lib/tracking";

/** Liga pixel e GA só nas rotas públicas. Montado uma vez, dentro do BrowserRouter. */
export const RouteTracking = () => {
  const { pathname, key } = useLocation();
  // key muda a cada navegação (inclusive voltar/avançar), então roda sempre.
  useEffect(() => {
    aoMudarDeRota(pathname);
  }, [pathname, key]);
  return null;
};
