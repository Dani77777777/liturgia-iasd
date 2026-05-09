export type TipoItem = 'musica' | 'responsabilidade' | 'fixo' | 'seccao';

export interface Funcao {
    id: number;
    nome: string;
    descricao?: string | null;
    cor: string;
    icon?: string | null;
    permite_externo: boolean;
    igreja_id?: number | null;
}

export interface LiturgiaModeloItem {
    id: string; // UUID generated on frontend for keying
    titulo: string;
    tipo: TipoItem;
    instrucoes?: string;
    musica_fixa?: string;
    fixo: boolean;
    funcao_id?: number | null; // Link to specific function
    duracao?: number | null; // Duration in minutes
    hora_fim_fixa?: string | null; // Fixed end time HH:MM
}

export interface ModeloCargo {
    id: number;
    modelo_id: number;
    funcao_id: number;
    quantidade: number;
    funcao?: Funcao;
}

export interface EventoCargo {
    id: number;
    evento_id: number;
    funcao_id: number;
    pessoa_id?: number | null;
    pessoa_nome?: string | null;
    substituto_id?: number | null;
    motivo_substitucao?: string | null;
    confirmado: boolean;
    funcao?: Funcao;
    membro?: Membro; // Joined
    substituto?: Membro; // Joined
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

export interface Membro {
    id: number;
    nome: string;
    // Add other fields as necessary from existing table
}

export interface Evento {
    id: number;
    created_at: string;
    igreja_id: number;
    data: string; // ISO string
    titulo?: string;
    modelo_id?: number | null;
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
    substituto_id?: number | null;
    motivo_substitucao?: string | null;
    observacoes?: string | null;
    status?: 'pendente' | 'atual' | 'concluido'; // Progress tracking
    duracao?: number | null; // Duration in minutes
    hora_fim_fixa?: string | null; // Fixed end time HH:MM:SS (from DB time type)
    hora_inicio?: string | null; // Timestamptz recorded when activity becomes 'atual'
    membro?: Membro | null; // Joined field
    substituto?: Membro | null; // Joined field
}
