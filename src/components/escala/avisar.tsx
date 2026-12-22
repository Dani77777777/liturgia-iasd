'use client';

import { useState } from 'react';
import { Loader2, MessageCircle } from 'lucide-react';
import { format } from 'date-fns';
import { supabase } from '@/lib/supabase';
import { Aviso, avisosDoPeriodo, ligacaoWhatsApp, mudouDepois, numeroWhatsApp, TEXTOS_INICIAIS } from '@/lib/avisos';
import { formatarDataEvento, LOCALE } from '@/lib/datas';
import { CultoEquipa, diaDoCulto } from '@/lib/escala-geral';
import { useAvisos } from '@/hooks/use-avisos';
import { avisoErro, avisoFeito, BOTAO, CAMPO, mensagemErro } from '@/components/escala/estilo';
import { TelefoneDialog } from '@/components/escala/telefone-dialog';
import { TextosDialog } from '@/components/escala/textos-dialog';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { AvisoAberto, Funcao } from '@/types/database';

interface Props {
    igrejaId: number;
    trimestre: string;
    hoje: string;
    cultos: CultoEquipa[];
    /** All roles of the schedule: a message tells everything the person does. */
    funcoes: Funcao[];
    /** The ones this person is in charge of. */
    minhas: Funcao[];
    /** Administrators and editors: quarter notices and message texts. */
    podeEditar: boolean;
}

const CHAVE_TESTE = 'liturgia_avisos_teste';

interface Teste { ligado: boolean; numero: string }

function lerTeste(): Teste {
    try { return { ligado: false, numero: '', ...JSON.parse(localStorage.getItem(CHAVE_TESTE) ?? '{}') }; } catch { return { ligado: false, numero: '' }; }
}

/** Resolves when the page is on the screen (the phone pauses it while WhatsApp is open). */
const paginaVisivel = () => new Promise<void>(resolve => {
    if (document.visibilityState === 'visible') return resolve();
    const ver = () => {
        if (document.visibilityState !== 'visible') return;
        document.removeEventListener('visibilitychange', ver);
        resolve();
    };
    document.addEventListener('visibilitychange', ver);
});

export function Avisar({ igrejaId, trimestre, hoje, cultos, funcoes, minhas, podeEditar }: Props) {
    const [modo, setModo] = useState<'trimestre' | 'dia'>(podeEditar ? 'trimestre' : 'dia');
    const [diaEscolhido, setDiaEscolhido] = useState('');
    const [soPorAvisar, setSoPorAvisar] = useState(false);
    const [teste, setTeste] = useState(lerTeste);
    const [aMudarNumero, setAMudarNumero] = useState<Aviso | null>(null);
    const [aMudarTextos, setAMudarTextos] = useState(false);

    const ehMeu = (a: Aviso) => podeEditar || a.funcaoIds.some(id => minhas.some(f => f.id === id));
    const listar = (periodo: string, textos = TEXTOS_INICIAIS) => avisosDoPeriodo({ cultos, funcoes, textos, hoje, periodo }).filter(ehMeu);

    const dias = [...new Set(cultos.map(diaDoCulto))].filter(d => listar(d).length > 0);
    const dia = dias.includes(diaEscolhido) ? diaEscolhido : dias[0] ?? '';
    const periodo = modo === 'trimestre' ? trimestre : dia;

    const membroIds = periodo ? listar(periodo).flatMap(a => a.membroId ?? []) : [];
    const { dados, recarregar } = useAvisos(igrejaId, periodo || trimestre, membroIds);

    const mudarTeste = (novo: Teste) => {
        setTeste(novo);
        try { localStorage.setItem(CHAVE_TESTE, JSON.stringify(novo)); } catch { /* private mode */ }
    };

    if (!dias.length) return <p>Ainda não há ninguém escalado de hoje em diante. Quando marcares as pessoas, as mensagens aparecem aqui.</p>;
    if (!dados) return <Loader2 className="mx-auto h-8 w-8 animate-spin" aria-label="A carregar" />;
    if (dados.erro) {
        return (
            <div className="space-y-4">
                <p>Não foi possível carregar os avisos. Verifica a ligação à internet e tenta outra vez.</p>
                <Button className={BOTAO} onClick={recarregar}>Tentar outra vez</Button>
            </div>
        );
    }

    const lista = listar(periodo, dados.textos).map(aviso => {
        const aberto = dados.avisos.get(aviso.chave);
        const mudou = !!aberto && mudouDepois(aberto, aviso.assinatura, hoje);
        const telefone = aviso.membroId ? dados.telefones?.get(aviso.membroId) : undefined;
        return { aviso, aberto, mudou, avisado: !!aberto && !mudou, telefone, href: ligacaoWhatsApp(teste.ligado ? teste.numero : telefone, aviso.texto) };
    });
    const avisados = lista.filter(x => x.avisado).length;
    const proximo = lista.find(x => !x.avisado);
    const visiveis = soPorAvisar ? lista.filter(x => !x.avisado) : lista;

    const gravarAviso = (linha: Omit<AvisoAberto, 'id'>) =>
        supabase.from('dbLiturgiaAvisos').upsert(linha, { onConflict: 'igreja_id,pessoa_chave,periodo' });
    const apagarAviso = (chave: string) =>
        supabase.from('dbLiturgiaAvisos').delete().eq('igreja_id', igrejaId).eq('periodo', periodo).eq('pessoa_chave', chave);

    const desfazer = (chave: string, antes: AvisoAberto | undefined) => async () => {
        const { error } = antes
            ? await gravarAviso({ igreja_id: igrejaId, pessoa_chave: chave, periodo, assinatura: antes.assinatura, aberto_em: antes.aberto_em })
            : await apagarAviso(chave);
        if (error) avisoErro(mensagemErro(error));
        await recarregar();
    };

    // Runs with the click on the link. Nothing on the page may change before the link opens, or the
    // browser would follow the next person's address: the list only changes after the database answers.
    const marcar = async ({ aviso, aberto }: (typeof lista)[number]) => {
        if (teste.ligado) return;
        const linha = { igreja_id: igrejaId, pessoa_chave: aviso.chave, periodo, assinatura: aviso.assinatura, aberto_em: new Date().toISOString() };
        let { error } = await gravarAviso(linha);
        if (error && error.code !== '42501') {
            // The phone may have cut the request when it changed to WhatsApp.
            await paginaVisivel();
            ({ error } = await gravarAviso(linha));
        }
        if (error) {
            console.error(error);
            avisoErro(`O aviso de ${aviso.nome} não ficou marcado. ${mensagemErro(error)}`);
        } else {
            avisoFeito(`WhatsApp aberto para ${aviso.nome}.`, desfazer(aviso.chave, aberto));
        }
        await recarregar();
    };

    const desmarcar = async ({ aviso, aberto }: (typeof lista)[number]) => {
        const { error } = await apagarAviso(aviso.chave);
        if (error) avisoErro(mensagemErro(error));
        else avisoFeito(`${aviso.nome} voltou a ficar por avisar.`, desfazer(aviso.chave, aberto));
        await recarregar();
    };

    const copiar = async (texto: string) => {
        try {
            await navigator.clipboard.writeText(texto);
            avisoFeito('Mensagem copiada.');
        } catch {
            avisoErro('Não deu para copiar. Seleciona o texto e copia à mão.');
        }
    };

    const ligacao = (x: (typeof lista)[number], texto: string, className?: string, principal = false) => (
        <Button asChild variant={principal ? 'default' : 'outline'} className={cn(BOTAO, className)}>
            <a href={x.href} target="_blank" rel="noopener noreferrer" onClick={() => marcar(x)} aria-label={principal ? undefined : `${texto}: ${x.aviso.nome}`}>
                {principal && <MessageCircle className="h-6 w-6" />}{texto}
            </a>
        </Button>
    );

    return (
        <div className="space-y-6">
            {podeEditar && (
                <div role="group" aria-label="Que aviso" className="grid gap-2 sm:grid-cols-2">
                    {([['trimestre', 'Trimestre inteiro'], ['dia', 'Lembrete de um dia']] as const).map(([valor, texto]) => (
                        <Button key={valor} variant={modo === valor ? 'default' : 'outline'} aria-pressed={modo === valor} className={BOTAO} onClick={() => setModo(valor)}>{texto}</Button>
                    ))}
                </div>
            )}
            {modo === 'dia' && (
                <label className="block font-bold">
                    Lembrar quem está escalado em
                    <select className={cn(CAMPO, 'mt-1 font-normal')} value={dia} onChange={e => setDiaEscolhido(e.target.value)}>
                        {dias.map(d => <option key={d} value={d}>{formatarDataEvento(d)}</option>)}
                    </select>
                </label>
            )}

            {teste.ligado && (
                <p role="status" className="rounded-lg border-2 border-blue-700 bg-blue-50 p-4 font-bold text-blue-950">
                    Modo de teste ligado: as mensagens não vão para as pessoas da lista e ninguém fica marcado.
                </p>
            )}

            <section className="space-y-4 rounded-xl bg-zinc-100 p-4 sm:p-6">
                <h2 className="text-2xl font-bold">{avisados} de {lista.length} {lista.length === 1 ? 'pessoa avisada' : 'pessoas avisadas'}</h2>
                <div className="h-3 overflow-hidden rounded-full bg-zinc-300" aria-hidden>
                    <div className="h-full bg-green-700" style={{ width: `${(avisados / Math.max(1, lista.length)) * 100}%` }} />
                </div>
                {proximo ? ligacao(proximo, `Avisar ${proximo.aviso.nome}`, 'min-h-16 w-full text-xl font-bold', true) : <p className="font-bold text-green-800">Está tudo avisado.</p>}
                <p>O WhatsApp abre com a mensagem escrita e só falta carregares em enviar. A mensagem sai do teu número.</p>
            </section>

            <label className="flex min-h-14 cursor-pointer items-center gap-3 font-bold">
                <input type="checkbox" className="h-7 w-7 shrink-0" checked={soPorAvisar} onChange={e => setSoPorAvisar(e.target.checked)} />
                Só por avisar
            </label>

            <ul className="divide-y divide-zinc-300 border-y border-zinc-300">
                {visiveis.map(x => (
                    <li key={x.aviso.chave} className="space-y-2 py-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="min-w-0 flex-[1_1_14rem]">
                                <h3 className="text-xl font-bold break-words">{x.aviso.nome}</h3>
                                {x.avisado && <p className="text-green-800">WhatsApp aberto a {format(new Date(x.aberto!.aberto_em), "d 'de' MMMM, HH:mm", { locale: LOCALE })}</p>}
                                {x.mudou && <p className="font-bold text-amber-900">A escala mudou depois do aviso</p>}
                                {!x.aberto && (
                                    <p className="text-zinc-700">
                                        {modo === 'dia' ? x.aviso.dias[0].funcoes.join(', ') : x.aviso.dias.length === 1 ? '1 data' : `${x.aviso.dias.length} datas`}
                                    </p>
                                )}
                                {!teste.ligado && !x.telefone && <p className="text-zinc-700">Sem número: escolhes o contacto no WhatsApp</p>}
                            </div>
                            {ligacao(x, x.aberto ? 'Abrir outra vez' : 'Avisar', 'flex-auto sm:flex-none')}
                        </div>
                        <details>
                            <summary className="flex min-h-14 cursor-pointer items-center font-bold underline underline-offset-4">Ver a mensagem e mais opções</summary>
                            <p className="mb-3 max-w-prose rounded-lg bg-zinc-100 p-4 break-words whitespace-pre-wrap">{x.aviso.texto}</p>
                            <div className="flex flex-wrap gap-2">
                                <Button variant="outline" className={BOTAO} onClick={() => copiar(x.aviso.texto)}>Copiar mensagem</Button>
                                {x.aviso.membroId && dados.telefones && (
                                    <Button variant="outline" className={BOTAO} onClick={() => setAMudarNumero(x.aviso)}>{x.telefone ? 'Mudar o número' : 'Juntar o número'}</Button>
                                )}
                                {x.aberto && <Button variant="outline" className={BOTAO} onClick={() => desmarcar(x)}>Marcar como por avisar</Button>}
                            </div>
                        </details>
                    </li>
                ))}
            </ul>

            <details className="rounded-xl border border-zinc-300 p-4">
                <summary className="flex min-h-14 cursor-pointer items-center font-bold">Mais opções</summary>
                <div className="mt-4 space-y-4">
                    <label className="flex min-h-14 cursor-pointer items-center gap-3 font-bold">
                        <input type="checkbox" className="h-7 w-7 shrink-0" checked={teste.ligado} onChange={e => mudarTeste({ ...teste, ligado: e.target.checked })} />
                        Modo de teste
                    </label>
                    {teste.ligado && (
                        <label className="block font-bold">
                            Enviar os testes para este número
                            <input type="tel" inputMode="tel" autoComplete="off" className={cn(CAMPO, 'mt-1 font-normal')} value={teste.numero} onChange={e => mudarTeste({ ...teste, numero: e.target.value })} />
                            <span className="block text-base font-normal text-zinc-700">
                                {teste.numero && !numeroWhatsApp(teste.numero) ? 'Este número não parece completo.' : 'Se ficar vazio, o WhatsApp pergunta a quem enviar.'}
                            </span>
                        </label>
                    )}
                    {podeEditar && <Button variant="outline" className={BOTAO} onClick={() => setAMudarTextos(true)}>Mudar os textos das mensagens</Button>}
                    {!dados.telefones && (
                        <p className="text-zinc-700">Os números de telefone ainda não se podem guardar: falta fechar a escrita na base de dados e executar outra vez <code>20261228_escala_geral.sql</code>.</p>
                    )}
                </div>
            </details>

            {aMudarNumero?.membroId && (
                <TelefoneDialog membroId={aMudarNumero.membroId} nome={aMudarNumero.nome} telefone={dados.telefones?.get(aMudarNumero.membroId)}
                    onFechar={() => setAMudarNumero(null)} onMudou={recarregar} />
            )}
            {aMudarTextos && <TextosDialog igrejaId={igrejaId} textos={dados.textos} onFechar={() => setAMudarTextos(false)} onMudou={recarregar} />}
        </div>
    );
}
