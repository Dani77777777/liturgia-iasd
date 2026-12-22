import { Permissoes } from '@/lib/acessos';

interface Imagem { ficheiro: string; alt: string; altura: number }
interface Passo { texto: string; imagem?: Imagem }

export interface Tema {
  slug: string;
  titulo: string;
  texto: string;
  /** Who can do this. */
  para: (p: Permissoes) => boolean;
  passos: (p: Permissoes) => Passo[];
  nota?: string;
}

/** Pictures in public/ajuda, taken at 390 px wide with made-up names. */
export const LARGURA_IMAGEM = 390;
const IMAGENS = {
  inicio: { ficheiro: 'inicio.webp', altura: 640, alt: 'O Início, com o botão “Preencher o que falta” no meio do ecrã' },
  culto: { ficheiro: 'culto.webp', altura: 640, alt: 'O culto, com uma linha para cada coisa que falta escolher' },
  momento: { ficheiro: 'momento.webp', altura: 640, alt: 'A pergunta “Que hino vão cantar?”, com o hino 35 escolhido' },
  comecar: { ficheiro: 'comecar.webp', altura: 560, alt: 'O botão verde “Começar o culto”' },
  durante: { ficheiro: 'durante.webp', altura: 720, alt: 'O momento de agora em grande e o botão verde “Passar ao seguinte”' },
  trocar: { ficheiro: 'trocar.webp', altura: 560, alt: 'A pergunta “Quem faltou?”, com o nome de quem está no culto' },
  enviar: { ficheiro: 'enviar.webp', altura: 440, alt: 'O botão “Enviar por WhatsApp”' },
} satisfies Record<string, Imagem>;

export const PASSOS_ENTRAR: Passo[] = [
  { texto: 'Usa o email em que recebeste o convite. Outro email não funciona.' },
  { texto: 'Vê se a palavra-passe tem as maiúsculas e minúsculas certas.' },
  { texto: 'Se não te lembras dela, toca em “Esqueci-me da palavra-passe” e escreve o teu email.' },
  { texto: 'Abre o email que vais receber e toca na ligação, para escolheres outra palavra-passe. Se não o vires, procura no lixo.' },
  { texto: 'Se entras mas diz que a conta não tem acesso, pede ao administrador da tua igreja que to dê.' },
];

export const TEMAS: Tema[] = [
  {
    slug: 'preencher', titulo: 'Preencher um culto', texto: 'Escolher os hinos e quem faz o quê',
    para: p => p.abrirEditar,
    passos: () => [
      { texto: 'No Início, toca em “Preencher o que falta”.', imagem: IMAGENS.inicio },
      { texto: 'Toca numa linha. As que têm fundo amarelo ainda não estão escolhidas.', imagem: IMAGENS.culto },
      { texto: 'Escreve o número do hino ou o nome da pessoa e toca no que aparecer.', imagem: IMAGENS.momento },
      { texto: 'Toca em “Guardar”. Para fazer logo a próxima, toca em “Guardar e ir para o que falta a seguir”.' },
    ],
    nota: 'Enganaste-te? Depois de guardar aparece “Desfazer” no fundo do ecrã, durante 10 segundos. Também podes voltar a abrir a linha e escolher outra vez.',
  },
  {
    slug: 'comecar', titulo: 'Começar o culto', texto: 'Para quem está no som, com a projeção',
    para: p => p.aoVivo,
    passos: () => [
      { texto: 'No Início, toca em “Começar o culto”.' },
      { texto: 'No computador, toca em “Abrir a projeção”, em cima. No telemóvel está em “Mais opções”.' },
      { texto: 'Quando o culto começar, toca no botão verde “Começar o culto”.', imagem: IMAGENS.comecar },
      { texto: 'No fim de cada momento, toca em “Passar ao seguinte”. A projeção muda sozinha.', imagem: IMAGENS.durante },
    ],
    nota: 'Tocaste cedo demais? Toca em “Enganei-me, voltar atrás” e fica como estava.',
  },
  {
    slug: 'trocar', titulo: 'Trocar uma pessoa que faltou', texto: 'Antes do culto ou já durante',
    para: p => p.aoVivo || p.abrirEditar,
    passos: p => p.aoVivo ? [
      { texto: 'No Início, toca em “Começar o culto”. Isto só abre o ecrã, ainda não começa nada.' },
      { texto: 'Toca em “Trocar pessoa” e depois no nome de quem faltou.', imagem: IMAGENS.trocar },
      { texto: 'Escolhe quem fica no lugar e toca em “Trocar”.' },
    ] : [
      { texto: 'No Início, toca em “Ver o culto todo” ou em “Ver o culto”.' },
      { texto: 'Toca na linha onde está a pessoa que faltou.', imagem: IMAGENS.culto },
      { texto: 'Toca no nome dela para a tirar e no nome de quem fica no lugar.' },
      { texto: 'Toca em “Guardar”.' },
    ],
    nota: 'A troca é só nesse culto. Os outros ficam como estavam.',
  },
  {
    slug: 'enviar', titulo: 'Enviar o programa', texto: 'Por WhatsApp ou em papel',
    para: () => true,
    passos: () => [
      { texto: 'No Início, toca em “Enviar o programa”.' },
      { texto: 'Toca em “Enviar por WhatsApp”. O WhatsApp abre com a mensagem já escrita.', imagem: IMAGENS.enviar },
      { texto: 'Escolhe a pessoa ou o grupo e envia. Nada é enviado sem tu tocares em enviar.' },
    ],
    nota: 'Para imprimir, toca em “Ver ou imprimir”.',
  },
  {
    slug: 'nao-consigo-entrar', titulo: 'Não consigo entrar', texto: 'Email, palavra-passe e convite',
    para: () => true,
    passos: () => PASSOS_ENTRAR,
  },
];
