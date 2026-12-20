import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { LgpdConsent } from "@/components/consent/LgpdConsent";
import { registrarAbridorTermo } from "@/lib/termo-gate";

/**
 * Montado uma vez no app. Abre o termo quando uma finalização de documento
 * (ou o aviso do dashboard) pede a assinatura da versão atual.
 */
export const TermoGateHost = () => {
  const { user } = useAuth();
  const [aberto, setAberto] = useState(false);
  const resolver = useRef<((assinou: boolean) => void) | null>(null);

  useEffect(
    () =>
      registrarAbridorTermo(
        () =>
          new Promise<boolean>((resolve) => {
            resolver.current?.(false);
            resolver.current = resolve;
            setAberto(true);
          }),
      ),
    [],
  );

  const fechar = (assinou: boolean) => {
    setAberto(false);
    resolver.current?.(assinou);
    resolver.current = null;
  };

  if (!aberto || !user) return null;
  return <LgpdConsent userId={user.id} onConsentGiven={() => fechar(true)} onCancel={() => fechar(false)} />;
};
