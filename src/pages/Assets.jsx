import { useState, useEffect } from 'react'
import {
  Plus, Truck, Wrench, Package, ChevronDown,
  Trash2, Pencil, Download, ClipboardList
} from 'lucide-react'
import { getAssets, addAsset, updateAsset, deleteAsset, getAssetLogs, addAssetLog, deleteAssetLog, getEmployees } from '../lib/db'
import { formatDate, todayStr } from '../lib/utils'
import { toast } from '../components/Toast'
import Modal from '../components/Modal'
import { isConfigured } from '../lib/supabase'
import ConfigBanner from '../components/ConfigBanner'

const ASSET_TYPES = ['Vehicle','Motorcycle','Equipment','Tool','Electronics','Other']
const TYPE_ICONS  = { Vehicle: Truck, Motorcycle: Truck, Equipment: Wrench, Tool: Wrench, Electronics: Package, Other: Package }
const TYPE_COLORS = { Vehicle:'#38bdf8', Motorcycle:'#fb923c', Equipment:'#a78bfa', Tool:'#f59e0b', Electronics:'#10b981', Other:'#94a3b8' }

function LF({ label, children }) {
  return (
    <div>
      <label className="block text-xs font-semibold uppercase tracking-widest mb-1.5"
        style={{ color:'var(--text-muted)' }}>{label}</label>
      {children}
    </div>
  )
}

function AssetCard({ asset, employees, onUpdated, onDeleted }) {
  const [expanded, setExpanded] = useState(false)
  const [logs,     setLogs]     = useState([])
  const [loadingL, setLoadingL] = useState(false)
  const [logModal, setLogModal] = useState(false)

  // Log form
  const [lEmp,  setLEmp]  = useState('')
  const [lDate, setLDate] = useState(todayStr())
  const [lPurp, setLPurp] = useState('')
  const [lMile, setLMile] = useState('')
  const [lNote, setLNote] = useState('')
  const [lSave, setLSave] = useState(false)

  const TypeIcon = TYPE_ICONS[asset.type] || Package
  const color    = TYPE_COLORS[asset.type] || '#94a3b8'

  async function loadLogs() {
    setLoadingL(true)
    try { setLogs(await getAssetLogs(asset.id)) }
    catch (e) { toast(e.message, 'error') }
    finally { setLoadingL(false) }
  }

  async function handleExpand() {
    const next = !expanded
    setExpanded(next)
    if (next && logs.length === 0) loadLogs()
  }

  async function handleAddLog(e) {
    e.preventDefault()
    if (!lPurp.trim()) { toast('Purpose required', 'error'); return }
    setLSave(true)
    try {
      const log = await addAssetLog({
        asset_id: asset.id,
        employee_id: lEmp || null,
        date: lDate,
        purpose: lPurp.trim(),
        mileage: lMile ? Number(lMile) : null,
        note: lNote || null,
      })
      setLogs(prev => [log, ...prev])
      toast('Log added')
      setLogModal(false)
      setLEmp(''); setLPurp(''); setLMile(''); setLNote(''); setLDate(todayStr())
    } catch (e) { toast(e.message, 'error') }
    finally { setLSave(false) }
  }

  async function handleDeleteLog(id) {
    try { await deleteAssetLog(id); setLogs(prev => prev.filter(l => l.id !== id)); toast('Deleted') }
    catch (e) { toast(e.message, 'error') }
  }

  async function handleDeleteAsset() {
    if (!confirm(`Delete "${asset.name}"?`)) return
    try { await deleteAsset(asset.id); onDeleted(asset.id); toast('Asset deleted') }
    catch (e) { toast(e.message, 'error') }
  }

  return (
    <div className="rounded-2xl overflow-hidden"
      style={{ background:'var(--surface)', border:'1px solid var(--border)' }}>
      <button className="w-full flex items-center gap-3 px-4 py-3.5 text-left" onClick={handleExpand}>
        <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
          style={{ background:`${color}15` }}>
          <TypeIcon size={18} style={{ color }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold" style={{ color:'var(--text)' }}>{asset.name}</p>
          <p className="text-xs" style={{ color:'var(--text-muted)' }}>
            {asset.type}
            {asset.reg_number ? ` · ${asset.reg_number}` : ''}
            {asset.status !== 'active' ? ` · ${asset.status}` : ''}
          </p>
        </div>
        <ChevronDown size={14} className={`shrink-0 transition-transform ${expanded ? 'rotate-180' : ''}`}
          style={{ color:'var(--text-faint)' }} />
      </button>

      {expanded && (
        <div className="px-4 pb-4 pt-3 space-y-4 animate-fade-in"
          style={{ borderTop:'1px solid var(--border)' }}>
          {/* Asset details */}
          {(asset.description || asset.purchase_date) && (
            <div className="text-xs space-y-1" style={{ color:'var(--text-muted)' }}>
              {asset.description && <p>📝 {asset.description}</p>}
              {asset.purchase_date && <p>📅 Purchased: {formatDate(asset.purchase_date)}</p>}
            </div>
          )}

          {/* Usage logs */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-semibold uppercase tracking-widest"
                style={{ color:'var(--text-faint)' }}>Usage Logs</p>
              <button className="text-xs font-semibold px-2 py-1 rounded-lg"
                style={{ background:'rgba(245,158,11,0.1)', color:'#f59e0b' }}
                onClick={() => setLogModal(true)}>
                + Log Use
              </button>
            </div>

            {loadingL ? (
              <div className="h-10 rounded-lg animate-pulse" style={{ background:'var(--surface2)' }} />
            ) : logs.length === 0 ? (
              <p className="text-xs" style={{ color:'var(--text-faint)' }}>No usage logs yet</p>
            ) : (
              <div className="space-y-1.5">
                {logs.slice(0, 5).map(log => (
                  <div key={log.id} className="flex items-start gap-2 px-3 py-2 rounded-lg"
                    style={{ background:'var(--surface2)' }}>
                    <ClipboardList size={12} className="mt-0.5 shrink-0" style={{ color:'var(--text-faint)' }} />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium" style={{ color:'var(--text)' }}>
                        {log.purpose}
                        {log.employees?.name && <span style={{ color:'var(--text-muted)' }}> · {log.employees.name}</span>}
                      </p>
                      <p className="text-xs" style={{ color:'var(--text-faint)' }}>
                        {formatDate(log.date)}
                        {log.mileage ? ` · ${log.mileage} km` : ''}
                        {log.note ? ` · ${log.note}` : ''}
                      </p>
                    </div>
                    <button onClick={() => handleDeleteLog(log.id)}
                      className="p-1 rounded hover:bg-white/10 shrink-0"
                      style={{ color:'var(--text-faint)' }}>
                      <Trash2 size={11} />
                    </button>
                  </div>
                ))}
                {logs.length > 5 && (
                  <p className="text-xs text-center" style={{ color:'var(--text-faint)' }}>
                    +{logs.length - 5} more logs
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="flex gap-2">
            <button className="btn-danger flex-1 text-xs py-2" onClick={handleDeleteAsset}>
              <Trash2 size={13} /> Delete Asset
            </button>
          </div>
        </div>
      )}

      {/* Log use modal */}
      <Modal open={logModal} onClose={() => setLogModal(false)} title={`Log Use — ${asset.name}`}>
        <form onSubmit={handleAddLog} className="p-5 space-y-4">
          <LF label="Purpose *">
            <input className="input" placeholder="e.g. Delivery to Karimnagar"
              value={lPurp} onChange={e => setLPurp(e.target.value)} autoFocus required />
          </LF>
          <div className="grid grid-cols-2 gap-3">
            <LF label="Used By">
              <select className="input" value={lEmp} onChange={e => setLEmp(e.target.value)}>
                <option value="">Admin / None</option>
                {employees.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}
              </select>
            </LF>
            <LF label="Date">
              <input className="input" type="date" value={lDate} onChange={e => setLDate(e.target.value)} />
            </LF>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <LF label="Mileage / KM">
              <input className="input mono" type="number" min="0" placeholder="0"
                value={lMile} onChange={e => setLMile(e.target.value)} />
            </LF>
            <LF label="Note">
              <input className="input" placeholder="Optional"
                value={lNote} onChange={e => setLNote(e.target.value)} />
            </LF>
          </div>
          <div className="flex gap-2 pt-1">
            <button type="submit" className="btn-primary flex-1" disabled={lSave}>
              {lSave ? 'Saving…' : 'Add Log'}
            </button>
            <button type="button" className="btn-secondary" onClick={() => setLogModal(false)}>Cancel</button>
          </div>
        </form>
      </Modal>
    </div>
  )
}

export default function Assets() {
  const [assets,    setAssets]    = useState([])
  const [employees, setEmployees] = useState([])
  const [loading,   setLoading]   = useState(true)
  const [modal,     setModal]     = useState(false)

  // Form
  const [fName, setFName] = useState('')
  const [fType, setFType] = useState('Vehicle')
  const [fReg,  setFReg]  = useState('')
  const [fDesc, setFDesc] = useState('')
  const [fDate, setFDate] = useState('')
  const [saving, setSaving] = useState(false)

  async function load() {
    setLoading(true)
    try {
      const [a, e] = await Promise.all([getAssets(), getEmployees()])
      setAssets(a); setEmployees(e)
    } catch (err) { toast(err.message, 'error') }
    finally { setLoading(false) }
  }

  useEffect(() => { load() }, [])

  async function handleAdd(e) {
    e.preventDefault()
    if (!fName.trim()) { toast('Name required', 'error'); return }
    setSaving(true)
    try {
      const a = await addAsset({
        name: fName.trim(), type: fType,
        reg_number: fReg || null, description: fDesc || null,
        purchase_date: fDate || null, status: 'active',
      })
      setAssets(prev => [...prev, a])
      toast('Asset added')
      setModal(false)
      setFName(''); setFType('Vehicle'); setFReg(''); setFDesc(''); setFDate('')
    } catch (err) { toast(err.message, 'error') }
    finally { setSaving(false) }
  }

  return (
    <div className="max-w-2xl mx-auto">
      {!isConfigured && <ConfigBanner />}

      <div className="page-header flex items-start justify-between gap-3">
        <div>
          <h1 className="page-title">Assets & Vehicles</h1>
          <p className="page-sub">{assets.length} assets registered</p>
        </div>
        <button className="btn-primary text-xs px-3 py-2" onClick={() => setModal(true)}>
          <Plus size={14} /> Add Asset
        </button>
      </div>

      {loading ? (
        <div className="space-y-3">{[...Array(3)].map((_,i) => (
          <div key={i} className="h-16 rounded-2xl animate-pulse" style={{ background:'var(--surface)' }} />
        ))}</div>
      ) : assets.length === 0 ? (
        <div className="text-center py-14 rounded-2xl"
          style={{ background:'var(--surface)', border:'1px solid var(--border)' }}>
          <Truck size={30} className="mx-auto mb-3" style={{ color:'var(--text-faint)' }} />
          <p className="font-semibold" style={{ color:'var(--text)' }}>No assets yet</p>
          <p className="text-sm mt-1" style={{ color:'var(--text-muted)' }}>
            Add vehicles, equipment and tools to track their usage
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {assets.map(asset => (
            <AssetCard key={asset.id} asset={asset} employees={employees}
              onUpdated={u => setAssets(prev => prev.map(a => a.id === u.id ? u : a))}
              onDeleted={id => setAssets(prev => prev.filter(a => a.id !== id))}
            />
          ))}
        </div>
      )}

      <Modal open={modal} onClose={() => setModal(false)} title="Add Asset">
        <form onSubmit={handleAdd} className="p-5 space-y-4">
          <LF label="Name *">
            <input className="input" placeholder="e.g. Tata Ace, Honda Activa"
              value={fName} onChange={e => setFName(e.target.value)} autoFocus required />
          </LF>
          <div className="grid grid-cols-2 gap-3">
            <LF label="Type">
              <select className="input" value={fType} onChange={e => setFType(e.target.value)}>
                {ASSET_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </LF>
            <LF label="Reg / Serial No.">
              <input className="input mono" placeholder="AP 09 XX 1234"
                value={fReg} onChange={e => setFReg(e.target.value)} />
            </LF>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <LF label="Description">
              <input className="input" placeholder="Optional"
                value={fDesc} onChange={e => setFDesc(e.target.value)} />
            </LF>
            <LF label="Purchase Date">
              <input className="input" type="date" value={fDate} onChange={e => setFDate(e.target.value)} />
            </LF>
          </div>
          <div className="flex gap-2 pt-1">
            <button type="submit" className="btn-primary flex-1" disabled={saving}>
              {saving ? 'Saving…' : 'Add Asset'}
            </button>
            <button type="button" className="btn-secondary" onClick={() => setModal(false)}>Cancel</button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
