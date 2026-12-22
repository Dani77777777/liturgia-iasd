import { describe, expect, it } from 'vitest';
import { EscalaItem, EventoCargo } from '@/types/database';
import { nomesDoItem, participantesDoItem, pendencias, resolverParticipantes, slotsDoModelo } from '@/lib/participantes';

const item = (p: Partial<EscalaItem>): EscalaItem => ({ id: 1, evento_id: 1, ordem: 1, titulo: 'Momento especial', tipo: 'responsabilidade', ...p });

const cargos: EventoCargo[] = [
    { id: 10, evento_id: 1, funcao_id: 5, pessoa_id: 7, confirmado: true, membro: { id: 7, nome: 'Izan' }, funcao: { id: 5, nome: 'Pregador', cor: '#000', permite_externo: false } },
    { id: 11, evento_id: 1, funcao_id: 6, confirmado: false, funcao: { id: 6, nome: 'Tribuna', cor: '#000', permite_externo: false } },
];

const lugarLouvor = { evento_id: 1, funcao_id: 8, confirmado: true, funcao: { id: 8, nome: 'Louvor', cor: '#000', permite_externo: true } };
const louvor: EventoCargo[] = [
    { ...lugarLouvor, id: 20 },
    { ...lugarLouvor, id: 21, pessoa_id: 1, membro: { id: 1, nome: 'Ana' } },
    { ...lugarLouvor, id: 22, pessoa_id: 2, membro: { id: 2, nome: 'Bia' }, substituto_id: 3, substituto: { id: 3, nome: 'Rui' } },
    { ...lugarLouvor, id: 23, pessoa_nome: 'Convidada' },
];

describe('participantesDoItem', () => {
    it('builds one participant from the old columns', () => {
        const p = participantesDoItem(item({ pessoa_id: 3, membro: { id: 3, nome: 'Erika' }, substituto_id: 4, substituto: { id: 4, nome: 'Rui' } }));
        expect(p).toEqual([{ pessoa_id: 3, nome: 'Erika', substituto_id: 4, substituto_nome: 'Rui', motivo_substitucao: null }]);
    });
    it('old empty "responsabilidade" items have one open slot', () => {
        expect(participantesDoItem(item({}))).toEqual([{}]);
        expect(participantesDoItem(item({ tipo: 'musica' }))).toEqual([]);
    });
    it('prefers the JSON column', () => {
        expect(participantesDoItem(item({ pessoa_nome: 'velho', participantes: [{ nome: 'novo' }] }))).toEqual([{ nome: 'novo' }]);
    });
});

describe('resolverParticipantes', () => {
    it('follows the role holder', () => {
        expect(resolverParticipantes([{ funcao_id: 5 }], cargos)).toEqual([[{ nome: 'Izan', original: null, funcao: 'Pregador' }]]);
    });
    it('shows the substitute', () => {
        expect(resolverParticipantes([{ nome: 'Ana', substituto_id: 2, substituto_nome: 'Rita' }], cargos)[0][0].nome).toBe('Rita');
    });
    it('gives everyone who has the role, skipping empty places', () => {
        expect(resolverParticipantes([{ funcao_id: 8 }], louvor)[0]).toEqual([
            { nome: 'Ana', original: null, funcao: 'Louvor' },
            { nome: 'Rui', original: 'Bia', funcao: 'Louvor' },
            { nome: 'Convidada', original: null, funcao: 'Louvor' },
        ]);
    });
    it('keeps an open place when nobody has the role', () => {
        expect(resolverParticipantes([{ funcao_id: 6 }], cargos)).toEqual([[{ nome: null, original: null, funcao: 'Tribuna' }]]);
    });
    it('shares the people between places of the same role', () => {
        const nomes = resolverParticipantes([{ funcao_id: 8, papel: 'canta' }, { funcao_id: 8, papel: 'piano' }], louvor).map(l => l.map(r => r.nome));
        expect(nomes).toEqual([['Ana'], ['Rui', 'Convidada']]);
    });
});

describe('nomesDoItem', () => {
    it('lists everyone with their role label', () => {
        const i = item({ musica: '427 - Venham, Crianças', participantes: [{ nome: 'Erika', papel: 'canta' }, { funcao_id: 5 }, {}] });
        expect(nomesDoItem(i, cargos)).toEqual(['Erika (canta)', 'Izan']);
    });
    it('lists everyone of a linked role', () => {
        expect(nomesDoItem(item({ participantes: [{ funcao_id: 8 }] }), louvor)).toEqual(['Ana', 'Rui', 'Convidada']);
    });
});

describe('pendencias', () => {
    it('finds empty roles, open slots and missing hymns', () => {
        const escala = [
            item({ id: 1, participantes: [{}, { nome: 'Ana' }] }),
            item({ id: 2, tipo: 'musica', titulo: 'Hino inicial' }),
            item({ id: 3, tipo: 'seccao', titulo: 'Culto' }),
        ];
        expect(pendencias(escala, cargos).map(p => p.texto)).toEqual([
            'Tribuna: por definir',
            'Momento especial: pessoa por definir',
            'Hino inicial: música por definir',
        ]);
    });
    it('counts the places of a role together, up to its minimum', () => {
        const diaconos = { id: 9, nome: 'Diáconos', cor: '#000', permite_externo: false };
        const lugar = { evento_id: 1, funcao_id: 9, confirmado: false };
        const textos = (minimo: number, na_escala: boolean) =>
            pendencias([], [{ ...lugar, id: 30, pessoa_id: 1, funcao: { ...diaconos, na_escala, minimo } }]).map(p => p.texto);
        expect(textos(2, true)).toEqual(['Diáconos: falta 1 pessoa']);
        expect(textos(3, true)).toEqual(['Diáconos: faltam 2 pessoas']);
        expect(textos(2, false)).toEqual([]);
    });
});

describe('slotsDoModelo', () => {
    it('keeps old models working', () => {
        expect(slotsDoModelo({ id: 'a', titulo: 'Oração', tipo: 'responsabilidade', fixo: false })).toEqual([{}]);
        expect(slotsDoModelo({ id: 'a', titulo: 'Oração', tipo: 'responsabilidade', fixo: false, participantes: [{ funcao_id: 5 }] })).toEqual([{ funcao_id: 5 }]);
    });
});
