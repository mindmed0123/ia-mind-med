import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';
import { maskCpf } from '@/lib/cpf';

interface Pendente {
  id: string;
  full_name: string | null;
  email: string;
  sindmepa_cpf: string | null;
  sindmepa_consentimento_em: string | null;
}

const QUERY_KEY = ['admin-convenio-pendentes'];

export function AdminConvenioTab() {
  const queryClient = useQueryClient();
  const [decidindo, setDecidindo] = useState<string | null>(null);

  const { data, isLoading, isError } = useQuery({
    queryKey: QUERY_KEY,
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke('admin-convenio', { body: { acao: 'listar' } });
      if (error) throw error;
      return (data?.pendentes ?? []) as Pendente[];
    },
  });

  const decidir = async (p: Pendente, decisao: 'confirmado' | 'negado') => {
    if (decisao === 'negado' && !window.confirm(`Negar a filiação de ${p.full_name || p.email}? O médico será avisado por e-mail.`)) return;
    setDecidindo(p.id);
    try {
      const { data, error } = await supabase.functions.invoke('admin-convenio', {
        body: { acao: 'decidir', user_id: p.id, decisao },
      });
      if (error) throw error;
      if (decisao === 'confirmado') toast.success('Filiação confirmada.');
      else if (data?.renovacao === 'falhou') toast.warning('Filiação negada, mas não foi possível ajustar a próxima renovação no Stripe. Ajuste manualmente.');
      else if (data?.aviso === 'falhou') toast.warning('Filiação negada, mas o e-mail de aviso não foi enviado.');
      else toast.success('Filiação negada. O médico foi avisado por e-mail.');
      await queryClient.invalidateQueries({ queryKey: QUERY_KEY });
    } catch {
      toast.error('Não foi possível registrar a decisão. Tente de novo.');
    } finally {
      setDecidindo(null);
    }
  };

  if (isLoading) return <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /></div>;
  if (isError) return <p className="py-12 text-center text-sm text-destructive">Não foi possível carregar os pendentes do convênio.</p>;
  if (!data?.length) return <p className="py-12 text-center text-sm text-muted-foreground">Nenhuma filiação SINDMEPA pendente.</p>;

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Nome</TableHead>
          <TableHead>E-mail</TableHead>
          <TableHead>CPF</TableHead>
          <TableHead>Consentimento</TableHead>
          <TableHead className="text-right">Filiação SINDMEPA</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {data.map((p) => (
          <TableRow key={p.id}>
            <TableCell>{p.full_name || '—'}</TableCell>
            <TableCell>{p.email}</TableCell>
            <TableCell className="tabular-nums">{p.sindmepa_cpf ? maskCpf(p.sindmepa_cpf) : '—'}</TableCell>
            <TableCell>{p.sindmepa_consentimento_em ? new Date(p.sindmepa_consentimento_em).toLocaleString('pt-BR') : '—'}</TableCell>
            <TableCell className="text-right space-x-2">
              <Button size="sm" disabled={decidindo === p.id} onClick={() => decidir(p, 'confirmado')}>Confirmar</Button>
              <Button size="sm" variant="outline" disabled={decidindo === p.id} onClick={() => decidir(p, 'negado')}>Negar</Button>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
