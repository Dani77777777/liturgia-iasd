'use client';

import { CSSProperties, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { ImageUp, Loader2, Music, Save, X } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { faltaMigracao, MSG_MIGRACAO } from '@/lib/acoes';
import { LiturgiaConfig } from '@/types/database';
import { useChurch } from '@/components/church-provider';
import { CONFIG_PADRAO, useLiturgiaConfig } from '@/hooks/use-liturgia-config';
import { ColorPicker } from '@/components/color-picker';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';

type Tema = Pick<LiturgiaConfig, 'cor_fundo' | 'cor_texto' | 'cor_destaque'>;

const TEMAS: { nome: string; tema: Tema }[] = [
    { nome: 'Escuro (padrão)', tema: { cor_fundo: '#000000', cor_texto: '#ffffff', cor_destaque: '#facc15' } },
    { nome: 'Claro', tema: { cor_fundo: '#ffffff', cor_texto: '#111827', cor_destaque: '#2563eb' } },
    { nome: 'Azul', tema: { cor_fundo: '#0b1f3a', cor_texto: '#f8fafc', cor_destaque: '#38bdf8' } },
    { nome: 'Verde', tema: { cor_fundo: '#0f2e22', cor_texto: '#f0fdf4', cor_destaque: '#86efac' } },
];

/** Small replica of the projection screen. */
function PreVisualizacao({ config }: { config: LiturgiaConfig }) {
    const estilo = { backgroundColor: config.cor_fundo, color: config.cor_texto } as CSSProperties;
    return (
        <div className="aspect-video w-full rounded-lg overflow-hidden border shadow-inner relative flex flex-col items-center justify-center gap-2 p-4 text-center" style={estilo}>
            {config.logo_url && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={config.logo_url} alt="" className="absolute top-3 left-4 h-6 w-auto object-contain" />
            )}
            {config.mostrar_relogio && <div className="font-mono font-black text-sm opacity-50">10:42:15</div>}
            <div className="font-mono font-black text-3xl" style={{ color: config.cor_destaque }}>04:59</div>
            <div className="text-[10px] font-bold uppercase tracking-wider rounded-full border px-2" style={{ color: config.cor_destaque, borderColor: config.cor_destaque }}>Agora</div>
            <div className="text-2xl font-black">Hino inicial</div>
            <div className="text-sm opacity-85 inline-flex items-center gap-1"><Music className="h-3 w-3 opacity-70" /> Hino nº 1</div>
            {config.mostrar_seguinte && (
                <div className="absolute bottom-3 right-4 text-right opacity-60">
                    <div className="text-[8px] uppercase tracking-widest">A seguir</div>
                    <div className="text-xs font-bold">Oração</div>
                </div>
            )}
        </div>
    );
}

export default function ProjecaoConfigPage() {
    const { selectedChurchId, selectedChurch } = useChurch();
    const { config: guardada, loading } = useLiturgiaConfig(selectedChurchId);
    const [config, setConfig] = useState<LiturgiaConfig | null>(null);
    const [aGuardar, setAGuardar] = useState(false);
    const [aEnviar, setAEnviar] = useState(false);

    useEffect(() => { setConfig(guardada); }, [guardada]);

    const set = <K extends keyof LiturgiaConfig>(campo: K, valor: LiturgiaConfig[K]) => {
        setConfig(c => (c ? { ...c, [campo]: valor } : c));
    };

    const enviarLogo = async (ficheiro: File) => {
        if (!selectedChurchId) return;
        setAEnviar(true);
        const ext = ficheiro.name.split('.').pop() || 'png';
        const caminho = `logos/igreja-${selectedChurchId}-${Date.now()}.${ext}`;
        const { error } = await supabase.storage.from('liturgia').upload(caminho, ficheiro, { upsert: true });
        setAEnviar(false);
        if (error) {
            console.error(error);
            toast.error('Não foi possível enviar a imagem. A migração da base de dados já foi executada?');
            return;
        }
        set('logo_url', supabase.storage.from('liturgia').getPublicUrl(caminho).data.publicUrl);
    };

    const guardar = async () => {
        if (!config || !selectedChurchId) return;
        setAGuardar(true);
        const { error } = await supabase
            .from('dbLiturgiaConfig')
            .upsert({ ...config, igreja_id: selectedChurchId, updated_at: new Date().toISOString() });
        setAGuardar(false);
        if (error) {
            console.error(error);
            toast.error(faltaMigracao(error) ? MSG_MIGRACAO : 'Erro ao guardar.');
            return;
        }
        toast.success('Aparência da projeção guardada. Ecrãs abertos atualizam sozinhos.');
    };

    if (loading || !config) {
        return <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;
    }

    return (
        <div className="container mx-auto py-10 px-4 space-y-8 max-w-5xl">
            <div>
                <h1 className="text-3xl font-bold tracking-tight">Projeção</h1>
                <p className="text-muted-foreground">
                    Ecrã virado para a tribuna{selectedChurch ? ` de ${selectedChurch.local}` : ''}: mostra à equipa o momento atual, o tempo que falta e as mensagens do som.
                </p>
            </div>

            <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
                <div className="space-y-6">
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-lg">Cores</CardTitle>
                            <CardDescription>Escolha um tema ou personalize.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-6">
                            <div className="flex flex-wrap gap-2">
                                {TEMAS.map(t => (
                                    <button
                                        key={t.nome}
                                        type="button"
                                        onClick={() => setConfig({ ...config, ...t.tema })}
                                        className="flex items-center gap-2 rounded-md border px-3 py-1.5 text-sm hover:bg-muted"
                                    >
                                        <span className="h-4 w-4 rounded-full border" style={{ background: `linear-gradient(135deg, ${t.tema.cor_fundo} 50%, ${t.tema.cor_destaque} 50%)` }} />
                                        {t.nome}
                                    </button>
                                ))}
                            </div>
                            <div className="grid gap-6 sm:grid-cols-3">
                                <div className="space-y-2"><Label>Fundo</Label><ColorPicker value={config.cor_fundo} onChange={v => set('cor_fundo', v)} cores={['#000000', '#111827', '#0b1f3a', '#0f2e22', '#ffffff']} /></div>
                                <div className="space-y-2"><Label>Texto</Label><ColorPicker value={config.cor_texto} onChange={v => set('cor_texto', v)} cores={['#ffffff', '#f8fafc', '#111827', '#000000']} /></div>
                                <div className="space-y-2"><Label>Destaque</Label><ColorPicker value={config.cor_destaque} onChange={v => set('cor_destaque', v)} cores={['#facc15', '#38bdf8', '#86efac', '#2563eb', '#f97316']} /></div>
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle className="text-lg">Logótipo</CardTitle>
                            <CardDescription>Aparece no ecrã de espera e no canto durante o culto.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-3">
                            {config.logo_url && (
                                <div className="flex items-center gap-3">
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img src={config.logo_url} alt="Logótipo" className="h-16 w-auto rounded border bg-muted object-contain p-1" />
                                    <Button variant="ghost" size="sm" onClick={() => set('logo_url', null)}><X className="h-4 w-4 mr-1" /> Remover</Button>
                                </div>
                            )}
                            <div className="flex flex-wrap gap-2">
                                <Button variant="outline" asChild disabled={aEnviar}>
                                    <label className="cursor-pointer">
                                        {aEnviar ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <ImageUp className="h-4 w-4 mr-2" />}
                                        Enviar imagem
                                        <input type="file" accept="image/*" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) enviarLogo(f); e.target.value = ''; }} />
                                    </label>
                                </Button>
                                <Input
                                    placeholder="…ou cole o endereço de uma imagem"
                                    value={config.logo_url ?? ''}
                                    onChange={e => set('logo_url', e.target.value || null)}
                                    className="flex-1 min-w-48"
                                />
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader><CardTitle className="text-lg">Conteúdo</CardTitle></CardHeader>
                        <CardContent className="space-y-5">
                            <div className="flex items-center justify-between gap-4">
                                <Label htmlFor="relogio">Mostrar relógio</Label>
                                <Switch id="relogio" checked={config.mostrar_relogio} onCheckedChange={v => set('mostrar_relogio', v)} />
                            </div>
                            <div className="flex items-center justify-between gap-4">
                                <Label htmlFor="seguinte">Mostrar &ldquo;A seguir&rdquo;</Label>
                                <Switch id="seguinte" checked={config.mostrar_seguinte} onCheckedChange={v => set('mostrar_seguinte', v)} />
                            </div>
                            <div className="space-y-2">
                                <Label>Nota para a equipa antes do culto (opcional)</Label>
                                <Textarea
                                    value={config.mensagem_espera ?? ''}
                                    onChange={e => set('mensagem_espera', e.target.value || null)}
                                    placeholder="Ex: Tribuna: confirmem os microfones antes de começar."
                                />
                                <p className="text-xs text-muted-foreground">
                                    Aparece no ecrã de espera. Se o culto tiver hora de início, mostra também a contagem decrescente.
                                    Durante o culto, as mensagens do som enviam-se no controlo ao vivo (&ldquo;Mensagem à tribuna&rdquo;).
                                </p>
                            </div>
                        </CardContent>
                    </Card>
                </div>

                <div className="space-y-4 lg:sticky lg:top-20 h-fit">
                    <Label>Pré-visualização</Label>
                    <PreVisualizacao config={config} />
                    <div className="flex gap-2">
                        <Button variant="outline" onClick={() => setConfig({ ...config, ...CONFIG_PADRAO })}>Repor padrão</Button>
                        <Button className="flex-1" onClick={guardar} disabled={aGuardar}>
                            {aGuardar ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
                            Guardar
                        </Button>
                    </div>
                </div>
            </div>
        </div>
    );
}
