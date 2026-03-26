import { format, getDaysInMonth, startOfMonth, endOfMonth, addMonths, subDays } from 'date-fns'

export function formatCurrency(amount) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency', currency: 'INR', maximumFractionDigits: 0,
  }).format(amount || 0)
}

export function formatDate(dateStr) {
  if (!dateStr) return '—'
  return format(new Date(dateStr + 'T00:00:00'), 'dd MMM yyyy')
}

export function formatMonth(month, year) {
  return format(new Date(year, month - 1, 1), 'MMMM yyyy')
}

export function todayStr() { return format(new Date(), 'yyyy-MM-dd') }

export function yesterdayStr() {
  const d = new Date(); d.setDate(d.getDate() - 1)
  return format(d, 'yyyy-MM-dd')
}

export function monthRange(year, month) {
  return {
    start: format(startOfMonth(new Date(year, month - 1)), 'yyyy-MM-dd'),
    end:   format(endOfMonth(new Date(year, month - 1)),   'yyyy-MM-dd'),
  }
}

export function cn(...classes) { return classes.filter(Boolean).join(' ') }

export const MONTHS = [
  'January','February','March','April','May','June',
  'July','August','September','October','November','December'
]

/* ── Joining-date salary cycle ─────────────────────── */
export function getSalaryCycle(joiningDate, refMonth, refYear) {
  if (!joiningDate) return monthRange(refYear, refMonth)
  const joinDay    = new Date(joiningDate + 'T00:00:00').getDate()
  const daysInRef  = getDaysInMonth(new Date(refYear, refMonth - 1))
  const startDay   = Math.min(joinDay, daysInRef)
  const cycleStart = new Date(refYear, refMonth - 1, startDay)
  const cycleEnd   = subDays(addMonths(cycleStart, 1), 1)
  return {
    start: format(cycleStart, 'yyyy-MM-dd'),
    end:   format(cycleEnd,   'yyyy-MM-dd'),
  }
}

export function daysBetween(startStr, endStr) {
  const s = new Date(startStr + 'T00:00:00')
  const e = new Date(endStr   + 'T00:00:00')
  return Math.floor((e - s) / 86400000) + 1
}

export function countSundays(startStr, endStr) {
  const s = new Date(startStr + 'T00:00:00')
  const e = new Date(endStr   + 'T00:00:00')
  let n = 0; const d = new Date(s)
  while (d <= e) { if (d.getDay() === 0) n++; d.setDate(d.getDate() + 1) }
  return n
}

export function isSunday(dateStr) {
  return new Date(dateStr + 'T00:00:00').getDay() === 0
}

/**
 * Count holidays within [startStr, endStr] that are NOT on Sundays.
 * holidays: array of 'yyyy-MM-dd' strings
 */
export function countHolidays(startStr, endStr, holidays = []) {
  const s = new Date(startStr + 'T00:00:00')
  const e = new Date(endStr   + 'T00:00:00')
  return holidays.filter(h => {
    const d = new Date(h + 'T00:00:00')
    return d >= s && d <= e && d.getDay() !== 0   // not Sunday (already excluded)
  }).length
}

/**
 * Holiday-aware salary calculation.
 * holidayDates: string[] of 'yyyy-MM-dd' holidays in the cycle
 */
export function calculateCycleSalary(employee, attendanceRecords, advanceAmount, cycleStart, cycleEnd, holidayDates = []) {
  const totalDays   = daysBetween(cycleStart, cycleEnd)
  const sundays     = countSundays(cycleStart, cycleEnd)
  const holidays    = countHolidays(cycleStart, cycleEnd, holidayDates)
  const workingDays = totalDays - sundays - holidays

  // Exclude Sundays AND holidays from salary-affecting attendance
  const paidOffDates = new Set([
    ...Array.from({ length: totalDays }, (_, i) => {
      const d = new Date(cycleStart + 'T00:00:00')
      d.setDate(d.getDate() + i)
      return d.getDay() === 0 ? format(d, 'yyyy-MM-dd') : null
    }).filter(Boolean),
    ...holidayDates,
  ])

  const billableRecs = attendanceRecords.filter(a => !paidOffDates.has(a.date))
  const presentDays  = billableRecs.filter(a => a.status === 'present').length
  const halfDays     = billableRecs.filter(a => a.status === 'half_day').length
  const absentDays   = billableRecs.filter(a => a.status === 'absent').length

  const effectivePresent = presentDays + halfDays * 0.5
  const perDay      = workingDays > 0 ? (employee.salary || 0) / workingDays : 0
  const grossSalary = Math.round(perDay * effectivePresent)
  const finalSalary = Math.max(0, grossSalary - (advanceAmount || 0))

  return {
    cycleStart, cycleEnd, totalDays, sundays, holidays, workingDays,
    presentDays, halfDays, absentDays, effectivePresent,
    perDay: Math.round(perDay * 100) / 100,
    grossSalary, advanceDeduction: advanceAmount || 0, finalSalary,
  }
}

export function getWorkingDays(year, month) {
  const days = getDaysInMonth(new Date(year, month - 1))
  let count = 0
  for (let d = 1; d <= days; d++) {
    if (new Date(year, month - 1, d).getDay() !== 0) count++
  }
  return count
}

export function calculateSalary(employee, attendanceRecords, advanceAmount, workingDays) {
  const presents   = attendanceRecords.filter(a => a.status === 'present').length
  const halfDays   = attendanceRecords.filter(a => a.status === 'half_day').length
  const absents    = attendanceRecords.filter(a => a.status === 'absent').length
  const effectivePresent = presents + halfDays * 0.5
  const perDay     = (employee.salary || 0) / (workingDays || 26)
  const grossSalary = Math.round(perDay * effectivePresent)
  const finalSalary = Math.max(0, grossSalary - (advanceAmount || 0))
  return { workingDays, presentDays: presents, halfDays, absentDays: absents, effectivePresent, grossSalary, advanceDeduction: advanceAmount || 0, finalSalary }
}
