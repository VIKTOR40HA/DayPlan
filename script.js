const USERS_KEY = "dayplan_users_v1";
const SESSION_KEY = "dayplan_session_v1";
const TASKS_KEY = "dayplan_tasks_v1";

const $ = (id) => document.getElementById(id);
let isRegister = false;
let currentUser = null;
let visibleYear;
let visibleMonth;
let selectedDate;

const today = new Date();
today.setHours(0, 0, 0, 0);
visibleYear = today.getFullYear();
visibleMonth = today.getMonth();
selectedDate = dateKey(today);

function dateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
function readStorage(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
  catch { return fallback; }
}
function saveStorage(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}
function users() { return readStorage(USERS_KEY, []); }
function allTasks() { return readStorage(TASKS_KEY, {}); }
function userTasks() {
  const data = allTasks();
  return data[currentUser.email] || [];
}
function saveTasks(tasks) {
  const data = allTasks();
  data[currentUser.email] = tasks;
  saveStorage(TASKS_KEY, data);
}
function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}
function formatDate(value, options = { day: "numeric", month: "long", year: "numeric" }) {
  return new Date(`${value}T12:00:00`).toLocaleDateString("bg-BG", options);
}

function showAuth(registerMode = false) {
  isRegister = registerMode;
  $("authView").classList.remove("hidden");
  $("appView").classList.add("hidden");
  $("authTitle").textContent = isRegister ? "Създай профил" : "Добре дошъл!";
  $("authSubtitle").textContent = isRegister ? "Само няколко стъпки и започваме." : "Влез в профила си, за да продължиш.";
  $("authSubmit").textContent = isRegister ? "Създай профил" : "Вход";
  $("nameField").classList.toggle("hidden", !isRegister);
  $("confirmField").classList.toggle("hidden", !isRegister);
  $("switchText").textContent = isRegister ? "Вече имаш профил?" : "Нямаш профил?";
  $("switchAuth").textContent = isRegister ? "Вход" : "Регистрация";
  $("passwordInput").autocomplete = isRegister ? "new-password" : "current-password";
  $("authError").classList.add("hidden");
  $("authForm").reset();
}
function enterApp(user) {
  currentUser = user;
  $("authView").classList.add("hidden");
  $("appView").classList.remove("hidden");
  $("userName").textContent = user.name || user.email.split("@")[0];
  $("todayLabel").textContent = formatDate(dateKey(today));
  selectedDate = dateKey(today);
  visibleYear = today.getFullYear();
  visibleMonth = today.getMonth();
  renderAll();
}
function authError(message) {
  $("authError").textContent = message;
  $("authError").classList.remove("hidden");
}
$("switchAuth").addEventListener("click", () => showAuth(!isRegister));
$("authForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const email = $("emailInput").value.trim().toLowerCase();
  const password = $("passwordInput").value;
  const list = users();

  if (isRegister) {
    const name = $("nameInput").value.trim();
    const confirm = $("confirmInput").value;
    if (!name || !email || !password) return authError("Попълни всички задължителни полета.");
    if (password.length < 6) return authError("Паролата трябва да е поне 6 символа.");
    if (password !== confirm) return authError("Паролите не съвпадат.");
    if (list.some(user => user.email === email)) return authError("Този имейл вече е регистриран.");
    const user = { name, email, password };
    list.push(user);
    saveStorage(USERS_KEY, list);
    saveStorage(SESSION_KEY, email);
    enterApp(user);
  } else {
    const user = list.find(item => item.email === email && item.password === password);
    if (!user) return authError("Невалиден имейл или парола.");
    saveStorage(SESSION_KEY, email);
    enterApp(user);
  }
});
$("logoutButton").addEventListener("click", () => {
  localStorage.removeItem(SESSION_KEY);
  currentUser = null;
  showAuth(false);
});

$("taskForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const title = $("taskTitle").value.trim();
  const description = $("taskDescription").value.trim();
  const dueDate = $("taskDate").value;
  if (!title || !dueDate) return;
  const tasks = userTasks();
  tasks.push({ id: `${Date.now()}_${Math.random().toString(16).slice(2)}`, title, description, dueDate, completed: false });
  saveTasks(tasks);
  selectedDate = dueDate;
  const parsed = new Date(`${dueDate}T12:00:00`);
  visibleYear = parsed.getFullYear();
  visibleMonth = parsed.getMonth();
  $("taskForm").reset();
  renderAll();
});

function renderTaskRow(task) {
  return `<div class="task-row ${task.completed ? "completed" : ""}">
    <input class="task-check" type="checkbox" data-action="toggle" data-id="${escapeHTML(task.id)}" ${task.completed ? "checked" : ""} aria-label="Отбележи задачата">
    <div class="task-info"><div class="task-title">${escapeHTML(task.title)}</div>
      ${task.description ? `<div class="task-description">${escapeHTML(task.description)}</div>` : ""}
      <div class="task-meta">${formatDate(task.dueDate)}</div></div>
    <button class="delete-task" type="button" data-action="delete" data-id="${escapeHTML(task.id)}" aria-label="Изтрий задачата">×</button>
  </div>`;
}
function renderTaskList() {
  const tasks = userTasks().sort((a,b) => a.dueDate.localeCompare(b.dueDate));
  const openCount = tasks.filter(task => !task.completed).length;
  $("taskCount").textContent = `${tasks.length} ${tasks.length === 1 ? "задача" : "задачи"}`;
  $("remainingLabel").textContent = `${openCount} активни`;
  $("taskList").innerHTML = tasks.length ? tasks.map(renderTaskRow).join("") :
    `<div class="empty-state">Все още нямаш задачи.<br>Добави първата си задача по-горе.</div>`;
}
$("taskList").addEventListener("click", (event) => {
  const button = event.target.closest("[data-action='delete']");
  if (!button) return;
  saveTasks(userTasks().filter(task => task.id !== button.dataset.id));
  renderAll();
});
$("taskList").addEventListener("change", (event) => {
  const checkbox = event.target.closest("[data-action='toggle']");
  if (!checkbox) return;
  const tasks = userTasks();
  const task = tasks.find(item => item.id === checkbox.dataset.id);
  if (task) task.completed = checkbox.checked;
  saveTasks(tasks);
  renderAll();
});

function renderCalendar() {
  const monthNames = ["Януари","Февруари","Март","Април","Май","Юни","Юли","Август","Септември","Октомври","Ноември","Декември"];
  $("monthLabel").textContent = `${monthNames[visibleMonth]} ${visibleYear}`;
  const firstDay = new Date(visibleYear, visibleMonth, 1);
  const startOffset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(visibleYear, visibleMonth + 1, 0).getDate();
  const previousMonthDays = new Date(visibleYear, visibleMonth, 0).getDate();
  const tasks = userTasks();
  let html = "";
  for (let i = 0; i < 42; i++) {
    let day, date, outside = false;
    if (i < startOffset) {
      day = previousMonthDays - startOffset + i + 1;
      date = new Date(visibleYear, visibleMonth - 1, day);
      outside = true;
    } else if (i >= startOffset + daysInMonth) {
      day = i - startOffset - daysInMonth + 1;
      date = new Date(visibleYear, visibleMonth + 1, day);
      outside = true;
    } else {
      day = i - startOffset + 1;
      date = new Date(visibleYear, visibleMonth, day);
    }
    const key = dateKey(date);
    const dayTasks = tasks.filter(task => task.dueDate === key);
    const classes = ["calendar-day", outside ? "outside" : "", key === dateKey(today) ? "today" : "", key === selectedDate ? "selected" : ""].filter(Boolean).join(" ");
    const preview = dayTasks.length ? `<span class="day-task-preview">${escapeHTML(dayTasks[0].title)}${dayTasks.length > 1 ? ` +${dayTasks.length - 1}` : ""}</span>` : "";
    html += `<button type="button" class="${classes}" data-date="${key}">
      <span class="day-number">${day}${dayTasks.length ? '<i class="day-indicator"></i>' : ""}</span>${preview}
    </button>`;
  }
  $("calendarGrid").innerHTML = html;
  renderSelectedDay();
}
function renderSelectedDay() {
  $("selectedDateLabel").textContent = formatDate(selectedDate);
  const tasks = userTasks().filter(task => task.dueDate === selectedDate);
  $("selectedTaskCount").textContent = `${tasks.length} ${tasks.length === 1 ? "задача" : "задачи"}`;
  $("selectedDayTasks").innerHTML = tasks.length ? tasks.map(task =>
    `<div class="day-task-item ${task.completed ? "done" : ""}"><i class="mini-dot"></i>${escapeHTML(task.title)}</div>`
  ).join("") : `<div class="empty-state">Няма планирани задачи за тази дата.</div>`;
}
$("calendarGrid").addEventListener("click", (event) => {
  const day = event.target.closest("[data-date]");
  if (!day) return;
  selectedDate = day.dataset.date;
  const date = new Date(`${selectedDate}T12:00:00`);
  visibleYear = date.getFullYear();
  visibleMonth = date.getMonth();
  renderCalendar();
});
$("prevMonth").addEventListener("click", () => {
  visibleMonth--;
  if (visibleMonth < 0) { visibleMonth = 11; visibleYear--; }
  renderCalendar();
});
$("nextMonth").addEventListener("click", () => {
  visibleMonth++;
  if (visibleMonth > 11) { visibleMonth = 0; visibleYear++; }
  renderCalendar();
});
function renderAll() { renderTaskList(); renderCalendar(); }

const savedEmail = localStorage.getItem(SESSION_KEY);
const savedUser = users().find(user => user.email === savedEmail);
if (savedUser) enterApp(savedUser);
else showAuth(false);
