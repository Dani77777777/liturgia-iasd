'use client';

import { useState } from 'react';
import { CriarCultos } from '@/components/escala/criar-cultos';
import { BlocoCulto } from '@/components/escala/bloco-culto';
import { EscolherPessoaDialog } from '@/components/escala/escolher-pessoa-dialog';
import { avisoErro, avisoFeito, BOTAO, mensagemErro } from '@/components/escala/estilo';
import { Button } from '@/components/ui/button';
import { formatarDataEvento } from '@/lib/datas';
import { nomeResponsavel } from '@/lib/escala';
import { chavePessoa, CultoEquipa, diaDoCulto, faltasDoCulto, pessoasRepetidas, sugestoesPara } from '@/lib/escala-geral';
import { Desfazer, juntarPessoa, Pessoa, tirarPessoa } from '@/lib/marcar';
import { sabadosDoTrimestre } from '@/lib/trimestre';
import { cn } from '@/lib/utils';
import { EventoCargo, Funcao, MembroResumo } from '@/types/database';

interface Props {
    igrejaId: number;
    trimestre: string;
    hoje: string;
    cultos: CultoEquipa[];
    /** All roles of the schedule. */
    funcoes: Funcao[];
    /** The ones this person can assign. */
    minhas: Funcao[];
    membros: MembroResumo[];
    podeCriar: boolean;
    recarregar: () => Promise<void>;
}

/** Saturdays at the top and one block per service. Mount again (key) for another quarter. */
export function MarcarPessoas({ igrejaId, trimestre, hoje, cultos, funcoes, minhas, membros, podeCriar, recarregar }: Props) {
    const futuros = cultos.filter(c => diaDoCulto(c) >= hoje);
    const passados = cultos.filter(c => diaDoCulto(c) < hoje);
    const faltasDe = (c: CultoEquipa) => faltasDoCulto(c, cultos, minhas).reduce((n, x) => n + x.faltam, 0);

    // Large screens start with everything open; phones only with the first that needs someone.
    const [largo] = useState(() => window.innerWidth >= 1024);
    const [abertos, setAbertos] = useState<Map<number, boolean>>(() => {
        const primeiro = futuros.find(c => faltasDe(c) > 0);
        return new Map(primeiro ? [[primeiro.evento.id, true]] : []);
    });
    const [verPassados, setVerPassados] = useState(futuros.length === 0);
    const [aEscolher, setAEscolher] = useState<{ cultoId: number; funcao: Funcao } | null>(null);
    const [ocupado, setOcupado] = useState(false);

    const abrir = (id: number, aberto: boolean) => setAbertos(m => new Map(m).set(id, aberto));

    const sabados = sabadosDoTrimestre(trimestre);
    const semCulto = sabados.filter(d => d >= hoje && !cultos.some(c => diaDoCulto(c) === d));

    const irPara = (dia: string) => {
        const doDia = cultos.filter(c => diaDoCulto(c) === dia);
        const alvo = doDia.find(c => faltasDe(c) > 0) ?? doDia[0];
        if (alvo) {
            if (dia < hoje) setVerPassados(true);
            abrir(alvo.evento.id, true);
        }
        setTimeout(() => {
            const el = document.getElementById(alvo ? `culto-${alvo.evento.id}` : 'criar-cultos');
            el?.scrollIntoView({ behavior: 'smooth' });
            el?.focus({ preventScroll: true });
        }, 50);
    };

    /** Runs a change, shows the result with "Desfazer" and loads the schedule again. */
    const mudar = async (acao: () => Promise<Desfazer>, feito: string) => {
        setOcupado(true);
        try {
            const desfazer = await acao();
            avisoFeito(feito, async () => {
                try {
                    await desfazer();
                    avisoFeito('Desfeito. Está como antes.');
                } catch (e) {
                    console.error(e);
                    avisoErro(mensagemErro(e));
                }
                await recarregar();
            });
        } catch (e) {
            console.error(e);
            avisoErro(mensagemErro(e));
        }
        await recarregar();
        setOcupado(false);
    };

    const tirar = (culto: CultoEquipa, funcao: Funcao, cargo: EventoCargo) =>
        mudar(() => tirarPessoa(culto, funcao, cargo), `${nomeResponsavel(cargo)} saiu de ${funcao.nome}, ${formatarDataEvento(culto.evento.data, "d 'de' MMMM")}.`);

    const juntar = (culto: CultoEquipa, funcao: Funcao, pessoa: Pessoa, nome: string) =>
        mudar(() => juntarPessoa(culto, funcao.id, pessoa), `${nome} ficou em ${funcao.nome}, ${formatarDataEvento(culto.evento.data, "d 'de' MMMM")}.`);

    const sugestoes = (culto: CultoEquipa, funcao: Funcao) => sugestoesPara(funcao, cultos.filter(x => diaDoCulto(x) === diaDoCulto(culto)), funcoes);

    const bloco = (c: CultoEquipa) => (
        <BlocoCulto
            key={c.evento.id}
            culto={c}
            cultos={cultos}
            funcoes={minhas}
            repetidas={pessoasRepetidas(cultos.filter(x => diaDoCulto(x) === diaDoCulto(c)), funcoes).filter(p => p.funcoes.some(n => minhas.some(f => f.nome === n)))}
            aberto={abertos.get(c.evento.id) ?? (largo && diaDoCulto(c) >= hoje)}
            onAbrir={a => abrir(c.evento.id, a)}
            ocupado={ocupado}
            onJuntar={funcao => setAEscolher({ cultoId: c.evento.id, funcao })}
            sugestoes={f => sugestoes(c, f)}
            onSugestao={(f, s) => juntar(c, f, s.pessoa, s.nome)}
            onTirar={(f, cargo) => tirar(c, f, cargo)}
        />
    );

    // The newest version of the service being changed: it may have moved while the window was open.
    const cultoEscolhido = aEscolher && cultos.find(c => c.evento.id === aEscolher.cultoId);
    const ocupados = new Map<number, string[]>();
    const jaNaFuncao = new Set<string | null>();
    if (cultoEscolhido) {
        for (const c of cultos.filter(x => diaDoCulto(x) === diaDoCulto(cultoEscolhido))) for (const f of funcoes) for (const cargo of c.cargos) {
            const id = cargo.funcao_id === f.id ? cargo.substituto_id ?? cargo.pessoa_id : null;
            if (id) ocupados.set(id, [...(ocupados.get(id) ?? []), f.nome]);
        }
        for (const cargo of cultoEscolhido.cargos) if (cargo.funcao_id === aEscolher.funcao.id) jaNaFuncao.add(chavePessoa(cargo));
    }

    return (
        <div className="space-y-6">
            <nav aria-label="Sábados do trimestre">
                <ul className="grid grid-cols-[repeat(auto-fill,minmax(6rem,1fr))] gap-2">
                    {sabados.map(d => {
                        const doDia = cultos.filter(c => diaDoCulto(c) === d);
                        const faltam = doDia.reduce((n, c) => n + faltasDe(c), 0);
                        const passou = d < hoje;
                        const [texto, cor] = passou ? ['Já passou', 'border-zinc-300 bg-zinc-100 text-zinc-700']
                            : !doDia.length ? ['Sem culto', 'border-dashed border-zinc-500 bg-white text-zinc-800']
                                : faltam ? [faltam === 1 ? 'Falta 1' : `Faltam ${faltam}`, 'border-amber-600 bg-amber-50 text-amber-950']
                                    : ['Completo', 'border-green-700 bg-green-50 text-green-900'];
                        return (
                            <li key={d}>
                                <button type="button" onClick={() => irPara(d)} disabled={passou && !doDia.length || !doDia.length && !podeCriar}
                                    aria-label={`${formatarDataEvento(d)}: ${texto}`}
                                    className={cn('flex min-h-16 w-full flex-col items-center justify-center rounded-lg border-2 px-1 py-2 leading-tight focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-blue-700', cor)}>
                                    <span className="text-xl font-bold">{formatarDataEvento(d, 'd MMM')}</span>
                                    <span className="text-base">{texto}</span>
                                </button>
                            </li>
                        );
                    })}
                </ul>
            </nav>

            {podeCriar && semCulto.length > 0 && <CriarCultos igrejaId={igrejaId} sabados={semCulto} onCriado={recarregar} />}
            {!podeCriar && cultos.length === 0 && <p>Ainda não há cultos criados neste trimestre. Pede a quem faz a escala que os crie.</p>}

            {futuros.map(bloco)}

            {passados.length > 0 && futuros.length > 0 && (
                <Button variant="outline" className={cn(BOTAO, 'w-full sm:w-auto')} onClick={() => setVerPassados(v => !v)}>
                    {verPassados ? 'Esconder os que já passaram' : passados.length === 1 ? 'Ver 1 culto que já passou' : `Ver ${passados.length} cultos que já passaram`}
                </Button>
            )}
            {verPassados && passados.map(bloco)}

            {aEscolher && cultoEscolhido && (
                <EscolherPessoaDialog
                    titulo={`Quem faz: ${aEscolher.funcao.nome}?`}
                    descricao={formatarDataEvento(cultoEscolhido.evento.data)}
                    membros={membros.filter(m => !jaNaFuncao.has(`m:${m.id}`))}
                    ocupados={ocupados}
                    sugeridos={sugestoes(cultoEscolhido, aEscolher.funcao).map(s => s.chave)}
                    permiteExterno={aEscolher.funcao.permite_externo}
                    onFechar={() => setAEscolher(null)}
                    onEscolher={(pessoa, nome) => {
                        setAEscolher(null);
                        juntar(cultoEscolhido, aEscolher.funcao, pessoa, nome);
                    }}
                />
            )}
        </div>
    );
}
