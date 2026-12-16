import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { supabase } from '@/integrations/supabase/client';
import { codigoErroFuncao, textoConsentimento, type Convenio } from '@/lib/convenio';
import { isValidCpf, maskCpf } from '@/lib/cpf';

const MENSAGENS: Record<string, string> = {
  CPF_INVALIDO: 'CPF inválido. Confira os números.',
  CONTA_VINCULADA_A_OUTRO_PARCEIRO: 'Esta conta já está vinculada a outro parceiro. Fale com o suporte no WhatsApp.',
  CONTA_FORA_DO_CONVENIO: 'Esta conta não pode pedir a condição por aqui. Use o link enviado pelo convênio.',
  VERSAO_DESATUALIZADA: 'Esta página está desatualizada. Recarregue e tente de novo.',
};

/**
 * CPF + consentimento do convênio para quem já tem conta. Mesmo texto do
 * cadastro; a caixa nunca vem marcada e só o servidor grava o resultado.
 */
export function CondicaoConvenioForm({ convenio, viaLink, indisponivel, onAplicada }: {
  convenio: Convenio;
  /** Verdadeiro só na rota do convênio: o link é a credencial. */
  viaLink?: boolean;
  indisponivel?: boolean;
  onAplicada: () => void;
}) {
  const [cpf, setCpf] = useState('');
  const [consentimento, setConsentimento] = useState(false);
  const [tentou, setTentou] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const cpfOk = isValidCpf(cpf);

  const aplicar = async (e: React.FormEvent) => {
    e.preventDefault();
    setTentou(true);
    setErro(null);
    if (!cpfOk || !consentimento) return;
    setEnviando(true);
    try {
      const { error } = await supabase.functions.invoke('registrar-consentimento-convenio', {
        body: { slug: convenio.slug, cpf, consentimento: true, versao: convenio.consentimentoVersao, ...(viaLink ? { viaLink: true } : {}) },
      });
      if (error) {
        const codigo = await codigoErroFuncao(error);
        // Já registrado antes: a condição já vale, segue adiante.
        if (codigo === 'JA_REGISTRADO') { onAplicada(); return; }
        setErro((codigo && MENSAGENS[codigo]) || `Não conseguimos aplicar a condição ${convenio.rotulo} agora. Tente de novo em instantes.`);
        return;
      }
      onAplicada();
    } finally {
      setEnviando(false);
    }
  };

  return (
    <form onSubmit={aplicar} noValidate>
      <fieldset className="space-y-3 rounded-lg border border-primary/40 bg-primary/5 p-4">
        <legend className="px-1 text-sm font-semibold text-primary">Condição {convenio.rotulo}</legend>
        {indisponivel && (
          <p role="alert" className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-md p-2">
            A condição do convênio {convenio.rotulo} está indisponível no momento. Você pode registrar o pedido agora,
            sem nenhuma cobrança; a assinatura pelo convênio fica bloqueada até a condição voltar.
          </p>
        )}
        <div className="space-y-2">
          <Label htmlFor="cpf-convenio">CPF</Label>
          <Input
            id="cpf-convenio"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            placeholder="000.000.000-00"
            value={cpf}
            onChange={(e) => setCpf(maskCpf(e.target.value))}
            aria-invalid={tentou && !cpfOk}
          />
          <p className="text-xs text-destructive min-h-4" aria-live="polite">
            {tentou && !cpfOk ? 'CPF inválido. Confira os números.' : ''}
          </p>
        </div>
        <div className="flex items-start gap-3">
          <Checkbox
            id="consentimento-convenio"
            checked={consentimento}
            onCheckedChange={(v) => setConsentimento(v === true)}
            className="mt-0.5"
          />
          <Label htmlFor="consentimento-convenio" className="text-sm font-normal leading-snug cursor-pointer">
            {textoConsentimento(convenio)}
          </Label>
        </div>
        <p className="text-xs text-destructive min-h-4" role="alert">
          {erro ?? (tentou && cpfOk && !consentimento ? 'Marque a autorização para aplicar a condição.' : '')}
        </p>
        <Button type="submit" disabled={enviando}>
          {enviando ? 'Aplicando...' : `Aplicar condição ${convenio.rotulo}`}
        </Button>
      </fieldset>
    </form>
  );
}
