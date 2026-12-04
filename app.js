const $ = (id) => document.getElementById(id);
let selectedEmployee = null;
let adminPassword = "";
let adminParticipants = [];
let drawLocked = false;

async function api(path, options = {}) {
  const response = await fetch(`/api/${path}`, {
    ...options,
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    body: options.body ? JSON.stringify(options.body) : undefined
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Something went wrong.");
  return data;
}
function setMessage(el, message, success = false) {
  el.textContent = message || "";
  el.classList.toggle("success", success);
}
function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));
}
async function loadEmployees() {
  const grid = $("employeeGrid");
  try {
    const data = await api("participants");
    $("participantCount").textContent = `${data.participants.length} participants`;
    grid.innerHTML = "";
    if (!data.participants.length) {
      grid.innerHTML = '<div class="empty-state">The organizer has not added participants yet.</div>';
      return;
    }
    data.participants.forEach(person => {
      const button = document.createElement("button");
      button.className = "employee-button";
      button.type = "button";
      button.textContent = person.name;
      button.addEventListener("click", () => chooseEmployee(person.name, button));
      grid.appendChild(button);
    });
  } catch (error) {
    grid.innerHTML = `<div class="empty-state">${escapeHtml(error.message)}<br>Make sure this site is deployed on Netlify.</div>`;
  }
}
function chooseEmployee(name, button) {
  selectedEmployee = name;
  document.querySelectorAll(".employee-button").forEach(b => b.classList.remove("selected"));
  button.classList.add("selected");
  $("selectedName").textContent = name;
  $("selectedPanel").classList.remove("hidden");
  $("employeePin").value = "";
  setMessage($("employeeMessage"), "");
  $("employeePin").focus();
  $("resultPanel").classList.add("hidden");
}
async function startDraw() {
  if (!selectedEmployee) return;
  const pin = $("employeePin").value.trim();
  if (!/^\d{4}$/.test(pin)) {
    setMessage($("employeeMessage"), "Please enter your 4-digit PIN.");
    return;
  }
  $("startDraw").disabled = true;
  $("startDraw").textContent = "Preparing your surprise…";
  setMessage($("employeeMessage"), "");
  try {
    const result = await api("reveal", { method: "POST", body: { name: selectedEmployee, pin } });
    $("resultPanel").classList.remove("hidden");
    $("resultContent").classList.add("hidden");
    $("wheel").style.transition = "none";
    $("wheel").style.transform = "rotate(0deg)";
    void $("wheel").offsetWidth;
    $("wheel").style.transition = "transform 4.5s cubic-bezier(.12,.72,.1,1)";
    const turns = 7 + Math.floor(Math.random() * 4);
    $("wheel").style.transform = `rotate(${turns * 360 + Math.floor(Math.random() * 360)}deg)`;
    $("resultPanel").scrollIntoView({ behavior: "smooth", block: "start" });
    setTimeout(() => {
      $("recipientName").textContent = result.recipient.name;
      const list = $("wishlistItems");
      list.innerHTML = "";
      (result.recipient.wishlist || []).forEach(item => {
        const li = document.createElement("li");
        li.textContent = item;
        list.appendChild(li);
      });
      if (!result.recipient.wishlist?.length) {
        const li = document.createElement("li");
        li.textContent = "No wishlist items have been provided.";
        list.appendChild(li);
      }
      $("resultContent").classList.remove("hidden");
    }, 4650);
  } catch (error) {
    setMessage($("employeeMessage"), error.message);
  } finally {
    $("startDraw").disabled = false;
    $("startDraw").innerHTML = 'Spin the wheel <span>↗</span>';
  }
}
$("startDraw").addEventListener("click", startDraw);
$("employeePin").addEventListener("keydown", e => { if (e.key === "Enter") startDraw(); });
$("closeResult").addEventListener("click", () => {
  $("resultPanel").classList.add("hidden");
  $("employeePin").value = "";
  $("selectedPanel").classList.add("hidden");
  selectedEmployee = null;
  document.querySelectorAll(".employee-button").forEach(b => b.classList.remove("selected"));
});

$("adminOpen").addEventListener("click", () => $("adminDialog").showModal());
$("adminClose").addEventListener("click", () => $("adminDialog").close());
$("adminLoginButton").addEventListener("click", adminLogin);
$("adminPassword").addEventListener("keydown", e => { if (e.key === "Enter") adminLogin(); });
async function adminLogin() {
  adminPassword = $("adminPassword").value;
  try {
    const data = await api("admin", { method: "POST", body: { action: "load", password: adminPassword } });
    $("adminLogin").classList.add("hidden");
    $("adminWorkspace").classList.remove("hidden");
    adminParticipants = data.participants || [];
    drawLocked = !!data.drawLocked;
    renderAdminRows();
    updateAdminStatus();
    setMessage($("adminLoginMessage"), "");
  } catch (error) {
    setMessage($("adminLoginMessage"), error.message);
  }
}
function updateAdminStatus() {
  $("adminStatus").textContent = drawLocked ? "🔒 Draw generated and locked" : "Draw not generated";
  $("generateDraw").disabled = drawLocked;
  $("saveParticipants").disabled = drawLocked;
}
function renderAdminRows() {
  const tbody = $("participantRows");
  tbody.innerHTML = "";
  adminParticipants.forEach((person, index) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${index + 1}</td>
      <td><input aria-label="Employee name" data-field="name" value="${escapeHtml(person.name || "")}" placeholder="Employee name"></td>
      <td><input aria-label="4 digit PIN" data-field="pin" value="${escapeHtml(person.pin || "")}" inputmode="numeric" maxlength="4" placeholder="1234"></td>
      <td><input aria-label="Wishlist items" data-field="wishlist" value="${escapeHtml((person.wishlist || []).join(" | "))}" placeholder="Gift item | Color | Size"></td>
      <td><button class="row-delete" type="button" title="Remove participant">✕</button></td>`;
    tr.querySelectorAll("input").forEach(input => input.addEventListener("input", () => {
      const field = input.dataset.field;
      if (field === "wishlist") person.wishlist = input.value.split("|").map(x => x.trim()).filter(Boolean);
      else person[field] = input.value.trim();
    }));
    tr.querySelector(".row-delete").addEventListener("click", () => {
      if (drawLocked) return;
      adminParticipants.splice(index, 1);
      renderAdminRows();
    });
    tbody.appendChild(tr);
  });
}
$("addParticipant").addEventListener("click", () => {
  if (drawLocked) return;
  adminParticipants.push({ name: "", pin: "", wishlist: [] });
  renderAdminRows();
  $("participantRows tr:last-child input").focus();
});
$("saveParticipants").addEventListener("click", saveParticipants);
async function saveParticipants() {
  collectAdminRows();
  try {
    const data = await api("admin", { method: "POST", body: { action: "save", password: adminPassword, participants: adminParticipants } });
    adminParticipants = data.participants;
    renderAdminRows();
    setMessage($("adminMessage"), "Participant list and wishlists saved successfully.", true);
    await loadEmployees();
  } catch (error) { setMessage($("adminMessage"), error.message); }
}
function collectAdminRows() {
  const rows = [...$("participantRows").querySelectorAll("tr")];
  rows.forEach((tr, i) => {
    const inputs = [...tr.querySelectorAll("input")];
    if (!adminParticipants[i]) return;
    adminParticipants[i].name = inputs[0].value.trim();
    adminParticipants[i].pin = inputs[1].value.trim();
    adminParticipants[i].wishlist = inputs[2].value.split("|").map(x => x.trim()).filter(Boolean);
  });
}
$("generateDraw").addEventListener("click", async () => {
  if (!confirm("Generate and lock the Monita-Monito assignments? Participants cannot be edited after this without resetting the draw.")) return;
  try {
    const data = await api("admin", { method: "POST", body: { action: "generate", password: adminPassword } });
    drawLocked = true;
    updateAdminStatus();
    setMessage($("adminMessage"), `Draw successfully generated for ${data.count} participants. Assignments are locked.`, true);
  } catch (error) { setMessage($("adminMessage"), error.message); }
});
$("resetDraw").addEventListener("click", async () => {
  if (!confirm("Reset the draw? This removes all assignments and allows changes to the participant list.")) return;
  try {
    await api("admin", { method: "POST", body: { action: "reset", password: adminPassword } });
    drawLocked = false;
    updateAdminStatus();
    setMessage($("adminMessage"), "Draw reset. You can now edit participants and generate a new draw.", true);
  } catch (error) { setMessage($("adminMessage"), error.message); }
});
$("logoutAdmin").addEventListener("click", () => {
  adminPassword = "";
  adminParticipants = [];
  $("adminPassword").value = "";
  $("adminWorkspace").classList.add("hidden");
  $("adminLogin").classList.remove("hidden");
});
$("csvFile").addEventListener("change", async event => {
  const file = event.target.files[0];
  if (!file) return;
  const text = await file.text();
  const lines = text.split(/\r?\n/).filter(line => line.trim());
  const parsed = lines.slice(1).map(line => {
    const cols = parseCsvLine(line);
    return { name: cols[0] || "", pin: cols[1] || "", wishlist: (cols[2] || "").split("|").map(x => x.trim()).filter(Boolean) };
  }).filter(p => p.name);
  adminParticipants = parsed;
  renderAdminRows();
  setMessage($("adminMessage"), `${parsed.length} participant rows imported. Review and click Save changes.`, true);
  event.target.value = "";
});
function parseCsvLine(line) {
  const out = []; let value = "", quoted = false;
  for (let i=0;i<line.length;i++) {
    const c = line[i];
    if (c === '"' && line[i+1] === '"' && quoted) { value += '"'; i++; }
    else if (c === '"') quoted = !quoted;
    else if (c === ',' && !quoted) { out.push(value.trim()); value = ""; }
    else value += c;
  }
  out.push(value.trim()); return out;
}
$("downloadTemplate").addEventListener("click", () => {
  const csv = "name,pin,wishlist\n" + Array.from({length:28},(_,i)=>`Participant ${i+1},${String(i+1).padStart(4,"0")},Wishlist item 1 | Preferred color`).join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], {type:"text/csv"}));
  a.download = "monita-monito-28-participants-template.csv";
  a.click(); URL.revokeObjectURL(a.href);
});
loadEmployees();