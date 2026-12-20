import { useState } from "react";
import { FileSignature, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { exigirTermoAtual } from "@/lib/termo-gate";

const chave = (userId: string) => `mm_termo_aviso_dispensado_${userId}`;

/** Aviso discreto para quem assinou uma versão anterior do termo. Não bloqueia nada. */
export const TermoAtualizadoAviso = ({ userId }: { userId: string }) => {
  const [dispensado, setDispensado] = useState(() => {
    try {
      return sessionStorage.getItem(chave(userId)) === "1";
    } catch {
      return false;
    }
  });
  if (dispensado) return null;

  const dispensar = () => {
    try {
      sessionStorage.setItem(chave(userId), "1");
    } catch {
      /* noop */
    }
    setDispensado(true);
  };

  return (
    <div role="status" className="border-b border-border bg-muted/40">
      <div className="container mx-auto flex flex-wrap items-center gap-3 px-4 py-2 text-sm text-muted-foreground">
        <FileSignature className="h-4 w-4 shrink-0 text-primary" />
        <p className="min-w-0 flex-1">
          O termo de uso foi atualizado. Você pode continuar usando normalmente; vamos pedir sua assinatura na próxima vez que finalizar um documento.
        </p>
        <Button variant="outline" size="sm" onClick={() => { void exigirTermoAtual(); }}>
          Ler e assinar agora
        </Button>
        <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Dispensar aviso" onClick={dispensar}>
          <X className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
};
