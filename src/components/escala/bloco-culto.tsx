'use client';

import { useState } from 'react';
import Link from 'next/link';
import { AlertCircle, CheckCircle2, Plus, UserPlus } from 'lucide-react';
import { BOTAO } from '@/components/escala/estilo';
import { Button } from '@/components/ui/button';
import { formatarDataEvento } from '@/lib/datas';
import { cargoPreenchido, nomeOriginal, nomeResponsavel, nomesDaFuncao } from '@/lib/escala';
import { CultoEquipa, faltasDoCulto, funcoesPedidas, quantosFaltam, Sugestao } from '@/lib/escala-geral';
import { cn } from '@/lib/utils';
import { EventoCargo, Funcao } from '@/types/database';

interface Props {
    culto: CultoEquipa;
    /** Every service of the quarter: tells which one of the day needs all the roles. */
    cultos: CultoEquipa[];
    /** Roles this person can assign. */
    funcoes: Funcao[];
    repetidas: { nome: string; funcoes: string[] }[];
    aberto: boolean;
    onAbrir: (aberto: boolean) => void;
    /** Something is being saved. */
    ocupado: boolean;
    onJuntar: (funcao: Funcao) => void;
    /** Who could also take this role, from the ones that go together. */
    sugestoes: (funcao: Funcao) => Sugestao[];
    onSugestao: (funcao: Funcao, sugestao: Sugestao) => void;
    onTirar: (funcao: Funcao, cargo: EventoCargo) => void;
}

const textoFaltam = (n: number) => (n === 1 ? 'Falta 1 pessoa' : `Faltam ${n} pessoas`);

/** One service: closed shows who does what; open lets people be assigned. */
export function BlocoCulto({ culto, cultos, funcoes, repetidas, aberto, onAbrir, ocupado, onJuntar, sugestoes, onSugestao, onTirar }: Props) {
    const [verTodas, setVerTodas] = useState(false);
    const { evento, cargos } = culto;
    const pedidas = funcoesPedidas(culto, cultos, funcoes);
    const visiveis = aberto && verTodas ? funcoes : pedidas;
    const faltas = faltasDoCulto(culto, cultos, funcoes);
    const dia = formatarDataEvento(evento.data);

    return (
        <section id={`culto-${evento.id}`} aria-label={`${dia}, ${evento.titulo ?? 'culto'}`} tabIndex={-1} className="scroll-mt-28 space-y-4 rounded-xl border border-zinc-300 p-4 outline-none sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
                <div>
                    <h2 className="text-2xl font-bold first-letter:uppercase">{dia}</h2>
                    <p className="text-zinc-700">{evento.titulo}{evento.hora && ` · ${evento.hora.slice(0, 5)}`}</p>
                </div>
                <Link href={`/liturgia/evento/${evento.id}/culto`} className="inline-flex min-h-14 items-center font-bold underline underline-offset-4">Ver o culto</Link>
            </div>

            {faltas.length > 0 ? (
                <p className="flex items-start gap-2 font-bold text-amber-900">
                    <AlertCircle className="mt-1 h-5 w-5 shrink-0" />
                    Falta escolher: {faltas.map(x => ((x.funcao.minimo ?? 1) > 1 ? `${x.funcao.nome} (${x.faltam})` : x.funcao.nome)).join(', ')}
                </p>
            ) : pedidas.length > 0 && (
                <p className="flex items-center gap-2 font-bold text-green-800"><CheckCircle2 className="h-5 w-5 shrink-0" /> Completo</p>
            )}
            {repetidas.map(p => (
                <p key={p.nome} className="flex items-start gap-2 text-amber-900">
                    <AlertCircle className="mt-1 h-5 w-5 shrink-0" /> {p.nome} tem mais do que uma função neste dia: {p.funcoes.join(', ')}
                </p>
            ))}
            {visiveis.length === 0 && <p className="text-zinc-700">Este culto ainda não tem lugares da escala.</p>}

            {!aberto ? (
                <>
                    <dl className="grid gap-x-8 gap-y-2 md:grid-cols-2">
                        {visiveis.map(f => (
                            <div key={f.id}>
                                <dt className="inline font-bold">{f.nome}: </dt>
                                <dd className="inline">{nomesDaFuncao(cargos, f.id).join(', ') || 'por escolher'}</dd>
                            </div>
                        ))}
                    </dl>
                    <Button variant={faltas.length ? 'default' : 'outline'} className={cn(BOTAO, 'w-full sm:w-auto')} onClick={() => onAbrir(true)}>
                        {faltas.length ? 'Escolher pessoas' : 'Mudar pessoas'}
                    </Button>
                </>
            ) : (
                <>
                    <div className="grid gap-4 md:grid-cols-[repeat(auto-fit,minmax(15rem,1fr))]">
                        {visiveis.map(f => {
                            const marcados = cargos.filter(c => c.funcao_id === f.id && cargoPreenchido(c));
                            const faltam = pedidas.includes(f) ? quantosFaltam(culto, f) : 0;
                            return (
                                <div key={f.id} className="space-y-2 rounded-lg bg-zinc-100 p-3">
                                    <h3 className="text-xl font-bold">{f.nome}</h3>
                                    {faltam > 0 && <p className="font-bold text-amber-900">{textoFaltam(faltam)}</p>}
                                    <ul className="space-y-2">
                                        {marcados.map(c => (
                                            <li key={c.id} className="flex flex-wrap items-center justify-between gap-x-2 rounded-md bg-white py-1 pl-3">
                                                <span className="min-w-0 break-words">
                                                    {nomeResponsavel(c)}
                                                    {c.substituto_id && <span className="block text-base text-zinc-700">em vez de {nomeOriginal(c)}</span>}
                                                </span>
                                                <Button variant="ghost" className={cn(BOTAO, 'shrink-0 px-3 underline underline-offset-4')} disabled={ocupado}
                                                    aria-label={`Tirar ${nomeResponsavel(c)} de ${f.nome}`} onClick={() => onTirar(f, c)}>
                                                    Tirar
                                                </Button>
                                            </li>
                                        ))}
                                    </ul>
                                    {faltam > 0 && sugestoes(f).map(s => (
                                        <Button key={s.chave} variant="outline" className={cn(BOTAO, 'w-full flex-col gap-0 border-dashed')} disabled={ocupado}
                                            onClick={() => onSugestao(f, s)}>
                                            Pôr também {s.nome}
                                            <span className="text-base font-normal text-zinc-700">Sugestão: já está em {s.funcoes.join(', ')}</span>
                                        </Button>
                                    ))}
                                    <Button variant={faltam ? 'default' : 'outline'} className={cn(BOTAO, 'w-full')} disabled={ocupado}
                                        aria-label={`${marcados.length ? 'Juntar outra pessoa' : 'Escolher pessoa'} em ${f.nome}`} onClick={() => onJuntar(f)}>
                                        {marcados.length ? <Plus className="h-5 w-5" /> : <UserPlus className="h-5 w-5" />}
                                        {marcados.length ? 'Juntar outra' : 'Escolher pessoa'}
                                    </Button>
                                </div>
                            );
                        })}
                    </div>
                    <div className="flex flex-wrap gap-2">
                        {pedidas.length < funcoes.length && (
                            <Button variant="outline" className={BOTAO} onClick={() => setVerTodas(v => !v)}>
                                {verTodas ? 'Esconder as outras funções' : 'Mostrar as outras funções'}
                            </Button>
                        )}
                        <Button variant="outline" className={BOTAO} onClick={() => onAbrir(false)}>Fechar</Button>
                    </div>
                </>
            )}
        </section>
    );
}
