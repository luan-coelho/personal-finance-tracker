import { CycleStampLegend } from '@/components/cycle/cycle-stamp'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Icon } from '@/components/ui/icon'
import { PageHeader } from '@/components/ui/page-header'

/** Textos próprios: resumem o método e o ensinamento da Igreja, sem copiar material da WOOMB. */

interface Reference {
  label: string
  summary: string
  href?: string
}

const churchReferences: Reference[] = [
  {
    label: 'Humanae Vitae, 10',
    summary:
      'A paternidade responsável se vive tanto na decisão generosa de acolher mais filhos quanto na decisão de, por motivos sérios, evitar um novo nascimento por um tempo.',
    href: 'https://www.vatican.va/content/paul-vi/pt/encyclicals/documents/hf_p-vi_enc_25071968_humanae-vitae.html',
  },
  {
    label: 'Humanae Vitae, 16',
    summary:
      'Havendo motivos sérios para espaçar os nascimentos, é lícito ao casal unir-se apenas nos períodos naturalmente inférteis.',
    href: 'https://www.vatican.va/content/paul-vi/pt/encyclicals/documents/hf_p-vi_enc_25071968_humanae-vitae.html',
  },
  {
    label: 'Catecismo, 2368 e 2370',
    summary:
      'Os esposos podem ter razões justas para espaçar os nascimentos, desde que não nasçam do egoísmo. A continência periódica e os métodos baseados na auto-observação respeitam o corpo dos esposos e favorecem a ternura entre eles.',
  },
  {
    label: 'Familiaris Consortio, 32 e 35',
    summary:
      'Há uma diferença profunda, antropológica e moral, entre a contracepção e o recurso aos ritmos do corpo. A Igreja pede que os métodos naturais sejam conhecidos e ensinados aos casais.',
    href: 'https://www.vatican.va/content/john-paul-ii/pt/apost_exhortations/documents/hf_jp-ii_exh_19811122_familiaris-consortio.html',
  },
  {
    label: 'Amoris Laetitia, 222',
    summary:
      'Os métodos baseados nos ritmos naturais de fertilidade devem ser promovidos, e a decisão sobre os filhos nasce do diálogo do casal, numa consciência bem formada e aberta à vida.',
    href: 'https://www.vatican.va/content/francesco/pt/apost_exhortations/documents/papa-francesco_esortazione-ap_20160319_amoris-laetitia.html',
  },
]

const rules = [
  {
    title: 'Regra 1: menstruação',
    text: 'Evitar relações nos dias de sangramento forte. O sangue pode esconder o muco.',
  },
  {
    title: 'Regra 2: dias de PBI',
    text: 'Nos dias em que o Padrão Básico de Infertilidade se mantém, a relação fica disponível em noites alternadas, depois de um dia inteiro de observação. O dia seguinte à relação não pode ser avaliado, porque o líquido seminal confunde a observação.',
  },
  {
    title: 'Regra 3: mudança no PBI',
    text: 'Em qualquer dia de mudança (sensação diferente, muco, manchas ou sangramento), evitar relações. Quando a mudança acaba, contar 3 dias de volta ao PBI: a relação volta a ficar disponível na noite do 4º dia.',
  },
  {
    title: 'Regra do Ápice',
    text: 'O Ápice é o último dia de sensação escorregadia, reconhecido só no dia seguinte. Evitar relações nos dias 1, 2 e 3 depois dele. A partir do início do 4º dia, a relação fica disponível a qualquer hora até a próxima menstruação.',
  },
]

const links = [
  { label: 'CENPLAFAM: o método no Brasil', href: 'https://www.cenplafam.com.br' },
  { label: 'WOOMB International', href: 'https://woombinternational.org' },
]

export default function CycleAboutPage() {
  return (
    <>
      <PageHeader title="Sobre o método" description="Método de Ovulação Billings e paternidade responsável" />

      <Card>
        <CardHeader>
          <CardTitle>Por que o app não prevê nada</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 text-sm text-pretty">
          <p className="m-0">
            Muitos apps calculam o &ldquo;período fértil&rdquo; e a ovulação pelo calendário, a partir da duração dos
            ciclos anteriores. Mas o corpo não funciona como calendário: uma noite mal dormida, estresse, doença,
            viagem, mudança na alimentação ou alteração hormonal mudam o ciclo, e a conta não sabe disso.
          </p>
          <p className="m-0">
            Método natural não é tabelinha. No Método de Ovulação Billings, cada dia é avaliado pelo sinal do próprio
            dia: a sensação na vulva e o que se vê. Por isso este app nunca mostra previsões, os dias futuros ficam em
            branco, e um dia sem anotação não é avaliado. Os fatores do dia ficam registrados para ajudar você e a
            instrutora a entender ciclos diferentes.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Como observar</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-pretty">
          <ul className="m-0 flex list-disc flex-col gap-2 pl-5">
            <li>Durante o dia, preste atenção à sensação na vulva: seca, não mais seca, molhada ou escorregadia.</li>
            <li>
              Repare no que vê, sem exames internos: nada, muco opaco e pegajoso, fios claros, ou muco como clara de ovo
              crua.
            </li>
            <li>À noite, anote a característica mais fértil do dia e descreva com suas palavras.</li>
            <li>Compare com o seu PBI: qualquer mudança conta como mudança, mesmo que pequena.</li>
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>As regras</CardTitle>
          <CardDescription>
            Três Regras dos Primeiros Dias e a Regra do Ápice, para quem deseja espaçar.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <dl className="m-0 flex flex-col gap-4 text-sm">
            {rules.map(rule => (
              <div key={rule.title} className="flex flex-col gap-1">
                <dt className="font-semibold">{rule.title}</dt>
                <dd className="text-muted-foreground m-0 text-pretty">{rule.text}</dd>
              </div>
            ))}
          </dl>
          <p className="text-muted-foreground m-0 mt-4 text-sm text-pretty">
            Para buscar a gravidez, os dias de sensação escorregadia e os dois dias seguintes ao Ápice são os de maior
            possibilidade de concepção.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Selos do gráfico</CardTitle>
        </CardHeader>
        <CardContent>
          <CycleStampLegend />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Icon name="church" size={18} />
            Paternidade responsável
          </CardTitle>
          <CardDescription>O que a Igreja ensina, em resumo. Vale ler os documentos completos.</CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="m-0 flex list-none flex-col gap-4 p-0 text-sm">
            {churchReferences.map(reference => (
              <li key={reference.label} className="flex flex-col gap-1">
                {reference.href ? (
                  <a
                    href={reference.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary-text inline-flex items-center gap-1 font-semibold underline-offset-2 hover:underline">
                    {reference.label}
                    <Icon name="external-link" size={12} />
                  </a>
                ) : (
                  <span className="font-semibold">{reference.label}</span>
                )}
                <span className="text-muted-foreground text-pretty">{reference.summary}</span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Aprenda com uma instrutora</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 text-sm">
          <p className="m-0 text-pretty">
            Este app só organiza as anotações do casal. Ele não substitui o acompanhamento de uma instrutora do Método
            de Ovulação Billings, que ajuda a reconhecer o PBI, o Ápice e as situações especiais (amamentação,
            pós-parto, pré-menopausa). O app não tem relação com a WOOMB nem com a CENPLAFAM.
          </p>
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {links.map(link => (
              <li key={link.href}>
                <a
                  href={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary-text inline-flex items-center gap-1 font-medium underline-offset-2 hover:underline">
                  {link.label}
                  <Icon name="external-link" size={12} />
                </a>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </>
  )
}
