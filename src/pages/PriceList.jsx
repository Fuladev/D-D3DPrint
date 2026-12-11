import { useState } from 'react'
import { Empty, Field, NumberInput, ProductThumb } from '../components/ui.jsx'
import { money } from '../lib/format.js'
import { useStore } from '../store.jsx'

export default function PriceList({ goTo }) {
  const { products, priceList, setPriceList } = useStore()
  const [query, setQuery] = useState('')
  const [busy, setBusy] = useState(null)
  const byId = Object.fromEntries(products.map((p) => [p.id, p]))
  const items = priceList.items.filter((i) => byId[i.productId])
  const inList = new Set(items.map((i) => i.productId))
  const set = (patch) => setPriceList({ ...priceList, ...patch })
  const setItems = (next) => set({ items: next })
  const setItem = (idx, patch) => setItems(items.map((i, n) => (n === idx ? { ...i, ...patch } : i)))

  const toggle = (p) =>
    inList.has(p.id) ? setItems(items.filter((i) => i.productId !== p.id)) : setItems([...items, { productId: p.id, name: '', price: null }])
  const move = (idx, delta) => {
    const next = [...items]
    const [it] = next.splice(idx, 1)
    next.splice(idx + delta, 0, it)
    setItems(next)
  }

  const rows = items.map((i) => ({
    name: i.name?.trim() || byId[i.productId].name,
    price: i.price ?? byId[i.productId].price,
  }))
  const phones = priceList.phones.split(/[,;\n]+/).map((p) => p.trim()).filter(Boolean)

  const exportPdf = async (share) => {
    setBusy(share ? 'share' : 'pdf')
    try {
      const { exportPriceList } = await import('../lib/priceListPdf.js')
      await exportPriceList({ title: priceList.title, note: priceList.note, phones, rows }, { share })
    } catch (err) {
      console.error(err)
      alert(`No se pudo generar el PDF: ${err.message || err}`)
    } finally {
      setBusy(null)
    }
  }

  const q = query.trim().toLowerCase()
  const catalog = products.filter((p) => p.name.toLowerCase().includes(q)).sort((a, b) => a.name.localeCompare(b.name))
  const canShare = typeof navigator !== 'undefined' && !!navigator.canShare

  if (!products.length) {
    return (
      <div className="page">
        <h1>Lista de precios</h1>
        <Empty icon="🏷️" title="Aún no tienes productos">
          <p>Crea productos para poder armar tu lista de precios.</p>
          <button className="btn btn-primary" onClick={() => goTo('productos')}>Ir a productos</button>
        </Empty>
      </div>
    )
  }

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Lista de precios</h1>
          <p className="muted">Elige los productos que quieres mostrar y descarga la lista en PDF. Se guarda en la nube.</p>
        </div>
        <div className="actions-row">
          {canShare && (
            <button className="btn btn-whatsapp" disabled={!items.length || !!busy} onClick={() => exportPdf(true)}>
              {busy === 'share' ? 'Generando…' : '📲 Compartir'}
            </button>
          )}
          <button className="btn btn-primary" disabled={!items.length || !!busy} onClick={() => exportPdf(false)}>
            {busy === 'pdf' ? 'Generando…' : '📄 Descargar PDF'}
          </button>
        </div>
      </div>

      <div className="order-columns">
        <section className="card">
          <h3>Agregar productos</h3>
          <input className="search" placeholder="🔎 Buscar…" value={query} onChange={(e) => setQuery(e.target.value)} />
          <div className="picker">
            {catalog.map((p) => (
              <button type="button" key={p.id} className={`pick ${inList.has(p.id) ? 'pick-active' : ''}`} onClick={() => toggle(p)}>
                <ProductThumb product={p} size={44} />
                <span className="pick-name">{p.name}</span>
                <span className="pick-meta">{money(p.price)}</span>
                {inList.has(p.id) && <span className="pick-qty">✓</span>}
              </button>
            ))}
          </div>
          <p className="muted small">Toca un producto para agregarlo o quitarlo de la lista.</p>
        </section>

        <section className="card">
          <div className="list-head">
            <h3>En la lista ({items.length})</h3>
            {items.length > 0 && (
              <button className="btn btn-ghost small danger" onClick={() => confirm('¿Quitar todos los productos de la lista?') && setItems([])}>
                Vaciar
              </button>
            )}
          </div>
          {items.length === 0 ? (
            <p className="muted">Todavía no has agregado productos.</p>
          ) : (
            <div className="items">
              {items.map((i, idx) => {
                const p = byId[i.productId]
                const custom = i.price != null && Number(i.price) !== Number(p.price)
                return (
                  <div key={i.productId} className="item-row price-row">
                    <div className="reorder">
                      <button type="button" disabled={idx === 0} onClick={() => move(idx, -1)} aria-label="Subir">▲</button>
                      <button type="button" disabled={idx === items.length - 1} onClick={() => move(idx, 1)} aria-label="Bajar">▼</button>
                    </div>
                    <ProductThumb product={p} size={36} />
                    <div className="item-info">
                      <input
                        value={i.name || ''}
                        placeholder={p.name}
                        onChange={(e) => setItem(idx, { name: e.target.value })}
                        aria-label="Nombre en la lista"
                      />
                      {custom && (
                        <span className="muted small">
                          Precio del producto: {money(p.price)} ·{' '}
                          <button type="button" className="link" onClick={() => setItem(idx, { price: null })}>usar ese</button>
                        </span>
                      )}
                    </div>
                    <span className="item-price">
                      <NumberInput
                        value={i.price ?? p.price}
                        min="0"
                        onChange={(v) => setItem(idx, { price: v === '' ? null : v })}
                        aria-label="Precio en la lista"
                      />
                    </span>
                    <button type="button" className="icon-btn" onClick={() => setItems(items.filter((_, n) => n !== idx))} aria-label="Quitar">✕</button>
                  </div>
                )
              })}
            </div>
          )}
          <p className="muted small">El nombre y el precio se pueden cambiar solo para la lista; si los dejas igual, se usan los del producto.</p>
        </section>
      </div>

      <section className="card">
        <h2>Datos del PDF</h2>
        <div className="form-grid">
          <Field label="Título">
            <input value={priceList.title} onChange={(e) => set({ title: e.target.value })} />
          </Field>
          <Field label="Teléfonos de WhatsApp" hint="Sepáralos con comas.">
            <input value={priceList.phones} onChange={(e) => set({ phones: e.target.value })} />
          </Field>
          <div className="span-2">
            <Field label="Nota debajo de la tabla" hint="Déjala vacía para no mostrarla.">
              <input value={priceList.note} onChange={(e) => set({ note: e.target.value })} />
            </Field>
          </div>
        </div>
      </section>
    </div>
  )
}
