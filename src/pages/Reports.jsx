import { useState, useEffect, useCallback } from 'react'
import { ChevronLeft, ChevronRight, Download, RefreshCw, TrendingUp, TrendingDown, Users, Package, IndianRupee, Award } from 'lucide-react'
import { getMonthlyReport, getExpenseTrend } from '../lib/db'
import { formatCurrency, MONTHS } from '../lib/utils'
import { toast } from '../components/Toast'

const CAT_COLORS = {
  Petrol:'#f59e0b', Cargo:'#38bdf8', Courier:'#a78bfa',
  Office:'#10b981', Food:'#fb923c', Repair:'#f87171',
  Cleaning:'#34d399', Other:'#94a3b8',
}

function KpiCard({ icon: Icon, label, value, sub, accent }) {
  return (
    <div className="rounded-xl p-4" style={{ background:'var(--surface)', border:'1px solid var(--border)' }}>
      <div className="flex items-center gap-2 mb-2">
        <div className="w-8 h-8 rounded-lg flex items-center justify-center"
          style={{ background:`${accent}15` }}>
          <Icon size={15} style={{ color: accent }} />
        </div>
        <p className="text-xs font-medium" style={{ color:'var(--text-muted)' }}>{label}</p>
      </div>
      <p className="mono font-bold text-xl leading-none" style={{ color:'var(--text)' }}>{value}</p>
      {sub && <p className="text-xs mt-1" style={{ color:'var(--text-faint)' }}>{sub}</p>}
    </div>
  )
}

function BarChart({ data, colorKey = 'total' }) {
  const max = Math.max(...data.map(d => d[colorKey] || 0), 1)
  return (
    <div className="flex items-end gap-1.5 h-24">
      {data.map((d, i) => {
        const h = Math.max(((d[colorKey] || 0) / max) * 100, 2)
        return (
          <div key={i} className="flex-1 flex flex-col items-center gap-1">
            <div className="w-full rounded-t-md transition-all duration-500"
              style={{ height: `${h}%`, background: i === data.length - 1 ? '#f59e0b' : 'rgba(245,158,11,0.35)', minHeight: 3 }}
              title={`${d.label}: ${formatCurrency(d[colorKey])}`} />
            <span className="text-[10px]" style={{ color:'var(--text-faint)' }}>{d.label.split(' ')[0]}</span>
          </div>
        )
      })}
    </div>
  )
}

function CategoryBar({ category, amount, total }) {
  const pct = total > 0 ? Math.max((amount / total) * 100, 1) : 0
  const col = CAT_COLORS[category] || '#94a3b8'
  return (
    <div className="flex items-center gap-3">
      <span className="text-xs w-20 shrink-0" style={{ color:'var(--text-muted)' }}>{category}</span>
      <div className="flex-1 h-2 rounded-full overflow-hidden" style={{ background:'var(--surface2)' }}>
        <div className="h-full rounded-full transition-all duration-500"
          style={{ width:`${pct}%`, background: col }} />
      </div>
      <span className="mono text-xs w-20 text-right shrink-0" style={{ color: col }}>
        {formatCurrency(amount)}
      </span>
    </div>
  )
}

export default function Reports() {
  const now = new Date()
  const [month,   setMonth]   = useState(now.getMonth() + 1)
  const [year,    setYear]    = useState(now.getFullYear())
  const [report,  setReport]  = useState(null)
  const [trend,   setTrend]   = useState([])
  const [loading, setLoading] = useState(true)

  const prevMonth = () => month === 1 ? (setMonth(12), setYear(y=>y-1)) : setMonth(m=>m-1)
  const nextMonth = () => month === 12 ? (setMonth(1), setYear(y=>y+1)) : setMonth(m=>m+1)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [rep, tr] = await Promise.all([
        getMonthlyReport(month, year),
        getExpenseTrend(6),
      ])
      setReport(rep); setTrend(tr)
    } catch (e) { toast(e.message, 'error') }
    finally { setLoading(false) }
  }, [month, year])

  useEffect(() => { load() }, [load])

  function exportReport() {
    if (!report) return
    const lines = [
      `Shree Bhavani — Monthly Report`,
      `Month: ${MONTHS[month-1]} ${year}`,
      ``,
      `=== SALARY ===`,
      `Paid: ${formatCurrency(report.totalSalaryPaid)}`,
      `Pending: ${formatCurrency(report.totalSalaryPending)}`,
      ``,
      `=== BUDGET ===`,
      `Budget In: ${formatCurrency(report.totalBudget)}`,
      `Expenses: ${formatCurrency(report.totalExpenses)}`,
      `Balance: ${formatCurrency(report.budgetBalance)}`,
      ``,
      `=== WORK ===`,
      `Total Orders: ${report.totalOrders}`,
      `Order Value: ${formatCurrency(report.totalOrderValue)}`,
      `Top Performer: ${report.topEmployee?.name || '—'} (${report.topOrders} orders)`,
      ``,
      `=== ATTENDANCE ===`,
      `Present: ${report.presentCount}`,
      `Absent: ${report.absentCount}`,
      `Half Day: ${report.halfCount}`,
      ``,
      `=== EXPENSES BY CATEGORY ===`,
      ...Object.entries(report.expByCategory || {}).map(([k,v]) => `${k}: ${formatCurrency(v)}`),
    ]
    const blob = new Blob([lines.join('\n')], { type: 'text/plain' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `report_${year}_${String(month).padStart(2,'0')}.txt`
    a.click()
    toast('Report exported')
  }

  const sortedCats = report
    ? Object.entries(report.expByCategory || {}).sort((a,b) => b[1]-a[1])
    : []

  return (
    <div className="max-w-2xl mx-auto">
      <div className="page-header flex items-start justify-between gap-3">
        <div>
          <h1 className="page-title">Reports</h1>
          <p className="page-sub">Monthly summary & expense trends</p>
        </div>
        <div className="flex gap-2">
          <button className="btn-secondary text-xs px-3 py-2" onClick={exportReport} disabled={!report}>
            <Download size={13} /> Export
          </button>
          <button className="p-2 rounded-lg hover:bg-white/5" onClick={load}
            style={{ color:'var(--text-muted)' }}>
            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {/* Month nav */}
      <div className="flex items-center justify-between mb-5">
        <button className="btn-secondary p-2" onClick={prevMonth}><ChevronLeft size={16} /></button>
        <span className="font-semibold text-base" style={{ color:'var(--text)' }}>
          {MONTHS[month-1]} {year}
        </span>
        <button className="btn-secondary p-2" onClick={nextMonth}><ChevronRight size={16} /></button>
      </div>

      {loading ? (
        <div className="space-y-4">{[...Array(5)].map((_,i) => (
          <div key={i} className="h-24 rounded-xl animate-pulse" style={{ background:'var(--surface)' }} />
        ))}</div>
      ) : !report ? null : (
        <div className="space-y-5">

          {/* KPI grid */}
          <div className="grid grid-cols-2 gap-3">
            <KpiCard icon={IndianRupee} label="Salary Paid"    value={formatCurrency(report.totalSalaryPaid)}    sub="This month" accent="#10b981" />
            <KpiCard icon={IndianRupee} label="Salary Pending" value={formatCurrency(report.totalSalaryPending)} sub="Unpaid"      accent="#f87171" />
            <KpiCard icon={TrendingDown} label="Total Expenses" value={formatCurrency(report.totalExpenses)}    sub={`Budget: ${formatCurrency(report.totalBudget)}`} accent="#fb923c" />
            <KpiCard icon={Package}     label="Orders"         value={report.totalOrders}                        sub={formatCurrency(report.totalOrderValue)} accent="#a78bfa" />
            <KpiCard icon={Users}       label="Active Staff"   value={report.employeeCount}                      sub={`Present: ${report.presentCount}`} accent="#38bdf8" />
            <KpiCard icon={Award}       label="Top Performer"  value={report.topEmployee?.name || '—'}           sub={`${report.topOrders} orders`} accent="#f59e0b" />
          </div>

          {/* Budget balance highlight */}
          <div className="rounded-xl p-4"
            style={{
              background: report.budgetBalance >= 0 ? 'rgba(16,185,129,0.06)' : 'rgba(239,68,68,0.06)',
              border:     `1px solid ${report.budgetBalance >= 0 ? 'rgba(16,185,129,0.2)' : 'rgba(239,68,68,0.2)'}`,
            }}>
            <p className="text-xs font-semibold uppercase tracking-widest mb-1"
              style={{ color: report.budgetBalance >= 0 ? '#10b981' : '#f87171' }}>
              Shop Balance
            </p>
            <p className="mono font-bold text-3xl"
              style={{ color: report.budgetBalance >= 0 ? '#10b981' : '#f87171' }}>
              {formatCurrency(report.budgetBalance)}
            </p>
          </div>

          {/* Expense by category */}
          {sortedCats.length > 0 && (
            <div className="rounded-xl p-4" style={{ background:'var(--surface)', border:'1px solid var(--border)' }}>
              <p className="text-xs font-semibold uppercase tracking-widest mb-3"
                style={{ color:'var(--text-faint)' }}>Expenses by Category</p>
              <div className="space-y-2.5">
                {sortedCats.map(([cat, amt]) => (
                  <CategoryBar key={cat} category={cat} amount={amt} total={report.totalExpenses} />
                ))}
              </div>
            </div>
          )}

          {/* Attendance summary */}
          <div className="rounded-xl p-4" style={{ background:'var(--surface)', border:'1px solid var(--border)' }}>
            <p className="text-xs font-semibold uppercase tracking-widest mb-3"
              style={{ color:'var(--text-faint)' }}>Attendance Summary</p>
            <div className="grid grid-cols-3 gap-3">
              {[
                { label:'Present',  value: report.presentCount, color:'#10b981', bg:'rgba(16,185,129,0.08)' },
                { label:'Half Day', value: report.halfCount,    color:'#f59e0b', bg:'rgba(245,158,11,0.08)' },
                { label:'Absent',   value: report.absentCount,  color:'#f87171', bg:'rgba(239,68,68,0.08)'  },
              ].map(({ label, value, color, bg }) => (
                <div key={label} className="rounded-xl p-3 text-center" style={{ background: bg }}>
                  <p className="mono font-bold text-2xl" style={{ color }}>{value}</p>
                  <p className="text-xs mt-0.5" style={{ color }}>{label}</p>
                </div>
              ))}
            </div>
          </div>

          {/* ── EXPENSE TREND CHART (Feature 7) ── */}
          {trend.length > 0 && (
            <div className="rounded-xl p-4" style={{ background:'var(--surface)', border:'1px solid var(--border)' }}>
              <p className="text-xs font-semibold uppercase tracking-widest mb-4"
                style={{ color:'var(--text-faint)' }}>6-Month Expense Trend</p>
              <BarChart data={trend} colorKey="total" />
              <div className="mt-4 space-y-2">
                {/* Stack per-month category breakdown for last month */}
                {trend.length > 0 && Object.keys(trend[trend.length-1]?.byCategory || {}).length > 0 && (
                  <>
                    <p className="text-xs font-semibold" style={{ color:'var(--text-muted)' }}>
                      {trend[trend.length-1].label} breakdown
                    </p>
                    {Object.entries(trend[trend.length-1].byCategory)
                      .sort((a,b)=>b[1]-a[1]).map(([cat, amt]) => (
                      <CategoryBar key={cat} category={cat} amount={amt}
                        total={trend[trend.length-1].total} />
                    ))}
                  </>
                )}
              </div>
            </div>
          )}

          {/* Month-over-month comparison */}
          {trend.length >= 2 && (
            <div className="rounded-xl p-4" style={{ background:'var(--surface)', border:'1px solid var(--border)' }}>
              <p className="text-xs font-semibold uppercase tracking-widest mb-3"
                style={{ color:'var(--text-faint)' }}>Monthly Trend</p>
              <div className="space-y-2">
                {trend.map((t, i) => (
                  <div key={i} className="flex items-center gap-3">
                    <span className="text-xs w-20 shrink-0 font-medium" style={{ color:'var(--text-muted)' }}>
                      {t.label}
                    </span>
                    <div className="flex-1 h-2 rounded-full overflow-hidden" style={{ background:'var(--surface2)' }}>
                      <div className="h-full rounded-full"
                        style={{
                          width: `${Math.max((t.total / Math.max(...trend.map(x=>x.total),1)) * 100, 1)}%`,
                          background: i === trend.length-1 ? '#f59e0b' : 'rgba(245,158,11,0.4)',
                        }} />
                    </div>
                    <span className="mono text-xs w-20 text-right shrink-0"
                      style={{ color: i === trend.length-1 ? '#f59e0b' : 'var(--text-muted)' }}>
                      {formatCurrency(t.total)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

        </div>
      )}
    </div>
  )
}
