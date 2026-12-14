import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";

import { useEffect, useMemo, useState } from "react";

import {
  LayoutDashboard,
  FolderKanban,
  ListTodo,
  LogOut,
  Plus,
  Search,
  CalendarDays,
  Users,
  CheckCircle2,
  Clock3,
  AlertCircle,
  Menu,
  X,
  Bell,
  RefreshCw,
  Check,
  MessageCircle,
  Send,
} from "lucide-react";

import api from "./api";

const emptyTask = {
  title: "",
  description: "",
  project: "",
  priority: "Medium",
  dueDate: "",
  assignee: "",
};

const emptyProject = {
  name: "",
  description: "",
  deadline: "",
};

function App() {
  const [user, setUser] = useState(null);
  const [authMode, setAuthMode] = useState("login");
  const [auth, setAuth] = useState({
    name: "",
    email: "",
    password: "",
  });
  const [tokenReady, setTokenReady] = useState(false);
  const [page, setPage] = useState("Dashboard");
  const [messageContacts, setMessageContacts] = useState([]);
  const [selectedContact, setSelectedContact] = useState(null);
  const [chatMessages, setChatMessages] = useState([]);
  const [messageText, setMessageText] = useState("");
  const [sendingMessage, setSendingMessage] = useState(false);

  const [projects, setProjects] = useState([]);
  const [projectSearch, setProjectSearch] = useState("");
  const [projectStatusFilter, setProjectStatusFilter] = useState("All");
  const [tasks, setTasks] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [employeeQuery, setEmployeeQuery] = useState("");
  const [assignableEmployees, setAssignableEmployees] = useState([]);

  const [stats, setStats] = useState({});
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");

  const [showTask, setShowTask] = useState(false);
  const [showProject, setShowProject] = useState(false);

  // Edit Project states
  const [showEditProject, setShowEditProject] = useState(false);
  // Project Details state
  const [showProjectDetails, setShowProjectDetails] = useState(false);
  const [selectedProject, setSelectedProject] = useState(null);
  const [editingProject, setEditingProject] = useState(null);
  const [editProjectForm, setEditProjectForm] = useState({
    name: "",
    description: "",
    status: "Active",
  });

  const [taskForm, setTaskForm] = useState(emptyTask);
  const [projectForm, setProjectForm] = useState(emptyProject);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [notifications, setNotifications] = useState([]);
  const [notificationFilter, setNotificationFilter] = useState("All");
  const [showNotifications, setShowNotifications] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);

  const canManage = user && ["admin", "manager"].includes(user.role);
  const [activities, setActivities] = useState([]);
  const [isRefreshingActivities, setIsRefreshingActivities] = useState(false);
  const [activityFilter, setActivityFilter] = useState("All");
  const [activitySearch, setActivitySearch] = useState("");
  const [activityDate, setActivityDate] = useState("");
  const taskChartData = [
    {
      name: "Completed",
      value: stats.done || 0,
    },
    {
      name: "In Progress",
      value: stats.doing || 0,
    },
    {
      name: "Pending",
      value: stats.todo || 0,
    },
  ];

  const totalTasks = taskChartData.reduce(
    (total, item) => total + item.value,
    0,
  );

  const completionPercentage =
    totalTasks > 0 ? Math.round(((stats.done || 0) / totalTasks) * 100) : 0;

  const priorityChartData = [
    {
      name: "High",
      value: (tasks || []).filter((task) => task.priority === "High").length,
    },
    {
      name: "Medium",
      value: (tasks || []).filter((task) => task.priority === "Medium").length,
    },
    {
      name: "Low",
      value: (tasks || []).filter((task) => task.priority === "Low").length,
    },
  ];

  const totalPriorityTasks = priorityChartData.reduce(
    (sum, item) => sum + item.value,
    0,
  );

  const employeeWorkload = (stats.employeePerformance || []).map(
    (employee) => ({
      name: employee.employeeName,
      totalTasks: employee.totalTasks,
      completedTasks: employee.completedTasks,
      pendingTasks: employee.pendingTasks,
      inProgressTasks: employee.inProgressTasks,
    }),
  );

  const flash = (message) => {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 3000);
  };

  const handleError = (err) => {
    setError(
      err.response?.data?.message ||
        "Something went wrong. Check that the API and database are running.",
    );
  };

  async function loadData() {
    try {
      const isEmployee = user?.role === "employee";

      const [p, t, d] = await Promise.all([
        api.get("/projects"),
        api.get(isEmployee ? "/tasks?mine=true" : "/tasks"),
        api.get("/dashboard"),
      ]);

      setProjects(p.data);
      setTasks(t.data);
      setStats(d.data);
    } catch (err) {
      handleError(err);
    }
  }

  async function loadNotifications() {
    try {
      const response = await api.get("/notifications");
      setNotifications(response.data);
    } catch (err) {
      console.error("Notification loading error:", err);
    }
  }

  async function loadMessageContacts() {
    try {
      const response = await api.get("/messages/contacts");

      setMessageContacts(response.data);

      setSelectedContact((previous) => {
        if (
          previous &&
          response.data.some((contact) => contact._id === previous._id)
        ) {
          return previous;
        }

        return response.data[0] || null;
      });
    } catch (err) {
      handleError(err);
    }
  }

  async function loadChatMessages(contactId) {
    try {
      const response = await api.get(`/messages/${contactId}`);
      setChatMessages(response.data);
    } catch (err) {
      handleError(err);
    }
  }

  async function sendMessage(e) {
    e.preventDefault();

    if (!selectedContact || !messageText.trim()) return;

    setSendingMessage(true);

    try {
      const response = await api.post("/messages", {
        receiverId: selectedContact._id,
        content: messageText.trim(),
      });

      setChatMessages((previous) => [...previous, response.data]);
      setMessageText("");

      await loadMessageContacts();
    } catch (err) {
      handleError(err);
    } finally {
      setSendingMessage(false);
    }
  }

  async function deleteMessage(messageId) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this message for everyone? This action cannot be undone.",
    );

    if (!confirmed) return;

    try {
      await api.delete(`/messages/${messageId}`);

      setChatMessages((previous) =>
        previous.filter((message) => message._id !== messageId),
      );
    } catch (err) {
      handleError(err);
    }
  }

  async function loadActivities() {
    setIsRefreshingActivities(true);

    try {
      const response = await api.get("/activities");

      setActivities(
        [...response.data].sort(
          (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
        ),
      );

      console.log("Activity Log refreshed:", response.data.length);

      flash("Activity Log refreshed successfully.");
    } catch (err) {
      console.error("Activity loading error:", err);
      flash("Unable to refresh Activity Log.");
    } finally {
      setIsRefreshingActivities(false);
    }
  }

  async function markNotificationRead(id) {
    try {
      await api.patch(`/notifications/${id}/read`);
      await loadNotifications();
    } catch (err) {
      console.error("Mark notification read error:", err);
    }
  }

  async function markAllNotificationsRead() {
    try {
      await api.patch("/notifications/read-all");
      await loadNotifications();
      flash("All notifications marked as read.");
    } catch (err) {
      console.error("Mark all notifications read error:", err);
    }
  }

  async function clearReadNotifications() {
    const confirmed = window.confirm(
      "Are you sure you want to clear all read notifications? This action cannot be undone.",
    );

    if (!confirmed) return;

    try {
      await api.delete("/notifications/read");
      await loadNotifications();
      flash("Read notifications cleared.");
    } catch (err) {
      console.error("Clear read notifications error:", err);
      flash("Could not clear notifications.");
    }
  }

  async function loadEmployees() {
    if (!canManage) return;

    try {
      const response = await api.get("/employees");

      setEmployees(response.data);

      setAssignableEmployees(
        response.data.filter((employee) => employee.isActive !== false),
      );
    } catch (err) {
      handleError(err);
    }
  }

  async function changeEmployeeStatus(employee) {
    const isActive = employee.isActive !== false;

    const confirmed = window.confirm(
      isActive
        ? `Are you sure you want to deactivate ${employee.name}?`
        : `Are you sure you want to reactivate ${employee.name}?`,
    );

    if (!confirmed) return;

    try {
      const action = isActive ? "deactivate" : "activate";

      await api.patch(`/employees/${employee._id}/${action}`);

      await loadEmployees();

      if (selectedEmployee?._id === employee._id) {
        setSelectedEmployee(null);
      }

      flash(
        isActive
          ? "Employee deactivated successfully."
          : "Employee reactivated successfully.",
      );
    } catch (err) {
      handleError(err);
    }
  }

  useEffect(() => {
    const token = localStorage.getItem("etm_token");

    if (!token) {
      setTokenReady(true);
      return;
    }

    api
      .get("/auth/me")
      .then((r) => setUser(r.data.user))
      .catch(() => localStorage.removeItem("etm_token"))
      .finally(() => setTokenReady(true));
  }, []);

  useEffect(() => {
    if (user) {
      loadData();
      loadNotifications();

      if (["admin", "manager"].includes(user.role)) {
        loadEmployees();
      }
    }
  }, [user]);

  useEffect(() => {
    if (
      user &&
      ["admin", "manager"].includes(user.role) &&
      page === "Activity Log"
    ) {
      loadActivities();
    }
  }, [user, page]);
  useEffect(() => {
    if (
      page === "Messages" &&
      user &&
      ["admin", "manager", "employee"].includes(user.role)
    ) {
      loadMessageContacts();
    }
  }, [page, user]);

  useEffect(() => {
    if (page !== "Messages" || !user) return;

    const intervalId = window.setInterval(() => {
      loadMessageContacts();
    }, 3000);

    return () => window.clearInterval(intervalId);
  }, [page, user]);

  useEffect(() => {
    if (page !== "Messages" || !selectedContact) {
      setChatMessages([]);
      return;
    }

    let isMounted = true;

    const fetchMessages = async () => {
      try {
        const response = await api.get(`/messages/${selectedContact._id}`);

        if (isMounted) {
          setChatMessages(response.data);
        }
      } catch (err) {
        if (isMounted) {
          handleError(err);
        }
      }
    };

    fetchMessages();

    const intervalId = window.setInterval(fetchMessages, 3000);

    return () => {
      isMounted = false;
      window.clearInterval(intervalId);
    };
  }, [selectedContact, page]);

  async function submitAuth(e) {
    e.preventDefault();
    setError("");
    setBusy(true);

    try {
      const endpoint = authMode === "login" ? "/auth/login" : "/auth/register";

      const response = await api.post(endpoint, auth);

      localStorage.setItem("etm_token", response.data.token);
      setUser(response.data.user);
      setAuth({ name: "", email: "", password: "" });
    } catch (err) {
      handleError(err);
    } finally {
      setBusy(false);
    }
  }

  function logout() {
    localStorage.removeItem("etm_token");
    setUser(null);
    setProjects([]);
    setTasks([]);
    setEmployees([]);
    setAssignableEmployees([]);
    setStats({});
    setPage("Dashboard");
  }

  async function createProject(e) {
    e.preventDefault();
    setError("");

    if (!projectForm.name.trim()) {
      setError("Please enter a project name.");
      return;
    }

    setBusy(true);

    try {
      const cleanedProject = {
        ...projectForm,
        name: projectForm.name.trim(),
        description: projectForm.description.trim(),
      };

      await api.post("/projects", cleanedProject);

      setProjectForm(emptyProject);
      setShowProject(false);

      await loadData();
      flash("Project created successfully.");
    } catch (err) {
      handleError(err);
    } finally {
      setBusy(false);
    }
  }

  async function deleteProject(project) {
    const hasTasks = tasks.some((task) => task.project?._id === project._id);

    if (hasTasks) {
      alert(
        "This project has tasks. Please remove or reassign its tasks before deleting the project.",
      );
      return;
    }

    const confirmed = window.confirm(
      `Are you sure you want to delete "${project.name}"?`,
    );

    if (!confirmed) return;

    try {
      await api.delete(`/projects/${project._id}`);
      await loadData();
      flash("Project deleted successfully.");
    } catch (err) {
      handleError(err);
    }
  }

  function openEditProject(project) {
    setEditingProject(project);

    setEditProjectForm({
      name: project.name || "",
      description: project.description || "",
      status: project.status || "Active",
      deadline: project.deadline
        ? new Date(project.deadline).toISOString().split("T")[0]
        : "",
    });

    setShowEditProject(true);
  }
  function openProjectDetails(project) {
    setSelectedProject(project);
    setShowProjectDetails(true);
  }

  async function updateProject(e) {
    e.preventDefault();
    setError("");

    if (!editProjectForm.name.trim()) {
      setError("Please enter a project name.");
      return;
    }

    setBusy(true);

    try {
      await api.patch(`/projects/${editingProject._id}`, {
        ...editProjectForm,
        name: editProjectForm.name.trim(),
        description: editProjectForm.description.trim(),
      });

      setShowEditProject(false);
      setEditingProject(null);

      await loadData();
      flash("Project updated successfully.");
    } catch (err) {
      console.error("Update Project Error:", err);
      handleError(err);
    } finally {
      setBusy(false);
    }
  }

  async function createTask(e) {
    e.preventDefault();
    setError("");

    // Validate task title
    if (!taskForm.title.trim()) {
      setError("Please enter a task title.");
      return;
    }

    // Validate project selection
    if (!taskForm.project) {
      setError("Please select a project.");
      return;
    }

    // Validate due date
    if (taskForm.dueDate) {
      const selectedDate = new Date(`${taskForm.dueDate}T00:00:00`);
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      if (selectedDate < today) {
        setError("Due date cannot be in the past.");
        return;
      }
    }

    setBusy(true);

    try {
      const cleanedTask = {
        ...taskForm,
        title: taskForm.title.trim(),
        description: taskForm.description.trim(),
      };

      await api.post("/tasks", cleanedTask);

      setTaskForm(emptyTask);
      setShowTask(false);

      await loadData();
      flash("Task created successfully.");
    } catch (err) {
      handleError(err);
    } finally {
      setBusy(false);
    }
  }

  async function updateTask(id, changes) {
    try {
      setError("");
      await api.patch(`/tasks/${id}`, changes);
      await loadData();
      flash("Task updated.");
      return true;
    } catch (err) {
      handleError(err);
      return false;
    }
  }

  async function deleteTask(id) {
    if (!window.confirm("Delete this task?")) return;

    try {
      await api.delete(`/tasks/${id}`);
      await loadData();
      flash("Task deleted.");
    } catch (err) {
      handleError(err);
    }
  }

  const filteredTasks = useMemo(() => {
    return tasks.filter((task) => {
      const matchesText =
        `${task.title} ${task.description} ${task.project?.name || ""}`
          .toLowerCase()
          .includes(query.toLowerCase());

      const matchesStatus =
        statusFilter === "All" || task.status === statusFilter;

      return matchesText && matchesStatus;
    });
  }, [tasks, query, statusFilter]);

  const filteredEmployees = useMemo(() => {
    return employees.filter((employee) =>
      `${employee.name} ${employee.email}`
        .toLowerCase()
        .includes(employeeQuery.toLowerCase()),
    );
  }, [employees, employeeQuery]);

  if (!tokenReady) {
    return <div className="loading">Loading TeamFlow…</div>;
  }

  if (!user) {
    return (
      <div className="auth-shell">
        <div className="auth-art">
          <div className="brand">
            <span className="brand-mark">T</span> TeamFlow
          </div>

          <div className="auth-copy">
            <p className="eyebrow">WORK BETTER, TOGETHER</p>
            <h1>
              Make great work
              <br />
              <span>happen together.</span>
            </h1>
            <p>
              One workspace to plan projects, organize tasks and keep your team
              moving forward.
            </p>
          </div>

          <div className="auth-foot">Plan clearly. Execute confidently.</div>
        </div>

        <form className="auth-card" onSubmit={submitAuth}>
          <div className="mobile-brand">
            <span className="brand-mark">T</span> TeamFlow
          </div>

          <p className="eyebrow">
            {authMode === "login" ? "WELCOME BACK" : "GET STARTED"}
          </p>

          <h2>
            {authMode === "login"
              ? "Sign in to your workspace"
              : "Create your account"}
          </h2>

          <p className="muted">
            {authMode === "login"
              ? "Enter your details to continue."
              : "Your first account becomes the workspace admin."}
          </p>

          {error && (
            <div className="alert error">
              <AlertCircle size={16} />
              {error}
            </div>
          )}

          {authMode === "register" && (
            <label>
              Full name
              <input
                required
                value={auth.name}
                onChange={(e) => setAuth({ ...auth, name: e.target.value })}
                placeholder="Your name"
              />
            </label>
          )}

          <label>
            Email address
            <input
              required
              type="email"
              value={auth.email}
              onChange={(e) => setAuth({ ...auth, email: e.target.value })}
              placeholder="you@company.com"
            />
          </label>

          <label>
            Password
            <input
              required
              minLength="8"
              type="password"
              value={auth.password}
              onChange={(e) => setAuth({ ...auth, password: e.target.value })}
              placeholder="At least 8 characters"
            />
          </label>

          <button className="primary full" disabled={busy}>
            {busy
              ? "Please wait…"
              : authMode === "login"
                ? "Sign in"
                : "Create account"}
          </button>

          <p className="switch-auth">
            {authMode === "login"
              ? "New to TeamFlow?"
              : "Already have an account?"}

            <button
              type="button"
              onClick={() => {
                setAuthMode(authMode === "login" ? "register" : "login");
                setError("");
              }}
            >
              {authMode === "login" ? "Create an account" : "Sign in"}
            </button>
          </p>
        </form>
      </div>
    );
  }

  const unreadCount = notifications.filter(
    (notification) => !notification.isRead,
  ).length;
  const filteredNotifications = notifications.filter((notification) => {
    if (notificationFilter === "Unread") return !notification.isRead;

    if (notificationFilter === "Read") return notification.isRead;

    if (notificationFilter === "Upcoming") {
      return notification.type === "Deadline Approaching";
    }

    if (notificationFilter === "Overdue") {
      return notification.type === "Task Overdue";
    }

    return true;
  });

  const nav = [
    { name: "Dashboard", icon: LayoutDashboard },
    { name: "Projects", icon: FolderKanban },
    { name: "Tasks", icon: ListTodo },
    { name: "Notifications", icon: Bell, badge: unreadCount },
    ...(user.role === "admin" ||
    user.role === "manager" ||
    user.role === "employee"
      ? [{ name: "Messages", icon: MessageCircle }]
      : []),
    ...(canManage
      ? [
          { name: "Employees", icon: Users },
          { name: "Activity Log", icon: Clock3 },
        ]
      : []),
  ];

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileNav ? "open" : ""}`}>
        <div className="brand">
          <span className="brand-mark">T</span> TeamFlow
          <button className="close-nav" onClick={() => setMobileNav(false)}>
            <X size={18} />
          </button>
        </div>

        <div className="workspace-label">WORKSPACE</div>

        <nav>
          {nav.map((item) => (
            <button
              key={item.name}
              className={`nav-item ${page === item.name ? "active" : ""}`}
              onClick={() => {
                setPage(item.name);
                setMobileNav(false);
              }}
            >
              <item.icon size={18} />

              <span className="nav-label">{item.name}</span>

              {item.name === "Notifications" && item.badge > 0 && (
                <span className="notification-badge">
                  {item.badge > 99 ? "99+" : item.badge}
                </span>
              )}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="user-mini">
            <div className="avatar">{user.name.charAt(0).toUpperCase()}</div>
            <div>
              <strong>{user.name}</strong>
              <span>{user.role}</span>
            </div>
          </div>

          <button className="nav-item logout" onClick={logout}>
            <LogOut size={18} />
            Sign out
          </button>
        </div>
      </aside>

      {mobileNav && (
        <div className="scrim" onClick={() => setMobileNav(false)} />
      )}

      <main className="main">
        <header className="topbar">
          <button className="menu-button" onClick={() => setMobileNav(true)}>
            <Menu />
          </button>

          <div className="breadcrumb">
            Workspace <span>/</span> {page}
          </div>

          <div className="top-user">
            <div className="avatar small">
              {user.name.charAt(0).toUpperCase()}
            </div>
            <span>{user.name}</span>
          </div>
        </header>

        <div className="content">
          {error && (
            <div className="alert error">
              <AlertCircle size={16} />
              {error}
              <button onClick={() => setError("")}>Dismiss</button>
            </div>
          )}

          {notice && (
            <div className="alert success">
              <CheckCircle2 size={16} />
              {notice}
            </div>
          )}

          <div className="page-heading">
            <div>
              <p className="eyebrow">YOUR WORKSPACE</p>
              <h1>
                {page === "Dashboard"
                  ? `Good ${
                      new Date().getHours() < 12
                        ? "morning"
                        : new Date().getHours() < 18
                          ? "afternoon"
                          : "evening"
                    }, ${user.name.split(" ")[0]}`
                  : page}
              </h1>

              <p className="muted">
                {page === "Dashboard"
                  ? "Here’s what’s happening across your projects."
                  : page === "Projects"
                    ? "Organize work into clear, trackable projects."
                    : page === "Employees"
                      ? "Manage and view your team members."
                      : "Keep track of every task and deadline."}
              </p>
            </div>

            <div className="heading-actions">
              {page === "Projects" && canManage && (
                <button
                  className="secondary"
                  onClick={() => setShowProject(true)}
                >
                  <Plus size={17} /> New project
                </button>
              )}

              {page === "Tasks" && user?.role !== "employee" && (
                <button
                  className="primary"
                  onClick={() => {
                    setTaskForm({
                      ...emptyTask,
                      project: projects[0]?._id || "",
                    });
                    setShowTask(true);
                  }}
                >
                  <Plus size={17} /> New task
                </button>
              )}
            </div>
          </div>

          {page === "Dashboard" && (
            <>
              <section className="stats-grid">
                <Stat
                  icon={FolderKanban}
                  label="Total projects"
                  value={stats.projects ?? 0}
                  tone="violet"
                />
                <Stat
                  icon={ListTodo}
                  label="Total tasks"
                  value={stats.tasks ?? 0}
                  tone="blue"
                />
                <Stat
                  icon={Clock3}
                  label="In progress"
                  value={stats.doing ?? 0}
                  tone="amber"
                />
                <Stat
                  icon={AlertCircle}
                  label="Overdue tasks"
                  value={stats.overdue ?? 0}
                  tone="rose"
                />
              </section>

              <section className="panel analytics-panel">
                <div className="panel-head">
                  <div>
                    <h3>Task Completion Analytics</h3>
                    <p className="muted">
                      Overall progress of your team's tasks
                    </p>
                  </div>
                  <span className="pill green">
                    {completionPercentage}% Completed
                  </span>
                </div>

                <div className="analytics-content">
                  <div className="chart-container">
                    {totalTasks > 0 ? (
                      <ResponsiveContainer width="100%" height={280}>
                        <PieChart>
                          <Pie
                            data={taskChartData}
                            dataKey="value"
                            nameKey="name"
                            cx="50%"
                            cy="50%"
                            innerRadius={65}
                            outerRadius={100}
                            paddingAngle={4}
                          >
                            <Cell fill="#16a34a" />
                            <Cell fill="#f59e0b" />
                            <Cell fill="#64748b" />
                          </Pie>
                          <Tooltip />
                          <Legend />
                        </PieChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="empty">No task data available yet.</div>
                    )}
                  </div>

                  <div className="analytics-summary">
                    <div>
                      <span className="summary-dot green-dot" />
                      <span>Completed</span>
                      <strong>{stats.done || 0}</strong>
                    </div>

                    <div>
                      <span className="summary-dot amber-dot" />
                      <span>In Progress</span>
                      <strong>{stats.doing || 0}</strong>
                    </div>

                    <div>
                      <span className="summary-dot gray-dot" />
                      <span>Pending</span>
                      <strong>{stats.todo || 0}</strong>
                    </div>

                    <div className="total-summary">
                      <span>Total Tasks</span>
                      <strong>{totalTasks}</strong>
                    </div>
                  </div>
                </div>
              </section>

              {/* Task Priority Analytics */}
              <section className="panel analytics-panel">
                <div className="panel-head">
                  <div>
                    <h3>Task Priority Analytics</h3>
                    <p className="muted">Distribution of tasks by priority</p>
                  </div>

                  <span className="pill blue">
                    {totalPriorityTasks} Total Tasks
                  </span>
                </div>

                <div className="analytics-content">
                  <div className="chart-container">
                    {totalPriorityTasks > 0 ? (
                      <ResponsiveContainer width="100%" height={280}>
                        <PieChart>
                          <Pie
                            data={priorityChartData}
                            dataKey="value"
                            nameKey="name"
                            cx="50%"
                            cy="50%"
                            innerRadius={65}
                            outerRadius={100}
                            paddingAngle={4}
                          >
                            <Cell fill="#ef4444" />
                            <Cell fill="#f59e0b" />
                            <Cell fill="#16a34a" />
                          </Pie>
                          <Tooltip />
                          <Legend />
                        </PieChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="empty">No priority data available.</div>
                    )}
                  </div>
                </div>
              </section>

              {/* Project Progress Analytics */}
              <section className="panel analytics-panel">
                <div className="panel-head">
                  <div>
                    <h3>Project Progress Analytics</h3>
                    <p className="muted">
                      Track completion across your projects
                    </p>
                  </div>
                  <span className="pill blue">{projects.length} Projects</span>
                </div>

                <div className="dashboard-project-progress">
                  {projects.length > 0 ? (
                    projects.slice(0, 5).map((project) => {
                      const projectTasks = tasks.filter(
                        (task) => task.project?._id === project._id,
                      );

                      const completedTasks = projectTasks.filter(
                        (task) => task.status === "Done",
                      ).length;

                      const progress =
                        projectTasks.length > 0
                          ? Math.round(
                              (completedTasks / projectTasks.length) * 100,
                            )
                          : 0;

                      return (
                        <div
                          className="dashboard-project-item"
                          key={project._id}
                        >
                          <div className="dashboard-project-heading">
                            <strong>{project.name}</strong>
                            <span>{progress}%</span>
                          </div>

                          <div className="progress-track">
                            <div
                              className="progress-fill"
                              style={{ width: `${progress}%` }}
                            />
                          </div>

                          <small>
                            {completedTasks} of {projectTasks.length} tasks
                            completed
                          </small>
                        </div>
                      );
                    })
                  ) : (
                    <p className="empty">No projects available yet.</p>
                  )}
                </div>
              </section>

              {/* Project Status Summary */}
              <section className="panel">
                <div className="panel-head">
                  <div>
                    <h3>Project Status Summary</h3>
                    <p className="muted">Current status of all projects</p>
                  </div>
                </div>

                <div className="project-status-summary">
                  <div className="status-summary-card active-summary">
                    <span>Active</span>
                    <strong>
                      {projects.filter((p) => p.status === "Active").length}
                    </strong>
                  </div>

                  <div className="status-summary-card hold-summary">
                    <span>On Hold</span>
                    <strong>
                      {projects.filter((p) => p.status === "On Hold").length}
                    </strong>
                  </div>

                  <div className="status-summary-card completed-summary">
                    <span>Completed</span>
                    <strong>
                      {projects.filter((p) => p.status === "Completed").length}
                    </strong>
                  </div>
                </div>
              </section>

              {/* Employee Workload Analytics */}
              {canManage && (
                <section className="panel analytics-panel">
                  <div className="panel-head">
                    <div>
                      <h3>Employee Workload Analytics</h3>
                      <p className="muted">Tasks assigned to each employee</p>
                    </div>
                  </div>

                  <div className="workload-list">
                    {stats?.employeePerformance?.length > 0 ? (
                      stats.employeePerformance.map((employee) => (
                        <div className="workload-item" key={employee.email}>
                          <div className="workload-heading">
                            <strong>{employee.employeeName}</strong>
                            <span>{employee.totalTasks} Tasks</span>
                          </div>

                          <div className="progress-track">
                            <div
                              className="progress-fill"
                              style={{
                                width: `${employee.completionPercentage || 0}%`,
                              }}
                            />
                          </div>

                          <small>
                            Completed: {employee.completedTasks} | Pending:{" "}
                            {employee.pendingTasks} | In Progress:{" "}
                            {employee.inProgressTasks} | Overdue:{" "}
                            {employee.overdueTasks}
                          </small>

                          <p>
                            Completion:{" "}
                            {Math.round(employee.completionPercentage || 0)}%
                          </p>
                        </div>
                      ))
                    ) : (
                      <p className="empty">
                        No employee workload data available.
                      </p>
                    )}
                  </div>
                </section>
              )}

              {canManage && (
                <section className="panel">
                  <div className="panel-head">
                    <div>
                      <h3>Employee Performance</h3>
                      <p className="muted">
                        Task completion overview for each employee
                      </p>
                    </div>
                  </div>

                  {stats.employeePerformance?.length > 0 ? (
                    <div className="table-wrap">
                      <table>
                        <thead>
                          <tr>
                            <th>Employee</th>
                            <th>Total tasks</th>
                            <th>Completed</th>
                            <th>In progress</th>
                            <th>Pending</th>
                            <th>Performance</th>
                          </tr>
                        </thead>

                        <tbody>
                          {stats.employeePerformance.map((employee) => (
                            <tr key={employee.email}>
                              <td>
                                <strong>{employee.employeeName}</strong>
                                <div className="task-sub">{employee.email}</div>
                              </td>

                              <td>{employee.totalTasks}</td>
                              <td>{employee.completedTasks}</td>
                              <td>{employee.inProgressTasks}</td>
                              <td>{employee.pendingTasks}</td>

                              <td>
                                <strong>
                                  {Math.round(employee.completionPercentage)}%
                                </strong>

                                <div
                                  style={{
                                    height: "7px",
                                    background: "#e5e7eb",
                                    borderRadius: "10px",
                                    marginTop: "7px",
                                    overflow: "hidden",
                                  }}
                                >
                                  <div
                                    style={{
                                      width: `${Math.min(
                                        100,
                                        Math.max(
                                          0,
                                          employee.completionPercentage,
                                        ),
                                      )}%`,
                                      height: "100%",
                                      background: "#16a34a",
                                      borderRadius: "10px",
                                    }}
                                  />
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <p className="muted">No assigned tasks available yet.</p>
                  )}
                </section>
              )}

              <section className="panel">
                <div className="panel-head">
                  <div>
                    <h3>Recent tasks</h3>
                    <p className="muted">Latest activity in your workspace</p>
                  </div>

                  <button
                    className="text-button"
                    onClick={() => setPage("Tasks")}
                  >
                    View all tasks
                  </button>
                </div>

                <TaskTable
                  tasks={tasks.slice(0, 5)}
                  updateTask={updateTask}
                  deleteTask={deleteTask}
                  canManage={canManage}
                  assignableEmployees={assignableEmployees}
                />
              </section>
            </>
          )}

          {page === "Projects" && (
            <section className="project-grid">
              <div className="project-search">
                <input
                  type="text"
                  placeholder="Search projects by name or description..."
                  value={projectSearch}
                  onChange={(e) => setProjectSearch(e.target.value)}
                />
              </div>

              <div className="project-filter">
                <select
                  value={projectStatusFilter}
                  onChange={(e) => setProjectStatusFilter(e.target.value)}
                >
                  <option value="All">All Projects</option>
                  <option value="Active">Active</option>
                  <option value="On Hold">On Hold</option>
                  <option value="Completed">Completed</option>
                </select>
              </div>
              {projects
                .filter((project) => {
                  const search = projectSearch.toLowerCase().trim();

                  const matchesSearch =
                    project.name?.toLowerCase().includes(search) ||
                    project.description?.toLowerCase().includes(search);

                  const matchesStatus =
                    projectStatusFilter === "All" ||
                    project.status === projectStatusFilter;

                  return matchesSearch && matchesStatus;
                })
                .map((project) => {
                  const projectTasks = tasks.filter(
                    (t) => t.project?._id === project._id,
                  );

                  const completedTasks = projectTasks.filter(
                    (t) => t.status === "Done",
                  ).length;

                  const totalTasks = projectTasks.length;

                  const isOverdue =
                    project.deadline &&
                    new Date(project.deadline) < new Date() &&
                    project.status !== "Completed";

                  const daysRemaining = project.deadline
                    ? Math.ceil(
                        (new Date(project.deadline).setHours(0, 0, 0, 0) -
                          new Date().setHours(0, 0, 0, 0)) /
                          (1000 * 60 * 60 * 24),
                      )
                    : null;

                  const progress =
                    totalTasks > 0
                      ? Math.round((completedTasks / totalTasks) * 100)
                      : 0;

                  return (
                    <article className="project-card" key={project._id}>
                      <div className="project-icon">
                        <FolderKanban />
                      </div>

                      <span
                        className={`pill ${
                          project.status === "Completed"
                            ? "green"
                            : project.status === "On Hold"
                              ? "amber"
                              : "blue"
                        }`}
                      >
                        {project.status}
                      </span>

                      <h3>{project.name}</h3>

                      {isOverdue && (
                        <div className="overdue-alert">⚠️ Overdue Project</div>
                      )}

                      {project.deadline && (
                        <div className="project-deadline">
                          <p>
                            Deadline:{" "}
                            {new Date(project.deadline).toLocaleDateString(
                              "en-IN",
                            )}
                          </p>

                          {project.status !== "Completed" && (
                            <p>
                              {daysRemaining < 0
                                ? `Overdue by ${Math.abs(daysRemaining)} days`
                                : daysRemaining === 0
                                  ? "Due today"
                                  : `${daysRemaining} days remaining`}
                            </p>
                          )}
                        </div>
                      )}
                      <p>
                        {project.description || "No description added yet."}
                      </p>

                      <div className="project-progress">
                        <div className="progress-heading">
                          <span>Project Progress</span>
                          <strong>{progress}%</strong>
                        </div>

                        <div className="progress-track">
                          <div
                            className="progress-fill"
                            style={{ width: `${progress}%` }}
                          />
                        </div>

                        <small>
                          {completedTasks} of {totalTasks} tasks completed
                        </small>
                      </div>

                      <div className="project-meta">
                        <span>
                          <ListTodo size={15} /> {totalTasks} tasks
                        </span>

                        <span>
                          <Users size={15} />{" "}
                          {project.createdBy?.name || "Team"}
                        </span>
                      </div>

                      {canManage && (
                        <select
                          aria-label="Project status"
                          value={project.status}
                          onChange={async (e) => {
                            try {
                              await api.patch(`/projects/${project._id}`, {
                                status: e.target.value,
                              });
                              await loadData();
                            } catch (err) {
                              handleError(err);
                            }
                          }}
                        >
                          <option>Active</option>
                          <option>On Hold</option>
                          <option>Completed</option>
                        </select>
                      )}

                      {canManage && (
                        <>
                          <button
                            type="button"
                            className="view-project-btn"
                            onClick={() => openProjectDetails(project)}
                          >
                            View Details
                          </button>

                          <button
                            type="button"
                            className="edit-project-btn"
                            onClick={() => openEditProject(project)}
                          >
                            Edit Project
                          </button>

                          <button
                            type="button"
                            className="delete-project-btn"
                            onClick={() => deleteProject(project)}
                          >
                            Delete Project
                          </button>
                        </>
                      )}
                    </article>
                  );
                })}

              {!projects.length && (
                <Empty
                  title="No projects yet"
                  text={
                    canManage
                      ? "Create your first project to get started."
                      : "Ask an admin or manager to create a project."
                  }
                />
              )}
            </section>
          )}

          {page === "Tasks" && (
            <section className="panel">
              <div className="toolbar">
                <div className="search-box">
                  <Search size={17} />
                  <input
                    placeholder="Search tasks or projects…"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </div>

                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  <option>All</option>
                  <option>Todo</option>
                  <option>In Progress</option>
                  <option>Done</option>
                </select>
              </div>

              <TaskTable
                tasks={filteredTasks}
                updateTask={updateTask}
                deleteTask={deleteTask}
                canManage={canManage}
                assignableEmployees={assignableEmployees}
              />
            </section>
          )}

          {page === "Messages" && (
            <section className="panel messages-layout">
              <aside className="message-contacts">
                <h3>Team Contacts</h3>

                {messageContacts.map((contact) => (
                  <button
                    key={contact._id}
                    className={`message-contact ${
                      selectedContact?._id === contact._id
                        ? "active selected-contact"
                        : ""
                    }`}
                    onClick={() => {
                      setSelectedContact(contact);

                      setMessageContacts((previous) =>
                        previous.map((item) =>
                          item._id === contact._id
                            ? { ...item, unreadCount: 0 }
                            : item,
                        ),
                      );
                    }}
                  >
                    <span className="message-avatar">
                      {contact.name.charAt(0).toUpperCase()}
                    </span>

                    <span className="message-contact-info">
                      <strong>{contact.name}</strong>
                      <small>{contact.role}</small>

                      <small className="last-message-preview">
                        {contact.lastMessage || "No messages yet"}
                      </small>
                    </span>

                    {contact.unreadCount > 0 && (
                      <span className="unread-message-count">
                        {contact.unreadCount}
                      </span>
                    )}
                  </button>
                ))}

                {messageContacts.length === 0 && (
                  <p className="empty">No active contacts available.</p>
                )}
              </aside>

              <div className="message-chat">
                {selectedContact ? (
                  <>
                    <div className="message-chat-header">
                      <h3>{selectedContact.name}</h3>
                      <small>{selectedContact.role}</small>
                    </div>

                    <div className="message-list">
                      {chatMessages.map((message) => (
                        <div
                          key={message._id}
                          className={`message-bubble ${
                            String(message.sender?._id) ===
                            String(user?._id || user?.id)
                              ? "sent"
                              : "received"
                          }`}
                        >
                          <p>{message.content}</p>

                          <small>
                            {new Date(message.createdAt).toLocaleString()}
                          </small>

                          {String(message.sender?._id) ===
                            String(user?._id || user?.id) && (
                            <button
                              type="button"
                              className="delete-message-btn"
                              onClick={() => deleteMessage(message._id)}
                            >
                              Delete for everyone
                            </button>
                          )}
                        </div>
                      ))}

                      {chatMessages.length === 0 && (
                        <p className="empty">Start your conversation.</p>
                      )}
                    </div>

                    <form className="message-compose" onSubmit={sendMessage}>
                      <input
                        value={messageText}
                        onChange={(e) => setMessageText(e.target.value)}
                        placeholder="Write a message..."
                        maxLength={2000}
                      />

                      <button
                        type="submit"
                        className="primary"
                        disabled={sendingMessage || !messageText.trim()}
                      >
                        <Send size={16} />
                        Send
                      </button>
                    </form>
                  </>
                ) : (
                  <p className="empty">Select a contact to start chatting.</p>
                )}
              </div>
            </section>
          )}

          {page === "Notifications" && (
            <section className="panel">
              <div className="panel-head">
                <div>
                  <h3>Notifications</h3>
                  <p className="muted">Stay updated with your tasks.</p>
                </div>

                <div className="notification-filters">
                  {["All", "Unread", "Read", "Upcoming", "Overdue"].map(
                    (filter) => (
                      <button
                        key={filter}
                        className={
                          notificationFilter === filter
                            ? "primary"
                            : "secondary"
                        }
                        onClick={() => setNotificationFilter(filter)}
                      >
                        {filter}
                      </button>
                    ),
                  )}
                </div>

                <button
                  className="secondary"
                  onClick={markAllNotificationsRead}
                  disabled={!notifications.some((n) => !n.isRead)}
                >
                  <Check size={16} />
                  Mark all as read
                </button>

                <button
                  className="secondary"
                  onClick={clearReadNotifications}
                  disabled={!notifications.some((n) => n.isRead)}
                >
                  Clear read
                </button>
              </div>

              {filteredNotifications.length > 0 ? (
                <div className="notification-list">
                  {filteredNotifications.map((notification) => (
                    <article
                      key={notification._id}
                      className={`notification-item ${
                        notification.isRead ? "read" : "unread"
                      }`}
                    >
                      <div>
                        <div className="notification-heading">
                          <strong>{notification.title}</strong>

                          {notification.type === "Task Completed" && (
                            <span className="task-done-badge">Done</span>
                          )}

                          {notification.type === "Deadline Approaching" && (
                            <span className="deadline-warning-badge">
                              Upcoming
                            </span>
                          )}

                          {notification.type === "Task Overdue" && (
                            <span className="deadline-overdue-badge">
                              Overdue
                            </span>
                          )}
                        </div>

                        {notification.type === "Task Assigned" &&
                        notification.message.includes(
                          " has been assigned to ",
                        ) ? (
                          <>
                            <p className="assigned-task-title">
                              {notification.message.split('"')[1]}
                            </p>

                            <div className="assignment-info">
                              <p>
                                <strong>Assigned to:</strong>
                                <span>
                                  {
                                    notification.message.match(
                                      / has been assigned to (.+) by /,
                                    )?.[1]
                                  }
                                </span>
                              </p>

                              <p>
                                <strong>Assigned by:</strong>
                                <span>
                                  {
                                    notification.message.match(
                                      / by (.+)\.$/,
                                    )?.[1]
                                  }
                                </span>
                              </p>
                            </div>
                          </>
                        ) : notification.type === "Task Completed" &&
                          notification.message.includes(
                            " has been completed by ",
                          ) ? (
                          <>
                            <p>
                              The task "{notification.message.split('"')[1]}"
                              has been completed.
                            </p>

                            <p className="notification-actor">
                              Completed by:{" "}
                              {
                                notification.message.match(
                                  / has been completed by (.+)\.$/,
                                )?.[1]
                              }
                            </p>
                          </>
                        ) : (
                          <p>{notification.message}</p>
                        )}

                        <small>
                          {new Date(notification.createdAt).toLocaleString()}
                        </small>
                      </div>

                      {!notification.isRead && (
                        <button
                          onClick={() => markNotificationRead(notification._id)}
                        >
                          Mark as read
                        </button>
                      )}
                    </article>
                  ))}
                </div>
              ) : (
                <p className="empty">No notifications found for this filter.</p>
              )}
            </section>
          )}

          {page === "Activity Log" && (
            <section className="panel">
              <div className="panel-head">
                <div>
                  <h3>Activity Log</h3>
                  <p className="muted">
                    Track important actions performed by your team.
                  </p>
                </div>
                <button
                  type="button"
                  className="secondary"
                  onClick={async () => {
                    await loadActivities();
                  }}
                  // disabled={isRefreshingActivities}
                >
                  <RefreshCw size={16} />
                  {isRefreshingActivities ? "Refreshing..." : "Refresh"}
                </button>
              </div>

              <div className="activity-toolbar">
                <select
                  aria-label="Filter by activity"
                  value={activityFilter}
                  onChange={(e) => setActivityFilter(e.target.value)}
                >
                  <option value="All">All Activities</option>
                  <option value="Created a task">Task Created</option>
                  <option value="Updated task status">
                    Task Status Updated
                  </option>
                  <option value="Deleted a task">Task Deleted</option>
                  <option value="Created a project">Project Created</option>
                  <option value="Updated a project">Project Updated</option>
                  <option value="Deleted a project">Project Deleted</option>
                </select>

                <input
                  type="text"
                  placeholder="Search employee..."
                  aria-label="Search employee"
                  value={activitySearch}
                  onChange={(e) => setActivitySearch(e.target.value)}
                />

                <input
                  type="date"
                  aria-label="Filter by date"
                  value={activityDate}
                  onChange={(e) => setActivityDate(e.target.value)}
                />

                <button
                  type="button"
                  className="secondary activity-clear-btn"
                  onClick={() => {
                    setActivityFilter("All");
                    setActivitySearch("");
                    setActivityDate("");
                  }}
                >
                  Clear
                </button>
              </div>

              {activities.filter(
                (activity) =>
                  (activityFilter === "All" ||
                    activity.action === activityFilter) &&
                  (activity.user?.name || "")
                    .toLowerCase()
                    .includes(activitySearch.toLowerCase()) &&
                  (!activityDate ||
                    new Date(activity.createdAt).toLocaleDateString("en-CA") ===
                      activityDate),
              ).length > 0 ? (
                <div className="activity-list">
                  {activities
                    .filter(
                      (activity) =>
                        (activityFilter === "All" ||
                          activity.action === activityFilter) &&
                        (activity.user?.name || "")
                          .toLowerCase()
                          .includes(activitySearch.toLowerCase()) &&
                        (!activityDate ||
                          new Date(activity.createdAt).toLocaleDateString(
                            "en-CA",
                          ) === activityDate),
                    )
                    .map((activity) => (
                      <article className="activity-item" key={activity._id}>
                        <div
                          className={`activity-icon ${
                            activity.action.includes("Created")
                              ? "activity-created"
                              : activity.action.includes("Deleted")
                                ? "activity-deleted"
                                : "activity-updated"
                          }`}
                        >
                          <Clock3 size={18} />
                        </div>

                        <div className="activity-content">
                          <strong>
                            {activity.user?.name || "Unknown user"}
                          </strong>

                          <p>
                            <span
                              className={`activity-badge ${
                                activity.action.includes("Created")
                                  ? "badge-created"
                                  : activity.action.includes("Deleted")
                                    ? "badge-deleted"
                                    : "badge-updated"
                              }`}
                            >
                              {activity.action}
                            </span>
                          </p>

                          <span>{activity.details}</span>

                          <small>
                            {new Date(activity.createdAt).toLocaleDateString(
                              "en-IN",
                              {
                                day: "2-digit",
                                month: "short",
                                year: "numeric",
                              },
                            )}{" "}
                            •{" "}
                            {new Date(activity.createdAt).toLocaleTimeString(
                              "en-IN",
                              {
                                hour: "2-digit",
                                minute: "2-digit",
                              },
                            )}
                          </small>
                        </div>
                      </article>
                    ))}
                </div>
              ) : (
                <p className="empty">No activities recorded yet.</p>
              )}
            </section>
          )}

          {page === "Employees" && canManage && (
            <section className="panel">
              <div className="panel-head">
                <div>
                  <h3>All Employees</h3>
                  <p className="muted">View your registered team members.</p>
                </div>

                <span>{filteredEmployees.length} Employees</span>
              </div>

              <div className="toolbar">
                <div className="search-box">
                  <Search size={17} />
                  <input
                    type="text"
                    placeholder="Search employee by name or email..."
                    value={employeeQuery}
                    onChange={(e) => setEmployeeQuery(e.target.value)}
                  />
                </div>
              </div>

              {filteredEmployees.length === 0 ? (
                <Empty
                  title="No employees found"
                  text={
                    employeeQuery
                      ? "Try another name or email."
                      : "Employee accounts will appear here after registration."
                  }
                />
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Name</th>
                        <th>Email</th>
                        <th>Role</th>
                        <th>Joined date</th>
                        <th>Status</th>
                        <th>Action</th>
                      </tr>
                    </thead>

                    <tbody>
                      {filteredEmployees.map((employee) => (
                        <tr key={employee._id}>
                          <td>
                            <button
                              className="text-button"
                              onClick={() => setSelectedEmployee(employee)}
                            >
                              {employee.name}
                            </button>
                          </td>

                          <td>{employee.email}</td>
                          <td>{employee.role}</td>
                          <td>
                            {employee.createdAt
                              ? new Date(
                                  employee.createdAt,
                                ).toLocaleDateString()
                              : "—"}
                          </td>

                          <td>
                            <span
                              className={`employee-status-pill ${
                                employee.isActive === false
                                  ? "inactive"
                                  : "active"
                              }`}
                            >
                              {employee.isActive === false
                                ? "Inactive"
                                : "Active"}
                            </span>
                          </td>

                          <td>
                            <button
                              className={
                                employee.isActive === false
                                  ? "primary"
                                  : "secondary"
                              }
                              onClick={() => changeEmployeeStatus(employee)}
                            >
                              {employee.isActive === false
                                ? "Activate"
                                : "Deactivate"}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}
        </div>
      </main>

      {selectedEmployee && (
        <Modal title="Employee Profile" close={() => setSelectedEmployee(null)}>
          <div className="modal-form">
            <div className="avatar">
              {selectedEmployee.name.charAt(0).toUpperCase()}
            </div>

            <h3>{selectedEmployee.name}</h3>
            <p>
              <strong>Email:</strong> {selectedEmployee.email}
            </p>
            <p>
              <strong>Role:</strong> {selectedEmployee.role}
            </p>
            <p>
              <strong>Joined:</strong>{" "}
              {selectedEmployee.createdAt
                ? new Date(selectedEmployee.createdAt).toLocaleDateString()
                : "—"}
            </p>

            <div className="modal-actions">
              <button
                className="primary"
                onClick={() => setSelectedEmployee(null)}
              >
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}

      {showTask && (
        <Modal title="Create a task" close={() => setShowTask(false)}>
          <form onSubmit={createTask} className="modal-form">
            <label>
              Task title
              <input
                required
                maxLength="140"
                value={taskForm.title}
                onChange={(e) =>
                  setTaskForm({
                    ...taskForm,
                    title: e.target.value,
                  })
                }
                placeholder="e.g. Prepare project proposal"
              />
            </label>

            <label>
              Description
              <textarea
                value={taskForm.description}
                onChange={(e) =>
                  setTaskForm({
                    ...taskForm,
                    description: e.target.value,
                  })
                }
                placeholder="Add details…"
              />
            </label>

            <label>
              Project
              <select
                required
                value={taskForm.project}
                onChange={(e) =>
                  setTaskForm({
                    ...taskForm,
                    project: e.target.value,
                  })
                }
              >
                <option value="">Select project</option>
                {projects.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>

            <div className="form-row">
              <label>
                Priority
                <select
                  value={taskForm.priority}
                  onChange={(e) =>
                    setTaskForm({
                      ...taskForm,
                      priority: e.target.value,
                    })
                  }
                >
                  <option>Low</option>
                  <option>Medium</option>
                  <option>High</option>
                </select>
              </label>

              <label>
                Due date
                <input
                  type="date"
                  value={taskForm.dueDate}
                  onChange={(e) =>
                    setTaskForm({
                      ...taskForm,
                      dueDate: e.target.value,
                    })
                  }
                />
              </label>
            </div>

            {canManage && (
              <label>
                Assign Employee
                <select
                  value={taskForm.assignee}
                  onChange={(e) =>
                    setTaskForm({
                      ...taskForm,
                      assignee: e.target.value,
                    })
                  }
                >
                  <option value="">Unassigned</option>
                  {assignableEmployees.map((employee) => (
                    <option key={employee._id} value={employee._id}>
                      {employee.name}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {error && <p className="field-error">{error}</p>}
            <div className="modal-actions">
              {error && <p className="field-error">{error}</p>}

              <button
                type="button"
                className="secondary"
                onClick={() => setShowTask(false)}
              >
                Cancel
              </button>

              <button className="primary" disabled={busy || !projects.length}>
                {busy ? "Saving…" : "Create task"}
              </button>
            </div>

            {!projects.length && (
              <p className="field-note">
                Create a project first before adding tasks.
              </p>
            )}
          </form>
        </Modal>
      )}

      {showProject && (
        <Modal title="Create a project" close={() => setShowProject(false)}>
          <form onSubmit={createProject} className="modal-form">
            <label>
              Project name
              <input
                required
                maxLength="100"
                value={projectForm.name}
                onChange={(e) =>
                  setProjectForm({
                    ...projectForm,
                    name: e.target.value,
                  })
                }
                placeholder="e.g. Website Redesign"
              />
            </label>

            <label>
              Description
              <textarea
                value={projectForm.description}
                onChange={(e) =>
                  setProjectForm({
                    ...projectForm,
                    description: e.target.value,
                  })
                }
                placeholder="What is this project about?"
              />
            </label>
            <label>
              Project Deadline
              <input
                type="date"
                value={projectForm.deadline || ""}
                onChange={(e) =>
                  setProjectForm({
                    ...projectForm,
                    deadline: e.target.value,
                  })
                }
              />
            </label>

            <div className="modal-actions">
              <button
                type="button"
                className="secondary"
                onClick={() => setShowProject(false)}
              >
                Cancel
              </button>

              <button className="primary" disabled={busy}>
                {busy ? "Saving…" : "Create project"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {showEditProject && (
        <Modal title="Edit Project" close={() => setShowEditProject(false)}>
          <form onSubmit={updateProject} className="modal-form">
            <label>
              Project Name
              <input
                required
                maxLength="100"
                value={editProjectForm.name}
                onChange={(e) =>
                  setEditProjectForm({
                    ...editProjectForm,
                    name: e.target.value,
                  })
                }
                placeholder="Enter project name"
              />
            </label>

            <label>
              Description
              <textarea
                value={editProjectForm.description}
                onChange={(e) =>
                  setEditProjectForm({
                    ...editProjectForm,
                    description: e.target.value,
                  })
                }
                placeholder="Enter project description"
              />
            </label>
            <label>
              Project Deadline
              <input
                type="date"
                value={editProjectForm.deadline || ""}
                onChange={(e) =>
                  setEditProjectForm({
                    ...editProjectForm,
                    deadline: e.target.value,
                  })
                }
              />
            </label>
            <label>
              Project Status
              <select
                value={editProjectForm.status}
                onChange={(e) =>
                  setEditProjectForm({
                    ...editProjectForm,
                    status: e.target.value,
                  })
                }
              >
                <option>Active</option>
                <option>On Hold</option>
                <option>Completed</option>
              </select>
            </label>

            {error && <p className="field-error">{error}</p>}

            <div className="modal-actions">
              <button
                type="button"
                className="secondary-btn"
                onClick={() => setShowEditProject(false)}
              >
                Cancel
              </button>

              <button type="submit" disabled={busy}>
                {busy ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {showProjectDetails && selectedProject && (
        <Modal
          title="Project Details"
          close={() => setShowProjectDetails(false)}
        >
          <div className="modal-form">
            <div>
              <label>Project Name</label>
              <h3>{selectedProject.name}</h3>
            </div>

            <div>
              <label>Description</label>
              <p>
                {selectedProject.description || "No description added yet."}
              </p>
            </div>

            <div>
              <label>Project Status</label>
              <p>{selectedProject.status}</p>
            </div>

            <div>
              <label>Project Deadline</label>
              {selectedProject.deadline ? (
                <p>
                  {new Date(selectedProject.deadline).toLocaleDateString(
                    "en-IN",
                  )}
                </p>
              ) : (
                <p>No deadline set</p>
              )}
            </div>

            <div>
              <label>Project Tasks</label>

              {(() => {
                const projectTasks = tasks.filter(
                  (task) => task.project?._id === selectedProject._id,
                );

                const totalTasks = projectTasks.length;

                const completedTasks = projectTasks.filter(
                  (task) => task.status === "Done",
                ).length;

                const pendingTasks = totalTasks - completedTasks;

                const progress =
                  totalTasks > 0
                    ? Math.round((completedTasks / totalTasks) * 100)
                    : 0;

                return (
                  <>
                    <div className="project-progress-details">
                      <div className="progress-stats">
                        <span>Total Tasks: {totalTasks}</span>
                        <span>Completed: {completedTasks}</span>
                        <span>Pending: {pendingTasks}</span>
                        <strong>{progress}% Complete</strong>
                      </div>

                      <div className="project-progress-bar">
                        <div
                          className="project-progress-fill"
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                    </div>

                    {totalTasks > 0 ? (
                      <div className="project-detail-tasks">
                        {projectTasks.map((task) => (
                          <div key={task._id} className="project-detail-task">
                            <strong>{task.title}</strong>
                            <span>{task.status}</span>
                            <small>Priority: {task.priority}</small>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p>No tasks have been added to this project yet.</p>
                    )}
                  </>
                );
              })()}
            </div>

            <div className="modal-actions">
              <button
                type="button"
                className="secondary-btn"
                onClick={() => setShowProjectDetails(false)}
              >
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

function Stat({ icon: Icon, label, value, tone }) {
  return (
    <div className="stat-card">
      <div className={`stat-icon ${tone}`}>
        <Icon size={19} />
      </div>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function Empty({ title, text }) {
  return (
    <div className="empty">
      <div className="empty-icon">
        <FolderKanban />
      </div>
      <h3>{title}</h3>
      <p>{text}</p>
    </div>
  );
}

function Modal({ title, close, children }) {
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="modal">
        <div className="modal-head">
          <h2>{title}</h2>
          <button onClick={close} aria-label="Close">
            <X />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function TaskTable({
  tasks,
  updateTask,
  deleteTask,
  canManage,
  assignableEmployees = [],
}) {
  const [editingTaskId, setEditingTaskId] = useState(null);
  const [selectedAssignee, setSelectedAssignee] = useState("");
  const [selectedDueDate, setSelectedDueDate] = useState("");

  if (!tasks.length) {
    return (
      <Empty
        title="No tasks found"
        text="Create a task or change your search filters."
      />
    );
  }

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Task</th>
            <th>Project</th>
            <th>Priority</th>
            <th>Due date</th>
            <th>Status</th>
            {canManage && <th>Actions</th>}
          </tr>
        </thead>

        <tbody>
          {tasks.map((task) => (
            <tr
              key={task._id}
              className={
                task.status !== "Done" &&
                task.dueDate &&
                new Date(task.dueDate) < new Date().setHours(0, 0, 0, 0)
                  ? "task-overdue-row"
                  : ""
              }
            >
              <td>
                <div className="task-name">{task.title}</div>

                {editingTaskId === task._id ? (
                  <select
                    value={selectedAssignee}
                    onChange={(e) => setSelectedAssignee(e.target.value)}
                  >
                    <option value="">Unassigned</option>
                    {assignableEmployees.map((employee) => (
                      <option key={employee._id} value={employee._id}>
                        {employee.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="task-sub">
                    {task.assignee?.name || "Unassigned"}
                  </div>
                )}
              </td>

              <td>{task.project?.name || "—"}</td>

              <td>
                <span className={`priority ${task.priority.toLowerCase()}`}>
                  <i />
                  {task.priority}
                </span>
              </td>

              <td>
                <span className="date-cell">
                  <CalendarDays size={14} />
                  {task.dueDate
                    ? new Date(task.dueDate).toLocaleDateString()
                    : "No date"}
                </span>
              </td>

              <td>
                <select
                  className={`status-select ${
                    task.status === "Done"
                      ? "done"
                      : task.status === "In Progress"
                        ? "doing"
                        : ""
                  }`}
                  value={task.status}
                  onChange={(e) =>
                    updateTask(task._id, { status: e.target.value })
                  }
                >
                  <option>Todo</option>
                  <option>In Progress</option>
                  <option>Done</option>
                </select>
              </td>

              {canManage && (
                <td>
                  {editingTaskId === task._id ? (
                    <>
                      <select
                        value={selectedAssignee}
                        onChange={(e) => setSelectedAssignee(e.target.value)}
                      >
                        <option value="">Unassigned</option>
                        {assignableEmployees.map((employee) => (
                          <option key={employee._id} value={employee._id}>
                            {employee.name}
                          </option>
                        ))}
                      </select>

                      <input
                        type="date"
                        value={selectedDueDate}
                        onChange={(e) => setSelectedDueDate(e.target.value)}
                      />

                      <button
                        onClick={async () => {
                          const saved = await updateTask(task._id, {
                            assignee: selectedAssignee || null,
                            dueDate: selectedDueDate || null,
                          });

                          if (saved) setEditingTaskId(null);
                        }}
                      >
                        Save
                      </button>

                      <button
                        onClick={() => {
                          setEditingTaskId(null);
                          setSelectedAssignee("");
                          setSelectedDueDate("");
                        }}
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <>
                      <div className="task-actions">
                        <button
                          type="button"
                          className="task-edit-btn"
                          onClick={() => {
                            setEditingTaskId(task._id);
                            setSelectedAssignee(task.assignee?._id || "");
                            setSelectedDueDate(
                              task.dueDate
                                ? new Date(task.dueDate)
                                    .toISOString()
                                    .split("T")[0]
                                : "",
                            );
                          }}
                        >
                          Edit
                        </button>

                        <button
                          type="button"
                          className="task-delete-btn"
                          onClick={() => deleteTask(task._id)}
                        >
                          Delete
                        </button>
                      </div>
                    </>
                  )}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default App;
