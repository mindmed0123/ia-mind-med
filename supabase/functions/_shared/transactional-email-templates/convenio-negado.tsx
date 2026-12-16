/// <reference types="npm:@types/react@18.3.1" />
import * as React from 'npm:react@18.3.1'
import { Body, Container, Head, Heading, Html, Link, Preview, Section, Text } from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'
import { styles as s } from './_shared-styles.ts'

interface Props { firstName?: string; convenio?: string }

const Email = ({ firstName, convenio = 'SINDMEPA' }: Props) => {
  const greet = firstName ? `Dr(a). ${firstName}` : 'Doutor(a)'
  return (
    <Html lang="pt-BR" dir="ltr">
      <Head />
      <Preview>Sua conta continua ativa. Nada muda no que já foi pago.</Preview>
      <Body style={s.main}>
        <Container style={s.container}>
          <Section style={s.header}>
            <Heading style={s.logo}>🧠 MindMed</Heading>
            <Text style={s.logoSub}>Inteligência Artificial para Medicina</Text>
          </Section>
          <Section style={s.content}>
            <Heading style={s.h1}>{greet}, sobre a condição do convênio {convenio}</Heading>
            <Text style={s.text}>O {convenio} não confirmou a sua filiação, então a condição do convênio não será renovada.</Text>
            <Text style={s.text}><strong>O que não muda:</strong> sua conta e seu acesso continuam ativos, e a assinatura atual segue até o fim do período já pago, pelo valor que você pagou. Não existe cobrança retroativa.</Text>
            <Text style={s.text}><strong>O que muda:</strong> a partir da próxima renovação, a assinatura passa para o valor de tabela. Você pode cancelar a qualquer momento, dentro da plataforma.</Text>
            <Text style={s.text}>Se você é associado e houve engano, responda este e-mail ou fale pelo WhatsApp: <Link href="https://wa.me/5511958890212">clique aqui</Link>. Revisamos com o sindicato.</Text>
            <Text style={s.signature}>Abraço,<br/><strong>Equipe MindMed</strong></Text>
          </Section>
        </Container>
      </Body>
    </Html>
  )
}

export const template = {
  component: Email,
  subject: (d: Record<string, any>) => `Sobre a condição do convênio ${d.convenio || 'SINDMEPA'} na sua conta MindMed`,
  displayName: 'Convênio: filiação não confirmada',
  previewData: { firstName: 'Maria', convenio: 'SINDMEPA' },
} satisfies TemplateEntry
