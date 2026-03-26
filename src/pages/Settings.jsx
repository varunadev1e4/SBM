import { useState, useEffect, useRef } from 'react'
import {
  Key, Calendar, Download, Upload, Shield,
  Plus, Trash2, CheckCircle, AlertCircle, Eye, EyeOff
} from 'lucide-react'
import { getHolidays, addHoliday, deleteHoliday, exportAllData, importAllData } from '../lib/db'
import { changePin } from '../lib/auth'
import { formatDate, todayStr } from '../lib/utils'
import { toast } from '../components/Toast'
import { isConfigured } from '../lib/supabase'
import ConfigBanner from '../components/ConfigBanner'

/* ── Field outside component ── */
function LF({ label, error, children }) {
  return (
    <div>
      <label className="block text-xs font-semibold uppercase tracking-widest mb-1.5"
        style={{ color:'var(--text-muted)' }}>{label}</label>
      {children}
      {error && <p className="text-xs text-red-400 mt-1">{error}</p>}
    </div>
  )
}

/* ─── Feature 17: Change PIN ─────────────────────────── */
function ChangePinSection() {
  const [oldPin,  setOldPin]  = useState('')
  const [newPin,  setNewPin]  = useState('')
  const [confirm, setConfirm] = useState('')
  const [show,    setShow]    = useState(false)
  const [saving,  setSaving]  = useState(false)
  const [errors,  setErrors]  = useState({})

  async function handleSubmit(e) {
    e.preventDefault()
    const errs = {}
    if (!oldPin) errs.old = 'Required'
    if (newPin.length < 4) errs.new = 'Minimum 4 digits'
    if (newPin !== confirm) errs.confirm = 'PINs do not match'
    if (Object.keys(errs).length) { setErrors(errs); return }

    setSaving(true)
    try {
      await changePin(oldPin, newPin)
      toast('PIN changed successfully ✓')
      setOldPin(''); setNewPin(''); setConfirm(''); setErrors({})
    } catch (err) {
      setErrors({ old: err.message })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="rounded-2xl p-5 space-y-4"
      style={{ background:'var(--surface)', border:'1px solid var(--border)' }}>
      <div className="flex items-center gap-2 mb-1">
        <div className="w-8 h-8 rounded-lg flex items-center justify-center"
          style={{ background:'rgba(245,158,11,0.1)' }}>
          <Key size={15} className="text-amber-500" />
        </div>
        <div>
          <p className="font-semibold text-sm" style={{ color:'var(--text)' }}>Change Admin PIN</p>
          <p className="text-xs" style={{ color:'var(--text-muted)' }}>Updates on all devices via Supabase</p>
        </div>
        <button type="button" onClick={() => setShow(s=>!s)}
          className="ml-auto p-1.5 rounded-lg hover:bg-white/5"
          style={{ color:'var(--text-muted)' }}>
          {show ? <EyeOff size={14} /> : <Eye size={14} />}
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        <LF label="Current PIN" error={errors.old}>
          <input className="input mono" type={show ? 'text' : 'password'} inputMode="numeric"
            pattern="[0-9]*" placeholder="Current PIN" value={oldPin}
            onChange={e => { setOldPin(e.target.value.replace(/\D/g,'').slice(0,8)); setErrors({}) }} />
        </LF>
        <LF label="New PIN" error={errors.new}>
          <input className="input mono" type={show ? 'text' : 'password'} inputMode="numeric"
            pattern="[0-9]*" placeholder="4–8 digits" value={newPin}
            onChange={e => { setNewPin(e.target.value.replace(/\D/g,'').slice(0,8)); setErrors({}) }} />
        </LF>
        <LF label="Confirm New PIN" error={errors.confirm}>
          <input className="input mono" type={show ? 'text' : 'password'} inputMode="numeric"
            pattern="[0-9]*" placeholder="Repeat new PIN" value={confirm}
            onChange={e => { setConfirm(e.target.value.replace(/\D/g,'').slice(0,8)); setErrors({}) }} />
        </LF>
        <button type="submit" className="btn-primary w-full py-2.5" disabled={saving}>
          <Key size={14} /> {saving ? 'Changing…' : 'Change PIN'}
        </button>
      </form>
    </div>
  )
}

/* ─── Feature 16: Holiday Calendar ──────────────────── */
function HolidaySection() {
  const now  = new Date()
  const [year,     setYear]     = useState(now.getFullYear())
  const [holidays, setHolidays] = useState([])
  const [loading,  setLoading]  = useState(true)
  const [hName,    setHName]    = useState('')
  const [hDate,    setHDate]    = useState(todayStr())
  const [hType,    setHType]    = useState('custom')
  const [saving,   setSaving]   = useState(false)

  async function load() {
    setLoading(true)
    try { setHolidays(await getHolidays(year)) }
    catch (e) { toast(e.message, 'error') }
    finally { setLoading(false) }
  }

  useEffect(() => { load() }, [year])

  async function handleAdd(e) {
    e.preventDefault()
    if (!hName.trim() || !hDate) { toast('Name and date required', 'error'); return }
    setSaving(true)
    try {
      const h = await addHoliday({ name: hName.trim(), date: hDate, type: hType })
      setHolidays(prev => [...prev, h].sort((a,b) => a.date.localeCompare(b.date)))
      toast(`Holiday added: ${hName}`)
      setHName(''); setHDate(todayStr())
    } catch (err) { toast(err.message, 'error') }
    finally { setSaving(false) }
  }

  async function handleDelete(id, name) {
    if (!confirm(`Delete holiday "${name}"?`)) return
    try {
      await deleteHoliday(id)
      setHolidays(prev => prev.filter(h => h.id !== id))
      toast('Holiday removed')
    } catch (e) { toast(e.message, 'error') }
  }

  const NATIONAL_HOLIDAYS_2025 = [
    { name: 'Republic Day',      date: `${year}-01-26` },
    { name: 'Holi',              date: `${year}-03-14` },
    { name: 'Good Friday',       date: `${year}-04-18` },
    { name: 'Ambedkar Jayanti',  date: `${year}-04-14` },
    { name: 'Labour Day',        date: `${year}-05-01` },
    { name: 'Independence Day',  date: `${year}-08-15` },
    { name: 'Gandhi Jayanti',    date: `${year}-10-02` },
    { name: 'Diwali',            date: `${year}-10-20` },
    { name: 'Christmas',         date: `${year}-12-25` },
  ]

  async function addNationalHolidays() {
    let added = 0
    for (const h of NATIONAL_HOLIDAYS_2025) {
      const exists = holidays.some(hol => hol.date === h.date)
      if (!exists) {
        try { await addHoliday({ ...h, type: 'national' }); added++ } catch {}
      }
    }
    if (added > 0) { load(); toast(`Added ${added} national holidays`) }
    else toast('All national holidays already added', 'info')
  }

  return (
    <div className="rounded-2xl p-5 space-y-4"
      style={{ background:'var(--surface)', border:'1px solid var(--border)' }}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center"
            style={{ background:'rgba(56,189,248,0.1)' }}>
            <Calendar size={15} style={{ color:'#38bdf8' }} />
          </div>
          <div>
            <p className="font-semibold text-sm" style={{ color:'var(--text)' }}>Holiday Calendar</p>
            <p className="text-xs" style={{ color:'var(--text-muted)' }}>Excluded from salary working days</p>
          </div>
        </div>
        {/* Year selector */}
        <div className="flex items-center gap-1">
          <button className="w-6 h-6 rounded flex items-center justify-center text-xs hover:bg-white/5"
            style={{ color:'var(--text-muted)' }} onClick={() => setYear(y=>y-1)}>‹</button>
          <span className="mono text-sm font-bold px-1" style={{ color:'var(--text)' }}>{year}</span>
          <button className="w-6 h-6 rounded flex items-center justify-center text-xs hover:bg-white/5"
            style={{ color:'var(--text-muted)' }} onClick={() => setYear(y=>y+1)}>›</button>
        </div>
      </div>

      {/* Quick-add national holidays */}
      <button onClick={addNationalHolidays}
        className="w-full text-xs font-semibold py-2 rounded-xl transition-all"
        style={{ background:'rgba(56,189,248,0.08)', color:'#38bdf8', border:'1px solid rgba(56,189,248,0.2)' }}>
        + Add All {year} National Holidays (India)
      </button>

      {/* Add form */}
      <form onSubmit={handleAdd} className="flex gap-2 items-end">
        <div className="flex-1">
          <LF label="Holiday Name">
            <input className="input" placeholder="e.g. Dussehra" value={hName}
              onChange={e => setHName(e.target.value)} />
          </LF>
        </div>
        <div>
          <LF label="Date">
            <input className="input" type="date" value={hDate} onChange={e => setHDate(e.target.value)} />
          </LF>
        </div>
        <button type="submit" className="btn-primary px-3 py-2 shrink-0" disabled={saving}>
          <Plus size={15} />
        </button>
      </form>

      {/* Holiday list */}
      {loading ? (
        <div className="space-y-1.5">{[...Array(4)].map((_,i) => (
          <div key={i} className="h-9 rounded-lg animate-pulse" style={{ background:'var(--surface2)' }} />
        ))}</div>
      ) : holidays.length === 0 ? (
        <p className="text-xs text-center py-4" style={{ color:'var(--text-faint)' }}>
          No holidays for {year}. Add some above.
        </p>
      ) : (
        <div className="space-y-1.5">
          {holidays.map(h => (
            <div key={h.id} className="flex items-center gap-3 px-3 py-2 rounded-xl"
              style={{ background:'var(--surface2)' }}>
              <span className="text-xs" style={{ color: h.type === 'national' ? '#38bdf8' : '#f59e0b' }}>
                {h.type === 'national' ? '🇮🇳' : '📅'}
              </span>
              <span className="text-sm font-medium flex-1" style={{ color:'var(--text)' }}>{h.name}</span>
              <span className="mono text-xs" style={{ color:'var(--text-muted)' }}>
                {formatDate(h.date)}
              </span>
              <button onClick={() => handleDelete(h.id, h.name)}
                className="p-1 rounded hover:bg-white/10"
                style={{ color:'var(--text-faint)' }}>
                <Trash2 size={12} />
              </button>
            </div>
          ))}
          <p className="text-xs text-center pt-1" style={{ color:'var(--text-faint)' }}>
            {holidays.length} holidays · All excluded from salary calculation
          </p>
        </div>
      )}
    </div>
  )
}

/* ─── Feature 14: Backup & Restore ──────────────────── */
function BackupSection() {
  const fileRef = useRef()
  const [restoring,  setRestoring]  = useState(false)
  const [exporting,  setExporting]  = useState(false)
  const [result,     setResult]     = useState(null)

  async function handleExport() {
    setExporting(true)
    try {
      const data    = await exportAllData()
      const json    = JSON.stringify(data, null, 2)
      const blob    = new Blob([json], { type: 'application/json' })
      const a       = document.createElement('a')
      a.href        = URL.createObjectURL(blob)
      const ts      = new Date().toISOString().slice(0,10)
      a.download    = `shree_bhavani_backup_${ts}.json`
      a.click()
      toast('Backup downloaded')
    } catch (err) { toast(err.message, 'error') }
    finally { setExporting(false) }
  }

  async function handleImport(e) {
    const file = e.target.files?.[0]
    if (!file) return
    e.target.value = ''

    if (!confirm('This will MERGE/OVERWRITE existing data with the backup. Continue?')) return

    setRestoring(true)
    setResult(null)
    try {
      const text   = await file.text()
      const backup = JSON.parse(text)

      if (backup._version !== 'v5') {
        toast('Warning: backup may be from a different version', 'info')
      }

      const errors = await importAllData(backup)
      if (errors.length > 0) {
        setResult({ type: 'warning', msg: `Completed with ${errors.length} error(s): ${errors.slice(0,3).join(', ')}` })
      } else {
        setResult({ type: 'success', msg: 'Restore successful! Refresh the page to see all data.' })
        toast('Data restored successfully')
      }
    } catch (err) {
      setResult({ type: 'error', msg: err.message })
      toast(err.message, 'error')
    } finally {
      setRestoring(false)
    }
  }

  return (
    <div className="rounded-2xl p-5 space-y-4"
      style={{ background:'var(--surface)', border:'1px solid var(--border)' }}>
      <div className="flex items-center gap-2 mb-1">
        <div className="w-8 h-8 rounded-lg flex items-center justify-center"
          style={{ background:'rgba(52,211,153,0.1)' }}>
          <Shield size={15} style={{ color:'#34d399' }} />
        </div>
        <div>
          <p className="font-semibold text-sm" style={{ color:'var(--text)' }}>Backup & Restore</p>
          <p className="text-xs" style={{ color:'var(--text-muted)' }}>Export all data as JSON, restore anytime</p>
        </div>
      </div>

      {/* What's included */}
      <div className="text-xs rounded-xl px-4 py-3 space-y-1"
        style={{ background:'var(--surface2)', color:'var(--text-muted)' }}>
        <p className="font-semibold mb-1.5" style={{ color:'var(--text)' }}>Backup includes:</p>
        {['Employees & PINs', 'Attendance records', 'Advances & Loans', 'Salary records', 'Work logs',
          'Contacts', 'Budget & Expenses', 'Notes', 'Orders', 'Assets', 'Holidays'].map(item => (
          <div key={item} className="flex items-center gap-2">
            <CheckCircle size={11} style={{ color:'#34d399' }} />
            <span>{item}</span>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <button onClick={handleExport} disabled={exporting || !isConfigured}
          className="flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-semibold transition-all"
          style={{ background:'rgba(52,211,153,0.08)', color:'#34d399', border:'1px solid rgba(52,211,153,0.2)' }}>
          <Download size={15} />
          {exporting ? 'Exporting…' : 'Download Backup'}
        </button>

        <button onClick={() => fileRef.current?.click()} disabled={restoring || !isConfigured}
          className="flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-semibold transition-all"
          style={{ background:'rgba(251,146,60,0.08)', color:'#fb923c', border:'1px solid rgba(251,146,60,0.2)' }}>
          <Upload size={15} />
          {restoring ? 'Restoring…' : 'Restore Backup'}
        </button>
      </div>

      <input ref={fileRef} type="file" accept=".json" className="hidden" onChange={handleImport} />

      {result && (
        <div className="flex items-start gap-2 px-4 py-3 rounded-xl text-sm"
          style={{
            background: result.type === 'success' ? 'rgba(52,211,153,0.08)' : result.type === 'warning' ? 'rgba(245,158,11,0.08)' : 'rgba(239,68,68,0.08)',
            color:      result.type === 'success' ? '#34d399' : result.type === 'warning' ? '#f59e0b' : '#f87171',
            border:     `1px solid ${result.type === 'success' ? 'rgba(52,211,153,0.2)' : result.type === 'warning' ? 'rgba(245,158,11,0.2)' : 'rgba(239,68,68,0.2)'}`,
          }}>
          {result.type === 'success' ? <CheckCircle size={15} className="mt-0.5 shrink-0" /> : <AlertCircle size={15} className="mt-0.5 shrink-0" />}
          <span>{result.msg}</span>
        </div>
      )}

      {!isConfigured && (
        <p className="text-xs text-center" style={{ color:'var(--text-faint)' }}>
          Configure Supabase to enable backup
        </p>
      )}
    </div>
  )
}

/* ─── Main Settings Page ─────────────────────────────── */
const TABS = [
  { key: 'pin',     label: 'Change PIN',   icon: Key      },
  { key: 'holiday', label: 'Holidays',     icon: Calendar },
  { key: 'backup',  label: 'Backup',       icon: Shield   },
]

export default function Settings() {
  const [tab, setTab] = useState('pin')

  return (
    <div className="max-w-xl mx-auto">
      <div className="page-header">
        <h1 className="page-title">Settings</h1>
        <p className="page-sub">PIN, holidays & data management</p>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 p-1 rounded-xl mb-6"
        style={{ background:'var(--surface)', border:'1px solid var(--border)' }}>
        {TABS.map(({ key, label, icon: Icon }) => (
          <button key={key} onClick={() => setTab(key)}
            className="flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-semibold transition-all"
            style={{
              background: tab === key ? '#f59e0b' : 'transparent',
              color:      tab === key ? '#000' : 'var(--text-muted)',
            }}>
            <Icon size={13} />
            {label}
          </button>
        ))}
      </div>

      {tab === 'pin'     && <ChangePinSection />}
      {tab === 'holiday' && <HolidaySection />}
      {tab === 'backup'  && <BackupSection />}
    </div>
  )
}
