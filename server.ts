import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import multer from 'multer';
import type {
  AnalyticsSummary,
  ClassRoom,
  EvaluationResult,
  Material,
  MaterialType,
  Quiz,
  QuizSubmissionFeedback,
  SheetsStatus,
  Subject,
  UserAccount,
  UserRole,
} from './src/types.ts';

interface TeacherCredential {
  id: string;
  name: string;
  identifier: string; // NIP
  email: string;
  passwordHash: string; // scrypt salt:hash
  createdAt: string;
}

interface StoreData {
  teacherCredentials: TeacherCredential[];
  users: UserAccount[];
  classes: ClassRoom[];
  subjects: Subject[];
  materials: Material[];
  quizzes: Quiz[];
  results: EvaluationResult[];
  sheetsConfig: {
    url: string;
    secret: string;
    lastSyncAt: string | null;
    lastSyncStatus: 'idle' | 'ok' | 'error';
    lastSyncMessage: string;
    spreadsheetName?: string;
    spreadsheetUrl?: string;
  };
}

interface SessionPayload {
  sub: string;
  role: UserRole;
  name: string;
  identifier: string;
  className: string;
  email: string;
  exp: number;
}

interface AuthenticatedRequest extends Request {
  session?: SessionPayload;
}

const PORT = Number(process.env.PORT) || 3000;
const ROOT_DIR = process.cwd();
const DATA_DIR = path.resolve(ROOT_DIR, '.data');
const STORE_PATH = path.resolve(DATA_DIR, 'store.json');
const SESSION_SECRET_PATH = path.resolve(DATA_DIR, '.session-secret');
const UPLOADS_DIR = path.resolve(ROOT_DIR, 'uploads');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

function resolveSessionSecret(): string {
  const envSecret = process.env.SESSION_SECRET?.trim();
  if (envSecret) return envSecret;
  try {
    if (fs.existsSync(SESSION_SECRET_PATH)) {
      const existing = fs.readFileSync(SESSION_SECRET_PATH, 'utf8').trim();
      if (existing.length >= 32) return existing;
    }
    const generated = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(SESSION_SECRET_PATH, generated, { encoding: 'utf8', mode: 0o600 });
    return generated;
  } catch {
    return crypto.randomBytes(32).toString('hex');
  }
}

const SESSION_SECRET = resolveSessionSecret();

// ---------------------------------------------------------------------------
// Kimia SMA Interactive Materials (HTML5 simulations, E-Book, Video, Image, Doc)
// ---------------------------------------------------------------------------

const LAJU_REAKSI_SIM_HTML = `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<style>
  * { box-sizing: border-box; font-family: system-ui, -apple-system, sans-serif; }
  body { margin: 0; padding: 20px; background: #f8fafc; color: #0f172a; }
  .wrap { max-width: 880px; margin: 0 auto; display: grid; grid-template-columns: 1fr 280px; gap: 18px; }
  @media (max-width: 720px) { .wrap { grid-template-columns: 1fr; } }
  .card { background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px; }
  canvas { width: 100%; height: 330px; background: #0f172a; border-radius: 8px; display: block; }
  label { display: flex; justify-content: space-between; font-size: 13px; font-weight: 600; margin-top: 12px; color: #334155; }
  input[type=range] { width: 100%; margin-top: 4px; accent-color: #1d4ed8; }
  select { width: 100%; margin-top: 4px; padding: 6px 8px; border: 1px solid #cbd5e1; border-radius: 8px; font-size: 13px; background: #fff; }
  .toggle { display: flex; align-items: center; gap: 8px; margin-top: 12px; font-size: 13px; font-weight: 600; color: #334155; cursor: pointer; }
  .btns { display: flex; gap: 8px; margin-top: 14px; }
  button { flex: 1; padding: 9px 12px; border: 0; border-radius: 8px; font-weight: 600; cursor: pointer; font-size: 13px; }
  .primary { background: #1d4ed8; color: #fff; }
  .secondary { background: #e2e8f0; color: #0f172a; }
  .stats { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 14px; }
  .stat { background: #f1f5f9; padding: 8px 10px; border-radius: 8px; }
  .stat span { display: block; font-size: 11px; color: #64748b; }
  .stat strong { font-size: 15px; font-variant-numeric: tabular-nums; color: #0f172a; }
</style>
</head>
<body>
<div class="wrap">
  <div class="card">
    <h3 style="margin:0 0 10px;font-size:16px;">Simulasi Teori Tumbukan &amp; Laju Reaksi Kimia</h3>
    <canvas id="c" width="560" height="330"></canvas>
    <p style="margin:10px 0 0;font-size:12px;color:#475569;">Reaksi: CaCO₃(s) + 2 HCl(aq) → CaCl₂(aq) + H₂O(l) + CO₂(g) &nbsp;|&nbsp; Biru: HCl · Kuning: CaCO₃ · Hijau: Produk CO₂</p>
  </div>
  <div class="card">
    <label>Konsentrasi HCl <span id="concVal">1.0 M</span></label>
    <input id="conc" type="range" min="0.5" max="3.0" step="0.5" value="1.0" />
    <label>Suhu Reaksi (T) <span id="tempVal">25 °C</span></label>
    <input id="temp" type="range" min="20" max="80" step="5" value="25" />
    <label>Bentuk Padatan CaCO₃</label>
    <select id="surface">
      <option value="1">Kepingan Besar (Luas Kecil)</option>
      <option value="1.7">Butiran Sedang</option>
      <option value="2.5">Serbuk Halus (Luas Besar)</option>
    </select>
    <label class="toggle">
      <input id="catalyst" type="checkbox" />
      <span>Gunakan Katalis (Menurunkan Eₐ)</span>
    </label>
    <div class="btns">
      <button class="primary" id="startBtn">Jalankan Reaksi</button>
      <button class="secondary" id="resetBtn">Reset</button>
    </div>
    <div class="stats">
      <div class="stat"><span>Laju Relatif (v)</span><strong id="rateOut">1.0×</strong></div>
      <div class="stat"><span>Energi Aktivasi</span><strong id="eaOut">75 kJ/mol</strong></div>
      <div class="stat"><span>Tumbukan Efektif</span><strong id="collOut">0</strong></div>
      <div class="stat"><span>Gas CO₂ Terbentuk</span><strong id="prodOut">0%</strong></div>
    </div>
  </div>
</div>
<script>
  const canvas = document.getElementById('c');
  const ctx = canvas.getContext('2d');
  const concIn = document.getElementById('conc');
  const tempIn = document.getElementById('temp');
  const surfIn = document.getElementById('surface');
  const catIn = document.getElementById('catalyst');

  let particles = [], running = true, collisions = 0, products = 0;

  function getRate() {
    const c = Number(concIn.value);
    const t = Number(tempIn.value);
    const s = Number(surfIn.value);
    const cat = catIn.checked ? 1.8 : 1.0;
    const tempFactor = Math.pow(2, (t - 25) / 15);
    return { c, t, s, cat: catIn.checked, rate: c * s * tempFactor * cat };
  }

  function initParticles() {
    const { c, t, s } = getRate();
    particles = [];
    collisions = 0;
    products = 0;
    const speedBase = 1.2 + (t - 20) * 0.055;
    const hclCount = Math.round(c * 18);
    const solidCount = s > 2 ? 14 : s > 1.2 ? 9 : 5;

    for (let i = 0; i < hclCount; i++) {
      const a = Math.random() * Math.PI * 2;
      particles.push({
        kind: 'hcl',
        x: 24 + Math.random() * (canvas.width - 48),
        y: 24 + Math.random() * (canvas.height - 48),
        vx: Math.cos(a) * speedBase,
        vy: Math.sin(a) * speedBase,
        r: 6
      });
    }
    for (let i = 0; i < solidCount; i++) {
      const a = Math.random() * Math.PI * 2;
      particles.push({
        kind: 'solid',
        x: 40 + Math.random() * (canvas.width - 80),
        y: 40 + Math.random() * (canvas.height - 80),
        vx: Math.cos(a) * 0.35,
        vy: Math.sin(a) * 0.35,
        r: s > 2 ? 7 : s > 1.2 ? 10 : 14
      });
    }
    updateUI();
  }

  function updateUI() {
    const p = getRate();
    document.getElementById('concVal').textContent = p.c.toFixed(1) + ' M';
    document.getElementById('tempVal').textContent = p.t + ' °C';
    document.getElementById('rateOut').textContent = p.rate.toFixed(1) + '×';
    document.getElementById('eaOut').textContent = p.cat ? '42 kJ/mol' : '75 kJ/mol';
    document.getElementById('collOut').textContent = String(collisions);
    const pct = Math.min(100, Math.round((products / Math.max(1, particles.length * 0.5)) * 100));
    document.getElementById('prodOut').textContent = pct + '%';
  }

  function tick() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = 'rgba(148,163,184,0.12)';
    for (let x = 40; x < canvas.width; x += 40) { ctx.beginPath(); ctx.moveTo(x,0); ctx.lineTo(x,canvas.height); ctx.stroke(); }
    for (let y = 40; y < canvas.height; y += 40) { ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(canvas.width,y); ctx.stroke(); }

    const p = getRate();
    const prob = Math.min(0.95, 0.15 + (p.t - 20) * 0.008 + (p.cat ? 0.35 : 0));

    if (running) {
      for (const pt of particles) {
        pt.x += pt.vx;
        pt.y += pt.vy;
        if (pt.x < pt.r || pt.x > canvas.width - pt.r) pt.vx *= -1;
        if (pt.y < pt.r || pt.y > canvas.height - pt.r) pt.vy *= -1;
      }
      for (let i = 0; i < particles.length; i++) {
        if (particles[i].kind !== 'hcl') continue;
        for (let j = 0; j < particles.length; j++) {
          if (particles[j].kind !== 'solid') continue;
          const dx = particles[i].x - particles[j].x;
          const dy = particles[i].y - particles[j].y;
          const dist = Math.hypot(dx, dy);
          if (dist < particles[i].r + particles[j].r) {
            particles[i].vx *= -1;
            particles[i].vy *= -1;
            if (Math.random() < prob) {
              particles[i].kind = 'co2';
              collisions++;
              products++;
              updateUI();
            }
          }
        }
      }
    }

    for (const pt of particles) {
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      ctx.fillStyle = pt.kind === 'hcl' ? '#38bdf8' : pt.kind === 'solid' ? '#facc15' : '#34d399';
      ctx.fill();
    }
    requestAnimationFrame(tick);
  }

  [concIn, tempIn, surfIn, catIn].forEach(el => el.addEventListener('input', initParticles));
  document.getElementById('startBtn').addEventListener('click', () => { running = !running; document.getElementById('startBtn').textContent = running ? 'Jeda Reaksi' : 'Lanjutkan'; });
  document.getElementById('resetBtn').addEventListener('click', () => { running = true; document.getElementById('startBtn').textContent = 'Jeda Reaksi'; initParticles(); });

  initParticles();
  document.getElementById('startBtn').textContent = 'Jeda Reaksi';
  requestAnimationFrame(tick);
</script>
</body>
</html>`;

const TITRASI_PH_SIM_HTML = `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<style>
  * { box-sizing: border-box; font-family: system-ui, -apple-system, sans-serif; }
  body { margin: 0; padding: 20px; background: #f8fafc; color: #0f172a; }
  .grid { max-width: 860px; margin: 0 auto; display: grid; grid-template-columns: 1fr 270px; gap: 18px; }
  @media (max-width: 720px) { .grid { grid-template-columns: 1fr; } }
  .card { background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px; }
  canvas { width: 100%; height: 320px; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px; display: block; }
  label { display: flex; justify-content: space-between; font-size: 13px; font-weight: 600; margin-top: 12px; }
  input[type=range] { width: 100%; accent-color: #1d4ed8; margin-top: 4px; }
  .ph-box { padding: 12px; background: #f1f5f9; border-radius: 8px; text-align: center; }
  .ph-val { font-family: ui-monospace, monospace; font-size: 26px; font-weight: 700; color: #0f172a; }
  .flask { margin: 14px auto 0; width: 96px; height: 96px; border-radius: 50%; border: 3px solid #64748b; display: flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 700; transition: background-color 0.2s; }
  .meta { font-size: 12px; color: #475569; margin-top: 12px; line-height: 1.6; }
</style>
</head>
<body>
<div class="grid">
  <div class="card">
    <h3 style="margin:0 0 10px;font-size:16px;">Kurva Titrasi Asam Kuat – Basa Kuat (25 mL HCl 0,1 M + NaOH 0,1 M)</h3>
    <canvas id="g" width="540" height="320"></canvas>
    <p style="margin:8px 0 0;font-size:12px;color:#475569;">Indikator Fenolftalein (PP): Tak berwarna pada pH &lt; 8,2 dan merah muda/ungu pada pH &ge; 8,2.</p>
  </div>
  <div class="card">
    <div class="ph-box">
      <div style="font-size:11px;color:#64748b;">pH Campuran Saat Ini</div>
      <div class="ph-val" id="phOut">1.00</div>
      <div id="statusOut" style="font-size:12px;font-weight:600;color:#1d4ed8;">Asam Berlebih</div>
    </div>
    <div class="flask" id="flask">Erlenmeyer PP</div>
    <label>Volume NaOH 0,1 M <span id="volOut">0.0 mL</span></label>
    <input id="vol" type="range" min="0" max="50" step="0.5" value="0" />
    <div class="meta" id="info"></div>
  </div>
</div>
<script>
  const cnv = document.getElementById('g'), ctx = cnv.getContext('2d');
  const volIn = document.getElementById('vol');

  function calcPH(vNaOH) {
    const Va = 25, Ma = 0.1, Mb = 0.1;
    const molH = Va * Ma;
    const molOH = vNaOH * Mb;
    const vTot = Va + vNaOH;
    if (Math.abs(molH - molOH) < 1e-6) return 7.0;
    if (molH > molOH) {
      const cH = (molH - molOH) / vTot;
      return -Math.log10(cH);
    } else {
      const cOH = (molOH - molH) / vTot;
      const pOH = -Math.log10(cOH);
      return 14 - pOH;
    }
  }

  function render() {
    const v = Number(volIn.value);
    const ph = calcPH(v);
    document.getElementById('volOut').textContent = v.toFixed(1) + ' mL';
    document.getElementById('phOut').textContent = ph.toFixed(2);

    const flask = document.getElementById('flask');
    const st = document.getElementById('statusOut');
    if (v < 25) {
      st.textContent = 'Sebelum Titik Ekuivalen (Asam)';
      st.style.color = '#1d4ed8';
      flask.style.backgroundColor = '#eff6ff';
      flask.style.color = '#1e3a8a';
    } else if (v === 25) {
      st.textContent = 'Titik Ekuivalen (Netral, pH = 7,00)';
      st.style.color = '#059669';
      flask.style.backgroundColor = '#ecfdf5';
      flask.style.color = '#065f46';
    } else {
      st.textContent = 'Basa Berlebih (PP Merah Muda)';
      st.style.color = '#be185d';
      flask.style.backgroundColor = '#fbcfe8';
      flask.style.color = '#831843';
    }

    document.getElementById('info').innerHTML =
      'Mol HCl awal: <strong>2,50 mmol</strong><br/>' +
      'Mol NaOH masuk: <strong>' + (v * 0.1).toFixed(2) + ' mmol</strong><br/>' +
      'Titik Ekuivalen: <strong>25,0 mL NaOH</strong>';

    ctx.clearRect(0, 0, cnv.width, cnv.height);
    const padL = 44, padR = 20, padT = 20, padB = 34;
    const w = cnv.width - padL - padR, h = cnv.height - padT - padB;

    ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 1;
    for (let p = 0; p <= 14; p += 2) {
      const y = padT + h - (p / 14) * h;
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(padL + w, y); ctx.stroke();
      ctx.fillStyle = '#64748b'; ctx.font = '11px monospace'; ctx.fillText(String(p), 16, y + 4);
    }
    for (let m = 0; m <= 50; m += 10) {
      const x = padL + (m / 50) * w;
      ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + h); ctx.stroke();
      ctx.fillStyle = '#64748b'; ctx.font = '11px monospace'; ctx.fillText(m + 'mL', x - 12, padT + h + 18);
    }

    // Curve
    ctx.strokeStyle = '#1d4ed8'; ctx.lineWidth = 2.5; ctx.beginPath();
    for (let m = 0; m <= 50; m += 0.25) {
      const yVal = calcPH(m);
      const px = padL + (m / 50) * w;
      const py = padT + h - (yVal / 14) * h;
      if (m === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Equivalence guide
    const eqX = padL + (25 / 50) * w;
    const eqY = padT + h - (7 / 14) * h;
    ctx.setLineDash([4, 4]); ctx.strokeStyle = '#10b981'; ctx.beginPath(); ctx.moveTo(eqX, padT); ctx.lineTo(eqX, padT + h); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = '#10b981'; ctx.beginPath(); ctx.arc(eqX, eqY, 4, 0, Math.PI * 2); ctx.fill();

    // Current cursor
    const cx = padL + (v / 50) * w;
    const cy = padT + h - (ph / 14) * h;
    ctx.fillStyle = '#dc2626'; ctx.beginPath(); ctx.arc(cx, cy, 6, 0, Math.PI * 2); ctx.fill();
  }
  volIn.addEventListener('input', render);
  render();
</script>
</body>
</html>`;

const EBOOK_TERMOKIMIA_HTML = `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8" />
<style>
  body { font-family: Georgia, serif; max-width: 720px; margin: 0 auto; padding: 36px 28px; background: #fffdf9; color: #1e293b; line-height: 1.75; }
  h1 { font-family: system-ui, sans-serif; font-size: 26px; color: #0f172a; margin-bottom: 6px; }
  .subtitle { font-family: system-ui, sans-serif; font-size: 13px; color: #64748b; border-bottom: 1px solid #e2e8f0; padding-bottom: 14px; margin-bottom: 24px; }
  h2 { font-family: system-ui, sans-serif; font-size: 18px; color: #1d4ed8; margin-top: 28px; }
  .box { background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 10px; padding: 14px 18px; font-family: system-ui, sans-serif; font-size: 14px; margin: 18px 0; }
</style>
</head>
<body>
  <h1>E-Book Modul Kimia: Termokimia &amp; Perubahan Entalpi (ΔH)</h1>
  <div class="subtitle">Kimia SMA Kelas XI · Pengampu: Suharni, S.Pd. · Kurikulum Merdeka</div>
  <p>Termokimia mengkaji perubahan energi kalor yang menyertai suatu reaksi kimia. Reaksi kimia melibatkan pemutusan ikatan pada pereaksi (membutuhkan energi) dan pembentukan ikatan baru pada produk (melepaskan energi).</p>
  <h2>1. Reaksi Eksoterm vs Endoterm</h2>
  <ul>
    <li><strong>Reaksi Eksoterm (ΔH &lt; 0):</strong> Sistem melepaskan kalor ke lingkungan sehingga suhu lingkungan naik. Contoh: pembakaran bahan bakar dan reaksi netralisasi asam-basa.</li>
    <li><strong>Reaksi Endoterm (ΔH &gt; 0):</strong> Sistem menyerap kalor dari lingkungan sehingga suhu lingkungan turun. Contoh: fotosintesis dan pelarutan urea dalam air.</li>
  </ul>
  <h2>2. Persamaan Kalorimetri &amp; Hukum Hess</h2>
  <div class="box"><strong>Rumus Kalorimeter:</strong> q = m · c · ΔT &nbsp;|&nbsp; ΔH = −q / mol &nbsp;|&nbsp; Hukum Hess: ΔH_total = Σ ΔH_tahap reaksi</div>
  <p>Menurut Hukum Hess, perubahan entalpi reaksi hanya bergantung pada keadaan awal dan keadaan akhir, tidak bergantung pada jalannya tahap reaksi.</p>
  <h2>3. Energi Ikatan Rata-Rata</h2>
  <p>Perubahan entalpi juga dapat diperkirakan menggunakan data energi ikatan rata-rata dengan persamaan: <strong>ΔH = Σ Energi pemutusan ikatan (reaktan) − Σ Energi pembentukan ikatan (produk)</strong>.</p>
</body>
</html>`;

const LKPD_DOKUMEN_HTML = `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8" />
<style>
  body { font-family: system-ui, sans-serif; max-width: 740px; margin: 0 auto; padding: 30px; color: #0f172a; background: #fff; line-height: 1.6; }
  table { width: 100%; border-collapse: collapse; margin: 16px 0; font-size: 14px; }
  th, td { border: 1px solid #cbd5e1; padding: 10px 12px; text-align: left; }
  th { background: #f1f5f9; }
</style>
</head>
<body>
  <h2 style="margin-top:0;">Lembar Kerja Peserta Didik (LKPD) — Stoikiometri &amp; Laju Reaksi Kimia</h2>
  <p><strong>Mata Pelajaran:</strong> Kimia SMA Kelas XI &nbsp;|&nbsp; <strong>Guru:</strong> Suharni, S.Pd. &nbsp;|&nbsp; <strong>Alokasi:</strong> 2 × 45 Menit</p>
  <p><strong>Tujuan Pembelajaran:</strong> Peserta didik mampu menentukan pereaksi pembatas, menghitung volume gas hasil reaksi pada STP, serta menganalisis faktor konsentrasi, luas permukaan, dan suhu terhadap laju reaksi kimia.</p>
  <table>
    <thead><tr><th>No</th><th>Percobaan / Soal Diskusi</th><th>Pertanyaan Analisis</th></tr></thead>
    <tbody>
      <tr><td>1</td><td>Reaksi 5,4 g logam Aluminium (Ar Al = 27) dengan larutan HCl berlebih menghasilkan AlCl₃ dan gas H₂.</td><td>Tuliskan persamaan reaksi setara dan hitung volume gas H₂ pada keadaan STP (22,4 L/mol).</td></tr>
      <tr><td>2</td><td>Perbandingan batu pualam (CaCO₃) serbuk vs kepingan dalam HCl 1 M.</td><td>Catat waktu habis bereaksi dan jelaskan pengaruh luas permukaan bidang sentuh berdasarkan teori tumbukan.</td></tr>
      <tr><td>3</td><td>Setiap kenaikan suhu 10°C, laju reaksi meningkat 2 kali lipat dari semula.</td><td>Jika pada suhu 25°C reaksi berlangsung selama 48 detik, tentukan lama reaksi pada suhu 55°C.</td></tr>
    </tbody>
  </table>
</body>
</html>`;

function createDefaultMaterials(now = new Date().toISOString()): Material[] {
  return [
    {
      id: 'mat-1',
      title: 'Simulasi Teori Tumbukan & Faktor Laju Reaksi Kimia',
      subjectId: 'sub-kim-xi',
      subjectName: 'Kimia XI · Termokimia, Laju & Asam-Basa',
      className: 'XI MIPA 1',
      type: 'html',
      fileUrl: '',
      fileName: 'simulasi-laju-reaksi-kimia.html',
      htmlContent: LAJU_REAKSI_SIM_HTML,
      coverImage: '/src/assets/images/cover_kimia_titrasi_1795331483382.jpg',
      summary: 'Eksperimen virtual pengaruh konsentrasi HCl, suhu reaksi, luas permukaan CaCO₃, dan katalis terhadap laju pembentukan gas CO₂.',
      createdBy: 'Suharni, S.Pd.',
      createdAt: now,
    },
    {
      id: 'mat-2',
      title: 'Poster Atlas Struktur Atom, Orbital & Ikatan Kimia',
      subjectId: 'sub-kim-x',
      subjectName: 'Kimia X · Struktur Atom & Ikatan Kimia',
      className: 'X MIPA 1',
      type: 'gambar',
      fileUrl: '/src/assets/images/cover_kimia_struktur_1795331483244.jpg',
      fileName: 'poster-struktur-atom-ikatan.jpg',
      coverImage: '/src/assets/images/cover_kimia_struktur_1795331483244.jpg',
      summary: 'Infografis resolusi tinggi lintasan elektron Bohr, geometri molekul kovalen H₂O & CH₄, dan klasifikasi blok s-p-d-f tabel periodik.',
      createdBy: 'Suharni, S.Pd.',
      createdAt: now,
    },
    {
      id: 'mat-3',
      title: 'E-Book Modul Kimia: Termokimia & Perubahan Entalpi (ΔH)',
      subjectId: 'sub-kim-xi',
      subjectName: 'Kimia XI · Termokimia, Laju & Asam-Basa',
      className: 'XI MIPA 1',
      type: 'ebook',
      fileUrl: '',
      fileName: 'modul-kimia-termokimia.html',
      htmlContent: EBOOK_TERMOKIMIA_HTML,
      summary: 'Bahan bacaan lengkap reaksi eksoterm dan endoterm, kalorimetri (q = m·c·ΔT), Hukum Hess, dan energi ikatan rata-rata.',
      createdBy: 'Suharni, S.Pd.',
      createdAt: now,
    },
    {
      id: 'mat-4',
      title: 'Simulasi Laboratorium Virtual: Kurva Titrasi Asam-Basa & pH',
      subjectId: 'sub-kim-xi',
      subjectName: 'Kimia XI · Termokimia, Laju & Asam-Basa',
      className: 'XI MIPA 2',
      type: 'html',
      fileUrl: '',
      fileName: 'simulasi-titrasi-ph.html',
      htmlContent: TITRASI_PH_SIM_HTML,
      coverImage: '/src/assets/images/cover_kimia_titrasi_1795331483382.jpg',
      summary: 'Tambahkan volume NaOH 0,1 M ke dalam HCl 0,1 M untuk mengamati lonjakan pH titik ekuivalen dan perubahan warna indikator PP.',
      createdBy: 'Suharni, S.Pd.',
      createdAt: now,
    },
    {
      id: 'mat-5',
      title: 'Video Konsep Sel Volta, Potensial Elektroda & Elektrolisis',
      subjectId: 'sub-kim-xii',
      subjectName: 'Kimia XII · Sifat Koligatif & Elektrokimia',
      className: 'XII MIPA 1',
      type: 'video',
      fileUrl: 'https://www.youtube.com/watch?v=9V-2v2uE0lM',
      fileName: 'video-elektrokimia-sma',
      coverImage: '/src/assets/images/cover_kimia_titrasi_1795331483382.jpg',
      summary: 'Pembahasan prinsip kerja jembatan garam pada sel Volta Zn-Cu, deret Volta, dan perhitungan hukum Faraday pada elektrolisis.',
      createdBy: 'Suharni, S.Pd.',
      createdAt: now,
    },
    {
      id: 'mat-6',
      title: 'LKPD Praktikum Kimia: Stoikiometri & Laju Reaksi',
      subjectId: 'sub-kim-xi',
      subjectName: 'Kimia XI · Termokimia, Laju & Asam-Basa',
      className: 'XI MIPA 1',
      type: 'dokumen',
      fileUrl: '',
      fileName: 'LKPD-Kimia-Stoikiometri.html',
      htmlContent: LKPD_DOKUMEN_HTML,
      summary: 'Lembar kerja praktikum reaksi CaCO₃ + HCl, perhitungan pereaksi pembatas, dan analisis data kenaikan suhu.',
      createdBy: 'Suharni, S.Pd.',
      createdAt: now,
    },
  ];
}

function createDefaultStore(): StoreData {
  return {
    teacherCredentials: [],
    users: [],
    classes: [],
    subjects: [],
    materials: createDefaultMaterials(),
    quizzes: [],
    results: [],
    sheetsConfig: {
      url: process.env.APPS_SCRIPT_URL?.trim() || '',
      secret: process.env.APPS_SCRIPT_SECRET?.trim() || '',
      lastSyncAt: null,
      lastSyncStatus: 'idle',
      lastSyncMessage: 'Belum terhubung ke Google Apps Script',
    },
  };
}

function loadStore(): StoreData {
  try {
    if (fs.existsSync(STORE_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(STORE_PATH, 'utf8')) as StoreData;
      // Ensure env overrides take precedence when configured
      if (process.env.APPS_SCRIPT_URL?.trim()) {
        parsed.sheetsConfig.url = process.env.APPS_SCRIPT_URL.trim();
      }
      if (process.env.APPS_SCRIPT_SECRET?.trim()) {
        parsed.sheetsConfig.secret = process.env.APPS_SCRIPT_SECRET.trim();
      }
      return parsed;
    }
  } catch (err) {
    console.error('Failed to read store.json, reinitializing:', err);
  }
  const initial = createDefaultStore();
  saveStore(initial);
  return initial;
}

let lastAutoPullAt = 0;
let lastLocalMutationAt = 0;
let activePullPromise: Promise<{ pulled: boolean; error?: string }> | null = null;
const unsyncedMaterialIds = new Set<string>();

const AUTO_PULL_COOLDOWN_MS = 4000;
const AUTO_PULL_STALE_MS = 15000;

function saveStore(data: StoreData, isRemoteSync = false): void {
  fs.writeFileSync(STORE_PATH, JSON.stringify(data, null, 2), 'utf8');
  if (isRemoteSync) {
    lastAutoPullAt = Date.now();
  } else {
    lastLocalMutationAt = Date.now();
  }
}

let store = loadStore();

// ---------------------------------------------------------------------------
// Crypto & Auth Helpers
// ---------------------------------------------------------------------------

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const [salt, hashHex] = stored.split(':');
  if (!salt || !hashHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(hashHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

function safeTimingEqualString(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function signSessionToken(payload: Omit<SessionPayload, 'exp'>, rememberMe = true): string {
  const ttlMs = rememberMe ? 1000 * 60 * 60 * 24 * 30 : 1000 * 60 * 60 * 12; // 30 days or 12 hours
  const full: SessionPayload = {
    ...payload,
    exp: Date.now() + ttlMs,
  };
  const data = Buffer.from(JSON.stringify(full)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifySessionToken(token: string): SessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  if (!safeTimingEqualString(sig, expected)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

function extractBearer(req: Request): SessionPayload | null {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) return null;
  return verifySessionToken(auth.slice(7).trim());
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const session = extractBearer(req);
  if (!session) {
    res.status(401).json({ error: 'Silakan masuk terlebih dahulu.' });
    return;
  }
  req.session = session;
  next();
}

function requireTeacher(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const session = extractBearer(req);
  if (!session) {
    res.status(401).json({ error: 'Sesi tidak ditemukan. Silakan masuk sebagai guru.' });
    return;
  }
  if (session.role !== 'teacher') {
    res.status(403).json({ error: 'Akses khusus akun guru.' });
    return;
  }
  req.session = session;
  next();
}

// ---------------------------------------------------------------------------
// SSRF-Safe Google Apps Script Client
// ---------------------------------------------------------------------------

function validateAppsScriptUrl(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error('Format URL Apps Script tidak valid.');
  }
  if (parsed.protocol !== 'https:') {
    throw new Error('URL Apps Script wajib menggunakan protokol HTTPS.');
  }
  const allowedHosts = new Set(['script.google.com', 'script.googleusercontent.com']);
  if (!allowedHosts.has(parsed.hostname.toLowerCase())) {
    throw new Error('Host URL hanya diperbolehkan script.google.com atau script.googleusercontent.com.');
  }
  if (parsed.hostname.toLowerCase() === 'script.google.com' && !parsed.pathname.startsWith('/macros/')) {
    throw new Error('URL Web App Apps Script harus berawal /macros/s/.../exec.');
  }
  return parsed;
}

function maskUrl(raw: string): string {
  if (!raw) return '';
  try {
    const u = new URL(raw);
    const tail = u.pathname.length > 18 ? `${u.pathname.slice(0, 14)}...${u.pathname.slice(-8)}` : u.pathname;
    return `${u.origin}${tail}`;
  } catch {
    return '***';
  }
}

async function callAppsScriptPost(payload: Record<string, unknown>): Promise<Record<string, unknown>> {
  const target = validateAppsScriptUrl(store.sheetsConfig.url);
  const body = JSON.stringify({
    ...payload,
    secret: store.sheetsConfig.secret || '',
  });
  let response: globalThis.Response;
  try {
    response = await fetch(target.toString(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      redirect: 'follow',
      signal: AbortSignal.timeout(10000),
    });
  } catch (err) {
    if (err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError')) {
      throw new Error('Koneksi ke Google Apps Script melebihi batas waktu (10 detik).');
    }
    throw err;
  }
  const text = await response.text();
  try {
    const json = JSON.parse(text) as Record<string, unknown>;
    if (!json.ok) {
      throw new Error(String(json.error || 'Apps Script mengembalikan error'));
    }
    return json;
  } catch (err) {
    if (err instanceof SyntaxError) {
      throw new Error(`Respon Apps Script bukan JSON valid (HTTP ${response.status}). Pastikan akses Web App diset "Anyone".`);
    }
    throw err;
  }
}

async function callAppsScriptGet(action: string): Promise<Record<string, unknown>> {
  const target = validateAppsScriptUrl(store.sheetsConfig.url);
  target.searchParams.set('action', action);
  if (store.sheetsConfig.secret) {
    target.searchParams.set('secret', store.sheetsConfig.secret);
  }
  let response: globalThis.Response;
  try {
    response = await fetch(target.toString(), {
      method: 'GET',
      redirect: 'follow',
      signal: AbortSignal.timeout(10000),
    });
  } catch (err) {
    if (err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError')) {
      throw new Error('Koneksi ke Google Apps Script melebihi batas waktu (10 detik).');
    }
    throw err;
  }
  const text = await response.text();
  try {
    const json = JSON.parse(text) as Record<string, unknown>;
    if (!json.ok) {
      throw new Error(String(json.error || 'Apps Script mengembalikan error'));
    }
    return json;
  } catch (err) {
    if (err instanceof SyntaxError) {
      throw new Error(`Respon Apps Script bukan JSON valid (HTTP ${response.status}).`);
    }
    throw err;
  }
}

function serializeMaterialForSheets(m: Material) {
  return {
    ...m,
    htmlContent: m.htmlContent && m.htmlContent.length <= 48000 ? m.htmlContent : undefined,
  };
}

async function trySyncItemToSheets(sheet: string, item: unknown): Promise<{ synced: boolean; message?: string }> {
  if (!store.sheetsConfig.url) {
    return { synced: false };
  }
  try {
    await callAppsScriptPost({ action: 'upsert', sheet, item });
    store.sheetsConfig.lastSyncAt = new Date().toISOString();
    store.sheetsConfig.lastSyncStatus = 'ok';
    store.sheetsConfig.lastSyncMessage = `Tersinkron ke sheet ${sheet}`;
    saveStore(store);
    return { synced: true, message: `Tersimpan di Google Sheets (${sheet})` };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Gagal sinkronisasi ke Apps Script';
    store.sheetsConfig.lastSyncStatus = 'error';
    store.sheetsConfig.lastSyncMessage = msg;
    saveStore(store);
    return { synced: false, message: msg };
  }
}

async function tryDeleteFromSheets(sheet: string, id: string): Promise<void> {
  if (!store.sheetsConfig.url) return;
  try {
    await callAppsScriptPost({ action: 'delete', sheet, id });
    store.sheetsConfig.lastSyncAt = new Date().toISOString();
    store.sheetsConfig.lastSyncStatus = 'ok';
    store.sheetsConfig.lastSyncMessage = `Data ${sheet} dihapus di Google Sheets`;
    saveStore(store);
  } catch (err) {
    store.sheetsConfig.lastSyncStatus = 'error';
    store.sheetsConfig.lastSyncMessage = err instanceof Error ? err.message : 'Gagal hapus di Google Sheets';
    saveStore(store);
  }
}

async function pullFromSheetsInternal(options?: {
  force?: boolean;
  silent?: boolean;
}): Promise<{ pulled: boolean; error?: string }> {
  if (!store.sheetsConfig.url) {
    return { pulled: false };
  }
  const force = Boolean(options?.force);
  const silent = Boolean(options?.silent);

  if (activePullPromise) {
    return activePullPromise;
  }

  const now = Date.now();
  if (!force) {
    if (lastAutoPullAt > 0 && now - lastAutoPullAt < AUTO_PULL_COOLDOWN_MS) {
      return { pulled: false };
    }
    if (lastLocalMutationAt > 0 && now - lastLocalMutationAt < AUTO_PULL_COOLDOWN_MS) {
      return { pulled: false };
    }
  }

  activePullPromise = (async () => {
    try {
      const response = await callAppsScriptGet('getAll');
      const data = response.data as Record<string, Array<Record<string, unknown>>> | undefined;
      if (data) {
        if (Array.isArray(data.Users) && data.Users.length > 0) {
          store.users = data.Users.filter((u) => u && u.id && u.name) as unknown as UserAccount[];
        }
        if (Array.isArray(data.Mapel) && data.Mapel.length > 0) {
          store.subjects = data.Mapel.filter((s) => s && s.id && s.name) as unknown as Subject[];
        }
        if (Array.isArray(data.Kelas) && data.Kelas.length > 0) {
          store.classes = data.Kelas
            .filter((c) => c && c.id && c.name)
            .map((c) => ({
              ...(c as unknown as ClassRoom),
              capacity: Number(c.capacity) || 32,
            }));
        }
        if (Array.isArray(data.Materi) && data.Materi.length > 0) {
          const existingById = new Map(store.materials.map((m) => [m.id, m]));
          const pulledMaterials = data.Materi
            .filter((row) => row && row.id && row.title)
            .map((row) => {
              const id = String(row.id);
              const existing = existingById.get(id);
              const rowHtml =
                typeof row.htmlContent === 'string' && row.htmlContent.trim() ? row.htmlContent : undefined;
              const htmlContent = rowHtml || existing?.htmlContent;
              let fileUrl = String(row.fileUrl || existing?.fileUrl || '');
              if (htmlContent && (!fileUrl || fileUrl === `/uploads/${id}.html`)) {
                const diskHtmlPath = path.resolve(UPLOADS_DIR, `${id}.html`);
                if (!fs.existsSync(diskHtmlPath)) {
                  try {
                    fs.writeFileSync(diskHtmlPath, htmlContent, 'utf8');
                    fileUrl = `/uploads/${id}.html`;
                  } catch {
                    // Ignore disk error; htmlContent remains in store
                  }
                }
              }
              const type = String(row.type || existing?.type || 'dokumen') as MaterialType;
              return {
                id,
                title: String(row.title || ''),
                subjectId: String(row.subjectId || 'sub-umum'),
                subjectName: String(row.subjectName || 'Kimia SMA (Umum)'),
                className: String(row.className || 'Semua Kelas'),
                type,
                fileUrl,
                fileName: String(row.fileName || row.title || ''),
                htmlContent,
                coverImage: existing?.coverImage || (type === 'gambar' && fileUrl ? fileUrl : undefined),
                summary: String(row.summary || ''),
                createdBy: String(row.createdBy || 'Guru Pengampu'),
                createdAt: String(row.createdAt || new Date().toISOString()),
              } satisfies Material;
            });

          const pulledIds = new Set(pulledMaterials.map((m) => m.id));
          const preservedLocal = store.materials.filter(
            (m) => !pulledIds.has(m.id) && (/^mat-[1-6]$/.test(m.id) || unsyncedMaterialIds.has(m.id))
          );
          const merged = [...pulledMaterials, ...preservedLocal];
          merged.sort((a, b) => {
            const ta = Date.parse(a.createdAt || '');
            const tb = Date.parse(b.createdAt || '');
            if (!Number.isNaN(tb) && !Number.isNaN(ta) && tb !== ta) {
              return tb - ta;
            }
            return 0;
          });
          store.materials = merged;
        }
        if (Array.isArray(data.Kuis) && data.Kuis.length > 0) {
          store.quizzes = data.Kuis
            .filter((row) => row && row.id && row.title)
            .map((row) => {
              let parsedQuestions: Quiz['questions'] = [];
              try {
                const rawQ =
                  typeof row.questionsJson === 'string' ? JSON.parse(row.questionsJson) : row.questionsJson;
                if (Array.isArray(rawQ)) parsedQuestions = rawQ;
              } catch {
                parsedQuestions = [];
              }
              return {
                id: String(row.id),
                title: String(row.title || ''),
                subjectId: String(row.subjectId || 'sub-umum'),
                subjectName: String(row.subjectName || 'Kimia SMA (Umum)'),
                className: String(row.className || 'Semua Kelas'),
                durationMinutes: Number(row.durationMinutes) || 30,
                passingScore: Number(row.passingScore) || 75,
                questions: parsedQuestions,
                createdBy: String(row.createdBy || 'Guru Pengampu'),
                createdAt: String(row.createdAt || new Date().toISOString()),
              } satisfies Quiz;
            });
        }
        if (Array.isArray(data.HasilEvaluasi) && data.HasilEvaluasi.length > 0) {
          store.results = data.HasilEvaluasi
            .filter((r) => r && r.id)
            .map((r) => ({
              ...(r as unknown as EvaluationResult),
              score: Number(r.score) || 0,
              correctCount: Number(r.correctCount) || 0,
              totalQuestions: Number(r.totalQuestions) || 0,
              timeSpentSec: Number(r.timeSpentSec) || 0,
            }));
        }
      }

      if (typeof response.spreadsheetName === 'string' && response.spreadsheetName) {
        store.sheetsConfig.spreadsheetName = response.spreadsheetName;
      }
      store.sheetsConfig.lastSyncAt = new Date().toISOString();
      store.sheetsConfig.lastSyncStatus = 'ok';
      store.sheetsConfig.lastSyncMessage = 'Data disinkronkan otomatis dari Google Sheets';
      saveStore(store, true);
      return { pulled: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menarik data dari Google Sheets.';
      store.sheetsConfig.lastSyncStatus = 'error';
      store.sheetsConfig.lastSyncMessage = msg;
      saveStore(store, true);
      if (!silent) {
        return { pulled: false, error: msg };
      }
      console.warn('[Sheets Auto-Pull]', msg);
      return { pulled: false, error: msg };
    } finally {
      activePullPromise = null;
    }
  })();

  return activePullPromise;
}

function getSheetsStatusDto(): SheetsStatus {
  return {
    configured: Boolean(store.sheetsConfig.url),
    url: store.sheetsConfig.url || '',
    urlMasked: maskUrl(store.sheetsConfig.url),
    hasSecret: Boolean(store.sheetsConfig.secret),
    lastSyncAt: store.sheetsConfig.lastSyncAt,
    lastSyncStatus: store.sheetsConfig.lastSyncStatus,
    lastSyncMessage: store.sheetsConfig.lastSyncMessage,
    spreadsheetName: store.sheetsConfig.spreadsheetName,
    spreadsheetUrl: store.sheetsConfig.spreadsheetUrl,
  };
}

function buildAnalytics(): AnalyticsSummary {
  const students = store.users.filter((u) => u.role === 'student');
  const results = store.results;
  const totalSubmissions = results.length;
  const avg = totalSubmissions
    ? Math.round((results.reduce((acc, r) => acc + r.score, 0) / totalSubmissions) * 10) / 10
    : 0;
  const passCount = results.filter((r) => r.status === 'Tuntas').length;
  const passRate = totalSubmissions ? Math.round((passCount / totalSubmissions) * 100) : 0;

  const bySubject = store.subjects.map((sub) => {
    const subRes = results.filter((r) => r.subjectId === sub.id);
    const subAvg = subRes.length
      ? Math.round((subRes.reduce((acc, r) => acc + r.score, 0) / subRes.length) * 10) / 10
      : 0;
    const subPass = subRes.length
      ? Math.round((subRes.filter((r) => r.status === 'Tuntas').length / subRes.length) * 100)
      : 0;
    return {
      subjectId: sub.id,
      subjectName: sub.name,
      averageScore: subAvg,
      submissions: subRes.length,
      passRate: subPass,
    };
  });

  const byClass = store.classes.map((cls) => {
    const clsRes = results.filter((r) => r.className === cls.name);
    const clsAvg = clsRes.length
      ? Math.round((clsRes.reduce((acc, r) => acc + r.score, 0) / clsRes.length) * 10) / 10
      : 0;
    const studentCount = students.filter((s) => s.className === cls.name).length;
    return {
      className: cls.name,
      averageScore: clsAvg,
      submissions: clsRes.length,
      studentCount,
    };
  });

  return {
    totalStudents: students.length,
    totalMaterials: store.materials.length,
    totalQuizzes: store.quizzes.length,
    totalSubmissions,
    averageScore: avg,
    passRate,
    bySubject,
    byClass,
  };
}

function sanitizeQuizzesForRole(role: UserRole | null): Quiz[] {
  if (role === 'teacher') return store.quizzes;
  return store.quizzes.map((q) => ({
    ...q,
    questions: q.questions.map(({ id, prompt, options }) => ({
      id,
      prompt,
      options,
    })),
  }));
}

// ---------------------------------------------------------------------------
// Multer Upload Configuration (Strict extension allowlist + confined path)
// ---------------------------------------------------------------------------

const ALLOWED_EXTS = new Set([
  '.pdf', '.epub',
  '.mp4', '.webm', '.mov',
  '.png', '.jpg', '.jpeg', '.webp', '.svg',
  '.html', '.htm',
  '.doc', '.docx', '.ppt', '.pptx', '.xls', '.xlsx', '.txt', '.md',
]);

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const safeExt = ALLOWED_EXTS.has(ext) ? ext : '.bin';
      cb(null, `${crypto.randomUUID()}${safeExt}`);
    },
  }),
  limits: { fileSize: 30 * 1024 * 1024 }, // 30MB max
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_EXTS.has(ext)) {
      cb(new Error(`Format file ${ext || 'tidak dikenal'} tidak didukung.`));
      return;
    }
    cb(null, true);
  },
});

// ---------------------------------------------------------------------------
// Express App Setup
// ---------------------------------------------------------------------------

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '35mb' }));

  // Secure confined uploaded file serving
  app.get('/uploads/:filename', (req, res) => {
    const rawName = path.basename(String(req.params.filename || ''));
    const resolved = path.resolve(UPLOADS_DIR, rawName);
    if (!resolved.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'Berkas tidak ditemukan.' });
      return;
    }
    const ext = path.extname(resolved).toLowerCase();
    if (ext === '.html' || ext === '.htm' || ext === '.svg') {
      res.setHeader('Content-Security-Policy', 'sandbox allow-scripts');
      res.setHeader('X-Content-Type-Options', 'nosniff');
    }
    res.sendFile(resolved);
  });

  // Auth status
  app.get('/api/auth/status', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const session = extractBearer(req);
    const hasEnvPasscode = Boolean(process.env.TEACHER_PASSCODE?.trim());
    const needsFirstRunSetup = !hasEnvPasscode && store.teacherCredentials.length === 0;
    res.json({
      session,
      hasEnvPasscode,
      needsFirstRunSetup,
    });
  });

  // First-run teacher setup (locks once claimed or if TEACHER_PASSCODE env is configured)
  app.post('/api/auth/teacher/setup', async (req, res) => {
    const hasEnvPasscode = Boolean(process.env.TEACHER_PASSCODE?.trim());
    if (hasEnvPasscode || store.teacherCredentials.length > 0) {
      res.status(409).json({ error: 'Akun guru utama sudah terdaftar. Gunakan formulir Masuk Guru.' });
      return;
    }
    const { name, email, nip, password } = req.body as Record<string, string>;
    if (!name?.trim() || !email?.trim() || !password || password.length < 6) {
      res.status(400).json({ error: 'Nama, email, dan kata sandi (min. 6 karakter) wajib diisi.' });
      return;
    }
    const id = `usr-t-${crypto.randomUUID().slice(0, 8)}`;
    const cred: TeacherCredential = {
      id,
      name: name.trim(),
      identifier: (nip || '198501012010011001').trim(),
      email: email.trim().toLowerCase(),
      passwordHash: hashPassword(password),
      createdAt: new Date().toISOString(),
    };
    const userAccount: UserAccount = {
      id,
      role: 'teacher',
      name: cred.name,
      identifier: cred.identifier,
      className: 'Pengampu',
      email: cred.email,
      createdAt: cred.createdAt,
    };
    store.teacherCredentials.push(cred);
    store.users.unshift(userAccount);
    saveStore(store);
    void trySyncItemToSheets('Users', userAccount);

    const remember = (req.body as { rememberMe?: boolean }).rememberMe !== false;
    const token = signSessionToken({
      sub: userAccount.id,
      role: 'teacher',
      name: userAccount.name,
      identifier: userAccount.identifier,
      className: userAccount.className,
      email: userAccount.email,
    }, remember);
    res.json({ token, user: userAccount });
  });

  // Teacher Login
  app.post('/api/auth/teacher/login', async (req, res) => {
    const { email, password, name, nip, rememberMe } = req.body as {
      email?: string;
      password?: string;
      name?: string;
      nip?: string;
      rememberMe?: boolean;
    };
    const envPasscode = process.env.TEACHER_PASSCODE?.trim();

    if (!password) {
      res.status(400).json({ error: 'Kata sandi atau kode akses guru wajib diisi.' });
      return;
    }

    let matchedTeacher: UserAccount | null = null;

    if (envPasscode && safeTimingEqualString(password, envPasscode)) {
      const normalizedEmail = (email || 'guru@sma.sch.id').trim().toLowerCase();
      const existing = store.users.find((u) => u.role === 'teacher' && u.email === normalizedEmail);
      if (existing) {
        matchedTeacher = existing;
      } else {
        matchedTeacher = {
          id: `usr-t-${crypto.randomUUID().slice(0, 8)}`,
          role: 'teacher',
          name: (name || 'Guru Pengampu').trim(),
          identifier: (nip || 'NIP-GURU').trim(),
          className: 'Pengampu',
          email: normalizedEmail,
          createdAt: new Date().toISOString(),
        };
        store.users.unshift(matchedTeacher);
        saveStore(store);
        void trySyncItemToSheets('Users', matchedTeacher);
      }
    } else {
      const normalizedEmail = (email || '').trim().toLowerCase();
      const cred = store.teacherCredentials.find((c) => c.email === normalizedEmail);
      if (!cred || !verifyPassword(password, cred.passwordHash)) {
        res.status(401).json({ error: 'Email atau kata sandi guru tidak sesuai.' });
        return;
      }
      matchedTeacher = store.users.find((u) => u.id === cred.id) || {
        id: cred.id,
        role: 'teacher',
        name: cred.name,
        identifier: cred.identifier,
        className: 'Pengampu',
        email: cred.email,
        createdAt: cred.createdAt,
      };
    }

    const token = signSessionToken({
      sub: matchedTeacher.id,
      role: 'teacher',
      name: matchedTeacher.name,
      identifier: matchedTeacher.identifier,
      className: matchedTeacher.className,
      email: matchedTeacher.email,
    }, rememberMe !== false);
    res.json({ token, user: matchedTeacher });
  });

  // Student Login / Registration (Records to Users & syncs to Google Sheets)
  app.post('/api/auth/student/login', async (req, res) => {
    const { name, nis, className, email, rememberMe } = req.body as {
      name?: string;
      nis?: string;
      className?: string;
      email?: string;
      rememberMe?: boolean;
    };
    if (!name?.trim() || !nis?.trim() || !className?.trim()) {
      res.status(400).json({ error: 'Nama lengkap, NIS, dan kelas wajib diisi.' });
      return;
    }
    const cleanNis = nis.trim();
    const existing = store.users.find((u) => u.role === 'student' && u.identifier === cleanNis);
    let student: UserAccount;
    if (existing) {
      existing.name = name.trim();
      existing.className = className.trim();
      if (email?.trim()) existing.email = email.trim().toLowerCase();
      student = existing;
    } else {
      student = {
        id: `usr-s-${crypto.randomUUID().slice(0, 8)}`,
        role: 'student',
        name: name.trim(),
        identifier: cleanNis,
        className: className.trim(),
        email: (email || `${cleanNis}@siswa.sch.id`).trim().toLowerCase(),
        createdAt: new Date().toISOString(),
      };
      store.users.unshift(student);
    }
    saveStore(store);
    const syncInfo = await trySyncItemToSheets('Users', student);

    const token = signSessionToken({
      sub: student.id,
      role: 'student',
      name: student.name,
      identifier: student.identifier,
      className: student.className,
      email: student.email,
    }, rememberMe !== false);
    res.json({ token, user: student, sheetsSynced: syncInfo.synced });
  });

  // Bootstrap curriculum data (auto-pulls from Google Sheets when configured)
  app.get('/api/bootstrap', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (store.sheetsConfig.url) {
      const wantsSync = req.query.sync === '1' || lastAutoPullAt === 0 || Date.now() - lastAutoPullAt > AUTO_PULL_STALE_MS;
      if (wantsSync) {
        await pullFromSheetsInternal({ silent: true });
      }
    }

    const session = extractBearer(req);
    const role = session?.role || null;
    const isTeacher = role === 'teacher';

    res.json({
      appUrl: process.env.APP_URL?.trim() || '',
      classes: store.classes,
      subjects: store.subjects,
      materials: store.materials,
      quizzes: sanitizeQuizzesForRole(role),
      users: isTeacher ? store.users : [],
      results: isTeacher
        ? store.results
        : session
          ? store.results.filter((r) => r.studentId === session.sub || r.studentNis === session.identifier)
          : [],
      analytics: isTeacher ? buildAnalytics() : null,
      sheetsStatus: isTeacher
        ? getSheetsStatusDto()
        : {
            configured: Boolean(store.sheetsConfig.url),
            lastSyncAt: store.sheetsConfig.lastSyncAt,
            lastSyncStatus: store.sheetsConfig.lastSyncStatus,
          },
    });
  });

  // Teacher CRUD: Subjects (Mapel)
  app.post('/api/subjects', requireTeacher, async (req: AuthenticatedRequest, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const rawCode = typeof body.code === 'string' ? body.code.trim() : '';
    const rawName = typeof body.name === 'string' ? body.name.trim() : '';
    const rawGrade = typeof body.gradeLevel === 'string' ? body.gradeLevel.trim() : 'Semua';
    const rawTeacher = typeof body.teacherName === 'string' ? body.teacherName.trim() : '';
    const rawDesc = typeof body.description === 'string' ? body.description.trim() : '';

    if (!rawCode || !rawName) {
      res.status(400).json({ error: 'Kode dan nama mata pelajaran wajib diisi.' });
      return;
    }
    const item: Subject = {
      id: `sub-${crypto.randomUUID().slice(0, 8)}`,
      code: rawCode.toUpperCase(),
      name: rawName,
      gradeLevel: (['X', 'XI', 'XII', 'Semua'].includes(rawGrade) ? rawGrade : 'Semua') as Subject['gradeLevel'],
      teacherName: rawTeacher || req.session?.name || 'Guru Pengampu',
      description: rawDesc,
      createdAt: new Date().toISOString(),
    };
    store.subjects.push(item);
    saveStore(store);
    const syncInfo = await trySyncItemToSheets('Mapel', item);
    res.status(201).json({ subject: item, sheetsSynced: syncInfo.synced, sheetsMessage: syncInfo.message });
  });

  app.delete('/api/subjects/:id', requireTeacher, async (req, res) => {
    const id = String(req.params.id);
    store.subjects = store.subjects.filter((s) => s.id !== id);
    saveStore(store);
    void tryDeleteFromSheets('Mapel', id);
    res.json({ ok: true });
  });

  // Teacher CRUD: Classes (Kelas)
  app.post('/api/classes', requireTeacher, async (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const { name, gradeLevel, homeroomTeacher, academicYear, capacity } = body;
    if (typeof name !== 'string' || !name.trim()) {
      res.status(400).json({ error: 'Nama kelas wajib diisi.' });
      return;
    }
    const cleanHomeroom = typeof homeroomTeacher === 'string' && homeroomTeacher.trim()
      ? homeroomTeacher.trim()
      : 'Wali Kelas';
    const cleanYear = typeof academicYear === 'string' && academicYear.trim()
      ? academicYear.trim()
      : '2026/2027';
    const item: ClassRoom = {
      id: `cls-${crypto.randomUUID().slice(0, 8)}`,
      name: name.trim(),
      gradeLevel: (['X', 'XI', 'XII'].includes(String(gradeLevel)) ? String(gradeLevel) : 'X') as ClassRoom['gradeLevel'],
      homeroomTeacher: cleanHomeroom,
      academicYear: cleanYear,
      capacity: Math.max(1, Math.min(60, Number(capacity) || 32)),
    };
    store.classes.push(item);
    saveStore(store);
    const syncInfo = await trySyncItemToSheets('Kelas', item);
    res.status(201).json({ classRoom: item, sheetsSynced: syncInfo.synced, sheetsMessage: syncInfo.message });
  });

  app.delete('/api/classes/:id', requireTeacher, async (req, res) => {
    const id = String(req.params.id);
    store.classes = store.classes.filter((c) => c.id !== id);
    saveStore(store);
    void tryDeleteFromSheets('Kelas', id);
    res.json({ ok: true });
  });

  // Teacher CRUD: Students (Siswa -> Users sheet)
  app.post('/api/students', requireTeacher, async (req, res) => {
    const { name, nis, className, email } = req.body as Record<string, string>;
    if (!name?.trim() || !nis?.trim() || !className?.trim()) {
      res.status(400).json({ error: 'Nama lengkap, NIS, dan kelas siswa wajib diisi.' });
      return;
    }
    const cleanNis = nis.trim();
    const duplicate = store.users.find((u) => u.role === 'student' && u.identifier === cleanNis);
    if (duplicate) {
      res.status(409).json({ error: `Siswa dengan NIS ${cleanNis} sudah terdaftar (${duplicate.name}).` });
      return;
    }
    const student: UserAccount = {
      id: `usr-s-${crypto.randomUUID().slice(0, 8)}`,
      role: 'student',
      name: name.trim(),
      identifier: cleanNis,
      className: className.trim(),
      email: (email?.trim() || `${cleanNis}@siswa.sch.id`).toLowerCase(),
      createdAt: new Date().toISOString(),
    };
    store.users.push(student);
    saveStore(store);
    const syncInfo = await trySyncItemToSheets('Users', student);
    res.status(201).json({ student, sheetsSynced: syncInfo.synced, sheetsMessage: syncInfo.message });
  });

  app.delete('/api/students/:id', requireTeacher, async (req, res) => {
    const id = String(req.params.id);
    const target = store.users.find((u) => u.id === id && u.role === 'student');
    if (!target) {
      res.status(404).json({ error: 'Data siswa tidak ditemukan.' });
      return;
    }
    store.users = store.users.filter((u) => u.id !== id);
    saveStore(store);
    void tryDeleteFromSheets('Users', id);
    res.json({ ok: true });
  });

  // Teacher File Upload (E-Book, Video, Gambar, HTML, Dokumen)
  app.post('/api/upload', requireTeacher, (req, res) => {
    upload.single('file')(req, res, (err) => {
      if (err) {
        res.status(400).json({ error: err.message || 'Gagal mengunggah berkas.' });
        return;
      }
      if (!req.file) {
        res.status(400).json({ error: 'Tidak ada berkas yang dipilih.' });
        return;
      }
      const ext = path.extname(req.file.originalname).toLowerCase();
      let htmlContent: string | undefined;
      if (ext === '.html' || ext === '.htm') {
        try {
          htmlContent = fs.readFileSync(req.file.path, 'utf8');
        } catch {
          htmlContent = undefined;
        }
      }
      res.json({
        fileUrl: `/uploads/${req.file.filename}`,
        fileName: req.file.originalname,
        size: req.file.size,
        htmlContent,
      });
    });
  });

  // Teacher CRUD: Materials
  app.post('/api/materials', requireTeacher, async (req: AuthenticatedRequest, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const rawTitle = typeof body.title === 'string' ? body.title.trim() : '';
    const rawSubjectId = typeof body.subjectId === 'string' ? body.subjectId.trim() : '';
    const rawSubjectName = typeof body.subjectName === 'string' ? body.subjectName.trim() : '';
    const rawClassName = typeof body.className === 'string' ? body.className.trim() : '';
    const rawType = typeof body.type === 'string' ? body.type.trim() : '';
    const rawFileUrl = typeof body.fileUrl === 'string' ? body.fileUrl.trim() : '';
    const rawFileName = typeof body.fileName === 'string' ? body.fileName.trim() : '';
    const rawHtmlContent = typeof body.htmlContent === 'string' ? body.htmlContent : '';
    const rawSummary = typeof body.summary === 'string' ? body.summary.trim() : '';

    const validTypes: MaterialType[] = ['ebook', 'video', 'gambar', 'html', 'dokumen'];
    if (!rawTitle || !validTypes.includes(rawType as MaterialType)) {
      res.status(400).json({ error: 'Judul dan tipe materi wajib diisi.' });
      return;
    }

    const matchedSubject = rawSubjectId ? store.subjects.find((s) => s.id === rawSubjectId) : undefined;
    const resolvedSubjectId = matchedSubject?.id || rawSubjectId || 'sub-umum';
    const resolvedSubjectName = matchedSubject?.name || rawSubjectName || 'Kimia SMA (Umum)';

    if (rawSubjectId && rawSubjectId !== 'sub-umum' && !matchedSubject && store.subjects.length > 0 && !rawSubjectName) {
      res.status(404).json({ error: 'Mata pelajaran tidak ditemukan.' });
      return;
    }

    // Validate & normalize external URL if provided (allow /uploads/... or /src/assets/... or http(s)://)
    let cleanUrl = rawFileUrl;
    if (cleanUrl && !cleanUrl.startsWith('/uploads/') && !cleanUrl.startsWith('/src/assets/')) {
      if (!/^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(cleanUrl) && cleanUrl.includes('.') && !/\s/.test(cleanUrl)) {
        cleanUrl = `https://${cleanUrl}`;
      }
      try {
        const parsed = new URL(cleanUrl);
        if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
          res.status(400).json({ error: 'URL materi hanya boleh menggunakan http/https.' });
          return;
        }
      } catch {
        res.status(400).json({ error: 'Format URL materi tidak valid. Awali dengan https:// atau unggah berkas.' });
        return;
      }
    }

    const materialId = `mat-${crypto.randomUUID().slice(0, 8)}`;
    const cleanHtml = rawHtmlContent.trim() ? rawHtmlContent : undefined;

    if (cleanHtml && !cleanUrl) {
      try {
        const autoHtmlFilename = `${materialId}.html`;
        fs.writeFileSync(path.resolve(UPLOADS_DIR, autoHtmlFilename), cleanHtml, 'utf8');
        cleanUrl = `/uploads/${autoHtmlFilename}`;
      } catch {
        // Keep cleanUrl empty if disk write fails; htmlContent is still persisted in store.json
      }
    }

    const item: Material = {
      id: materialId,
      title: rawTitle,
      subjectId: resolvedSubjectId,
      subjectName: resolvedSubjectName,
      className: rawClassName || 'Semua Kelas',
      type: rawType as MaterialType,
      fileUrl: cleanUrl,
      fileName: rawFileName || (cleanHtml ? `${rawTitle}.html` : rawTitle),
      htmlContent: cleanHtml,
      coverImage: rawType === 'gambar' && cleanUrl ? cleanUrl : undefined,
      summary: rawSummary,
      createdBy: req.session?.name || 'Guru Pengampu',
      createdAt: new Date().toISOString(),
    };
    store.materials.unshift(item);
    saveStore(store);

    const syncInfo = await trySyncItemToSheets('Materi', serializeMaterialForSheets(item));
    if (!syncInfo.synced) {
      unsyncedMaterialIds.add(item.id);
    } else {
      unsyncedMaterialIds.delete(item.id);
    }
    res.status(201).json({ material: item, sheetsSynced: syncInfo.synced, sheetsMessage: syncInfo.message });
  });

  app.put('/api/materials/:id', requireTeacher, async (req: AuthenticatedRequest, res) => {
    const id = String(req.params.id);
    const idx = store.materials.findIndex((m) => m.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Materi tidak ditemukan.' });
      return;
    }

    const existing = store.materials[idx];
    const body = (req.body || {}) as Record<string, unknown>;
    const rawTitle = typeof body.title === 'string' ? body.title.trim() : '';
    const rawSubjectId = typeof body.subjectId === 'string' ? body.subjectId.trim() : existing.subjectId;
    const rawSubjectName = typeof body.subjectName === 'string' ? body.subjectName.trim() : '';
    const rawClassName = typeof body.className === 'string' ? body.className.trim() : existing.className;
    const rawType = typeof body.type === 'string' ? body.type.trim() : existing.type;
    const rawFileUrl = typeof body.fileUrl === 'string' ? body.fileUrl.trim() : '';
    const rawFileName = typeof body.fileName === 'string' ? body.fileName.trim() : '';
    const rawHtmlContent = typeof body.htmlContent === 'string' ? body.htmlContent : '';
    const rawSummary = typeof body.summary === 'string' ? body.summary.trim() : '';

    const validTypes: MaterialType[] = ['ebook', 'video', 'gambar', 'html', 'dokumen'];
    if (!rawTitle || !validTypes.includes(rawType as MaterialType)) {
      res.status(400).json({ error: 'Judul dan tipe materi wajib diisi.' });
      return;
    }

    const matchedSubject = rawSubjectId ? store.subjects.find((s) => s.id === rawSubjectId) : undefined;
    const resolvedSubjectId = matchedSubject?.id || rawSubjectId || 'sub-umum';
    const resolvedSubjectName =
      matchedSubject?.name ||
      rawSubjectName ||
      (resolvedSubjectId === existing.subjectId ? existing.subjectName : 'Kimia SMA (Umum)');

    let cleanUrl = rawFileUrl;
    if (cleanUrl && !cleanUrl.startsWith('/uploads/') && !cleanUrl.startsWith('/src/assets/')) {
      if (!/^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(cleanUrl) && cleanUrl.includes('.') && !/\s/.test(cleanUrl)) {
        cleanUrl = `https://${cleanUrl}`;
      }
      try {
        const parsed = new URL(cleanUrl);
        if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
          res.status(400).json({ error: 'URL materi hanya boleh menggunakan http/https.' });
          return;
        }
      } catch {
        res.status(400).json({ error: 'Format URL materi tidak valid. Awali dengan https:// atau unggah berkas.' });
        return;
      }
    }

    const cleanHtml = rawHtmlContent.trim() ? rawHtmlContent : undefined;
    if (cleanHtml && (!cleanUrl || cleanUrl === `/uploads/${id}.html`)) {
      try {
        const autoHtmlFilename = `${id}.html`;
        fs.writeFileSync(path.resolve(UPLOADS_DIR, autoHtmlFilename), cleanHtml, 'utf8');
        cleanUrl = `/uploads/${autoHtmlFilename}`;
      } catch {
        // Keep cleanUrl as-is if disk write fails; htmlContent is still persisted in store.json
      }
    }

    const updated: Material = {
      ...existing,
      title: rawTitle,
      subjectId: resolvedSubjectId,
      subjectName: resolvedSubjectName,
      className: rawClassName || 'Semua Kelas',
      type: rawType as MaterialType,
      fileUrl: cleanUrl,
      fileName: rawFileName || (cleanHtml ? `${rawTitle}.html` : rawTitle),
      htmlContent: cleanHtml,
      coverImage:
        rawType === 'gambar'
          ? cleanUrl || existing.coverImage
          : existing.coverImage && existing.type === rawType
            ? existing.coverImage
            : undefined,
      summary: rawSummary,
    };

    store.materials[idx] = updated;
    saveStore(store);

    const syncInfo = await trySyncItemToSheets('Materi', serializeMaterialForSheets(updated));
    if (!syncInfo.synced) {
      unsyncedMaterialIds.add(updated.id);
    } else {
      unsyncedMaterialIds.delete(updated.id);
    }
    res.json({ material: updated, sheetsSynced: syncInfo.synced, sheetsMessage: syncInfo.message });
  });

  app.delete('/api/materials/:id', requireTeacher, async (req, res) => {
    const id = String(req.params.id);
    unsyncedMaterialIds.delete(id);
    store.materials = store.materials.filter((m) => m.id !== id);
    saveStore(store);
    void tryDeleteFromSheets('Materi', id);
    res.json({ ok: true });
  });

  // Teacher CRUD: Quizzes
  app.post('/api/quizzes', requireTeacher, async (req: AuthenticatedRequest, res) => {
    const { title, subjectId, className, durationMinutes, passingScore, questions } = req.body as {
      title?: string;
      subjectId?: string;
      className?: string;
      durationMinutes?: number;
      passingScore?: number;
      questions?: Array<{ prompt: string; options: string[]; correctIndex: number; explanation?: string }>;
    };

    if (!title?.trim() || !subjectId || !Array.isArray(questions) || questions.length === 0) {
      res.status(400).json({ error: 'Judul kuis, mapel, dan minimal 1 soal wajib diisi.' });
      return;
    }
    const subject = store.subjects.find((s) => s.id === subjectId);
    if (!subject) {
      res.status(404).json({ error: 'Mata pelajaran tidak ditemukan.' });
      return;
    }

    const sanitizedQuestions = questions.map((q, idx) => {
      if (!q.prompt?.trim() || !Array.isArray(q.options) || q.options.length < 2) {
        throw new Error(`Soal nomor ${idx + 1} belum lengkap.`);
      }
      const cIdx = Number(q.correctIndex);
      if (Number.isNaN(cIdx) || cIdx < 0 || cIdx >= q.options.length) {
        throw new Error(`Kunci jawaban soal nomor ${idx + 1} tidak valid.`);
      }
      return {
        id: `q-${crypto.randomUUID().slice(0, 6)}`,
        prompt: q.prompt.trim(),
        options: q.options.map((o) => String(o).trim()),
        correctIndex: cIdx,
        explanation: (q.explanation || 'Jawaban benar sesuai konsep materi.').trim(),
      };
    });

    const quiz: Quiz = {
      id: `quiz-${crypto.randomUUID().slice(0, 8)}`,
      title: title.trim(),
      subjectId: subject.id,
      subjectName: subject.name,
      className: (className || 'Semua Kelas').trim(),
      durationMinutes: Math.max(1, Math.min(120, Number(durationMinutes) || 10)),
      passingScore: Math.max(0, Math.min(100, Number(passingScore) || 75)),
      questions: sanitizedQuestions,
      createdBy: req.session?.name || 'Guru Pengampu',
      createdAt: new Date().toISOString(),
    };
    store.quizzes.unshift(quiz);
    saveStore(store);

    const sheetRow = {
      id: quiz.id,
      title: quiz.title,
      subjectId: quiz.subjectId,
      subjectName: quiz.subjectName,
      className: quiz.className,
      durationMinutes: quiz.durationMinutes,
      passingScore: quiz.passingScore,
      questionsJson: JSON.stringify(quiz.questions),
      createdBy: quiz.createdBy,
      createdAt: quiz.createdAt,
    };
    const syncInfo = await trySyncItemToSheets('Kuis', sheetRow);
    res.status(201).json({ quiz, sheetsSynced: syncInfo.synced, sheetsMessage: syncInfo.message });
  });

  app.delete('/api/quizzes/:id', requireTeacher, async (req, res) => {
    const id = String(req.params.id);
    store.quizzes = store.quizzes.filter((q) => q.id !== id);
    saveStore(store);
    void tryDeleteFromSheets('Kuis', id);
    res.json({ ok: true });
  });

  // Real-time Server-Side Quiz Grading & Evaluation Logging
  app.post('/api/quizzes/:id/submit', requireAuth, async (req: AuthenticatedRequest, res) => {
    const quizId = String(req.params.id);
    const quiz = store.quizzes.find((q) => q.id === quizId);
    if (!quiz) {
      res.status(404).json({ error: 'Kuis tidak ditemukan.' });
      return;
    }

    const { answers, timeSpentSec } = req.body as {
      answers?: Record<string, number>;
      timeSpentSec?: number;
    };
    if (!answers || typeof answers !== 'object') {
      res.status(400).json({ error: 'Jawaban kuis tidak valid.' });
      return;
    }

    let correctCount = 0;
    const review = quiz.questions.map((q) => {
      const selected = typeof answers[q.id] === 'number' ? answers[q.id] : -1;
      const correct = typeof q.correctIndex === 'number' ? q.correctIndex : 0;
      const isCorrect = selected === correct;
      if (isCorrect) correctCount++;
      return {
        questionId: q.id,
        prompt: q.prompt,
        selectedIndex: selected,
        correctIndex: correct,
        isCorrect,
        explanation: q.explanation || '',
        options: q.options,
      };
    });

    const totalQuestions = quiz.questions.length;
    const score = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;
    const status: EvaluationResult['status'] = score >= quiz.passingScore ? 'Tuntas' : 'Remedial';

    const session = req.session!;
    const result: EvaluationResult = {
      id: `eval-${crypto.randomUUID().slice(0, 8)}`,
      studentId: session.sub,
      studentName: session.name,
      studentNis: session.identifier,
      className: session.className === 'Pengampu' ? quiz.className : session.className,
      subjectId: quiz.subjectId,
      subjectName: quiz.subjectName,
      quizId: quiz.id,
      quizTitle: quiz.title,
      score,
      correctCount,
      totalQuestions,
      timeSpentSec: Math.max(1, Number(timeSpentSec) || 60),
      status,
      submittedAt: new Date().toISOString(),
    };

    store.results.unshift(result);
    saveStore(store);

    const syncInfo = await trySyncItemToSheets('HasilEvaluasi', result);
    const feedback: QuizSubmissionFeedback = {
      result,
      review,
      sheetsSynced: syncInfo.synced,
      sheetsMessage: syncInfo.message,
    };
    res.json(feedback);
  });

  // Teacher Analytics Endpoint
  app.get('/api/analytics', requireTeacher, (_req, res) => {
    res.json({
      analytics: buildAnalytics(),
      results: store.results,
      users: store.users,
    });
  });

  // Google Apps Script & Google Sheets Integration Routes (Teacher only)
  app.post('/api/sheets/config', requireTeacher, (req, res) => {
    const { url, secret, clear } = req.body as { url?: string; secret?: string; clear?: boolean };
    if (clear) {
      store.sheetsConfig.url = '';
      store.sheetsConfig.secret = '';
      store.sheetsConfig.lastSyncStatus = 'idle';
      store.sheetsConfig.lastSyncMessage = 'Integrasi diputuskan oleh guru.';
      saveStore(store);
      res.json({ status: getSheetsStatusDto() });
      return;
    }

    const cleanUrl = (url || '').trim();
    if (!cleanUrl) {
      if (store.sheetsConfig.url) {
        if (typeof secret === 'string' && secret.trim()) {
          store.sheetsConfig.secret = secret.trim();
          saveStore(store);
          res.json({ status: getSheetsStatusDto() });
          return;
        }
        res.status(400).json({ error: 'Masukkan URL Web App Apps Script atau klik Putuskan Koneksi.' });
        return;
      }
      res.status(400).json({ error: 'URL Web App Apps Script wajib diisi.' });
      return;
    }

    try {
      validateAppsScriptUrl(cleanUrl);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'URL tidak valid.' });
      return;
    }

    store.sheetsConfig.url = cleanUrl;
    if (typeof secret === 'string' && secret.trim()) {
      store.sheetsConfig.secret = secret.trim();
    }
    store.sheetsConfig.lastSyncStatus = 'idle';
    store.sheetsConfig.lastSyncMessage = 'Konfigurasi tersimpan, siap diuji.';
    saveStore(store);
    res.json({ status: getSheetsStatusDto() });
  });

  app.post('/api/sheets/test', requireTeacher, async (_req, res) => {
    if (!store.sheetsConfig.url) {
      res.status(400).json({ error: 'Masukkan URL Web App Apps Script terlebih dahulu.' });
      return;
    }
    try {
      const info = await callAppsScriptPost({ action: 'init' });
      store.sheetsConfig.lastSyncAt = new Date().toISOString();
      store.sheetsConfig.lastSyncStatus = 'ok';
      store.sheetsConfig.spreadsheetName = String(info.spreadsheetName || 'Google Sheets LenteraSMA');
      store.sheetsConfig.spreadsheetUrl = String(info.spreadsheetUrl || '');
      store.sheetsConfig.lastSyncMessage = `Terhubung ke "${store.sheetsConfig.spreadsheetName}"`;
      saveStore(store);
      res.json({ status: getSheetsStatusDto(), info });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal terhubung ke Apps Script.';
      store.sheetsConfig.lastSyncStatus = 'error';
      store.sheetsConfig.lastSyncMessage = msg;
      saveStore(store);
      res.status(502).json({ error: msg, status: getSheetsStatusDto() });
    }
  });

  app.post('/api/sheets/sync-all', requireTeacher, async (_req, res) => {
    if (!store.sheetsConfig.url) {
      res.status(400).json({ error: 'URL Web App Apps Script belum dikonfigurasi.' });
      return;
    }
    try {
      const payload = {
        Users: store.users,
        Mapel: store.subjects,
        Kelas: store.classes,
        Materi: store.materials.map(serializeMaterialForSheets),
        Kuis: store.quizzes.map((q) => ({
          id: q.id,
          title: q.title,
          subjectId: q.subjectId,
          subjectName: q.subjectName,
          className: q.className,
          durationMinutes: q.durationMinutes,
          passingScore: q.passingScore,
          questionsJson: JSON.stringify(q.questions),
          createdBy: q.createdBy,
          createdAt: q.createdAt,
        })),
        HasilEvaluasi: store.results,
      };
      const result = await callAppsScriptPost({ action: 'syncAll', payload });
      unsyncedMaterialIds.clear();
      store.sheetsConfig.lastSyncAt = new Date().toISOString();
      store.sheetsConfig.lastSyncStatus = 'ok';
      store.sheetsConfig.spreadsheetName = String(result.spreadsheetName || store.sheetsConfig.spreadsheetName || '');
      store.sheetsConfig.spreadsheetUrl = String(result.spreadsheetUrl || store.sheetsConfig.spreadsheetUrl || '');
      store.sheetsConfig.lastSyncMessage = 'Seluruh data pengguna, kurikulum & nilai tersinkron ke Google Sheets';
      saveStore(store);
      res.json({ status: getSheetsStatusDto(), result });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal sinkronisasi massal.';
      store.sheetsConfig.lastSyncStatus = 'error';
      store.sheetsConfig.lastSyncMessage = msg;
      saveStore(store);
      res.status(502).json({ error: msg, status: getSheetsStatusDto() });
    }
  });

  app.post('/api/sheets/pull', requireTeacher, async (_req, res) => {
    if (!store.sheetsConfig.url) {
      res.status(400).json({ error: 'URL Web App Apps Script belum dikonfigurasi.' });
      return;
    }
    const outcome = await pullFromSheetsInternal({ force: true, silent: false });
    if (outcome.error) {
      res.status(502).json({ error: outcome.error, status: getSheetsStatusDto() });
      return;
    }
    store.sheetsConfig.lastSyncMessage = 'Data berhasil ditarik dari Google Sheets';
    saveStore(store, true);
    res.json({
      status: getSheetsStatusDto(),
      analytics: buildAnalytics(),
    });
  });

  // Vite / Static Middleware
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Portal Bahan Ajar Suharni, S.Pd server running at http://0.0.0.0:${PORT}`);
    if (store.sheetsConfig.url) {
      void pullFromSheetsInternal({ force: true, silent: true });
    }
  });
}

startServer();
