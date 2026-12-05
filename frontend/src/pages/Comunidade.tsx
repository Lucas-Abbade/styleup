import { useNavigate } from 'react-router-dom'

import { IconArrowRight, IconShirt, IconSparkles, IconUsers } from '../components/Icons'

const INSPIRACOES_EDITORIAL = [
  {
    id: 'c1',
    autor: 'Curadoria StyleUp',
    estilo: 'Overshirt Oliva + Chino',
    ocasiao: 'Casual Urbano',
    imagem: '/images/estilos1.png',
    evento: 'casual',
  },
  {
    id: 'c2',
    autor: 'Editorial Outono',
    estilo: 'Camisa Veludo Oliva',
    ocasiao: 'Streetwear Editorial',
    imagem: '/images/estilos2.png',
    evento: 'casual',
  },
  {
    id: 'c3',
    autor: 'Curadoria Noite',
    estilo: 'Bomber Preta + Henley',
    ocasiao: 'Noite & Jantar',
    imagem: '/images/estilos3.png',
    evento: 'jantar',
  },
]

export default function Comunidade() {
  const navegar = useNavigate()

  return (
    <>
      <h1>Comunidade</h1>
      <p className="legenda">
        Compartilhe combinações reais do seu armário e descubra referências de estilo.
      </p>

      <section className="cartao" style={{ textAlign: 'center', padding: '24px 18px' }}>
        <div
          style={{
            width: 48,
            height: 48,
            borderRadius: '50%',
            background: 'var(--accent-olive-soft)',
            color: 'var(--accent-olive)',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: 10,
          }}
        >
          <IconUsers size={24} />
        </div>
        <span className="badge-taupe" style={{ marginBottom: 10 }}>
          EM BREVE
        </span>
        <h2 style={{ marginTop: 6, marginBottom: 6 }}>
          O feed social da comunidade está chegando
        </h2>
        <p className="legenda" style={{ marginBottom: 18 }}>
          Em breve você poderá publicar seus looks favoritos, salvar referências de outros
          usuários e votar nas combinações da semana.
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <button
            type="button"
            className="primario"
            onClick={() => navegar('/gerador')}
          >
            <IconSparkles size={18} />
            <span>Montar um look no Gerador</span>
          </button>
          <button
            type="button"
            className="secundario"
            onClick={() => navegar('/guarda-roupa')}
          >
            <IconShirt size={18} />
            <span>Ver Meu Guarda-Roupa</span>
          </button>
        </div>
      </section>

      <div className="section-header" style={{ marginTop: 20 }}>
        <h2>Destaques da Curadoria</h2>
      </div>

      <div className="grade">
        {INSPIRACOES_EDITORIAL.map((item) => (
          <article key={item.id} className="peca-card">
            <div className="peca-photo-stage" style={{ aspectRatio: '0.82' }}>
              <img
                src={item.imagem}
                alt={item.estilo}
                style={{ objectPosition: 'center 20%' }}
              />
              <button
                type="button"
                className="btn-dots"
                aria-label={`Testar estilo ${item.estilo} no gerador`}
                onClick={() => navegar(`/gerador?evento=${item.evento}`)}
              >
                <IconArrowRight size={15} />
              </button>
            </div>
            <div className="peca-info">
              <strong>{item.estilo}</strong>
              <div className="peca-cor-linha">{item.ocasiao}</div>
              <div className="peca-codigo">{item.autor}</div>
            </div>
          </article>
        ))}
      </div>
    </>
  )
}
