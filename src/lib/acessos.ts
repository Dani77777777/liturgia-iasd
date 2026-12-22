/** Roles of table dbAcessos. A person can have a different one in each church. */
export type Papel = 'admin' | 'editor' | 'operador' | 'responsavel';

export interface Acesso {
    igreja_id: number;
    papel: Papel;
    nome: string | null;
}

export const PAPEIS: { valor: Papel; nome: string; descricao: string }[] = [
    { valor: 'admin', nome: 'Administrador', descricao: 'Tudo nesta igreja, incluindo dar e tirar acessos.' },
    { valor: 'editor', nome: 'Editor', descricao: 'Cultos, modelos, funções, membros e projeção.' },
    { valor: 'operador', nome: 'Operador', descricao: 'Controlo ao vivo, substituições e mensagens à tribuna. Para quem está no som.' },
    { valor: 'responsavel', nome: 'Responsável', descricao: 'Só marca pessoas nas funções escolhidas, por exemplo Diáconos.' },
];

export const nomePapel = (papel: Papel) => PAPEIS.find(p => p.valor === papel)?.nome ?? papel;

export interface Permissoes {
    papel: Papel | null;
    /** Give and take away access. */
    gerirAcessos: boolean;
    /** Services, models, roles, members and projection. */
    editar: boolean;
    /** Move between items, restart, message to the platform and substitutions. */
    aoVivo: boolean;
    /** Assign people to this role (dbFuncoes.id). */
    marcar: (funcaoId: number) => boolean;
    /** General schedule of the quarter and WhatsApp notices. */
    escala: boolean;
    /** Has something to do in the "Editar" page of a service. */
    abrirEditar: boolean;
}

/**
 * What a role can do. This only decides what the site shows: the real
 * protection is in the database (supabase/migrations/20261227_fechar_escrita.sql).
 */
export function permissoesDe(papel: Papel | null, funcoes: number[] = []): Permissoes {
    const editar = papel === 'admin' || papel === 'editor';
    return {
        papel,
        gerirAcessos: papel === 'admin',
        editar,
        aoVivo: editar || papel === 'operador',
        marcar: (funcaoId) => editar || (papel === 'responsavel' && funcoes.includes(funcaoId)),
        escala: editar || papel === 'responsavel',
        abrirEditar: editar || papel === 'responsavel',
    };
}

const dentroDe = (rota: string, base: string) => rota === base || rota.startsWith(`${base}/`);

/**
 * Can this page be opened with these permissions? Service pages are always
 * allowed here: they check the church of the service themselves.
 */
export function podeAbrir(rota: string, p: Permissoes): boolean {
    if (dentroDe(rota, '/configuracoes/acessos')) return p.gerirAcessos;
    if (dentroDe(rota, '/configuracoes') || dentroDe(rota, '/liturgia/modelos')) return p.editar;
    if (dentroDe(rota, '/liturgia/escala')) return p.escala;
    return p.papel !== null;
}

/** Where to go after signing in. Only paths of this site, never another address. */
export function destinoSeguro(seguinte: string | null | undefined): string {
    if (!seguinte || !/^\/(?![/\\])/.test(seguinte) || /[\\\u0000-\u001f]/.test(seguinte)) return '/';
    return dentroDe(seguinte.split(/[?#]/)[0], '/entrar') ? '/' : seguinte;
}

/** Supabase Auth errors, in words that say what to do. */
export function mensagemErroAuth(erro: { code?: string; status?: number; name?: string } | null | undefined): string {
    if (erro?.name === 'AuthRetryableFetchError' || erro?.status === 0) return 'Sem internet. Verifica a ligação e tenta outra vez.';
    switch (erro?.code) {
        case 'invalid_credentials': return 'Email ou palavra-passe errados.';
        case 'email_not_confirmed': return 'Falta aceitar o convite que recebeste por email.';
        case 'user_banned': return 'Esta conta está bloqueada. Fala com o administrador.';
        case 'over_request_rate_limit':
        case 'over_email_send_rate_limit': return 'Demasiadas tentativas. Espera uns minutos e tenta outra vez.';
        case 'weak_password': return 'Escolhe uma palavra-passe mais comprida ou mais difícil de adivinhar.';
        case 'same_password': return 'Escolhe uma palavra-passe diferente da atual.';
        case 'otp_expired': return 'Esta ligação já foi usada ou passou do prazo. Pede outra em baixo.';
        case 'reauthentication_needed':
        case 'session_not_found': return 'Volta a entrar e tenta outra vez.';
        default: return 'Não foi possível continuar. Tenta outra vez.';
    }
}
