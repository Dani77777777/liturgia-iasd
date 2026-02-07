export type TipoItem = 'musica' | 'responsabilidade' | 'fixo' | 'seccao';

export interface LiturgiaModeloItem {
    id: string; // UUID generated on frontend for keying
    titulo: string;
    tipo: TipoItem;
    instrucoes?: string;
    musica_fixa?: string;
    fixo: boolean;
}

export interface LiturgiaModelo {
    id: number;
    created_at: string;
    nome: string;
    igreja_id: number | null;
    itens: LiturgiaModeloItem[];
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
    observacoes?: string | null;
    status?: 'pendente' | 'atual' | 'concluido'; // Progress tracking
    membro?: Membro | null; // Joined field
}
