// ค่า K
const K_constant = 12.5;
let historyLogs = [];
let currentCalculatedData = null;

let isForwardMode = true;

function toggleTheme() {
  document.documentElement.classList.toggle("dark");
}
// แยกเศษส่วน Shutter
function parseFraction(str) {
  if (!str) return NaN;
  if (str.includes("/")) {
    const parts = str.split("/");

    return parseFloat(parts[0]) / parseFloat(parts[1]);
  }
  return parseFloat(str);
}

function toggleCalcMode() {
  isForwardMode = !isForwardMode;

  const switchBg = document.getElementById("switchBg");
  const txtFStop = document.getElementById("txtModeFStop");
  const txtLux = document.getElementById("txtModeLux");

  const boxFStop = document.getElementById("boxInputFStop");
  const boxLux = document.getElementById("boxInputLux");
  const outFwd = document.getElementById("outPanelForward");
  const outInv = document.getElementById("outPanelInverse");

  if (isForwardMode) {
    switchBg.style.transform = "translateX(0)";
    txtFStop.classList.replace("text-slate-500", "text-white");
    txtFStop.classList.remove("dark:text-slate-400");
    txtLux.classList.replace("text-white", "text-slate-500");
    txtLux.classList.add("dark:text-slate-400");

    boxFStop.classList.remove("hidden");
    boxLux.classList.add("hidden");

    outFwd.classList.remove("hidden");
    outInv.classList.add("hidden");
  } else {
    switchBg.style.transform = "translateX(100%)";
    txtLux.classList.replace("text-slate-500", "text-white");
    txtLux.classList.remove("dark:text-slate-400");
    txtFStop.classList.replace("text-white", "text-slate-500");
    txtFStop.classList.add("dark:text-slate-400");

    boxFStop.classList.add("hidden");
    boxLux.classList.remove("hidden");

    outFwd.classList.add("hidden");
    outInv.classList.remove("hidden");
  }
  calculateAll();
}

function calculateAll() {
  const t_str = document.getElementById("inputT").value;
  const S_str = document.getElementById("inputS").value;
  const t_shutter = parseFraction(t_str);
  const S_iso = parseFloat(S_str);
  const outL = document.getElementById("outL");

  let n_aperture, lux_calibrated, fc_calibrated, ev_final, ev_2digits;

  if (isForwardMode) {
    n_aperture = parseFloat(document.getElementById("inputN").value);
    if (
      isNaN(n_aperture) ||
      isNaN(t_shutter) ||
      isNaN(S_iso) ||
      n_aperture <= 0 ||
      t_shutter <= 0 ||
      S_iso <= 0
    )
      return clearOutputs();

    // สูตร หา EV n_aperture= F-Stop, t_shutter = ความเร็วชัตเตอร์
    const insideLog = Math.pow(n_aperture, 2) / t_shutter;
    ev_final = 3.322 * Math.log10(insideLog);
    ev_2digits = parseFloat(ev_final.toFixed(2));

    // สูตรหา foot-candle
    fc_calibrated = (25 * Math.pow(n_aperture, 2)) / (t_shutter * S_iso);
    // สูตรหา Lux
    lux_calibrated = fc_calibrated * 10.76;

    // เก็บตัวแปรผลลัพธ์ส่งขึ้นรายงานหน้าบ้านโหมดปกติ
    document.getElementById("outFwdEV").innerText = ev_2digits.toFixed(2);
    document.getElementById("outFwdLux").innerText = lux_calibrated.toFixed(2);
    document.getElementById("outFwdFC").innerText = fc_calibrated.toFixed(2);
  } else {
    lux_calibrated = parseFloat(document.getElementById("inputLux").value);
    if (
      isNaN(lux_calibrated) ||
      isNaN(t_shutter) ||
      isNaN(S_iso) ||
      lux_calibrated <= 0 ||
      t_shutter <= 0 ||
      S_iso <= 0
    )
      return clearOutputs();

    // สูตรหาค่า F-Stop
    n_aperture = Math.sqrt((lux_calibrated * t_shutter * S_iso) / 269);

    // สูตรหา Foot-Candle
    fc_calibrated = lux_calibrated / 10.76;

    // สูตรหาค่า EV
    const insideLog = Math.pow(n_aperture, 2) / t_shutter;
    ev_final = 3.322 * Math.log10(insideLog);
    ev_2digits = parseFloat(ev_final.toFixed(2));

    // ตัวแปรผลลัพธ์ส่งขึ้นรายงานหน้าบ้าน
    document.getElementById("outInvN").innerText = n_aperture.toFixed(2);
    document.getElementById("outInvEV").innerText = ev_2digits.toFixed(2);
    document.getElementById("outInvFC").innerText = fc_calibrated.toFixed(2);
  }

  // สูตรหาค่า Luminance (cd/m2)
  const L_luminance = (Math.pow(2, ev_2digits) * K_constant) / S_iso;
  outL.innerText = L_luminance.toFixed(2);

  const criValue = parseFloat(document.getElementById("inputCRI").value);
  const cctValue = parseFloat(document.getElementById("inputCCT").value);

  currentCalculatedData = {
    mode: isForwardMode ? "หาความสว่าง" : "หารูรับแสง",
    n: n_aperture.toFixed(2),
    t: t_str,
    s: S_iso,
    cri: isNaN(criValue) ? "-" : criValue,
    kelvin: isNaN(cctValue) ? "-" : cctValue,
    ev: ev_2digits.toFixed(2),
    lux: lux_calibrated.toFixed(2),
    fc: fc_calibrated.toFixed(2),
    cd: L_luminance.toFixed(2),
  };

  const barUnder = document.getElementById("barUnder");
  const barOpt = document.getElementById("barOpt");
  const barOver = document.getElementById("barOver");
  const statusText = document.getElementById("lightStatusText");

  // สููตรหลอด
  if (ev_final < 5.0) {
    barUnder.style.opacity = "1";
    barOpt.style.opacity = "0.2";
    barOver.style.opacity = "0.2";

    statusText.innerText = "🔵 สภาพแสงสลัว (Low Light / Under Exposure)";
    statusText.className =
      "text-[10px] font-bold text-blue-400 mt-1 uppercase tracking-wider";
  } else if (ev_final > 13.0) {
    barUnder.style.opacity = "0.2";
    barOpt.style.opacity = "0.2";
    barOver.style.opacity = "1";
    statusText.innerText = "🔴 แสงจ้าเกินไป (Harsh Over Exposure)";
    statusText.className =
      "text-[10px] font-bold text-red-400 mt-1 uppercase tracking-wider";
  }
  // เงื่อนไขตรงกลางคือระดับแสงปลอดภัย
  else {
    barUnder.style.opacity = "0.2";
    barOpt.style.opacity = "1";
    barOver.style.opacity = "0.2";
    statusText.innerText = "🟢 ระดับแสงปลอดภัย (Optimal Studio Exposure)";
    statusText.className =
      "text-[10px] font-bold text-green-400 mt-1 uppercase tracking-wider";
  }
}

function clearOutputs() {
  document.getElementById("outPanelForward");
  document.getElementById("outFwdEV").innerText = "--";
  document.getElementById("outFwdLux").innerText = "--";
  document.getElementById("outFwdFC").innerText = "--";
  document.getElementById("outInvN").innerText = "--";
  document.getElementById("outInvEV").innerText = "--";
  document.getElementById("outInvFC").innerText = "--";
  document.getElementById("outL").innerText = "--";
  currentCalculatedData = null;
}

function loadHistoryFromStorage() {
  const stored = localStorage.getItem("clumsyz_v32_logs");
  if (stored) {
    historyLogs = JSON.parse(stored);
  } else {
    historyLogs = [];
  }
  renderHistoryTable();
}

function saveToHistory() {
  if (!currentCalculatedData) return;

  const defaultName = `Log ${new Date().toLocaleString("th-TH", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })}`;

  const userName = prompt("ตั้งชื่อรายการสำหรับ Log นี้", defaultName);
  const logName = (userName && userName.trim()) || defaultName;

  const logEntry = {
    id: Date.now(),
    name: logName,
    ...currentCalculatedData,
  };

  historyLogs.unshift(logEntry);
  localStorage.setItem("clumsyz_v32_logs", JSON.stringify(historyLogs));
  renderHistoryTable();
}

function editLogName(id) {
  const entry = historyLogs.find((item) => item.id === id);
  if (!entry) return;

  const newName = prompt("แก้ไขชื่อรายการ", entry.name || "");
  if (newName === null) return;

  const finalName = newName.trim() || entry.name || "Untitled Log";
  entry.name = finalName;

  localStorage.setItem("clumsyz_v32_logs", JSON.stringify(historyLogs));
  renderHistoryTable();
}

function deleteLogEntry(id) {
  historyLogs = historyLogs.filter((entry) => entry.id !== id);
  localStorage.setItem("clumsyz_v32_logs", JSON.stringify(historyLogs));
  renderHistoryTable();
}

function clearAllHistory() {
  if (confirm("ล้างข้อมูลบันทึกทั้งหมดจริงหรือไม่?")) {
    historyLogs = [];
    localStorage.removeItem("clumsyz_v32_logs");
    renderHistoryTable();
  }
}

document.addEventListener("DOMContentLoaded", function () {
  loadHistoryFromStorage();
  calculateAll();
});

function renderHistoryTable() {
  const tbody = document.getElementById("historyTableBody");
  tbody.innerHTML = "";

  if (historyLogs.length === 0) {
    tbody.innerHTML = `<tr><td colspan="12" class="py-8 text-center text-slate-400 dark:text-slate-500 italic font-medium">// ยังไม่มีข้อมูลประวัติคลังข้อมูล //</td></tr>`;
    return;
  }

  historyLogs.forEach((log) => {
    const badgeMode =
      log.mode === "หาความสว่าง"
        ? `<span class="bg-indigo-100 text-indigo-700 dark:bg-indigo-900/50 dark:text-indigo-400 py-1 px-2 rounded-md text-[9px] uppercase">หา Lux</span>`
        : `<span class="bg-teal-100 text-teal-700 dark:bg-teal-900/50 dark:text-teal-400 py-1 px-2 rounded-md text-[9px] uppercase">หา F-Stop</span>`;

    const tr = document.createElement("tr");
    tr.className =
      "hover:bg-slate-100/50 dark:hover:bg-slate-900/40 text-slate-700 dark:text-slate-300 transition-colors";

    const logName =
      log.name ||
      `Log ${new Date(log.id).toLocaleString("th-TH", { day: "2-digit", month: "2-digit", year: "numeric" })}`;

    tr.innerHTML = `
      <td class="py-3 px-4 font-semibold text-slate-800 dark:text-slate-100">${logName}</td>
      <td class="py-3 px-4 text-center font-mono">${badgeMode}</td>
      <td class="py-3 px-4 text-indigo-500 dark:text-indigo-400 font-extrabold text-sm">f/${log.n}</td>
      <td class="py-3 px-4 font-mono">${log.t}</td>
      <td class="py-3 px-4 font-mono">${log.s}</td>
      <td class="py-3 px-4 font-mono">${log.cri ?? "-"}</td>
      <td class="py-3 px-4 font-mono">${log.kelvin ?? "-"}</td>
      <td class="py-3 px-4 font-mono font-bold">${log.lux}</td>
      <td class="py-3 px-4 font-mono">${log.fc}</td>
      <td class="py-3 px-4 font-mono">${log.ev}</td>
      <td class="py-3 px-4 text-teal-500 dark:text-teal-400 font-extrabold text-sm">${log.cd}</td>
      <td class="py-3 px-4 text-center">
        <div class="flex items-center justify-center gap-2">
          <button onclick="editLogName(${log.id})" class="bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-600 dark:text-indigo-300 px-2.5 py-1.5 rounded-lg transition-all text-[10px] font-black uppercase tracking-wider">แก้ไขชื่อ</button>
          <button onclick="deleteLogEntry(${log.id})" class="text-red-500 hover:text-red-600 bg-red-500/10 hover:bg-red-500/20 px-2.5 py-1.5 rounded-lg transition-all text-[10px] font-black uppercase tracking-wider">ลบ</button>
        </div>
      </td>
    `;
    tbody.appendChild(tr);
  });
}
