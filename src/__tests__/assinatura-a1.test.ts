import { describe, it, expect, beforeAll } from 'vitest';
import { createHash, createPublicKey, verify } from 'crypto';
import forge from 'node-forge';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { loadA1, signPdf, CertificateError } from '@/lib/signature/pades';

/**
 * Assinatura A1: a conferência é feita com a criptografia do Node, não com a
 * biblioteca que assina. Se uma atualização do node-forge mudar a assinatura,
 * este teste falha.
 */
const SENHA = 'senha-teste';
const AGORA = new Date('2027-01-01T00:00:00Z');
let pfx: Uint8Array;
let pdf: Uint8Array;

beforeAll(async () => {
  const chaves = forge.pki.rsa.generateKeyPair(2048);
  const cert = forge.pki.createCertificate();
  cert.publicKey = chaves.publicKey;
  cert.serialNumber = '01A2B3';
  cert.validity.notBefore = new Date('2026-01-01T00:00:00Z');
  cert.validity.notAfter = new Date('2029-01-01T00:00:00Z');
  const nomes = [{ name: 'commonName', value: 'MEDICO DE TESTE:12345678909' }, { name: 'organizationName', value: 'ICP-Brasil' }];
  cert.setSubject(nomes);
  cert.setIssuer(nomes);
  cert.sign(chaves.privateKey, forge.md.sha256.create());
  const p12 = forge.pkcs12.toPkcs12Asn1(chaves.privateKey, [cert], SENHA, { algorithm: '3des' });
  pfx = new Uint8Array(Buffer.from(forge.asn1.toDer(p12).getBytes(), 'binary'));

  const doc = await PDFDocument.create();
  const fonte = await doc.embedFont(StandardFonts.Helvetica);
  doc.addPage([595.28, 841.89]).drawText('Laudo de teste', { x: 50, y: 780, size: 14, font: fonte });
  pdf = await doc.save({ useObjectStreams: false });
}, 60_000);

/** Separa o que foi assinado e a assinatura, como um leitor de PDF faz. */
function abrirAssinatura(assinado: Uint8Array) {
  const texto = Buffer.from(assinado).toString('latin1');
  const [, a, l1, s2, l2] = /\/ByteRange \[(\d+) (\d+) (\d+) (\d+)\s*\]/.exec(texto)!.map(Number);
  const conteudo = Buffer.concat([Buffer.from(assinado.subarray(a, a + l1)), Buffer.from(assinado.subarray(s2, s2 + l2))]);
  const hex = texto.slice(l1 + 1, s2 - 1).replace(/(00)+$/, '');
  const p7 = forge.pkcs7.messageFromAsn1(forge.asn1.fromDer(forge.util.hexToBytes(hex))) as any;
  const atributos = p7.rawCapture.authenticatedAttributes as forge.asn1.Asn1[];
  const set = forge.asn1.create(forge.asn1.Class.UNIVERSAL, forge.asn1.Type.SET, true, atributos);
  const digest = atributos
    .map((x: any) => ({ oid: forge.asn1.derToOid(x.value[0].value), valor: x.value[1].value[0].value }))
    .find((x) => x.oid === forge.pki.oids.messageDigest)!.valor as string;
  return {
    cobreTudo: a === 0 && s2 + l2 === assinado.length,
    conteudo,
    resumoAssinado: Buffer.from(digest, 'binary').toString('hex'),
    atributosDer: Buffer.from(forge.asn1.toDer(set).getBytes(), 'binary'),
    assinatura: Buffer.from(p7.rawCapture.signature, 'binary'),
    chavePublica: createPublicKey(forge.pki.publicKeyToPem(p7.certificates[0].publicKey)),
  };
}

describe('assinatura com certificado A1', () => {
  it('abre o certificado com a senha certa e recusa a senha errada', () => {
    const a1 = loadA1(pfx, SENHA, { now: AGORA });
    expect(a1.info).toMatchObject({ nome: 'MEDICO DE TESTE', cpf: '12345678909', icpBrasil: true, serial: '01a2b3' });
    expect(() => loadA1(pfx, 'outra', { now: AGORA })).toThrowError(CertificateError);
    expect(() => loadA1(pfx, SENHA, { now: new Date('2030-01-01T00:00:00Z') })).toThrow(/vencido/i);
  });

  it('o PDF assinado confere fora da biblioteca, e qualquer alteração invalida a assinatura', async () => {
    const assinado = await signPdf(pdf, loadA1(pfx, SENHA, { now: AGORA }), { date: new Date('2026-12-20T15:00:00Z') });
    const s = abrirAssinatura(assinado);

    expect(s.cobreTudo).toBe(true);
    expect(s.resumoAssinado).toBe(createHash('sha256').update(s.conteudo).digest('hex'));
    expect(verify('sha256', s.atributosDer, s.chavePublica, s.assinatura)).toBe(true);

    const adulterado = Buffer.from(s.conteudo);
    adulterado[200] ^= 1;
    expect(createHash('sha256').update(adulterado).digest('hex')).not.toBe(s.resumoAssinado);
    const outros = Buffer.from(s.atributosDer);
    outros[outros.length - 1] ^= 1;
    expect(verify('sha256', outros, s.chavePublica, s.assinatura)).toBe(false);
  });

  it('a mesma chave, o mesmo PDF e a mesma data dão sempre o mesmo arquivo', async () => {
    const a1 = loadA1(pfx, SENHA, { now: AGORA });
    const data = new Date('2026-12-20T15:00:00Z');
    const um = await signPdf(pdf, a1, { date: data });
    const dois = await signPdf(pdf, a1, { date: data });
    expect(Buffer.from(um).equals(Buffer.from(dois))).toBe(true);
  });
});
