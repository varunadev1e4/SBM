import { supabase } from './supabase'
import { monthRange, todayStr } from './utils'
import { MONTHS } from './utils'

/* ─── EMPLOYEES ──────────────────────────────────── */
export async function getEmployees(includeInactive = false) {
  let q = supabase.from('employees').select('*').order('name')
  if (!includeInactive) q = q.eq('is_active', true)
  const { data, error } = await q
  if (error) throw error
  return data || []
}
export async function addEmployee(emp) {
  const { data, error } = await supabase.from('employees').insert(emp).select().single()
  if (error) throw error
  return data
}
export async function updateEmployee(id, updates) {
  const { data, error } = await supabase.from('employees').update(updates).eq('id', id).select().single()
  if (error) throw error
  return data
}
export async function toggleEmployeeActive(id, isActive) {
  return updateEmployee(id, { is_active: isActive })
}

/* ─── ATTENDANCE ─────────────────────────────────── */
export async function getAttendanceForDate(date) {
  const { data, error } = await supabase.from('attendance').select('*, employees(id, name, role)').eq('date', date)
  if (error) throw error
  return data || []
}
export async function getMonthlyAttendance(year, month) {
  const { start, end } = monthRange(year, month)
  const { data, error } = await supabase.from('attendance').select('*').gte('date', start).lte('date', end)
  if (error) throw error
  return data || []
}
export async function getAttendanceForRange(employeeId, startDate, endDate) {
  const { data, error } = await supabase.from('attendance').select('*')
    .eq('employee_id', employeeId).gte('date', startDate).lte('date', endDate)
  if (error) throw error
  return data || []
}
export async function getEmployeeMonthAttendance(employeeId, year, month) {
  const { start, end } = monthRange(year, month)
  const { data, error } = await supabase.from('attendance').select('*')
    .eq('employee_id', employeeId).gte('date', start).lte('date', end)
  if (error) throw error
  return data || []
}
export async function upsertAttendance(employeeId, date, status) {
  const { data, error } = await supabase.from('attendance')
    .upsert({ employee_id: employeeId, date, status }, { onConflict: 'employee_id,date' }).select()
  if (error) throw error
  return data
}
export async function duplicateAttendance(fromDate, toDate) {
  const { data: records } = await supabase.from('attendance').select('employee_id, status').eq('date', fromDate)
  if (!records?.length) return 0
  const { error } = await supabase.from('attendance')
    .upsert(records.map(r => ({ employee_id: r.employee_id, date: toDate, status: r.status })), { onConflict: 'employee_id,date' })
  if (error) throw error
  return records.length
}

/* ─── ADVANCES ───────────────────────────────────── */
export async function getAdvances(employeeId = null) {
  let q = supabase.from('advances').select('*, employees(id, name, role)').order('date', { ascending: false })
  if (employeeId) q = q.eq('employee_id', employeeId)
  const { data, error } = await q
  if (error) throw error
  return data || []
}
export async function getAdvancesForRange(employeeId, startDate, endDate) {
  const { data, error } = await supabase.from('advances').select('amount')
    .eq('employee_id', employeeId).eq('is_repaid', false).gte('date', startDate).lte('date', endDate)
  if (error) throw error
  return (data || []).reduce((s, a) => s + (a.amount || 0), 0)
}
export async function getMonthAdvances(employeeId, year, month) {
  const { start, end } = monthRange(year, month)
  return getAdvancesForRange(employeeId, start, end)
}
export async function addAdvance(advance) {
  const { data, error } = await supabase.from('advances').insert(advance).select().single()
  if (error) throw error
  return data
}
export async function markAdvanceRepaid(id) {
  const { data, error } = await supabase.from('advances').update({ is_repaid: true }).eq('id', id).select().single()
  if (error) throw error
  return data
}

/* ─── SALARY ─────────────────────────────────────── */
export async function getSalaryRecords(month, year) {
  const { data, error } = await supabase.from('salary_records')
    .select('*, employees(id, name, role, salary)').eq('month', month).eq('year', year).order('created_at')
  if (error) throw error
  return data || []
}
export async function upsertSalaryRecord(record) {
  const { data, error } = await supabase.from('salary_records')
    .upsert(record, { onConflict: 'employee_id,month,year' }).select()
  if (error) throw error
  return data
}
export async function markSalaryPaid(id) {
  const { data, error } = await supabase.from('salary_records')
    .update({ is_paid: true, paid_date: todayStr() }).eq('id', id).select().single()
  if (error) throw error
  return data
}

/* ─── WORK LOGS ──────────────────────────────────── */
export async function getWorkLogForDate(date) {
  const { data, error } = await supabase.from('work_logs')
    .select('*, employees(id, name, role)').eq('date', date).order('orders_delivered', { ascending: false })
  if (error) throw error
  return data || []
}
export async function upsertWorkLog(log) {
  const { data, error } = await supabase.from('work_logs')
    .upsert(log, { onConflict: 'employee_id,date' }).select('*, employees(id, name, role)')
  if (error) throw error
  return data?.[0] || null
}
export async function deleteWorkLog(employeeId, date) {
  const { error } = await supabase.from('work_logs').delete().eq('employee_id', employeeId).eq('date', date)
  if (error) throw error
}
export async function getMonthlyWorkStats(year, month) {
  const { start, end } = monthRange(year, month)
  const { data, error } = await supabase.from('work_logs')
    .select('employee_id, orders_delivered, order_value, date, employees(id, name, role)')
    .gte('date', start).lte('date', end)
  if (error) throw error
  return data || []
}

/* ─── CONTACTS ───────────────────────────────────── */
export async function getContacts(type = null) {
  let q = supabase.from('contacts').select('*').order('name')
  if (type) q = q.eq('type', type)
  const { data, error } = await q
  if (error) throw error
  return data || []
}
export async function addContact(contact) {
  const { data, error } = await supabase.from('contacts').insert(contact).select().single()
  if (error) throw error
  return data
}
export async function updateContact(id, updates) {
  const { data, error } = await supabase.from('contacts').update(updates).eq('id', id).select().single()
  if (error) throw error
  return data
}
export async function deleteContact(id) {
  const { error } = await supabase.from('contacts').delete().eq('id', id)
  if (error) throw error
}
export async function bulkInsertContacts(contacts) {
  const { data, error } = await supabase.from('contacts').insert(contacts).select()
  if (error) throw error
  return data || []
}

/* ─── BUDGET & EXPENSES ──────────────────────────── */
export async function getBudgetEntries() {
  const { data, error } = await supabase.from('budget_entries').select('*').order('date', { ascending: false })
  if (error) throw error
  return data || []
}
export async function addBudgetEntry(entry) {
  const { data, error } = await supabase.from('budget_entries').insert(entry).select().single()
  if (error) throw error
  return data
}
export async function deleteBudgetEntry(id) {
  const { error } = await supabase.from('budget_entries').delete().eq('id', id)
  if (error) throw error
}
export async function getExpenses(employeeId = null) {
  let q = supabase.from('expenses')
    .select('*, employees(id, name)').order('date', { ascending: false })
  if (employeeId) q = q.eq('employee_id', employeeId)
  const { data, error } = await q
  if (error) throw error
  return data || []
}
export async function addExpense(expense) {
  const { data, error } = await supabase.from('expenses').insert(expense).select('*, employees(id, name)').single()
  if (error) throw error
  return data
}
export async function deleteExpense(id) {
  const { error } = await supabase.from('expenses').delete().eq('id', id)
  if (error) throw error
}

/* ─── DASHBOARD ──────────────────────────────────── */
export async function getDashboardStats() {
  const today = todayStr()
  const now   = new Date()
  const month = now.getMonth() + 1
  const year  = now.getFullYear()

  const [attRes, salRes, advRes, empRes, workRes, budgetRes, expRes] = await Promise.all([
    supabase.from('attendance').select('status').eq('date', today),
    supabase.from('salary_records').select('final_salary').eq('month', month).eq('year', year).eq('is_paid', false),
    supabase.from('advances').select('amount').eq('is_repaid', false),
    supabase.from('employees').select('id', { count: 'exact' }).eq('is_active', true),
    supabase.from('work_logs').select('orders_delivered, order_value').eq('date', today),
    supabase.from('budget_entries').select('amount'),
    supabase.from('expenses').select('amount'),
  ])

  const att            = attRes.data || []
  const present        = att.filter(a => a.status === 'present').length
  const absent         = att.filter(a => a.status === 'absent').length
  const halfDay        = att.filter(a => a.status === 'half_day').length
  const totalMarked    = att.length
  const totalEmployees = empRes.count || 0
  const monthlySalary  = (salRes.data || []).reduce((s, r) => s + (r.final_salary || 0), 0)
  const totalAdvances  = (advRes.data || []).reduce((s, a) => s + (a.amount || 0), 0)
  const todayOrders    = (workRes.data || []).reduce((s, w) => s + (w.orders_delivered || 0), 0)
  const todayValue     = (workRes.data || []).reduce((s, w) => s + (w.order_value || 0), 0)
  const totalBudget    = (budgetRes.data || []).reduce((s, b) => s + (b.amount || 0), 0)
  const totalExpenses  = (expRes.data || []).reduce((s, e) => s + (e.amount || 0), 0)
  const budgetBalance  = totalBudget - totalExpenses

  return {
    present, absent, halfDay, totalMarked, totalEmployees,
    monthlySalary, totalAdvances, todayOrders, todayValue,
    totalBudget, totalExpenses, budgetBalance,
  }
}

/* ─── EMPLOYEE LOGIN ─────────────────────────────────── */
// Returns all active employees with their PIN hash (for login screen)
export async function getEmployeesForLogin() {
  const { data, error } = await supabase
    .from('employees')
    .select('id, name, role, employee_pin')
    .eq('is_active', true)
    .order('name')
  if (error) throw error
  return data || []
}

// Returns full employee record by id (for session after login)
export async function getEmployeeById(id) {
  const { data, error } = await supabase
    .from('employees')
    .select('*')
    .eq('id', id)
    .single()
  if (error) throw error
  return data
}

/* ─── EMPLOYEE: OWN ATTENDANCE ───────────────────────── */
export async function getMyAttendance(employeeId, year, month) {
  const { start, end } = monthRange(year, month)
  const { data, error } = await supabase
    .from('attendance')
    .select('date, status')
    .eq('employee_id', employeeId)
    .gte('date', start)
    .lte('date', end)
    .order('date')
  if (error) throw error
  return data || []
}

/* ─── MY ADVANCES (employee view) ───────────────────── */
export async function getMyAdvances(employeeId, startDate, endDate) {
  let q = supabase.from('advances')
    .select('id, amount, date, note, is_repaid')
    .eq('employee_id', employeeId)
    .order('date', { ascending: false })
  if (startDate) q = q.gte('date', startDate)
  if (endDate)   q = q.lte('date', endDate)
  const { data, error } = await q
  if (error) throw error
  return data || []
}

/* ─── NOTES ──────────────────────────────────────────
   created_by_employee_id = null  →  written by Admin
   created_by_employee_id = uuid  →  written by that employee
─────────────────────────────────────────────────────── */
export async function getNotes() {
  const { data, error } = await supabase
    .from('notes')
    .select('*, employees(id, name, role)')
    .order('created_at', { ascending: false })
  if (error) throw error
  return data || []
}

export async function addNote(note) {
  const { data, error } = await supabase
    .from('notes')
    .insert(note)
    .select('*, employees(id, name, role)')
    .single()
  if (error) throw error
  return data
}

export async function updateNote(id, content) {
  const { data, error } = await supabase
    .from('notes')
    .update({ content, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select('*, employees(id, name, role)')
    .single()
  if (error) throw error
  return data
}

export async function deleteNote(id) {
  const { error } = await supabase.from('notes').delete().eq('id', id)
  if (error) throw error
}

/* ─── LOANS ──────────────────────────────────────────── */
export async function getLoans(employeeId = null) {
  let q = supabase.from('loans')
    .select('*, employees(id, name, role)')
    .order('created_at', { ascending: false })
  if (employeeId) q = q.eq('employee_id', employeeId)
  const { data, error } = await q
  if (error) throw error
  return data || []
}
export async function addLoan(loan) {
  const { data, error } = await supabase.from('loans').insert(loan).select('*, employees(id,name,role)').single()
  if (error) throw error
  return data
}
export async function updateLoan(id, updates) {
  const { data, error } = await supabase.from('loans').update(updates).eq('id', id).select('*, employees(id,name,role)').single()
  if (error) throw error
  return data
}
export async function getLoanPayments(loanId) {
  const { data, error } = await supabase.from('loan_payments').select('*').eq('loan_id', loanId).order('date')
  if (error) throw error
  return data || []
}
export async function addLoanPayment(payment) {
  const { data, error } = await supabase.from('loan_payments').insert(payment).select().single()
  if (error) throw error
  return data
}
export async function deleteLoan(id) {
  const { error } = await supabase.from('loans').delete().eq('id', id)
  if (error) throw error
}
export async function getActiveLoansTotal() {
  const { data, error } = await supabase.from('loans').select('loan_amount, amount_paid').eq('status', 'active')
  if (error) throw error
  return (data || []).reduce((s, l) => s + (l.loan_amount - l.amount_paid), 0)
}

/* ─── ORDER TRACKING ─────────────────────────────────── */
export async function getOrders(status = null) {
  let q = supabase.from('order_tracking')
    .select('*')
    .order('order_date', { ascending: false })
  if (status) q = q.eq('status', status)
  const { data, error } = await q
  if (error) throw error
  return data || []
}
export async function addOrder(order) {
  const { data, error } = await supabase.from('order_tracking').insert(order).select().single()
  if (error) throw error
  return data
}
export async function updateOrder(id, updates) {
  const { data, error } = await supabase.from('order_tracking').update(updates).eq('id', id).select().single()
  if (error) throw error
  return data
}
export async function deleteOrder(id) {
  const { error } = await supabase.from('order_tracking').delete().eq('id', id)
  if (error) throw error
}

/* ─── ASSETS ─────────────────────────────────────────── */
export async function getAssets(status = null) {
  let q = supabase.from('assets').select('*').order('name')
  if (status) q = q.eq('status', status)
  const { data, error } = await q
  if (error) throw error
  return data || []
}
export async function addAsset(asset) {
  const { data, error } = await supabase.from('assets').insert(asset).select().single()
  if (error) throw error
  return data
}
export async function updateAsset(id, updates) {
  const { data, error } = await supabase.from('assets').update(updates).eq('id', id).select().single()
  if (error) throw error
  return data
}
export async function deleteAsset(id) {
  const { error } = await supabase.from('assets').delete().eq('id', id)
  if (error) throw error
}
export async function getAssetLogs(assetId = null) {
  let q = supabase.from('asset_logs')
    .select('*, assets(id,name,type), employees(id,name)')
    .order('date', { ascending: false })
  if (assetId) q = q.eq('asset_id', assetId)
  const { data, error } = await q
  if (error) throw error
  return data || []
}
export async function addAssetLog(log) {
  const { data, error } = await supabase.from('asset_logs').insert(log)
    .select('*, assets(id,name,type), employees(id,name)').single()
  if (error) throw error
  return data
}
export async function deleteAssetLog(id) {
  const { error } = await supabase.from('asset_logs').delete().eq('id', id)
  if (error) throw error
}

/* ─── HOLIDAYS ───────────────────────────────────────── */
export async function getHolidays(year = null) {
  let q = supabase.from('holidays').select('*').order('date')
  if (year) q = q.gte('date', `${year}-01-01`).lte('date', `${year}-12-31`)
  const { data, error } = await q
  if (error) throw error
  return data || []
}
export async function addHoliday(holiday) {
  const { data, error } = await supabase.from('holidays').insert(holiday).select().single()
  if (error) throw error
  return data
}
export async function deleteHoliday(id) {
  const { error } = await supabase.from('holidays').delete().eq('id', id)
  if (error) throw error
}
export async function getHolidayDatesForRange(startDate, endDate) {
  const { data, error } = await supabase.from('holidays').select('date')
    .gte('date', startDate).lte('date', endDate)
  if (error) throw error
  return (data || []).map(h => h.date)
}

/* ─── REPORTS (aggregated queries) ──────────────────── */
export async function getMonthlyReport(month, year) {
  const { start, end } = monthRange(year, month)
  const [salRes, expRes, budRes, workRes, attRes, empRes, advRes] = await Promise.all([
    supabase.from('salary_records').select('final_salary, is_paid, gross_salary, advance_deduction').eq('month', month).eq('year', year),
    supabase.from('expenses').select('amount, category').gte('date', start).lte('date', end),
    supabase.from('budget_entries').select('amount').gte('date', start).lte('date', end),
    supabase.from('work_logs').select('orders_delivered, order_value, employee_id').gte('date', start).lte('date', end),
    supabase.from('attendance').select('status, employee_id').gte('date', start).lte('date', end),
    supabase.from('employees').select('id, name, role', { count: 'exact' }).eq('is_active', true),
    supabase.from('advances').select('amount').gte('date', start).lte('date', end),
  ])
  const salary   = salRes.data || []
  const expenses = expRes.data || []
  const budget   = budRes.data || []
  const worklogs = workRes.data || []
  const att      = attRes.data || []
  const employees= empRes.data || []

  const totalSalaryPaid    = salary.filter(s => s.is_paid).reduce((s,r) => s + (r.final_salary||0), 0)
  const totalSalaryPending = salary.filter(s => !s.is_paid).reduce((s,r) => s + (r.final_salary||0), 0)
  const totalExpenses      = expenses.reduce((s,e) => s + (e.amount||0), 0)
  const totalBudget        = budget.reduce((s,b) => s + (b.amount||0), 0)
  const totalOrders        = worklogs.reduce((s,w) => s + (w.orders_delivered||0), 0)
  const totalOrderValue    = worklogs.reduce((s,w) => s + (w.order_value||0), 0)
  const totalAdvances      = (advRes.data || []).reduce((s,a) => s + (a.amount||0), 0)

  // Category breakdown
  const expByCategory = {}
  expenses.forEach(e => { expByCategory[e.category] = (expByCategory[e.category]||0) + e.amount })

  // Attendance summary
  const presentCount = att.filter(a => a.status === 'present').length
  const absentCount  = att.filter(a => a.status === 'absent').length
  const halfCount    = att.filter(a => a.status === 'half_day').length

  // Top performer by orders
  const ordersByEmp = {}
  worklogs.forEach(w => { ordersByEmp[w.employee_id] = (ordersByEmp[w.employee_id]||0) + w.orders_delivered })
  const topEmpId    = Object.entries(ordersByEmp).sort((a,b) => b[1]-a[1])[0]?.[0]
  const topEmployee = employees.find(e => e.id === topEmpId)
  const topOrders   = topEmpId ? ordersByEmp[topEmpId] : 0

  return {
    month, year,
    totalSalaryPaid, totalSalaryPending,
    totalExpenses, totalBudget, budgetBalance: totalBudget - totalExpenses,
    totalOrders, totalOrderValue, totalAdvances,
    expByCategory,
    presentCount, absentCount, halfCount,
    totalAttRecords: att.length,
    topEmployee, topOrders,
    employeeCount: employees.length,
  }
}

export async function getExpenseTrend(monthsBack = 6) {
  const results = []
  const now = new Date()
  for (let i = monthsBack - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
    const m = d.getMonth() + 1
    const y = d.getFullYear()
    const { start, end } = monthRange(y, m)
    const { data } = await supabase.from('expenses').select('amount, category').gte('date', start).lte('date', end)
    const total = (data||[]).reduce((s,e) => s + (e.amount||0), 0)
    const byCategory = {}
    ;(data||[]).forEach(e => { byCategory[e.category] = (byCategory[e.category]||0) + e.amount })
    results.push({ month: m, year: y, label: `${MONTHS[m-1].slice(0,3)} ${y}`, total, byCategory })
  }
  return results
}

/* ─── BACKUP ─────────────────────────────────────────── */
export async function exportAllData() {
  const tables = ['employees','attendance','advances','salary_records','work_logs','contacts','budget_entries','expenses','notes','loans','loan_payments','order_tracking','assets','asset_logs','holidays']
  const result = {}
  for (const table of tables) {
    const { data } = await supabase.from(table).select('*')
    result[table] = data || []
  }
  result._exported_at = new Date().toISOString()
  result._version = 'v5'
  return result
}

export async function importAllData(backup) {
  const ORDER = ['employees','attendance','advances','salary_records','work_logs','contacts','budget_entries','expenses','notes','loans','loan_payments','order_tracking','assets','asset_logs','holidays']
  const errors = []
  for (const table of ORDER) {
    const rows = backup[table]
    if (!rows?.length) continue
    const { error } = await supabase.from(table).upsert(rows, { onConflict: 'id' })
    if (error) errors.push(`${table}: ${error.message}`)
  }
  return errors

}
