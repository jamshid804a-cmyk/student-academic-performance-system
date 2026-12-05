"use client"

import React, { useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Award, Plus, RotateCcw, Loader2, GraduationCap, Users, 
  ClipboardList, X, Trophy, CheckCircle2, XCircle, Percent, 
  FileText, Download, File
} from 'lucide-react'
import GlobalApi from '@/app/_services/GlobalApi'
import { useProgram } from '@/src/context/ProgramContext'

// ─────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────
const STORAGE_KEY = 'resultcard_v1'

const GRADES = [
  'Nursery', 'Prep',
  '1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', '9th', '10th', '11th', '12th',
]
const SECTIONS = ['A', 'B', 'C']
const TERMS = [
  '1st Term', '2nd Term', '3rd Term',
  'Mid Term', 'Final Term',
  'Monthly Test', 'Annual Exam', 'Pre-Board',
]

const INPUT =
  'w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100'
const LABEL = 'block text-xs font-semibold text-slate-600 mb-1'

// ─────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────
const esc = (v) =>
  String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')

const num = (v) => {
  const n = parseFloat(String(v ?? '').replace(/[^\d.]/g, ''))
  return Number.isFinite(n) ? n : 0
}

const toNum = (v) => {
  const n = parseInt(String(v ?? '').replace(/[^\d]/g, ''), 10)
  return Number.isNaN(n) ? Number.MAX_SAFE_INTEGER : n
}

const sameText = (a, b) =>
  String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase()

function sameGrade(a, b) {
  const x = String(a || '').trim().toLowerCase()
  const y = String(b || '').trim().toLowerCase()
  if (!x || !y) return false
  if (x === y) return true
  const nx = x.match(/^(\d+)/)
  const ny = y.match(/^(\d+)/)
  return !!(nx && ny && nx[1] === ny[1])
}

const studentKey = (s) => String(s?.id ?? s?._id ?? s?.rollNo ?? '')

function getGrade(pct) {
  if (pct >= 90) return { grade: 'A+', remark: 'Outstanding' }
  if (pct >= 80) return { grade: 'A', remark: 'Excellent' }
  if (pct >= 70) return { grade: 'B', remark: 'Very Good' }
  if (pct >= 60) return { grade: 'C', remark: 'Good' }
  if (pct >= 50) return { grade: 'D', remark: 'Satisfactory' }
  if (pct >= 40) return { grade: 'E', remark: 'Pass' }
  return { grade: 'F', remark: 'Fail' }
}

const ordinal = (n) => {
  if (!n) return '—'
  const s = ['th', 'st', 'nd', 'rd']
  const v = n % 100
  return n + (s[(v - 20) % 10] || s[v] || s[0])
}

const uid = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 7)

// Convert number to words for the DMC
function numberToWords(num) {
  if (num === 0) return 'Zero';
  const a = ['', 'One ', 'Two ', 'Three ', 'Four ', 'Five ', 'Six ', 'Seven ', 'Eight ', 'Nine ', 'Ten ', 'Eleven ', 'Twelve ', 'Thirteen ', 'Fourteen ', 'Fifteen ', 'Sixteen ', 'Seventeen ', 'Eighteen ', 'Nineteen '];
  const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  
  function inWords(n) {
    if (n < 20) return a[n];
    if (n < 100) return b[Math.floor(n / 10)] + (n % 10 !== 0 ? '-' + a[n % 10].trim() : '');
    if (n < 1000) return a[Math.floor(n / 100)] + 'Hundred ' + (n % 100 !== 0 ? inWords(n % 100) : '');
    if (n < 100000) return inWords(Math.floor(n / 1000)) + 'Thousand ' + (n % 1000 !== 0 ? inWords(n % 1000) : '');
    return n;
  }
  const str = inWords(num).trim().replace(/\s+/g, ' ');
  return str.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
}

// ─────────────────────────────────────────────
// Component
// ─────────────────────────────────────────────
export default function ResultCardPage() {
  const ctx = useProgram() || {}
  const programValue = ctx.program || 'school'
  const isAcademy = programValue === 'academy'

  const [school, setSchool] = useState({ name: '', address: '', phone: '', logo: '' })
  const [students, setStudents] = useState([])
  const [loading, setLoading] = useState(true)

  const [grade, setGrade] = useState('')
  const [section, setSection] = useState('')
  const [session, setSession] = useState('')
  const [term, setTerm] = useState(isAcademy ? 'Result' : TERMS[0])

  const [subjects, setSubjects] = useState([])
  const [marks, setMarks] = useState({})

  const hydrated = useRef(false)
  const warned = useRef(false)

  const [newSubjectName, setNewSubjectName] = useState('')
  const [newSubjectTotal, setNewSubjectTotal] = useState(100)

  // ── Load & Save Data ──
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (raw) {
        const d = JSON.parse(raw)
        if (Array.isArray(d.subjects)) setSubjects(d.subjects)
        if (d.marks && typeof d.marks === 'object') setMarks(d.marks)
        if (typeof d.term === 'string' && d.term) setTerm(d.term)
      }
    } catch {}
    hydrated.current = true
  }, [])

  useEffect(() => {
    if (!hydrated.current) return
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ subjects, marks, term }))
    } catch {
      if (!warned.current) {
        warned.current = true
        toast.warning('Could not save — storage is full.')
      }
    }
  }, [subjects, marks, term])

  // ── Fetch School & Students ──
  useEffect(() => {
    let alive = true
    GlobalApi.GetSchoolInfo()
      .then((res) => {
        const d = res?.data
        if (!alive || !d) return
        setSchool({
          name: d.schoolName || d.name || '',
          address: d.address || '',
          phone: d.phone || d.contact || '',
          logo: d.logo || '',
        })
      })
      .catch(() => {})
    return () => { alive = false }
  }, [])

  useEffect(() => {
    let alive = true
    setLoading(true)
    GlobalApi.GetAllStudents?.({ program: programValue })
      .then((resp) => {
        if (!alive) return
        const list = Array.isArray(resp?.data) ? resp.data : []
        setStudents(
          list.map((s) => ({
            ...s,
            id: s.id ?? s._id ?? null,
            name: s.name || s.studentName || '',
            fatherName: s.fatherName || s.father || '',
            rollNo: s.rollNo ?? s.roll ?? '',
            registrationNo: s.registrationNo || s.admissionNo || '',
            grade: s.grade || s.class || '',
            section: s.section || '',
            session: s.session || '',
            image: s.image || null,
          }))
        )
      })
      .catch(() => toast.error('Could not load students'))
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [programValue])

  const sessionOptions = useMemo(() => {
    const setS = new Set()
    students.forEach((s) => { if (s.session) setS.add(String(s.session).trim()) })
    return Array.from(setS).sort()
  }, [students])

  useEffect(() => {
    if (sessionOptions.length > 0 && !session) {
      setSession(sessionOptions[0]);
    }
  }, [sessionOptions, session])

  const classStudents = useMemo(() => {
    const list = students.filter((s) => {
      if (grade && !sameGrade(s.grade, grade)) return false
      if (section && !sameText(s.section, section)) return false
      if (session && !sameText(s.session, session)) return false
      return true
    })
    return list.sort((a, b) => toNum(a.rollNo) - toNum(b.rollNo))
  }, [students, grade, section, session])

  // ── Subject/Marks Logic ──
  const addSubject = () => {
    const name = newSubjectName.trim()
    const total = num(newSubjectTotal)
    if (!name) return toast.error('Subject name is required')
    if (total <= 0) return toast.error('Total marks must be greater than 0')
    if (subjects.some((s) => sameText(s.name, name))) return toast.error('This subject already exists')
    
    setSubjects((prev) => [...prev, { id: uid(), name, totalMarks: total }])
    setNewSubjectName('')
    setNewSubjectTotal(100)
  }

  const removeSubject = (id) => {
    if (!window.confirm('Remove this subject from all students?')) return
    setSubjects((prev) => prev.filter((s) => s.id !== id))
    setMarks((prev) => {
      const next = { ...prev }
      Object.keys(next).forEach((k) => {
        const m = { ...next[k] }
        delete m[id]
        next[k] = m
      })
      return next
    })
  }

  const setMark = (studentId, subjectId, value) => {
    const subject = subjects.find((s) => s.id === subjectId)
    let v = String(value).replace(/[^\d.]/g, '')
    if (v) {
      const n = parseFloat(v)
      if (n < 0) v = '0'
      if (subject && n > subject.totalMarks) v = String(subject.totalMarks)
    }
    setMarks((prev) => ({
      ...prev,
      [studentId]: { ...(prev[studentId] || {}), [subjectId]: v },
    }))
  }

  // ── Calculations ──
  const computed = useMemo(() => {
    return classStudents.map((s) => {
      const sid = studentKey(s)
      const studentMarks = marks[sid] || {}
      let obtained = 0
      let total = 0
      let allEntered = true
      subjects.forEach((sub) => {
        total += sub.totalMarks
        const raw = studentMarks[sub.id]
        if (raw === undefined || raw === '') allEntered = false
        else obtained += num(raw)
      })
      const pct = total > 0 ? (obtained / total) * 100 : 0
      const { grade: g, remark } = getGrade(pct)
      const pass = pct >= 40
      return {
        student: s, sid, obtained, total, pct, grade: g, remark, pass,
        allEntered, completed: allEntered && subjects.length > 0,
      }
    })
  }, [classStudents, marks, subjects])

  const ranked = useMemo(() => {
    const completed = computed.filter((c) => c.completed).sort((a, b) => b.pct - a.pct || toNum(a.student.rollNo) - toNum(b.student.rollNo))
    const rankMap = {}
    completed.forEach((c, i) => {
      if (i > 0 && completed[i - 1].pct === c.pct) rankMap[c.sid] = rankMap[completed[i - 1].sid]
      else rankMap[c.sid] = i + 1
    })
    return computed.map((c) => ({ ...c, position: rankMap[c.sid] || null }))
  }, [computed])

  const sortedRanked = useMemo(() => {
    return [...ranked].sort((a, b) => {
      if (a.position && b.position) return a.position - b.position
      if (a.position) return -1
      if (b.position) return 1
      return toNum(a.student.rollNo) - toNum(b.student.rollNo)
    })
  }, [ranked])

  const passedCount = ranked.filter((r) => r.completed && r.pass).length
  const failedCount = ranked.filter((r) => r.completed && !r.pass).length
  const classAverage = useMemo(() => {
    const done = ranked.filter((r) => r.completed)
    if (!done.length) return 0
    return done.reduce((sum, r) => sum + r.pct, 0) / done.length
  }, [ranked])

  const resetAll = () => {
    if (!window.confirm('Clear all subjects and marks?')) return
    setSubjects([])
    setMarks({})
    toast.success('Cleared')
  }

  // ─────────────────────────────────────────────
  // DMC GENERATION & DOWNLOADS
  // ─────────────────────────────────────────────
  const generateDMCContent = (row) => {
    const logo = school.logo ? `<img src="${esc(school.logo)}" alt="Logo" style="width:16mm;height:16mm;object-fit:contain;" />` : ''
    const studentImg = row.student.image 
      ? `<img src="${esc(row.student.image)}" alt="Student" style="width:20mm;height:24mm;object-fit:cover;border:1px solid #000;" />`
      : `<div style="width:20mm;height:24mm;border:1px solid #000;display:flex;align-items:center;justify-content:center;font-size:8pt;text-align:center;">Photo</div>`;

    const rowsHtml = subjects.map((sub, index) => {
      const obtained = Number(marks[row.sid]?.[sub.id] || 0);
      const total = sub.totalMarks;
      
      // Fake Theory/Practical split for the visual (80/20 split)
      const theoryTotal = Math.round(total * 0.8);
      const practicalTotal = total - theoryTotal;
      const theoryObtained = Math.min(obtained, theoryTotal);
      const practicalObtained = Math.max(0, obtained - theoryTotal);
      
      const pct = (obtained / total) * 100;
      const g = getGrade(pct);

      return `
        <tr>
          <td style="text-align:center; padding: 1mm;">${index + 1}</td>
          <td style="font-weight:600; padding-left: 1.5mm;">${esc(sub.name)}</td>
          <td style="text-align:center;">${theoryTotal}</td>
          <td style="text-align:center;">${theoryObtained}</td>
          <td style="text-align:center;">${practicalTotal}</td>
          <td style="text-align:center;">${practicalObtained}</td>
          <td style="text-align:center; font-weight:bold;">${total}</td>
          <td style="text-align:center; font-weight:bold;">${obtained}</td>
          <td style="text-align:center;">${pct.toFixed(0)}%</td>
          <td style="text-align:center; font-weight:bold;">${g.grade}</td>
          <td style="font-size: 8pt; padding-left: 1.5mm;">${numberToWords(obtained)}</td>
        </tr>
      `;
    }).join('');

    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>DMC - ${esc(row.student.name)}</title>
        <style>
          @page { size: A4 portrait; margin: 10mm; }
          * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
          body { font-family: 'Times New Roman', Times, serif; color: #000; margin: 0; background: #fff; }
          
          .page-border { border: 1px solid #000; padding: 4mm; height: 100%; display: flex; flex-direction: column; }
          
          .top-header { display: grid; grid-template-columns: 1fr auto; align-items: start; border-bottom: 1px solid #000; padding-bottom: 2mm; margin-bottom: 2mm; }
          .school-info { text-align: center; }
          .school-info h1 { font-size: 18pt; margin: 0; font-family: Arial, sans-serif; text-transform: uppercase; letter-spacing: 1px; }
          .school-info h2 { font-size: 12pt; margin: 1mm 0; font-weight: normal; }
          .school-info p { font-size: 9pt; margin: 0; }
          
          .student-photo { width: 22mm; height: 26mm; border: 1px solid #000; margin-left: 2mm; display: flex; align-items: center; justify-content: center; overflow: hidden; }
          
          .dmc-title { text-align: center; font-size: 13pt; font-weight: bold; text-decoration: underline; margin: 3mm 0; letter-spacing: 1px; font-family: Arial, sans-serif; }
          
          .student-details { display: grid; grid-template-columns: 1fr 1fr; gap: 1mm; font-size: 10pt; margin-bottom: 3mm; font-family: Arial, sans-serif; }
          .detail-row { display: flex; }
          .detail-label { font-weight: bold; width: 28mm; }
          .detail-value { flex: 1; border-bottom: 1px dotted #000; padding-left: 2mm; }
          
          table { width: 100%; border-collapse: collapse; font-size: 9pt; margin-bottom: 2mm; font-family: Arial, sans-serif; }
          th, td { border: 1px solid #000; }
          th { background: #f0f0f0; font-weight: bold; padding: 1.5mm 1mm; text-align: center; }
          .col-head { background: #e5e5e5; font-size: 8pt; }
          .grand-total { font-weight: bold; background: #f9f9f9; }
          
          .signatures { display: flex; justify-content: space-between; margin-top: auto; padding-top: 15mm; font-size: 10pt; font-family: Arial, sans-serif; }
          .sig-box { text-align: center; border-top: 1px solid #000; width: 45mm; padding-top: 1mm; }
        </style>
      </head>
      <body>
        <div class="page-border">
          
          <div class="top-header">
            <div class="school-info">
              ${logo}
              <h1>${esc(school.name || 'School Name')}</h1>
              <h2>PROVISIONAL AND DETAILED MARKS CERTIFICATE</h2>
              <p>${esc(school.address || 'School Address')} | Phone: ${esc(school.phone || 'N/A')}</p>
            </div>
            <div class="student-photo">${studentImg}</div>
          </div>

          <div class="dmc-title">STATEMENT OF MARKS</div>

          <div class="student-details">
            <div class="detail-row"><div class="detail-label">Roll No:</div><div class="detail-value">${esc(row.student.rollNo || '—')}</div></div>
            <div class="detail-row"><div class="detail-label">Registration No:</div><div class="detail-value">${esc(row.student.registrationNo || '—')}</div></div>
            <div class="detail-row"><div class="detail-label">Name:</div><div class="detail-value">${esc(row.student.name)}</div></div>
            <div class="detail-row"><div class="detail-label">Class:</div><div class="detail-value">${esc(grade)} ${section ? ' - ' + esc(section) : ''}</div></div>
            <div class="detail-row"><div class="detail-label">Father Name:</div><div class="detail-value">${esc(row.student.fatherName || '—')}</div></div>
            <div class="detail-row"><div class="detail-label">Session:</div><div class="detail-value">${esc(session)}</div></div>
          </div>

          <table>
            <thead>
              <tr>
                <th rowspan="2" style="width: 6mm;">Sr.</th>
                <th rowspan="2" style="text-align:left; padding-left:1.5mm;">Subjects</th>
                <th colspan="2" class="col-head">Theory Total</th>
                <th colspan="2" class="col-head">Practical Total</th>
                <th rowspan="2" style="width: 12mm;">Total<br/>Marks</th>
                <th rowspan="2" style="width: 12mm;">Obt.<br/>Marks</th>
                <th rowspan="2" style="width: 12mm;">%</th>
                <th rowspan="2" style="width: 10mm;">Grade</th>
                <th rowspan="2" style="width: 30mm;">In Words</th>
              </tr>
              <tr>
                <th class="col-head" style="width: 10mm;">Marks</th>
                <th class="col-head" style="width: 10mm;">Obt.</th>
                <th class="col-head" style="width: 10mm;">Marks</th>
                <th class="col-head" style="width: 10mm;">Obt.</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml}
              <tr class="grand-total">
                <td colspan="2" style="text-align:right; padding-right: 1.5mm;">Grand Total:</td>
                <td colspan="4" style="text-align:center;"></td>
                <td style="text-align:center;">${row.total}</td>
                <td style="text-align:center;">${row.obtained}</td>
                <td style="text-align:center;">${row.pct.toFixed(2)}%</td>
                <td style="text-align:center;">${row.grade}</td>
                <td></td>
              </tr>
            </tbody>
          </table>

          <div class="signatures">
            <div class="sig-box">Class Teacher</div>
            <div class="sig-box">Principal</div>
            <div class="sig-box">Controller of Examinations</div>
          </div>

        </div>
      </body>
      </html>
    `;
  };

  const printDMC = (row) => {
    if (!row.completed) return toast.error('Enter all marks first.');
    
    const iframe = document.createElement('iframe');
    iframe.style.position = 'absolute';
    iframe.style.width = '0'; iframe.style.height = '0'; iframe.style.border = 'none';
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow.document;
    doc.open();
    doc.write(generateDMCContent(row));
    doc.close();

    setTimeout(() => {
      iframe.contentWindow.focus();
      iframe.contentWindow.print();
      setTimeout(() => document.body.removeChild(iframe), 1000);
    }, 500);
  };

  const downloadDMCPDF = (row) => {
    if (!row.completed) return toast.error('Enter all marks first.');
    toast.info("Opening print dialog. Please select 'Save as PDF' as the destination.");
    // Using native print is the most reliable way to get a perfectly styled A4 PDF in the browser
    setTimeout(() => printDMC(row), 1000);
  };

  const downloadDMCWord = (row) => {
    if (!row.completed) return toast.error('Enter all marks first.');
    
    const html = generateDMCContent(row);
    // Create a blob with the Word MIME type
    const blob = new Blob(['\ufeff', html], { type: 'application/msword' });
    const url = URL.createObjectURL(blob);
    
    const a = document.createElement('a');
    a.href = url;
    a.download = `DMC_${row.student.name.replace(/\s+/g, '_')}.doc`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success('Word document downloaded');
  };

  // ─────────────────────────────────────────────
  // UI RENDER
  // ─────────────────────────────────────────────
  const accent = isAcademy ? 'from-purple-500 to-fuchsia-600' : 'from-emerald-500 to-teal-600'

  return (
    <div className="p-7">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-3">
          <div className={`w-11 h-11 rounded-xl bg-gradient-to-br ${accent} text-white flex items-center justify-center shadow`}>
            <Award size={22} />
          </div>
          <div>
            <h2 className="font-bold text-2xl leading-tight">Result Card & DMC</h2>
            <p className="text-xs text-slate-500">Enter marks, auto-calculate grades, and generate DMC documents</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button onClick={resetAll} variant="outline" className="gap-2 text-red-600 border-red-200 hover:bg-red-50">
            <RotateCcw size={16} /> Reset Marks
          </Button>
        </div>
      </div>

      {/* Step 1: Filters */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5 mb-5">
        <div className="flex items-center gap-2 mb-4">
          <Users size={16} className="text-emerald-600" />
          <h3 className="font-bold text-slate-800">1. Select class & term</h3>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div>
            <label className={LABEL}>Class</label>
            <select className={INPUT} value={grade} onChange={(e) => setGrade(e.target.value)}>
              <option value="">All classes</option>
              {GRADES.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
          </div>
          <div>
            <label className={LABEL}>Section</label>
            <select className={INPUT} value={section} onChange={(e) => setSection(e.target.value)}>
              <option value="">All sections</option>
              {SECTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label className={LABEL}>Session</label>
            <select className={INPUT} value={session} onChange={(e) => setSession(e.target.value)}>
              <option value="">All sessions</option>
              {sessionOptions.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label className={LABEL}>Term</label>
            <select className={INPUT} value={term} onChange={(e) => setTerm(e.target.value)}>
              {TERMS.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
        </div>
        <div className="flex flex-wrap gap-4 mt-4 text-xs text-slate-600">
          <span><b className="text-slate-900">{classStudents.length}</b> students found</span>
          <span>Passed: <b className="text-emerald-600">{passedCount}</b></span>
          <span>Failed: <b className="text-red-600">{failedCount}</b></span>
          <span>Class average: <b className="text-blue-700">{classAverage.toFixed(2)}%</b></span>
        </div>
      </div>

      {/* Step 2: Subjects */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5 mb-5">
        <div className="flex items-center gap-2 mb-4">
          <ClipboardList size={16} className="text-emerald-600" />
          <h3 className="font-bold text-slate-800">2. Add subjects / papers</h3>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex-1 min-w-[180px]">
            <label className={LABEL}>Subject name</label>
            <input className={INPUT} value={newSubjectName} onChange={(e) => setNewSubjectName(e.target.value)} placeholder="Math, English..." onKeyDown={(e) => e.key === 'Enter' && addSubject()} />
          </div>
          <div>
            <label className={LABEL}>Total marks</label>
            <input type="number" className={INPUT} value={newSubjectTotal} min={1} onChange={(e) => setNewSubjectTotal(e.target.value)} />
          </div>
          <Button onClick={addSubject} className="bg-emerald-600 hover:bg-emerald-700 text-white gap-2">
            <Plus size={16} /> Add Subject
          </Button>
        </div>
        {subjects.length > 0 && (
          <div className="flex flex-wrap gap-2 mt-4">
            {subjects.map((s) => (
              <div key={s.id} className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-full pl-3 pr-2 py-1 text-sm">
                <span className="font-semibold">{s.name}</span>
                <span className="text-emerald-600 text-xs">/{s.totalMarks}</span>
                <button onClick={() => removeSubject(s.id)} className="text-emerald-600 hover:text-red-600 transition"><X size={13} /></button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Step 3: Marks table */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <GraduationCap size={16} className="text-emerald-600" />
            <h3 className="font-bold text-slate-800">3. Enter marks</h3>
          </div>
        </div>

        {loading ? (
          <div className="py-10 text-center"><Loader2 className="w-6 h-6 animate-spin text-emerald-600 mx-auto" /></div>
        ) : !grade ? (
          <p className="py-10 text-center text-sm text-slate-400">Select a class above to load students</p>
        ) : classStudents.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-400">No students found</p>
        ) : subjects.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-400">Add subjects above to start entering marks</p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-100">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wider">
                  <th className="text-center px-2 py-3 w-14">Pos</th>
                  <th className="text-left px-3 py-3">Roll</th>
                  <th className="text-left px-3 py-3">Student</th>
                  {subjects.map((sub) => (
                    <th key={sub.id} className="text-center px-2 py-3 min-w-[90px]">
                      <div>{sub.name}</div>
                      <div className="text-[10px] text-slate-400 font-normal normal-case">/{sub.totalMarks}</div>
                    </th>
                  ))}
                  <th className="text-center px-3 py-3">Total</th>
                  <th className="text-center px-3 py-3">%</th>
                  <th className="text-center px-3 py-3">Grade</th>
                  <th className="text-center px-3 py-3 min-w-[220px]">Actions (DMC)</th>
                </tr>
              </thead>
              <tbody>
                {sortedRanked.map((r) => (
                  <tr key={r.sid} className="border-t border-slate-100 hover:bg-slate-50">
                    <td className="px-2 py-3 text-center">
                      {r.position ? <span className="inline-flex items-center gap-1 font-bold">{r.position <= 3 && <Trophy size={13} className="text-amber-500" />}{ordinal(r.position)}</span> : <span className="text-slate-300">—</span>}
                    </td>
                    <td className="px-3 py-3 text-slate-700">{r.student.rollNo || '—'}</td>
                    <td className="px-3 py-3 font-semibold text-slate-800">{r.student.name}</td>
                    {subjects.map((sub) => (
                      <td key={sub.id} className="px-2 py-2 text-center">
                        <input type="number" min={0} max={sub.totalMarks} value={marks[r.sid]?.[sub.id] ?? ''} onChange={(e) => setMark(r.sid, sub.id, e.target.value)} className="w-16 px-2 py-1 text-center rounded border border-slate-200 focus:border-emerald-500 focus:ring-2 outline-none text-sm" placeholder="0" />
                      </td>
                    ))}
                    <td className="px-3 py-3 text-center font-bold text-slate-800">{r.completed ? `${r.obtained} / ${r.total}` : '—'}</td>
                    <td className="px-3 py-3 text-center">{r.completed ? `${r.pct.toFixed(1)}%` : '—'}</td>
                    <td className="px-3 py-3 text-center font-bold">{r.completed ? r.grade : '—'}</td>
                    
                    {/* ACTIONS COLUMN */}
                    <td className="px-3 py-3 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <Button onClick={() => printDMC(r)} disabled={!r.completed} className={`h-7 px-2 text-[11px] gap-1 ${r.completed ? 'bg-slate-800 hover:bg-slate-900 text-white' : 'bg-slate-100 text-slate-400'}`} title="Print DMC">
                          <FileText size={12} /> Print
                        </Button>
                        <Button onClick={() => downloadDMCPDF(r)} disabled={!r.completed} className={`h-7 px-2 text-[11px] gap-1 ${r.completed ? 'bg-red-600 hover:bg-red-700 text-white' : 'bg-slate-100 text-slate-400'}`} title="Download PDF">
                          <Download size={12} /> PDF
                        </Button>
                        <Button onClick={() => downloadDMCWord(r)} disabled={!r.completed} className={`h-7 px-2 text-[11px] gap-1 ${r.completed ? 'bg-blue-600 hover:bg-blue-700 text-white' : 'bg-slate-100 text-slate-400'}`} title="Download Word">
                          <File size={12} /> Word
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}