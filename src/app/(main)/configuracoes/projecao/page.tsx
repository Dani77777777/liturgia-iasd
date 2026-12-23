'use client';

import { CSSProperties, useState } from 'react';
import { Loader2, Music } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { faltaMigracao, MSG_MIGRACAO } from '@/lib/acoes';
import { cn } from '@/lib/utils';
import { LiturgiaConfig } from '@/types/database';
import { useChurch } from '@/components/church-provider';
import { ColorPicker } from '@/components/color-picker';
import { OPCAO, OPCAO_LIGADA } from '@/components/culto/pergunta-hino';
import { avisoErro, avisoFeito, BOTAO, CAMPO, mensagemErro } from '@/components/escala/estilo';
import { Caixa, MaisOpcoes, PAGINA, Pergunta, PRINCIPAL, Voltar } from '@/components/simples/pecas';
import { CONFIG_PADRAO, useLiturgiaConfig } from '@/hooks/use-liturgia-config';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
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
        <div aria-hidden className="aspect-video w-full rounded-lg overflow-hidden border shadow-inner relative flex flex-col items-center justify-center gap-2 p-4 text-center" style={estilo}>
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

function Formulario({ guardada, igrejaId }: { guardada: LiturgiaConfig; igrejaId: number }) {
    const [config, setConfig] = useState(guardada);
    const [aGuardar, setAGuardar] = useState(false);
    const [aEnviar, setAEnviar] = useState(false);

    const set = <K extends keyof LiturgiaConfig>(campo: K, valor: LiturgiaConfig[K]) => setConfig(c => ({ ...c, [campo]: valor }));

    const enviarLogo = async (ficheiro: File) => {
        setAEnviar(true);
        const ext = ficheiro.name.split('.').pop() || 'png';
        const caminho = `logos/igreja-${igrejaId}-${Date.now()}.${ext}`;
        const { error } = await supabase.storage.from('liturgia').upload(caminho, ficheiro, { upsert: true });
        setAEnviar(false);
        if (error) {
            console.error(error);
            return avisoErro('Não foi possível enviar a imagem. Verifica a ligação à internet e tenta outra vez.');
        }
        set('logo_url', supabase.storage.from('liturgia').getPublicUrl(caminho).data.publicUrl);
    };

    const guardar = async () => {
        setAGuardar(true);
        const { error } = await supabase
            .from('dbLiturgiaConfig')
            .upsert({ ...config, igreja_id: igrejaId, updated_at: new Date().toISOString() });
        setAGuardar(false);
        if (error) {
            console.error(error);
            return avisoErro(faltaMigracao(error) ? MSG_MIGRACAO : mensagemErro(error));
        }
        avisoFeito('Guardado. Os ecrãs que estão abertos mudam sozinhos.');
    };

    const igual = (t: Tema) => (Object.keys(t) as (keyof Tema)[]).every(c => t[c].toLowerCase() === config[c].toLowerCase());

    return (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_380px]">
            <div className="min-w-0 space-y-8">
                <section className="space-y-3">
                    <h2 id="cores" className="text-2xl font-bold">Cores</h2>
                    <div role="group" aria-labelledby="cores" className="space-y-2.5">
                        {TEMAS.map(t => (
                            <button key={t.nome} type="button" aria-pressed={igual(t.tema)} onClick={() => setConfig({ ...config, ...t.tema })} className={cn(OPCAO, igual(t.tema) && OPCAO_LIGADA)}>
                                <span aria-hidden className="size-8 shrink-0 rounded-full border-2 border-input" style={{ background: `linear-gradient(135deg, ${t.tema.cor_fundo} 50%, ${t.tema.cor_destaque} 50%)` }} />
                                <span className="min-w-0 flex-1 basis-28">{t.nome}</span>
                                {igual(t.tema) && <b className="text-lg text-primary">Escolhido</b>}
                            </button>
                        ))}
                    </div>
                    <MaisOpcoes titulo="Escolher outras cores" texto="Fundo, letra e destaque, uma a uma">
                        <ColorPicker titulo="Fundo" value={config.cor_fundo} onChange={v => set('cor_fundo', v)} cores={['#000000', '#111827', '#0b1f3a', '#0f2e22', '#ffffff']} />
                        <ColorPicker titulo="Letra" value={config.cor_texto} onChange={v => set('cor_texto', v)} cores={['#ffffff', '#f8fafc', '#111827', '#000000']} />
                        <ColorPicker titulo="Destaque" value={config.cor_destaque} onChange={v => set('cor_destaque', v)} cores={['#facc15', '#38bdf8', '#86efac', '#2563eb', '#f97316']} />
                    </MaisOpcoes>
                </section>

                <section className="space-y-3">
                    <h2 className="text-2xl font-bold">Logótipo</h2>
                    <p className="text-muted-foreground">Aparece antes do culto e, mais pequeno, durante o culto.</p>
                    {config.logo_url && (
                        <div className="flex flex-wrap items-center gap-4">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={config.logo_url} alt="Logótipo atual" className="h-20 w-auto max-w-full rounded border bg-muted object-contain p-1" />
                            <Button variant="outline" className={BOTAO} onClick={() => set('logo_url', null)}>Tirar o logótipo</Button>
                        </div>
                    )}
                    <Pergunta id="logo" titulo={aEnviar ? 'A enviar…' : config.logo_url ? 'Escolher outra imagem' : 'Escolher uma imagem'}>
                        <input id="logo" type="file" accept="image/*" disabled={aEnviar} className={cn(CAMPO, 'py-3')}
                            onChange={e => { const f = e.target.files?.[0]; if (f) enviarLogo(f); e.target.value = ''; }} />
                    </Pergunta>
                    <MaisOpcoes titulo="Usar uma imagem da internet">
                        <Pergunta id="logo-url" titulo="Endereço da imagem">
                            <Input id="logo-url" type="url" value={config.logo_url ?? ''} onChange={e => set('logo_url', e.target.value || null)} placeholder="https://" className={CAMPO} />
                        </Pergunta>
                    </MaisOpcoes>
                </section>

                <section className="space-y-3">
                    <h2 className="text-2xl font-bold">O que aparece</h2>
                    <Caixa ligada={config.mostrar_relogio} onMudar={v => set('mostrar_relogio', v)} titulo="Mostrar as horas" />
                    <Caixa ligada={config.mostrar_seguinte} onMudar={v => set('mostrar_seguinte', v)} titulo="Mostrar o que vem a seguir" />
                    <Pergunta id="espera" titulo="Nota para a equipa antes do culto" ajuda="Durante o culto usa-se “Mensagem à tribuna”.">
                        <Textarea id="espera" aria-describedby="espera-ajuda" rows={3} value={config.mensagem_espera ?? ''} onChange={e => set('mensagem_espera', e.target.value || null)}
                            placeholder="Por exemplo: Confirmem os microfones antes de começar." className={CAMPO} />
                    </Pergunta>
                </section>
            </div>

            <div className="h-fit space-y-4 lg:sticky lg:top-24">
                <h2 className="text-2xl font-bold">Como fica</h2>
                <PreVisualizacao config={config} />
                <Button className={PRINCIPAL} onClick={guardar} disabled={aGuardar}>{aGuardar ? 'A guardar…' : 'Guardar'}</Button>
                <Button variant="outline" className={cn(BOTAO, 'w-full')} onClick={() => setConfig({ ...config, ...CONFIG_PADRAO })}>Voltar às cores e opções do princípio</Button>
            </div>
        </div>
    );
}

export default function ProjecaoConfigPage() {
    const { selectedChurchId, selectedChurch } = useChurch();
    const { config, loading } = useLiturgiaConfig(selectedChurchId);

    return (
        <div className={cn(PAGINA, 'space-y-6 lg:max-w-5xl')}>
            <div className="space-y-1">
                <Voltar href="/definicoes">Voltar às definições</Voltar>
                <h1 className="text-3xl font-bold">Projeção</h1>
                <p className="text-muted-foreground">O ecrã virado para a tribuna{selectedChurch && ` de ${selectedChurch.local}`}: o momento atual, o tempo que falta e as mensagens.</p>
            </div>
            {loading || !selectedChurchId || config?.igreja_id !== selectedChurchId
                ? <div className="flex justify-center py-10"><Loader2 className="size-8 animate-spin text-muted-foreground" aria-label="A carregar" /></div>
                : <Formulario key={selectedChurchId} guardada={config} igrejaId={selectedChurchId} />}
        </div>
    );
}
