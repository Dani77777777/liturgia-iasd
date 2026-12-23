export type TipoItem = 'musica' | 'responsabilidade' | 'fixo' | 'seccao';

export type EstadoItem = 'pendente' | 'atual' | 'concluido';

export interface Funcao {
    id: number;
    nome: string;
    descricao?: string | null;
    cor: string;
    icon?: string | null;
    permite_externo: boolean;
    igreja_id?: number | null;
    // General schedule — require the 2026-12-28 migration
    /** Shows in the general schedule of the quarter. */
    na_escala?: boolean;
    /** Order of the columns in the general schedule. */
    ordem?: number;
    /** People needed per service. */
    minimo?: number;
    /** Name used in WhatsApp messages, e.g. "Diaconato". Empty uses `nome`. */
    nome_mensagem?: string | null;
    /** Roles the same person can also do that day, in either direction (2026-12-29 migration). */
    combina_com?: number[];
}

/**
 * A person taking part in a schedule item. Either a member, an external
 * name, or a link to one of the event's roles (e.g. "whoever preaches").
 * Stored as JSON in dbEscalas.participantes. `nome`/`substituto_nome` are
 * snapshots so every screen can show names without extra queries.
 */
export interface Participante {
    pessoa_id?: number | null;
    nome?: string | null;
    funcao_id?: number | null;
    substituto_id?: number | null;
    substituto_nome?: string | null;
    motivo_substitucao?: string | null;
    /** Optional label, e.g. "canta", "piano", "lê". */
    papel?: string | null;
}

/** Who a model item expects: a slot linked to a role, or one to fill per service. */
export interface SlotModelo {
    funcao_id?: number | null;
    papel?: string | null;
}

export interface LiturgiaModeloItem {
    id: string; // UUID generated on frontend for keying
    titulo: string;
    tipo: TipoItem;
    instrucoes?: string;
    musica_fixa?: string;
    fixo: boolean;
    funcao_id?: number | null; // legacy, unused
    duracao?: number | null; // Duration in minutes
    hora_fim_fixa?: string | null; // Fixed end time HH:MM
    /** Expected participants. Missing on old models (see slotsDoModelo). */
    participantes?: SlotModelo[];
}

export interface ModeloCargo {
    id: number;
    modelo_id: number;
    funcao_id: number;
    quantidade: number;
    funcao?: Funcao;
}

export interface Membro {
    id: number;
    nome: string;
    id_igreja?: number | null;
}

/**
 * Nickname shown on the OBS name card instead of the full name
 * (table dbLiturgiaAlcunhas, 2026-12-05 migration).
 */
export interface AlcunhaMembro {
    membro_id: number;
    alcunha: string;
}

/** Only the fields we select when joining a member. */
export type MembroResumo = Pick<Membro, 'id' | 'nome'>;

export interface EventoCargo {
    id: number;
    evento_id: number;
    funcao_id: number;
    pessoa_id?: number | null;
    pessoa_nome?: string | null;
    substituto_id?: number | null;
    motivo_substitucao?: string | null;
    confirmado: boolean;
    funcao?: Funcao | null;
    membro?: MembroResumo | null; // Joined
    substituto?: MembroResumo | null; // Joined
}

export interface LiturgiaModelo {
    id: number;
    created_at: string;
    nome: string;
    igreja_id: number | null;
    itens: LiturgiaModeloItem[];
    cargos?: ModeloCargo[]; // Joined
}

export interface Igreja {
    id: number;
    local: string;
}

export interface Evento {
    id: number;
    created_at: string;
    igreja_id: number;
    data: string; // timestamptz at 00:00 UTC — use parseDataEvento()
    titulo?: string | null;
    modelo_id?: number | null;
    hora?: string | null; // HH:MM:SS — requires the 2026-09-27 migration
    mensagem_projecao?: string | null; // requires the 2026-09-27 migration
}

export interface EscalaItem {
    id: number;
    evento_id: number;
    ordem: number;
    titulo: string;
    tipo: TipoItem;
    musica?: string | null;
    pessoa_id?: number | null;
    pessoa_nome?: string | null; // For non-members
    funcao_id?: number | null;
    substituto_id?: number | null;
    motivo_substitucao?: string | null;
    observacoes?: string | null;
    status?: EstadoItem | null; // Progress tracking
    duracao?: number | null; // Duration in minutes
    hora_fim_fixa?: string | null; // Fixed end time HH:MM:SS (from DB time type)
    hora_inicio?: string | null; // Timestamptz recorded when activity becomes 'atual'
    /** Requires the 2026-09-28 migration; null/undefined on old rows → use participantesDoItem(). */
    participantes?: Participante[] | null;
    membro?: MembroResumo | null; // Joined field (legacy single person)
    substituto?: MembroResumo | null; // Joined field (legacy single person)
}

/** WhatsApp opened for a person (table dbLiturgiaAvisos, 2026-12-28 migration). */
export interface AvisoAberto {
    igreja_id: number;
    /** 'm:<id>' for members, 'e:<name>' for external people. */
    pessoa_chave: string;
    /** '2027-1' (quarter) or '2027-01-02' (reminder for a day). */
    periodo: string;
    /** See assinaturaDe() in lib/avisos. */
    assinatura: string;
    aberto_em: string;
}

/** Message texts of a church (table dbLiturgiaMensagens). Empty fields use the defaults of lib/avisos. */
export interface MensagensIgreja {
    igreja_id: number;
    texto_trimestre: string | null;
    texto_lembrete: string | null;
    assinatura: string | null;
}

/** Per-church projection look (table dbLiturgiaConfig). */
export interface LiturgiaConfig {
    igreja_id: number;
    logo_url: string | null;
    cor_fundo: string;
    cor_texto: string;
    cor_destaque: string;
    mostrar_relogio: boolean;
    mostrar_seguinte: boolean;
    mensagem_espera: string | null;
}
