import { describe, expect, it } from 'vitest';
import { EscalaItem, EventoCargo } from '@/types/database';
import { nomesDoItem, participantesDoItem, pendencias, resolverParticipante, slotsDoModelo } from '@/lib/participantes';

const item = (p: Partial<EscalaItem>): EscalaItem => ({ id: 1, evento_id: 1, ordem: 1, titulo: 'Momento especial', tipo: 'responsabilidade', ...p });

const cargos: EventoCargo[] = [
    { id: 10, evento_id: 1, funcao_id: 5, pessoa_id: 7, confirmado: true, membro: { id: 7, nome: 'Izan' }, funcao: { id: 5, nome: 'Pregador', cor: '#000', permite_externo: false } },
    { id: 11, evento_id: 1, funcao_id: 6, confirmado: false, funcao: { id: 6, nome: 'Tribuna', cor: '#000', permite_externo: false } },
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

describe('resolverParticipante', () => {
    it('follows the role holder', () => {
        expect(resolverParticipante({ funcao_id: 5 }, cargos)).toEqual({ nome: 'Izan', original: null, funcao: 'Pregador' });
    });
    it('shows the substitute', () => {
        expect(resolverParticipante({ nome: 'Ana', substituto_id: 2, substituto_nome: 'Rita' }, cargos).nome).toBe('Rita');
    });
});

describe('nomesDoItem', () => {
    it('lists everyone with their role label', () => {
        const i = item({ musica: '427 - Venham, Crianças', participantes: [{ nome: 'Erika', papel: 'canta' }, { funcao_id: 5 }, {}] });
        expect(nomesDoItem(i, cargos)).toEqual(['Erika (canta)', 'Izan']);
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
});

describe('slotsDoModelo', () => {
    it('keeps old models working', () => {
        expect(slotsDoModelo({ id: 'a', titulo: 'Oração', tipo: 'responsabilidade', fixo: false })).toEqual([{}]);
        expect(slotsDoModelo({ id: 'a', titulo: 'Oração', tipo: 'responsabilidade', fixo: false, participantes: [{ funcao_id: 5 }] })).toEqual([{ funcao_id: 5 }]);
    });
});
