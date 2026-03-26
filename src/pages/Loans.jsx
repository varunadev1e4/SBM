import { useState, useEffect } from 'react'
import {
  Plus, ChevronDown, Trash2, IndianRupee,
  CheckCircle, Clock, AlertCircle, Download, CreditCard
} from 'lucide-react'
import {
  getLoans, addLoan, updateLoan, deleteLoan,
  getLoanPayments, addLoanPayment, getEmployees
} from '../lib/db'
import { formatCurrency, formatDate, todayStr } from '../lib/utils'
import { toast } from '../components/Toast'
import Modal from '../components/Modal'
import { isConfigured } from '../lib/supabase'
import ConfigBanner from '../components/ConfigBanner'

/* ── Field helper outside component ── */
function LF({ label, children }) {
  return (
    <div>
      <label className="block text-xs font-semibold uppercase tracking-widest mb-1.5"
        style={{ color: 'var(--text-muted)' }}>{label}</label>
      {children}
    </div>
  )
}

const STATUS_META = {
  active:    { color: '#f59e0b', bg: 'rgba(245,158,11,0.1)',   label: 'Active'    },
  completed: { color: '#10b981', bg: 'rgba(16,185,129,0.1)',   label: 'Completed' },
  defaulted: { color: '#f87171', bg: 'rgba(239,68,68,0.1)',    label: 'Defaulted' },
}

function LoanCard({ loan, employees, onUpdated, onDeleted }) {
  const [expanded,  setExpanded]  = useState(false)
  const [payments,  setPayments]  = useState([])
  const [loadingP,  setLoadingP]  = useState(false)
  const [payModal,  setPayModal]  = useState(false)
  const [payAmt,    setPayAmt]    = useState('')
  const [payDate,   setPayDate]   = useState(todayStr())
  const [payNote,   setPayNote]   = useState('')
  const [saving,    setSaving]    = useState(false)

  const meta       = STATUS_META[loan.status] || STATUS_META.active
  const outstanding = loan.loan_amount - (loan.amount_paid || 0)
  const pct        = loan.loan_amount > 0 ? ((loan.amount_paid || 0) / loan.loan_amount) * 100 : 0

  async function loadPayments() {
    setLoadingP(true)
    try { setPayments(await getLoanPayments(loan.id)) }
    catch (e) { toast(e.message, 'error') }
    finally { setLoadingP(false) }
  }

  async function handleExpand() {
    const next = !expanded
    setExpanded(next)
    if (next && payments.length === 0) loadPayments()
  }

  async function handleAddPayment(e) {
    e.preventDefault()
    if (!payAmt || isNaN(payAmt) || Number(payAmt) <= 0) { toast('Enter valid amount', 'error'); return }
    setSaving(true)
    try {
      await addLoanPayment({ loan_id: loan.id, amount: Number(payAmt), date: payDate, note: payNote || null })
      const newPaid = (loan.amount_paid || 0) + Number(payAmt)
      const newStatus = newPaid >= loan.loan_amount ? 'completed' : 'active'
      const updated = await updateLoan(loan.id, { amount_paid: newPaid, status: newStatus })
      toast('Payment recorded')
      setPayModal(false); setPayAmt(''); setPayNote('')
      loadPayments()
      onUpdated(updated)
    } catch (e) { toast(e.message, 'error') }
    finally { setSaving(false) }
  }

  async function handleDelete() {
    if (!confirm(`Delete loan for ${loan.employees?.name}?`)) return
    try { await deleteLoan(loan.id); toast('Loan deleted'); onDeleted(loan.id) }
    catch (e) { toast(e.message, 'error') }
  }

  return (
    <div className="rounded-2xl overflow-hidden"
      style={{ background: 'var(--surface)', border: `1px solid ${loan.status === 'completed' ? 'rgba(16,185,129,0.2)' : 'var(--border)'}` }}>
      <button className="w-full flex items-center gap-3 px-4 py-3.5 text-left" onClick={handleExpand}>
        {/* Avatar */}
        <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 font-bold text-sm"
          style={{ background: meta.bg, color: meta.color }}>
          {loan.employees?.name?.[0] || '?'}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <p className="text-sm font-semibold" style={{ color: 'var(--text)' }}>
              {loan.employees?.name || '—'}
            </p>
            <span className="text-xs px-2 py-0.5 rounded-full font-medium"
              style={{ background: meta.bg, color: meta.color }}>
              {meta.label}
            </span>
          </div>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            {loan.purpose || 'No purpose'} · EMI ₹{loan.emi_amount?.toLocaleString()}/mo
          </p>
        </div>

        <div className="text-right shrink-0">
          <p className="mono font-bold text-base" style={{ color: meta.color }}>
            {formatCurrency(outstanding)}
          </p>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>outstanding</p>
        </div>
        <ChevronDown size={15} className={`shrink-0 transition-transform ml-1 ${expanded ? 'rotate-180' : ''}`}
          style={{ color: 'var(--text-faint)' }} />
      </button>

      {expanded && (
        <div className="px-4 pb-4 pt-0 space-y-4 animate-fade-in"
          style={{ borderTop: '1px solid var(--border)' }}>
          {/* Progress */}
          <div className="pt-3">
            <div className="flex justify-between text-xs mb-1.5" style={{ color: 'var(--text-muted)' }}>
              <span>Paid: {formatCurrency(loan.amount_paid || 0)}</span>
              <span>Total: {formatCurrency(loan.loan_amount)}</span>
            </div>
            <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--surface2)' }}>
              <div className="h-full rounded-full transition-all duration-500"
                style={{ width: `${Math.min(pct, 100)}%`, background: meta.color }} />
            </div>
            <div className="flex justify-between text-xs mt-1" style={{ color: 'var(--text-faint)' }}>
              <span>{Math.round(pct)}% repaid</span>
              <span>Given: {formatDate(loan.loan_date)}</span>
            </div>
          </div>

          {/* Payment history */}
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest mb-2"
              style={{ color: 'var(--text-faint)' }}>Payment History</p>
            {loadingP ? (
              <div className="h-10 rounded-lg animate-pulse" style={{ background: 'var(--surface2)' }} />
            ) : payments.length === 0 ? (
              <p className="text-xs" style={{ color: 'var(--text-faint)' }}>No payments yet</p>
            ) : (
              <div className="space-y-1.5">
                {payments.map(p => (
                  <div key={p.id} className="flex items-center gap-3 px-3 py-2 rounded-lg"
                    style={{ background: 'var(--surface2)' }}>
                    <CheckCircle size={13} className="text-emerald-400 shrink-0" />
                    <span className="text-xs flex-1" style={{ color: 'var(--text-muted)' }}>
                      {formatDate(p.date)}{p.note ? ` · ${p.note}` : ''}
                    </span>
                    <span className="mono text-sm font-semibold text-emerald-400">
                      {formatCurrency(p.amount)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex gap-2">
            {loan.status !== 'completed' && (
              <button className="btn-primary flex-1 text-xs py-2.5"
                onClick={() => setPayModal(true)}>
                <IndianRupee size={13} /> Record Payment
              </button>
            )}
            <button className="btn-danger text-xs py-2.5 px-3" onClick={handleDelete}>
              <Trash2 size={13} />
            </button>
          </div>
        </div>
      )}

      {/* Record payment modal */}
      <Modal open={payModal} onClose={() => setPayModal(false)} title="Record EMI Payment">
        <form onSubmit={handleAddPayment} className="p-5 space-y-4">
          <LF label="Amount Paid (₹)">
            <input className="input mono text-lg" type="number" min="1"
              placeholder={loan.emi_amount || '0'} value={payAmt}
              onChange={e => setPayAmt(e.target.value)} autoFocus />
          </LF>
          <div className="grid grid-cols-2 gap-3">
            <LF label="Date">
              <input className="input" type="date" value={payDate} onChange={e => setPayDate(e.target.value)} />
            </LF>
            <LF label="Note">
              <input className="input" placeholder="Optional" value={payNote} onChange={e => setPayNote(e.target.value)} />
            </LF>
          </div>
          <div className="flex gap-2">
            <button type="submit" className="btn-primary flex-1" disabled={saving}>
              {saving ? 'Saving…' : 'Record Payment'}
            </button>
            <button type="button" className="btn-secondary" onClick={() => setPayModal(false)}>Cancel</button>
          </div>
        </form>
      </Modal>
    </div>
  )
}

export default function Loans() {
  const [loans,     setLoans]     = useState([])
  const [employees, setEmployees] = useState([])
  const [loading,   setLoading]   = useState(true)
  const [modal,     setModal]     = useState(false)
  const [filter,    setFilter]    = useState('all')

  // Add form state
  const [fEmp,     setFEmp]    = useState('')
  const [fAmt,     setFAmt]    = useState('')
  const [fEmi,     setFEmi]    = useState('')
  const [fPurpose, setFPurpose]= useState('')
  const [fDate,    setFDate]   = useState(todayStr())
  const [saving,   setSaving]  = useState(false)

  async function load() {
    setLoading(true)
    try {
      const [l, e] = await Promise.all([getLoans(), getEmployees()])
      setLoans(l); setEmployees(e)
    } catch (err) { toast(err.message, 'error') }
    finally { setLoading(false) }
  }

  useEffect(() => { load() }, [])

  async function handleAdd(e) {
    e.preventDefault()
    if (!fEmp) { toast('Select employee', 'error'); return }
    if (!fAmt || isNaN(fAmt)) { toast('Enter loan amount', 'error'); return }
    setSaving(true)
    try {
      await addLoan({
        employee_id: fEmp, loan_amount: Number(fAmt),
        emi_amount: fEmi ? Number(fEmi) : null,
        purpose: fPurpose || null, loan_date: fDate,
        amount_paid: 0, status: 'active',
      })
      toast('Loan added')
      setModal(false); setFEmp(''); setFAmt(''); setFEmi(''); setFPurpose(''); setFDate(todayStr())
      load()
    } catch (err) { toast(err.message, 'error') }
    finally { setSaving(false) }
  }

  function exportCSV() {
    const rows = [['Employee','Purpose','Loan Amount','Amount Paid','Outstanding','EMI','Date','Status'],
      ...loans.map(l => [l.employees?.name,'', l.loan_amount, l.amount_paid||0, l.loan_amount-(l.amount_paid||0), l.emi_amount||'', l.loan_date, l.status])
    ]
    const csv = rows.map(r => r.join(',')).join('\n')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([csv], { type:'text/csv' }))
    a.download = 'loans.csv'; a.click()
    toast('Exported')
  }

  const filtered = loans.filter(l => filter === 'all' || l.status === filter)
  const totalOutstanding = loans.filter(l => l.status === 'active')
    .reduce((s,l) => s + (l.loan_amount - (l.amount_paid||0)), 0)

  return (
    <div className="max-w-2xl mx-auto">
      {!isConfigured && <ConfigBanner />}

      <div className="page-header flex items-start justify-between gap-3">
        <div>
          <h1 className="page-title">Loans & EMI</h1>
          <p className="page-sub">{formatCurrency(totalOutstanding)} outstanding</p>
        </div>
        <div className="flex gap-2 shrink-0">
          <button className="btn-secondary text-xs px-3 py-2" onClick={exportCSV}>
            <Download size={13} /> CSV
          </button>
          <button className="btn-primary text-xs px-3 py-2" onClick={() => setModal(true)}>
            <Plus size={14} /> Add Loan
          </button>
        </div>
      </div>

      {/* Status filter */}
      <div className="flex gap-1 p-1 rounded-xl mb-5 w-fit"
        style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}>
        {['all','active','completed','defaulted'].map(s => (
          <button key={s} onClick={() => setFilter(s)}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-all"
            style={{
              background: filter === s ? '#f59e0b' : 'transparent',
              color:      filter === s ? '#000' : 'var(--text-muted)',
            }}>
            {s}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-3">{[...Array(4)].map((_, i) => (
          <div key={i} className="h-16 rounded-2xl animate-pulse" style={{ background: 'var(--surface)' }} />
        ))}</div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-14 rounded-2xl"
          style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}>
          <CreditCard size={30} className="mx-auto mb-3" style={{ color: 'var(--text-faint)' }} />
          <p className="font-semibold" style={{ color: 'var(--text)' }}>No loans found</p>
          <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
            Add a loan to start tracking EMI repayments
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map(loan => (
            <LoanCard key={loan.id} loan={loan} employees={employees}
              onUpdated={updated => setLoans(prev => prev.map(l => l.id === updated.id ? updated : l))}
              onDeleted={id => setLoans(prev => prev.filter(l => l.id !== id))}
            />
          ))}
        </div>
      )}

      <Modal open={modal} onClose={() => setModal(false)} title="Add Loan">
        <form onSubmit={handleAdd} className="p-5 space-y-4">
          <LF label="Employee *">
            <select className="input" value={fEmp} onChange={e => setFEmp(e.target.value)} required>
              <option value="">Select employee…</option>
              {employees.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}
            </select>
          </LF>
          <div className="grid grid-cols-2 gap-3">
            <LF label="Loan Amount (₹) *">
              <input className="input mono" type="number" min="1" placeholder="10000"
                value={fAmt} onChange={e => setFAmt(e.target.value)} required />
            </LF>
            <LF label="Monthly EMI (₹)">
              <input className="input mono" type="number" min="1" placeholder="1000"
                value={fEmi} onChange={e => setFEmi(e.target.value)} />
            </LF>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <LF label="Purpose">
              <input className="input" placeholder="Medical, personal…"
                value={fPurpose} onChange={e => setFPurpose(e.target.value)} />
            </LF>
            <LF label="Date Given">
              <input className="input" type="date" value={fDate} onChange={e => setFDate(e.target.value)} />
            </LF>
          </div>
          <div className="flex gap-2 pt-1">
            <button type="submit" className="btn-primary flex-1" disabled={saving}>
              {saving ? 'Saving…' : 'Add Loan'}
            </button>
            <button type="button" className="btn-secondary" onClick={() => setModal(false)}>Cancel</button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
