import { describe, expect, it } from 'vitest';
import { EscalaItem, EventoCargo, Funcao } from '@/types/database';
import { permissoesDe } from '@/lib/acessos';
import { gruposDoCulto, linhasEmFalta, mostrarHino, proximaFalta, resumoDasFaltas } from '@/lib/linhas';

const funcao = (id: number, nome: string, minimo = 1, ordem = id): Funcao => ({ id, nome, cor: '#000', permite_externo: true, na_escala: true, minimo, ordem });
const lugar = (id: number, f: Funcao, nome?: string): EventoCargo => ({ id, evento_id: 1, funcao_id: f.id, funcao: f, confirmado: true, pessoa_nome: nome ?? null });
const item = (id: number, p: Partial<EscalaItem>): EscalaItem => ({ id, evento_id: 1, ordem: id, titulo: `Momento ${id}`, tipo: 'responsabilidade', ...p });

const pregador = funcao(1, 'Pregador');
const diaconos = funcao(2, 'Diáconos', 2);
const som = funcao(3, 'Som e imagem');

const cargos = [lugar(10, diaconos, 'Ana'), lugar(11, pregador)];
const escala = [
    item(1, { titulo: 'Boas-vindas', tipo: 'fixo' }),
    item(2, { titulo: 'Culto', tipo: 'seccao' }),
    item(3, { titulo: 'Hino inicial', tipo: 'musica', participantes: [] }),
    item(4, { titulo: 'Hino final', tipo: 'musica', musica: '35 - Ele É Exaltado', participantes: [{ nome: 'Rui', papel: 'piano' }, {}] }),
    item(5, { titulo: 'Sermão', participantes: [{ funcao_id: 1 }] }),
];
const grupos = gruposDoCulto(escala, cargos, [pregador, diaconos, som]);
const linha = (titulo: string) => grupos.flatMap(g => g.linhas).find(l => l.titulo === titulo)!;

describe('gruposDoCulto', () => {
    it('puts the team first and the moments under their section', () => {
        expect(grupos.map(g => [g.titulo, g.linhas.map(l => l.titulo)])).toEqual([
            ['Quem ajuda', ['Pregador', 'Diáconos', 'Som e imagem']],
            ['Programa', ['Boas-vindas']],
            ['Culto', ['Hino inicial', 'Hino final', 'Sermão']],
        ]);
    });
    it('asks for roles of the schedule that have no place yet', () => {
        expect(linha('Som e imagem').aviso).toBe('Falta escolher');
        expect(gruposDoCulto(escala, cargos)[0].linhas).toHaveLength(2);
    });
    it('says in words what is missing', () => {
        expect(linha('Diáconos')).toMatchObject({ valor: 'Ana', aviso: 'Falta mais 1 pessoa' });
        expect(linha('Hino inicial').aviso).toBe('Falta escolher o hino');
        expect(linha('Hino final')).toMatchObject({ valor: '35, Ele É Exaltado', extra: 'Rui (piano)', faltas: ['quem'], aviso: 'Falta mais 1 pessoa' });
        expect(linha('Boas-vindas')).toMatchObject({ valor: null, faltas: [] });
    });
    it('counts a missing role only once, not again in the moments linked to it', () => {
        expect(linha('Sermão')).toMatchObject({ valor: 'Quem ficar em Pregador', faltas: [] });
    });
});

describe('what is missing', () => {
    const editor = permissoesDe('editor');
    it('goes to the next one and starts over at the end', () => {
        expect(linhasEmFalta(grupos, editor)).toHaveLength(5);
        expect(proximaFalta(grupos, editor, 'funcao-1')?.titulo).toBe('Diáconos');
        expect(proximaFalta(grupos, editor, 'momento-4')?.titulo).toBe('Pregador');
    });
    it('only counts what each person can fill in', () => {
        expect(linhasEmFalta(grupos, permissoesDe('responsavel', [2])).map(l => l.titulo)).toEqual(['Diáconos']);
        expect(proximaFalta(grupos, permissoesDe('responsavel', [2]), 'funcao-2')).toBeNull();
        expect(linhasEmFalta(grupos, permissoesDe('operador'))).toEqual([]);
    });
    it('sums up the names', () => {
        expect(resumoDasFaltas(linhasEmFalta(grupos, editor))).toBe('Pregador, Diáconos, Som e imagem e mais 2');
        expect(resumoDasFaltas([linha('Pregador'), linha('Sermão')])).toBe('Pregador e Sermão');
    });
});

it('mostrarHino only touches hymns of the hymnal', () => {
    expect(mostrarHino('35 - Ele É Exaltado')).toBe('35, Ele É Exaltado');
    expect(mostrarHino('Solo - Ana')).toBe('Solo - Ana');
});
