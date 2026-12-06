import type { Papel, PecaDoLook } from '../lib/api'
import { eFotoRecortada } from '../lib/supabase'
import { IconShirt } from './Icons'

export const ROTULO_PAPEL: Record<Papel, string> = {
  superior: 'Superior',
  sobreposicao: 'Terceira peça',
  inferior: 'Inferior',
  calcado: 'Calçado',
  acessorio: 'Acessório',
}

export interface LookPorCorpo {
  superior: PecaDoLook | null
  inferior: PecaDoLook | null
  calcado: PecaDoLook | null
  outros: PecaDoLook[]
}

export function organizarPecasPorCorpo(pecas: PecaDoLook[]): LookPorCorpo {
  let superior: PecaDoLook | null = null
  let inferior: PecaDoLook | null = null
  let calcado: PecaDoLook | null = null
  const outros: PecaDoLook[] = []

  for (const peca of pecas) {
    if (peca.papel === 'superior' && !superior) {
      superior = peca
    } else if (peca.papel === 'inferior' && !inferior) {
      inferior = peca
    } else if (peca.papel === 'calcado' && !calcado) {
      calcado = peca
    } else {
      outros.push(peca)
    }
  }

  outros.sort((a, b) => (a.papel === 'sobreposicao' ? 0 : 1) - (b.papel === 'sobreposicao' ? 0 : 1))
  return { superior, inferior, calcado, outros }
}

interface LookStageProps {
  pecas: PecaDoLook[]
  urls: Record<string, string>
  ariaLabel: string
  lazy?: boolean
  className?: string
}

function PecaNoPalco({
  peca,
  url,
  camadaClasse,
  lazy,
  mostrarTagSempre = false,
}: {
  peca: PecaDoLook
  url?: string
  camadaClasse: string
  lazy?: boolean
  mostrarTagSempre?: boolean
}) {
  const recortada = Boolean(url && eFotoRecortada(peca.imagem_path))

  return (
    <div
      className={`look-layer ${camadaClasse} ${
        recortada ? 'look-item--recorte' : 'look-item--moldura'
      }`}
    >
      {url ? (
        <img
          src={url}
          alt={`${peca.rotulo} ${peca.cor_nome}`}
          loading={lazy ? 'lazy' : undefined}
        />
      ) : (
        <div className="sem-foto-stage">
          <IconShirt size={22} />
          <span>{peca.rotulo}</span>
        </div>
      )}

      {(!recortada || mostrarTagSempre) && (
        <span className="flatlay-role-tag">
          {ROTULO_PAPEL[peca.papel] ?? peca.papel}
        </span>
      )}
    </div>
  )
}

export default function LookStage({
  pecas,
  urls,
  ariaLabel,
  lazy = false,
  className = '',
}: LookStageProps) {
  const { superior, inferior, calcado, outros } = organizarPecasPorCorpo(pecas)
  const sobreporInferior = Boolean(
    superior &&
      inferior &&
      urls[superior.id] &&
      urls[inferior.id] &&
      eFotoRecortada(superior.imagem_path) &&
      eFotoRecortada(inferior.imagem_path),
  )

  return (
    <section
      className={`look-stage ${outros.length > 0 ? 'com-extras' : ''} ${className}`.trim()}
      aria-label={ariaLabel}
    >
      <div className="look-body-column">
        {superior && (
          <PecaNoPalco
            peca={superior}
            url={urls[superior.id]}
            camadaClasse="look-layer--superior"
            lazy={lazy}
          />
        )}

        {inferior && (
          <PecaNoPalco
            peca={inferior}
            url={urls[inferior.id]}
            camadaClasse={`look-layer--inferior${
              inferior.categoria === 'bermuda' ? ' look-layer--bermuda' : ''
            }${sobreporInferior ? ' look-layer--aproximada' : ''}`}
            lazy={lazy}
          />
        )}

        {calcado && (
          <PecaNoPalco
            peca={calcado}
            url={urls[calcado.id]}
            camadaClasse="look-layer--calcado"
            lazy={lazy}
          />
        )}
      </div>

      {outros.length > 0 && (
        <aside className="look-extras-corner" aria-label="Peças complementares">
          {outros.map((peca) => (
            <PecaNoPalco
              key={peca.id}
              peca={peca}
              url={urls[peca.id]}
              camadaClasse="look-layer--extra"
              lazy={lazy}
              mostrarTagSempre
            />
          ))}
        </aside>
      )}
    </section>
  )
}
