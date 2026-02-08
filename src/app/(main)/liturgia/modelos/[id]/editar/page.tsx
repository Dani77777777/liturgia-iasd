'use client'; // Client for useParams & Loading state

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation'; // Need to use useParams in Client Component or params prop in Server Component
import { supabase } from '@/lib/supabase';
import { ModelForm } from '@/components/liturgia/model-form';
import { LiturgiaModelo } from '@/types/database';

export default function EditarModeloPage() {
    const params = useParams();
    const id = params?.id;
    const [modelo, setModelo] = useState<LiturgiaModelo | null>(null);
    const [loading, setLoading] = useState(true);


    useEffect(() => {
        if (!id) return;
        const fetchModelo = async () => {
            const { data, error } = await supabase
                .from('dbLiturgiaModelos')
                .select('*, cargos:dbModeloCargos(*)')
                .eq('id', id)
                .single();
            
            if (data) setModelo(data);
            setLoading(false);
        };
        fetchModelo();
    }, [id]);

    if (loading) return <div className="p-10 text-center">Carregando...</div>;
    if (!modelo) return <div className="p-10 text-center">Modelo não encontrado</div>;

    return (
        <div className="container mx-auto py-10 px-4">
            <h1 className="text-3xl font-bold tracking-tight mb-8">Editar Modelo</h1>
            <ModelForm initialData={modelo} />
        </div>
    );
}
