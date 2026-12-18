import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from 'sonner';
import { Copy, Loader2 } from 'lucide-react';
import { codigoErroFuncao } from '@/lib/convenio';
import { formatarCentavos, linkParceiro, origemDoApp, slugParceiroValido } from '@/lib/parceiro';

interface Parceiro {
  slug: string;
  nome: string;
  tipo: 'convenio' | 'medico';
  franquia_gratuita: number;
  comissao_pct: number;
  ativo: boolean;
  conta_email: string | null;
  cadastros: number;
  assinaturas_ativas: number;
  comissao_mes_centavos: number;
}

const QUERY_KEY = ['admin-parceiros'];
const ERROS: Record<string, string> = {
  SLUG_EM_USO: 'Já existe um parceiro com esse endereço.',
  CONTA_NAO_ENCONTRADA: 'Nenhuma conta com esse e-mail.',
  CONTA_DE_OUTRO_PARCEIRO: 'Essa conta já é a conta de outro parceiro.',
  PARCEIRO_NAO_ENCONTRADO: 'Parceiro não encontrado.',
  CONVENIO_NAO_DESATIVA: 'Convênio não é ativado nem desativado por aqui.',
};

const chamar = async (body: Record<string, unknown>) => {
  const { data, error } = await supabase.functions.invoke('admin-parceiros', { body });
  if (error) throw new Error(ERROS[(await codigoErroFuncao(error)) ?? ''] ?? 'Não foi possível concluir. Tente de novo.');
  return data;
};

const copiar = async (texto: string) => {
  try { await navigator.clipboard.writeText(texto); toast.success('Link copiado.'); }
  catch { toast.error('Não foi possível copiar.'); }
};

export function AdminParceirosTab() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({ nome: '', slug: '', tipo: 'medico', franquia: '15', comissao: '30' });
  const [salvando, setSalvando] = useState(false);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [emails, setEmails] = useState<Record<string, string>>({});

  const { data, isLoading, isError } = useQuery({
    queryKey: QUERY_KEY,
    queryFn: async () => ((await chamar({ acao: 'listar' }))?.parceiros ?? []) as Parceiro[],
  });
  const recarregar = () => queryClient.invalidateQueries({ queryKey: QUERY_KEY });

  const slug = form.slug.trim().toLowerCase();
  const franquia = Number(form.franquia);
  const comissao = Number(form.comissao.replace(',', '.'));
  const slugOk = slugParceiroValido(slug);
  const formOk = form.nome.trim().length > 0 && slugOk
    && Number.isInteger(franquia) && franquia >= 1 && franquia <= 200
    && Number.isFinite(comissao) && comissao >= 0 && comissao <= 100;

  const criar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formOk) return;
    setSalvando(true);
    try {
      await chamar({ acao: 'criar', nome: form.nome.trim(), slug, tipo: form.tipo, franquia_gratuita: franquia, comissao_pct: comissao });
      toast.success('Parceiro criado. O link já está valendo.');
      setForm({ nome: '', slug: '', tipo: 'medico', franquia: '15', comissao: '30' });
      await recarregar();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setSalvando(false);
    }
  };

  const alternar = async (p: Parceiro) => {
    if (p.ativo && !window.confirm(`Desativar ${p.nome}? Novos cadastros pelo link entram como conta comum. Quem já entrou não muda.`)) return;
    setOcupado(p.slug);
    try {
      await chamar({ acao: 'ativar', slug: p.slug, ativo: !p.ativo });
      toast.success(p.ativo ? 'Parceiro desativado.' : 'Parceiro ativado.');
      await recarregar();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setOcupado(null);
    }
  };

  const vincular = async (p: Parceiro) => {
    const email = (emails[p.slug] ?? '').trim();
    if (!email) return;
    setOcupado(p.slug);
    try {
      const r = await chamar({ acao: 'vincular', slug: p.slug, email });
      toast.success(r?.cortesia === 'ja_assinante'
        ? 'Conta vinculada. Ela já tem assinatura paga, então a cortesia não foi aplicada.'
        : r?.cortesia_anterior_encerrada
          ? 'Conta vinculada, com MindMed Pro de cortesia. A conta anterior voltou ao plano gratuito.'
          : 'Conta vinculada, com MindMed Pro de cortesia.');
      setEmails((m) => ({ ...m, [p.slug]: '' }));
      await recarregar();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setOcupado(null);
    }
  };

  return (
    <div className="space-y-8">
      <form onSubmit={criar} className="rounded-lg border p-4 space-y-4" noValidate>
        <p className="font-semibold text-foreground">Novo parceiro</p>
        <div className="grid gap-4 md:grid-cols-5">
          <div className="space-y-1 md:col-span-2">
            <Label htmlFor="parceiro-nome">Nome</Label>
            <Input id="parceiro-nome" value={form.nome} maxLength={120} onChange={(e) => setForm({ ...form, nome: e.target.value })} placeholder="Dr. Fulano de Tal" />
          </div>
          <div className="space-y-1">
            <Label htmlFor="parceiro-slug">Endereço do link</Label>
            <Input id="parceiro-slug" value={form.slug} maxLength={40} onChange={(e) => setForm({ ...form, slug: e.target.value.toLowerCase() })} placeholder="dr-fulano" aria-invalid={!!form.slug && !slugOk} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="parceiro-tipo">Tipo</Label>
            <Select value={form.tipo} onValueChange={(v) => setForm({ ...form, tipo: v })}>
              <SelectTrigger id="parceiro-tipo"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="medico">Médico</SelectItem>
                <SelectItem value="convenio">Convênio</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label htmlFor="parceiro-franquia">Consultas</Label>
              <Input id="parceiro-franquia" type="number" min={1} max={200} value={form.franquia} onChange={(e) => setForm({ ...form, franquia: e.target.value })} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="parceiro-comissao">Comissão %</Label>
              <Input id="parceiro-comissao" inputMode="decimal" value={form.comissao} onChange={(e) => setForm({ ...form, comissao: e.target.value })} />
            </div>
          </div>
        </div>
        <p className="text-xs min-h-4" aria-live="polite">
          {form.slug && !slugOk
            ? <span className="text-destructive">Use de 2 a 40 caracteres: letras minúsculas, números e hífen.</span>
            : slugOk && form.tipo === 'medico'
              ? <span className="text-muted-foreground">Link: <span data-testid="parceiro-novo-link">{linkParceiro(origemDoApp(), slug)}</span></span>
              : slugOk
                ? <span className="text-muted-foreground">Convênio não usa o link /p/: ele só entra no catálogo.</span>
                : null}
        </p>
        <Button type="submit" disabled={!formOk || salvando}>
          {salvando ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}Criar parceiro
        </Button>
      </form>

      {isLoading ? (
        <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /></div>
      ) : isError ? (
        <p className="py-12 text-center text-sm text-destructive">Não foi possível carregar os parceiros.</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Parceiro</TableHead>
              <TableHead className="text-right">Ativas</TableHead>
              <TableHead className="text-right">Cadastros</TableHead>
              <TableHead className="text-right">Comissão do mês</TableHead>
              <TableHead>Conta do parceiro</TableHead>
              <TableHead className="text-right">Situação</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {(data ?? []).map((p) => (
              <TableRow key={p.slug} data-testid={`parceiro-${p.slug}`}>
                <TableCell>
                  <div className="font-medium">{p.nome}</div>
                  <div className="text-xs text-muted-foreground">
                    {p.tipo === 'medico' ? 'Médico' : 'Convênio'} · {p.franquia_gratuita} consultas · {Number(p.comissao_pct).toLocaleString('pt-BR')}%
                  </div>
                  {p.tipo === 'medico' && (
                    <button type="button" className="mt-1 inline-flex items-center gap-1 text-xs text-primary hover:underline" onClick={() => copiar(linkParceiro(origemDoApp(), p.slug))}>
                      <Copy className="w-3 h-3" />/p/{p.slug}
                    </button>
                  )}
                </TableCell>
                <TableCell className="text-right tabular-nums">{p.assinaturas_ativas}</TableCell>
                <TableCell className="text-right tabular-nums">{p.cadastros}</TableCell>
                <TableCell className="text-right tabular-nums">{formatarCentavos(p.comissao_mes_centavos)}</TableCell>
                <TableCell>
                  {p.conta_email && <div className="text-sm mb-1">{p.conta_email}</div>}
                  <div className="flex gap-2">
                    <Input
                      aria-label={`E-mail da conta de ${p.nome}`}
                      type="email"
                      className="h-8 w-48"
                      placeholder={p.conta_email ? 'Trocar conta (e-mail)' : 'E-mail da conta'}
                      value={emails[p.slug] ?? ''}
                      onChange={(e) => setEmails((m) => ({ ...m, [p.slug]: e.target.value }))}
                    />
                    <Button size="sm" variant="outline" disabled={ocupado === p.slug || !(emails[p.slug] ?? '').trim()} onClick={() => vincular(p)}>Vincular</Button>
                  </div>
                </TableCell>
                <TableCell className="text-right space-x-2">
                  <Badge variant={p.ativo ? 'default' : 'secondary'}>{p.ativo ? 'Ativo' : 'Inativo'}</Badge>
                  {/* Convênio tem fluxo próprio: não se liga nem desliga por aqui. */}
                  {p.tipo === 'medico' && (
                    <Button size="sm" variant="outline" disabled={ocupado === p.slug} onClick={() => alternar(p)}>{p.ativo ? 'Desativar' : 'Ativar'}</Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      <p className="text-xs text-muted-foreground">
        Ativa = assinatura paga em dia ou em teste neste momento. Comissão do mês = percentual sobre o valor mensal das que já pagam (anual conta 1/12).
        Vincular uma conta dá a ela o painel do parceiro e MindMed Pro de cortesia, sem cobrança.
      </p>
    </div>
  );
}
