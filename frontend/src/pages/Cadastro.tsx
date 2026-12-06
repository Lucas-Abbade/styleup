import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { IconCamera, IconChevronLeft } from '../components/Icons'
import { api, type Analise, type CategoriaTaxonomia, type Papel } from '../lib/api'
import { CORES_SUGERIDAS, descreverHex, hexPorTexto } from '../lib/cor'
import { enviarFoto } from '../lib/supabase'

const GRUPOS_PAPEL: Array<{ chave: Papel; rotulo: string }> = [
  { chave: 'superior', rotulo: 'Peça superior' },
  { chave: 'inferior', rotulo: 'Peça inferior' },
  { chave: 'calcado', rotulo: 'Calçado' },
  { chave: 'sobreposicao', rotulo: 'Terceira peça' },
  { chave: 'acessorio', rotulo: 'Acessório' },
]

/**
 * Funcionalidades 6.2.1 e 6.2.2: foto → análise → confirmação → registro.
 *
 * A tela de confirmação não é burocracia. O modelo é zero-shot e erra; deixar o
 * usuário corrigir em dois toques custa menos que um catálogo cheio de peça
 * errada, e é o que a operação 6.2.2.1 descreve.
 */
export default function Cadastro({ usuarioId }: { usuarioId: string }) {
  const navegar = useNavigate()
  const entradaArquivo = useRef<HTMLInputElement>(null)

  const [arquivo, setArquivo] = useState<File | null>(null)
  const [previa, setPrevia] = useState<string | null>(null)
  const [analise, setAnalise] = useState<Analise | null>(null)
  const [textoCor, setTextoCor] = useState('')
  const [usarRecorte, setUsarRecorte] = useState(true)
  const [catalogo, setCatalogo] = useState<CategoriaTaxonomia[]>([])
  const [estado, setEstado] = useState<'ocioso' | 'analisando' | 'salvando'>('ocioso')
  const [erro, setErro] = useState<string | null>(null)
  const [duracao, setDuracao] = useState<number | null>(null)

  useEffect(() => {
    api
      .taxonomia()
      .then(setCatalogo)
      .catch(() => setCatalogo([]))
  }, [])

  useEffect(() => {
    if (!arquivo) return
    const url = URL.createObjectURL(arquivo)
    setPrevia(url)
    return () => URL.revokeObjectURL(url)
  }, [arquivo])

  async function selecionar(evento: React.ChangeEvent<HTMLInputElement>) {
    const escolhido = evento.target.files?.[0]
    if (!escolhido) return
    setArquivo(escolhido)
    setAnalise(null)
    setTextoCor('')
    setErro(null)
    setEstado('analisando')

    const inicio = performance.now()
    try {
      const resultado = await api.analisarFoto(escolhido)
      setAnalise(resultado)
      setTextoCor(resultado.cor_nome)
      setUsarRecorte(Boolean(resultado.imagem_recortada))
      setDuracao(Math.round(performance.now() - inicio))
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Falha ao analisar a foto.')
      const padrao = catalogo[0]
      if (padrao) {
        const cor = descreverHex('#262626')
        setAnalise({
          categoria: padrao.chave,
          rotulo: padrao.rotulo,
          papel: padrao.papel,
          formalidade: padrao.formalidade,
          temp_min: padrao.temp_min,
          temp_max: padrao.temp_max,
          resiste_chuva: padrao.resiste_chuva,
          atributos: { manga: 'curta', estampa: 'lisa' },
          ...cor,
          confianca: {},
          imagem_recortada: null,
        })
        setTextoCor(cor.cor_nome)
        setUsarRecorte(false)
      }
    } finally {
      setEstado('ocioso')
    }
  }

  async function confirmar() {
    if (!analise || !arquivo) return
    setEstado('salvando')
    setErro(null)
    try {
      const { imagem_recortada: recorteDataUrl, ...dadosPeca } = analise
      let caminho: string
      if (recorteDataUrl && usarRecorte) {
        const blob = await fetch(recorteDataUrl).then((r) => r.blob())
        const arquivoRecorte = new File([blob], 'recorte.webp', {
          type: blob.type || 'image/webp',
        })
        caminho = await enviarFoto(arquivoRecorte, usuarioId, '-recorte')
      } else {
        caminho = await enviarFoto(arquivo, usuarioId)
      }
      await api.registrarPeca({ ...dadosPeca, imagem_path: caminho })
      navegar('/guarda-roupa')
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Falha ao registrar a peça.')
      setEstado('ocioso')
    }
  }

  function alterarCategoria(chave: string) {
    const cat = catalogo.find((c) => c.chave === chave)
    if (!cat || !analise) return
    // trocar a categoria arrasta papel, formalidade e faixa térmica junto:
    // são propriedades da categoria, não escolhas independentes do usuário
    setAnalise({
      ...analise,
      categoria: cat.chave,
      rotulo: cat.rotulo,
      papel: cat.papel,
      formalidade: cat.formalidade,
      temp_min: cat.temp_min,
      temp_max: cat.temp_max,
      resiste_chuva: cat.resiste_chuva,
    })
  }

  function alterarCor(novoHex: string) {
    if (!analise) return
    const cor = descreverHex(novoHex)
    setAnalise({ ...analise, ...cor })
    setTextoCor(cor.cor_nome)
  }

  function alterarCorPorTexto(valor: string) {
    setTextoCor(valor)
    if (!analise) return
    const hex = hexPorTexto(valor)
    if (hex) {
      setAnalise({ ...analise, ...descreverHex(hex) })
    }
  }

  return (
    <>
      <header className="top-nav-header">
        <button
          type="button"
          className="btn-icon-ghost"
          onClick={() => navegar(-1)}
          aria-label="Voltar"
        >
          <IconChevronLeft size={20} />
        </button>
        <h1>Cadastrar peça</h1>
        <div style={{ width: 40 }} aria-hidden="true" />
      </header>

      <p className="legenda">
        Fotografe a peça sobre um fundo liso, ocupando a maior parte do quadro.
      </p>

      <input
        ref={entradaArquivo}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={selecionar}
        hidden
      />

      <div className="upload-zone">
        {previa ? (
          <img
            src={analise?.imagem_recortada && usarRecorte ? analise.imagem_recortada : previa}
            alt="Prévia da peça fotografada"
            style={{
              width: '100%',
              maxHeight: 280,
              objectFit: 'contain',
              borderRadius: 12,
              background: 'var(--bg-photo)',
              padding: analise?.imagem_recortada && usarRecorte ? 12 : 0,
            }}
          />
        ) : (
          <div className="upload-zone-icon">
            <IconCamera size={24} />
          </div>
        )}

        <span style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
          {arquivo ? arquivo.name : 'Tire uma foto ou selecione da galeria'}
        </span>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
          <button
            type="button"
            className={arquivo ? 'secundario' : 'primario'}
            onClick={() => entradaArquivo.current?.click()}
            style={{ width: 'auto', padding: '10px 18px' }}
          >
            {arquivo ? 'Trocar foto' : 'Tirar ou escolher foto'}
          </button>

          {analise?.imagem_recortada && (
            <button
              type="button"
              className="secundario"
              onClick={() => setUsarRecorte((v) => !v)}
              style={{ width: 'auto', padding: '10px 16px' }}
            >
              {usarRecorte ? 'Usar foto original' : 'Usar sem fundo'}
            </button>
          )}
        </div>
      </div>

      {estado === 'analisando' && (
        <div className="cartao" style={{ textAlign: 'center', padding: 20 }}>
          <p className="aviso" style={{ margin: 0, fontWeight: 600 }}>
            Analisando a foto… identificando categoria, cor e atributos.
          </p>
        </div>
      )}

      {erro && <div className="erro">{erro}</div>}

      {analise && (
        <section className="cartao">
          <h2>Confirme os dados</h2>

          <label htmlFor="categoria">Categoria</label>
          <select
            id="categoria"
            value={analise.categoria}
            onChange={(e) => alterarCategoria(e.target.value)}
          >
            {GRUPOS_PAPEL.map((grupo) => {
              const itens = catalogo.filter((c) => c.papel === grupo.chave)
              if (itens.length === 0) return null
              return (
                <optgroup key={grupo.chave} label={grupo.rotulo}>
                  {itens.map((c) => (
                    <option key={c.chave} value={c.chave}>
                      {c.rotulo}
                    </option>
                  ))}
                </optgroup>
              )
            })}
          </select>
          {analise.confianca_baixa && (
            <p className="aviso">
              {Object.keys(analise.confianca).length === 0
                ? 'Classificação automática indisponível — selecione a categoria manualmente.'
                : 'Baixa confiança na sugestão — confira se a categoria está certa.'}
            </p>
          )}

          <label htmlFor="cor">Cor identificada</label>
          <div className="cor-campo-linha">
            <input
              id="cor"
              type="text"
              list="cores-sugeridas"
              placeholder="Ex.: azul, preto, vinho ou #1e5ac8"
              value={textoCor}
              onChange={(e) => alterarCorPorTexto(e.target.value)}
              onBlur={() => setTextoCor(analise.cor_nome)}
            />
            <datalist id="cores-sugeridas">
              {CORES_SUGERIDAS.map((cor) => (
                <option key={cor} value={cor} />
              ))}
            </datalist>
            <label className="cor-picker-btn">
              <span
                className="cor-picker-amostra"
                style={{ background: analise.cor_hex }}
                aria-hidden="true"
              />
              <span aria-hidden="true">Alterar cor</span>
              <input
                type="color"
                className="cor-picker-input"
                value={analise.cor_hex}
                onChange={(e) => alterarCor(e.target.value)}
                aria-label="Escolher cor da peça"
              />
            </label>
          </div>
          <p className="aviso">
            <span className="amostra" style={{ background: analise.cor_hex }} />
            {analise.cor_nome} ({analise.cor_hex})
            {textoCor.trim() !== '' && hexPorTexto(textoCor) === null && (
              <> — cor não reconhecida; digite um nome comum ou use o seletor</>
            )}
          </p>

          <label htmlFor="formalidade">Formalidade (1 esportiva … 5 social)</label>
          <input
            id="formalidade"
            type="number"
            min={1}
            max={5}
            value={analise.formalidade}
            onChange={(e) =>
              setAnalise({ ...analise, formalidade: Number(e.target.value) })
            }
          />

          {duracao !== null && (
            <p className="aviso" style={{ marginTop: 12 }}>
              Análise concluída em {(duracao / 1000).toFixed(1)} s
              {duracao > 5000 && ' — acima da meta de 5 s do RNF01'}
            </p>
          )}

          <button
            type="button"
            className="primario"
            onClick={confirmar}
            disabled={estado === 'salvando'}
            style={{ marginTop: 14 }}
          >
            {estado === 'salvando' ? 'Salvando…' : 'Adicionar ao guarda-roupa'}
          </button>
        </section>
      )}
    </>
  )
}
