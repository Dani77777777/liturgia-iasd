import { describe, expect, it } from 'vitest';
import { EscalaItem } from '@/types/database';
import { lerHino } from '@/lib/hinario';
import { diferencas, limparMomento, momentoDe } from '@/lib/momento';

const item: EscalaItem = { id: 1, evento_id: 1, ordem: 1, titulo: 'Hino inicial', tipo: 'musica', musica: '', hora_fim_fixa: '10:30:00', participantes: [{ nome: 'Rui', papel: null }] };
const antes = momentoDe(item);

describe('momento', () => {
    it('has nothing to save when nothing was changed', () => {
        expect(diferencas(antes, limparMomento(antes))).toEqual({});
        expect(diferencas(antes, limparMomento({ ...antes, titulo: ' Hino inicial ', participantes: [{ nome: 'Rui' }, { novo: true }] }))).toEqual({});
    });
    it('saves only what changed', () => {
        expect(diferencas(antes, { ...antes, musica: '35 - Ele É Exaltado' })).toEqual({ musica: '35 - Ele É Exaltado' });
        expect(diferencas(antes, { ...antes, participantes: [] })).toEqual({ participantes: [] });
    });
    it('keeps a new place only with someone in it, and never saves the mark', () => {
        const m = limparMomento({ ...antes, participantes: [{}, { novo: true }, { novo: true, nome: 'Ana', papel: ' piano ' }] });
        expect(m.participantes).toEqual([{ papel: null }, { nome: 'Ana', papel: 'piano' }]);
    });
});

it('lerHino knows numbers and saved hymns, not free text', () => {
    const [n, titulo] = lerHino('35')!;
    expect(n).toBe(35);
    expect(lerHino(`35 - ${titulo}`)).toEqual([35, titulo]);
    expect(lerHino('Hino 35')).toEqual([35, titulo]);
    expect(lerHino('Solo da Ana')).toBeNull();
    expect(lerHino('')).toBeNull();
});
