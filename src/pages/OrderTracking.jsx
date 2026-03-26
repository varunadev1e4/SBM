import { useState, useEffect } from 'react'
import {
  Plus, Pencil, Trash2, ChevronDown, Package,
  Download, Search, Clock, CheckCircle, XCircle, Truck
} from 'lucide-react'
import { getOrders, addOrder, updateOrder, deleteOrder } from '../lib/db'
import { formatCurrency, formatDate, todayStr } from '../lib/utils'
import { toast } from '../components/Toast'
import Modal from '../components/Modal'
import { isConfigured } from '../lib/supabase'
import ConfigBanner from '../components/ConfigBanner'

const STATUSES = [
  { key: 'pending',    label: 'Pending',    icon: Clock,        color: '#f59e0b', bg: 'rgba(245,158,11,0.1)'  },
  { key: 'processing', label: 'Processing', icon: Package,      color: '#38bdf8', bg: 'rgba(56,189,248,0.1)'  },
  { key: 'in_transit', label: 'In Transit', icon: Truck,        color: '#a78bfa', bg: 'rgba(167,139,250,0.1)' },
  { key: 'delivered',  label: 'Delivered',  icon: CheckCircle,  color: '#10b981', bg: 'rgba(16,185,129,0.1)'  },
  { key: 'cancelled',  label: 'Cancelled',  icon: XCircle,      color: '#f87171', bg: 'rgba(239,68,68,0.1)'   },
]

function statusMeta(key) { return STATUSES.find(s => s.key === key) || STATUSES[0] }

function LF({ label, children }) {
  return (
    <div>
      <label className="block text-xs font-semibold uppercase tracking-widest mb-1.5"
        style={{ color:'var(--text-muted)' }}>{label}</label>
      {children}
    </div>
  )
}

function OrderCard({ order, onUpdated, onDeleted }) {
  const [expanded, setExpanded] = useState(false)
  const [editing,  setEditing]  = useState(false)
  const meta = statusMeta(order.status)
  const StatusIcon = meta.icon

  async function handleStatusChange(newStatus) {
    try {
      const updated = await updateOrder(order.id, { status: newStatus })
      onUpdated(updated)
      toast(`Status → ${statusMeta(newStatus).label}`)
    } catch (e) { toast(e.message, 'error') }
  }

  async function handleDelete() {
    if (!confirm('Delete this order?')) return
    try { await deleteOrder(order.id); onDeleted(order.id); toast('Deleted') }
    catch (e) { toast(e.message, 'error') }
  }

  return (
    <div className="rounded-xl overflow-hidden"
      style={{ background:'var(--surface)', border:`1px solid ${order.status === 'delivered' ? 'rgba(16,185,129,0.2)' : 'var(--border)'}` }}>
      <button className="w-full flex items-center gap-3 px-4 py-3 text-left" onClick={() => setExpanded(e=>!e)}>
        <div className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
          style={{ background: meta.bg }}>
          <StatusIcon size={15} style={{ color: meta.color }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold truncate" style={{ color:'var(--text)' }}>
            {order.customer_name}
          </p>
          <p className="text-xs" style={{ color:'var(--text-muted)' }}>
            {order.description || 'No description'} · {formatDate(order.order_date)}
          </p>
        </div>
        <div className="text-right shrink-0">
          {order.amount > 0 && (
            <p className="mono font-bold text-sm" style={{ color: meta.color }}>
              {formatCurrency(order.amount)}
            </p>
          )}
          <span className="text-xs px-2 py-0.5 rounded-full font-medium"
            style={{ background: meta.bg, color: meta.color }}>
            {meta.label}
          </span>
        </div>
        <ChevronDown size={14} className={`shrink-0 transition-transform ml-1 ${expanded ? 'rotate-180' : ''}`}
          style={{ color:'var(--text-faint)' }} />
      </button>

      {expanded && (
        <div className="px-4 pb-4 pt-3 space-y-3 animate-fade-in"
          style={{ borderTop:'1px solid var(--border)' }}>
          {/* Details */}
          <div className="grid grid-cols-2 gap-2 text-xs">
            {order.phone && (
              <div style={{ color:'var(--text-muted)' }}>📞 {order.phone}</div>
            )}
            {order.delivery_date && (
              <div style={{ color:'var(--text-muted)' }}>
                🚚 Due: {formatDate(order.delivery_date)}
              </div>
            )}
            {order.city && <div style={{ color:'var(--text-muted)' }}>📍 {order.city}</div>}
          </div>
          {order.notes && (
            <p className="text-xs" style={{ color:'var(--text-muted)' }}>📝 {order.notes}</p>
          )}

          {/* Status pipeline */}
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest mb-2"
              style={{ color:'var(--text-faint)' }}>Change Status</p>
            <div className="flex flex-wrap gap-1.5">
              {STATUSES.map(s => (
                <button key={s.key}
                  onClick={() => handleStatusChange(s.key)}
                  className="px-2.5 py-1 rounded-lg text-xs font-semibold transition-all"
                  style={{
                    background: order.status === s.key ? s.bg : 'var(--surface2)',
                    color:      order.status === s.key ? s.color : 'var(--text-muted)',
                    border:     `1px solid ${order.status === s.key ? s.color + '50' : 'transparent'}`,
                  }}>
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex gap-2">
            <button className="btn-secondary flex-1 text-xs py-2" onClick={() => setEditing(true)}>
              <Pencil size={13} /> Edit
            </button>
            <button className="btn-danger text-xs py-2 px-3" onClick={handleDelete}>
              <Trash2 size={13} />
            </button>
          </div>
        </div>
      )}

      {/* Edit is handled via parent modal */}
      {editing && (
        <EditOrderModal order={order}
          onSaved={updated => { onUpdated(updated); setEditing(false) }}
          onCancel={() => setEditing(false)} />
      )}
    </div>
  )
}

function EditOrderModal({ order, onSaved, onCancel }) {
  const [cust,  setCust]  = useState(order.customer_name || '')
  const [desc,  setDesc]  = useState(order.description || '')
  const [phone, setPhone] = useState(order.phone || '')
  const [city,  setCity]  = useState(order.city || '')
  const [amt,   setAmt]   = useState(order.amount || '')
  const [oDate, setODate] = useState(order.order_date || todayStr())
  const [dDate, setDDate] = useState(order.delivery_date || '')
  const [notes, setNotes] = useState(order.notes || '')
  const [saving, setSaving] = useState(false)

  async function handleSave(e) {
    e.preventDefault()
    if (!cust.trim()) { toast('Customer name required', 'error'); return }
    setSaving(true)
    try {
      const updated = await updateOrder(order.id, {
        customer_name: cust.trim(), description: desc || null,
        phone: phone || null, city: city || null,
        amount: amt ? Number(amt) : null,
        order_date: oDate, delivery_date: dDate || null,
        notes: notes || null,
      })
      onSaved(updated)
      toast('Order updated')
    } catch (e) { toast(e.message, 'error') }
    finally { setSaving(false) }
  }

  return (
    <Modal open onClose={onCancel} title="Edit Order">
      <form onSubmit={handleSave} className="p-5 space-y-4">
        <LF label="Customer Name *">
          <input className="input" value={cust} onChange={e => setCust(e.target.value)} autoFocus required />
        </LF>
        <div className="grid grid-cols-2 gap-3">
          <LF label="Phone">
            <input className="input mono" type="tel" value={phone} onChange={e => setPhone(e.target.value)} />
          </LF>
          <LF label="City">
            <input className="input" value={city} onChange={e => setCity(e.target.value)} />
          </LF>
        </div>
        <LF label="Description">
          <input className="input" value={desc} onChange={e => setDesc(e.target.value)} />
        </LF>
        <div className="grid grid-cols-2 gap-3">
          <LF label="Amount (₹)">
            <input className="input mono" type="number" value={amt} onChange={e => setAmt(e.target.value)} />
          </LF>
          <LF label="Order Date">
            <input className="input" type="date" value={oDate} onChange={e => setODate(e.target.value)} />
          </LF>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <LF label="Delivery Date">
            <input className="input" type="date" value={dDate} onChange={e => setDDate(e.target.value)} />
          </LF>
          <LF label="Notes">
            <input className="input" value={notes} onChange={e => setNotes(e.target.value)} />
          </LF>
        </div>
        <div className="flex gap-2 pt-1">
          <button type="submit" className="btn-primary flex-1" disabled={saving}>
            {saving ? 'Saving…' : 'Save'}
          </button>
          <button type="button" className="btn-secondary" onClick={onCancel}>Cancel</button>
        </div>
      </form>
    </Modal>
  )
}

export default function OrderTracking() {
  const [orders,  setOrders]  = useState([])
  const [loading, setLoading] = useState(true)
  const [filter,  setFilter]  = useState('all')
  const [search,  setSearch]  = useState('')
  const [modal,   setModal]   = useState(false)

  // Add form state
  const [fCust,  setFCust]  = useState('')
  const [fDesc,  setFDesc]  = useState('')
  const [fPhone, setFPhone] = useState('')
  const [fCity,  setFCity]  = useState('')
  const [fAmt,   setFAmt]   = useState('')
  const [fODate, setFODate] = useState(todayStr())
  const [fDDate, setFDDate] = useState('')
  const [fNotes, setFNotes] = useState('')
  const [saving, setSaving] = useState(false)

  async function load() {
    setLoading(true)
    try { setOrders(await getOrders()) }
    catch (e) { toast(e.message, 'error') }
    finally { setLoading(false) }
  }

  useEffect(() => { load() }, [])

  async function handleAdd(e) {
    e.preventDefault()
    if (!fCust.trim()) { toast('Customer name required', 'error'); return }
    setSaving(true)
    try {
      const o = await addOrder({
        customer_name: fCust.trim(), description: fDesc || null,
        phone: fPhone || null, city: fCity || null,
        amount: fAmt ? Number(fAmt) : null,
        order_date: fODate, delivery_date: fDDate || null,
        notes: fNotes || null, status: 'pending',
      })
      setOrders(prev => [o, ...prev])
      toast('Order added')
      setModal(false)
      setFCust(''); setFDesc(''); setFPhone(''); setFCity('')
      setFAmt(''); setFODate(todayStr()); setFDDate(''); setFNotes('')
    } catch (e) { toast(e.message, 'error') }
    finally { setSaving(false) }
  }

  function exportCSV() {
    const rows = [['Customer','Description','Phone','City','Amount','Status','Order Date','Delivery Date','Notes'],
      ...orders.map(o => [o.customer_name, o.description||'', o.phone||'', o.city||'', o.amount||'', o.status, o.order_date, o.delivery_date||'', o.notes||''])
    ]
    const csv = rows.map(r => r.join(',')).join('\n')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([csv], { type:'text/csv' }))
    a.download = 'orders.csv'; a.click(); toast('Exported')
  }

  const filtered = orders.filter(o => {
    const matchStatus = filter === 'all' || o.status === filter
    const matchSearch = !search ||
      o.customer_name.toLowerCase().includes(search.toLowerCase()) ||
      (o.description||'').toLowerCase().includes(search.toLowerCase())
    return matchStatus && matchSearch
  })

  const countsByStatus = {}
  orders.forEach(o => { countsByStatus[o.status] = (countsByStatus[o.status]||0)+1 })
  const pending = countsByStatus['pending'] || 0
  const transit = countsByStatus['in_transit'] || 0

  return (
    <div className="max-w-2xl mx-auto">
      {!isConfigured && <ConfigBanner />}

      <div className="page-header flex items-start justify-between gap-3">
        <div>
          <h1 className="page-title">Order Tracking</h1>
          <p className="page-sub">{pending} pending · {transit} in transit</p>
        </div>
        <div className="flex gap-2 shrink-0">
          <button className="btn-secondary text-xs px-3 py-2" onClick={exportCSV}>
            <Download size={13} /> CSV
          </button>
          <button className="btn-primary text-xs px-3 py-2" onClick={() => setModal(true)}>
            <Plus size={14} /> Add
          </button>
        </div>
      </div>

      {/* Status tabs */}
      <div className="flex gap-1 p-1 rounded-xl mb-4 overflow-x-auto"
        style={{ background:'var(--surface)', border:'1px solid var(--border)' }}>
        <button onClick={() => setFilter('all')}
          className="px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all flex-shrink-0"
          style={{ background: filter === 'all' ? '#f59e0b' : 'transparent', color: filter === 'all' ? '#000' : 'var(--text-muted)' }}>
          All ({orders.length})
        </button>
        {STATUSES.map(s => (
          <button key={s.key} onClick={() => setFilter(s.key)}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all flex-shrink-0"
            style={{
              background: filter === s.key ? s.bg : 'transparent',
              color:      filter === s.key ? s.color : 'var(--text-muted)',
            }}>
            {s.label} {countsByStatus[s.key] ? `(${countsByStatus[s.key]})` : ''}
          </button>
        ))}
      </div>

      <div className="relative mb-4">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2"
          style={{ color:'var(--text-faint)' }} />
        <input className="input pl-8" placeholder="Search by customer or description…"
          value={search} onChange={e => setSearch(e.target.value)} />
      </div>

      {loading ? (
        <div className="space-y-2">{[...Array(5)].map((_,i) => (
          <div key={i} className="h-14 rounded-xl animate-pulse" style={{ background:'var(--surface)' }} />
        ))}</div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-14 rounded-2xl"
          style={{ background:'var(--surface)', border:'1px solid var(--border)' }}>
          <Package size={30} className="mx-auto mb-3" style={{ color:'var(--text-faint)' }} />
          <p className="font-semibold" style={{ color:'var(--text)' }}>No orders found</p>
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map(order => (
            <OrderCard key={order.id} order={order}
              onUpdated={u => setOrders(prev => prev.map(o => o.id === u.id ? u : o))}
              onDeleted={id => setOrders(prev => prev.filter(o => o.id !== id))}
            />
          ))}
        </div>
      )}

      <Modal open={modal} onClose={() => setModal(false)} title="Add Order">
        <form onSubmit={handleAdd} className="p-5 space-y-4">
          <LF label="Customer Name *">
            <input className="input" placeholder="Customer / Company" value={fCust}
              onChange={e => setFCust(e.target.value)} autoFocus required />
          </LF>
          <div className="grid grid-cols-2 gap-3">
            <LF label="Phone">
              <input className="input mono" type="tel" placeholder="9XXXXXXXXX" value={fPhone}
                onChange={e => setFPhone(e.target.value)} />
            </LF>
            <LF label="City">
              <input className="input" placeholder="Hyderabad" value={fCity}
                onChange={e => setFCity(e.target.value)} />
            </LF>
          </div>
          <LF label="Description">
            <input className="input" placeholder="What are they ordering?" value={fDesc}
              onChange={e => setFDesc(e.target.value)} />
          </LF>
          <div className="grid grid-cols-2 gap-3">
            <LF label="Amount (₹)">
              <input className="input mono" type="number" placeholder="0" value={fAmt}
                onChange={e => setFAmt(e.target.value)} />
            </LF>
            <LF label="Order Date">
              <input className="input" type="date" value={fODate} onChange={e => setFODate(e.target.value)} />
            </LF>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <LF label="Expected Delivery">
              <input className="input" type="date" value={fDDate} onChange={e => setFDDate(e.target.value)} />
            </LF>
            <LF label="Notes">
              <input className="input" value={fNotes} onChange={e => setFNotes(e.target.value)} />
            </LF>
          </div>
          <div className="flex gap-2 pt-1">
            <button type="submit" className="btn-primary flex-1" disabled={saving}>
              {saving ? 'Adding…' : 'Add Order'}
            </button>
            <button type="button" className="btn-secondary" onClick={() => setModal(false)}>Cancel</button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
