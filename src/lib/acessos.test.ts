import { describe, expect, it } from 'vitest';
import { destinoSeguro, mensagemErroAuth, permissoesDe, podeAbrir } from './acessos';

describe('permissoesDe', () => {
    it('sem papel não pode nada', () => {
        const p = permissoesDe(null, [1]);
        expect([p.gerirAcessos, p.editar, p.aoVivo, p.abrirEditar, p.marcar(1)]).toEqual([false, false, false, false, false]);
    });
    it('só o administrador gere acessos', () => {
        expect(permissoesDe('admin').gerirAcessos).toBe(true);
        expect(permissoesDe('editor').gerirAcessos).toBe(false);
        expect(permissoesDe('editor').editar).toBe(true);
    });
    it('o operador só tem o controlo ao vivo', () => {
        const p = permissoesDe('operador', [1]);
        expect([p.aoVivo, p.editar, p.abrirEditar, p.marcar(1)]).toEqual([true, false, false, false]);
    });
    it('o responsável só marca nas suas funções', () => {
        const p = permissoesDe('responsavel', [2]);
        expect([p.marcar(2), p.marcar(1), p.aoVivo, p.editar, p.abrirEditar]).toEqual([true, false, false, false, true]);
    });
});

describe('podeAbrir', () => {
    it('acessos só para administradores', () => {
        expect(podeAbrir('/configuracoes/acessos', permissoesDe('admin'))).toBe(true);
        expect(podeAbrir('/configuracoes/acessos', permissoesDe('editor'))).toBe(false);
    });
    it('configurações e modelos só para quem edita', () => {
        for (const rota of ['/configuracoes/funcoes', '/configuracoes/membros', '/liturgia/modelos', '/liturgia/modelos/3/editar']) {
            expect(podeAbrir(rota, permissoesDe('editor'))).toBe(true);
            expect(podeAbrir(rota, permissoesDe('operador'))).toBe(false);
            expect(podeAbrir(rota, permissoesDe('responsavel', [1]))).toBe(false);
        }
    });
    it('a agenda abre com qualquer papel, mas não sem papel', () => {
        expect(podeAbrir('/liturgia/agenda', permissoesDe('responsavel'))).toBe(true);
        expect(podeAbrir('/liturgia/agenda', permissoesDe(null))).toBe(false);
    });
});

describe('escala geral', () => {
    it('abre para quem edita e para responsáveis, não para o operador', () => {
        const abre = (papel: Parameters<typeof permissoesDe>[0]) => podeAbrir('/liturgia/escala', permissoesDe(papel));
        expect([abre('admin'), abre('editor'), abre('responsavel'), abre('operador'), abre(null)]).toEqual([true, true, true, false, false]);
    });
});

describe('destinoSeguro', () => {
    it('aceita páginas deste site', () => {
        expect(destinoSeguro('/liturgia/agenda?view=hoje')).toBe('/liturgia/agenda?view=hoje');
    });
    it('recusa outros sites e voltas à página de entrada', () => {
        for (const mau of [null, '', 'https://mau.pt', '//mau.pt', '/\\mau.pt', '/a\\b', '/\t/mau.pt', 'javascript:alert(1)', '/entrar', '/entrar?seguinte=/']) {
            expect(destinoSeguro(mau)).toBe('/');
        }
    });
});

describe('mensagemErroAuth', () => {
    it('distingue falta de internet de palavra-passe errada', () => {
        expect(mensagemErroAuth({ name: 'AuthRetryableFetchError', status: 0 })).toContain('Sem internet');
        expect(mensagemErroAuth({ code: 'invalid_credentials', status: 400 })).toContain('errados');
    });
});
