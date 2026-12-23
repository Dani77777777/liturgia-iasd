import { describe, expect, it } from 'vitest';
import { EventoCargo, Funcao } from '@/types/database';
import { avisosDoPeriodo, ligacaoWhatsApp, mudouDepois, numeroWhatsApp, primeiroNome, TEXTOS_INICIAIS } from '@/lib/avisos';
import { CultoEquipa, faltasDoCulto, funcoesDaEscala, pessoasRepetidas, sugestoesPara } from '@/lib/escala-geral';

const funcao = (id: number, nome: string, p: Partial<Funcao> = {}): Funcao => ({ id, nome, cor: '#000', permite_externo: true, na_escala: true, ordem: id, minimo: 1, ...p });
const diaconos = funcao(1, 'Diáconos', { minimo: 2, nome_mensagem: 'Diaconato' });
const louvor = funcao(2, 'Louvor');
const entrada = funcao(3, 'Entrada', { na_escala: false });
const funcoes = funcoesDaEscala([louvor, entrada, diaconos]);

let proximo = 100;
const marca = (funcao_id: number, p: Partial<EventoCargo>): EventoCargo => ({ id: proximo++, evento_id: 0, funcao_id, confirmado: true, ...p });
const membro = (id: number, nome: string) => ({ pessoa_id: id, membro: { id, nome } });
const culto = (id: number, data: string, cargos: EventoCargo[], hora?: string): CultoEquipa =>
    ({ evento: { id, created_at: '', igreja_id: 1, data: `${data}T00:00:00+00:00`, hora }, cargos });

const ana = membro(7, 'Ana Exemplo');
const rui = membro(8, 'Rui Exemplo');
const pedir = (cultos: CultoEquipa[], periodo = '2027-1', hoje = '2026-12-22', fs = funcoes) =>
    avisosDoPeriodo({ cultos, funcoes: fs, textos: TEXTOS_INICIAIS, hoje, periodo });

describe('avisosDoPeriodo', () => {
    const cultos = [
        culto(1, '2027-01-02', [marca(1, ana), marca(2, ana), marca(1, rui), marca(3, rui)]),
        culto(2, '2027-01-09', [marca(1, ana), marca(1, { pessoa_nome: ' Pr. Zé Fora ' }), marca(1, {})]),
    ];
    it('writes one message per person with every date and role', () => {
        const l = pedir(cultos);
        expect(l.map(a => a.chave)).toEqual(['m:7', 'e:Pr. Zé Fora', 'm:8']);
        expect(l[0].texto).toBe('Olá, Ana! 🙏\n\nEstás na escala da igreja para o 1.º trimestre de 2027:\n\n• sábado, 2 de janeiro: Diaconato e Louvor\n• sábado, 9 de janeiro: Diaconato\n\nSe não puderes em alguma destas datas, avisa-nos com antecedência, por favor.\n\nO ancionato');
        expect(l[1].texto).toContain('Olá, Pr. Zé!');
        expect(l[2].dias).toEqual([{ data: '2027-01-02', funcoes: ['Diaconato'] }]); // not "Entrada"
    });
    it('writes the reminder of one day', () => {
        const l = pedir(cultos, '2027-01-02');
        expect(l.map(a => a.nome)).toEqual(['Ana Exemplo', 'Rui Exemplo']);
        expect(l[0].texto).toContain('na escala de sábado, 2 de janeiro:\n\n• Diaconato\n• Louvor\n\n');
    });
    it('tells the substitute instead of the original person', () => {
        const l = pedir([culto(1, '2027-01-02', [marca(1, { ...ana, substituto_id: 8, substituto: rui.membro })])]);
        expect(l.map(a => [a.chave, a.nome])).toEqual([['m:8', 'Rui Exemplo']]);
    });
    it('ignores days that already passed', () => {
        expect(pedir(cultos, '2027-1', '2027-01-09').map(a => a.chave)).toEqual(['m:7', 'e:Pr. Zé Fora']);
        expect(pedir(cultos, '2027-01-02', '2027-01-03')).toEqual([]);
    });
});

describe('assinatura', () => {
    const c = (id: number, data: string) => culto(id, data, [marca(1, ana)]);
    const de = (cultos: CultoEquipa[], hoje?: string, fs?: Funcao[]) => pedir(cultos, '2027-1', hoje, fs)[0].assinatura;
    const antes = de([c(1, '2027-01-02'), c(2, '2027-01-09')]);

    it('changes with a date, even on the same service', () => {
        expect(mudouDepois({ assinatura: antes }, de([c(1, '2027-01-02'), c(3, '2027-01-16')]), '2026-12-22')).toBe(true);
        expect(mudouDepois({ assinatura: antes }, de([c(1, '2027-01-02'), c(2, '2027-01-10')]), '2026-12-22')).toBe(true);
    });
    it('does not change with the name of a role, nor have names', () => {
        const outroNome = de([c(1, '2027-01-02'), c(2, '2027-01-09')], undefined, [{ ...diaconos, nome: 'Outro', nome_mensagem: null }]);
        expect(outroNome).toBe(antes);
        expect(antes).toBe('2027-01-02:1.1;2027-01-09:2.1');
    });
    it('does not change just because a day passed', () => {
        const depois = de([c(1, '2027-01-02'), c(2, '2027-01-09')], '2027-01-05');
        expect(depois).not.toBe(antes);
        expect(mudouDepois({ assinatura: antes }, depois, '2027-01-05')).toBe(false);
    });
});

describe('WhatsApp', () => {
    it('understands Portuguese and foreign numbers', () => {
        expect(['900 000 001', '+351 900-000-001', '00351900000001', '+44 7000 000000', '55 (11) 90000-0000'].map(numeroWhatsApp))
            .toEqual(['351900000001', '351900000001', '351900000001', '447000000000', '5511900000000']);
        expect(['', null, '90000', '200000001', 'abc'].map(numeroWhatsApp)).toEqual([null, null, null, null, null]);
    });
    it('builds the link, with or without a number', () => {
        expect(ligacaoWhatsApp('900000001', 'Olá & até já\n🙏')).toBe('https://wa.me/351900000001?text=Ol%C3%A1%20%26%20at%C3%A9%20j%C3%A1%0A%F0%9F%99%8F');
        expect(ligacaoWhatsApp(null, 'Olá')).toBe('https://wa.me/?text=Ol%C3%A1');
    });
    it('uses the first name, keeping a title', () => {
        expect(['Ana Exemplo', 'Pr. Rui Exemplo', ' Eva '].map(primeiroNome)).toEqual(['Ana', 'Pr. Rui', 'Eva']);
    });
});

describe('escala geral', () => {
    const manha = culto(1, '2027-01-02', [marca(1, ana), marca(2, rui)], '10:00');
    const tarde = culto(2, '2027-01-02', [marca(2, {})], '16:00');
    const quarta = culto(3, '2027-01-06', [marca(3, {})]);
    const faltas = (c: CultoEquipa) => faltasDoCulto(c, [tarde, manha, quarta], funcoes).map(x => [x.funcao.nome, x.faltam]);

    it('is incomplete with only one of two deacons', () => {
        expect(faltas(manha)).toEqual([['Diáconos', 1]]);
    });
    it('asks every role only of the main service of a Saturday', () => {
        expect(faltas(tarde)).toEqual([['Louvor', 1]]);
        expect(faltas(quarta)).toEqual([]);
        expect(faltasDoCulto(culto(4, '2027-01-09', []), [], funcoes)).toEqual([]);
        const vazio = culto(4, '2027-01-09', []);
        expect(faltasDoCulto(vazio, [vazio], funcoes).map(x => x.faltam)).toEqual([2, 1]);
    });
    it('finds people with two roles on the same day', () => {
        expect(pessoasRepetidas([manha, culto(2, '2027-01-02', [marca(2, ana)])], funcoes)).toEqual([{ nome: 'Ana Exemplo', funcoes: ['Diáconos', 'Louvor'] }]);
        expect(pessoasRepetidas([manha], funcoes)).toEqual([]);
    });

    it('sugere quem está numa função que a mesma pessoa pode acumular, e não avisa', () => {
        const porta = funcao(5, 'Entrada', { combina_com: [6] });
        const tribuna = funcao(6, 'Tribuna', { permite_externo: false });
        const todas = [porta, tribuna, louvor];
        const rui = membro(8, 'Rui Exemplo');
        const c = culto(1, '2027-01-02', [marca(5, ana), marca(5, rui), marca(2, rui), marca(5, { pessoa_nome: 'Zé Fora' })]);
        // Rui also has a role that doesn't go with it; Zé isn't a member and this role only takes members.
        expect(sugestoesPara(tribuna, [c], todas)).toEqual([{ chave: 'm:7', pessoa: { id: 7 }, nome: 'Ana Exemplo', funcoes: ['Entrada'] }]);
        const marcada = { ...c, cargos: [...c.cargos, marca(6, ana)] };
        expect(sugestoesPara(tribuna, [marcada], todas)).toEqual([]);
        expect(pessoasRepetidas([marcada], todas).map(p => p.nome)).toEqual(['Rui Exemplo']);
        // It counts in both directions, and without saying so there is a warning.
        expect(sugestoesPara(porta, [culto(1, '2027-01-02', [marca(6, ana)])], todas)).toHaveLength(1);
        expect(pessoasRepetidas([marcada], [funcao(5, 'Entrada'), tribuna, louvor])).toHaveLength(2);
    });
});
