/**
 * Advanced Task Management Platform
 * Features: CRUD operations, Drag & Drop, Filters, Search, Tags, Statistics, Pomodoro Timer, Export
 * Author: Claude AI
 * Date: 2025
 */

// ===================================
// Global State Management
// ===================================

const APP_STATE = {
    tasks: [],
    currentEditId: null,
    filters: {
        priority: 'all',
        status: 'all',
        search: '',
        sortBy: 'date'
    },
    theme: localStorage.getItem('theme') || 'light',
    pomodoro: {
        isRunning: false,
        isWorkSession: true,
        timeLeft: 25 * 60,
        workDuration: 25 * 60,
        breakDuration: 5 * 60,
        interval: null,
        dailySessions: parseInt(localStorage.getItem('dailySessions') || '0')
    }
};

// ===================================
// Utility Functions
// ===================================

/**
 * Generate unique ID
 */
const generateId = () => {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
};

/**
 * Format date to readable string
 */
const formatDate = (dateString) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    const now = new Date();
    const diff = date - now;
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));

    if (days < 0) return 'متأخر';
    if (days === 0) return 'اليوم';
    if (days === 1) return 'غداً';

    return date.toLocaleDateString('ar-SA', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
};

/**
 * Check if task is overdue
 */
const isOverdue = (dateString) => {
    if (!dateString) return false;
    return new Date(dateString) < new Date();
};

/**
 * Highlight search terms in text
 */
const highlightText = (text, search) => {
    if (!search || !text) return text;
    const regex = new RegExp(`(${search})`, 'gi');
    return text.replace(regex, '<mark>$1</mark>');
};

/**
 * Show notification
 */
const showNotification = (title, message, type = 'info') => {
    const container = document.getElementById('notificationsContainer');
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;

    const icons = {
        success: '✅',
        error: '❌',
        warning: '⚠️',
        info: 'ℹ️'
    };

    notification.innerHTML = `
        <div class="notification-icon">${icons[type]}</div>
        <div class="notification-content">
            <div class="notification-title">${title}</div>
            <p class="notification-message">${message}</p>
        </div>
    `;

    container.appendChild(notification);

    setTimeout(() => {
        notification.remove();
    }, 3000);
};

/**
 * Show loading overlay
 */
const showLoading = () => {
    document.getElementById('loadingOverlay').classList.add('active');
};

const hideLoading = () => {
    document.getElementById('loadingOverlay').classList.remove('active');
};

/**
 * Debounce function for performance
 */
const debounce = (func, wait) => {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
};

// ===================================
// Local Storage Functions
// ===================================

/**
 * Load tasks from localStorage
 */
const loadTasks = () => {
    try {
        const tasksJSON = localStorage.getItem('tasks');
        APP_STATE.tasks = tasksJSON ? JSON.parse(tasksJSON) : [];
    } catch (error) {
        console.error('Error loading tasks:', error);
        APP_STATE.tasks = [];
        showNotification('خطأ', 'فشل تحميل المهام', 'error');
    }
};

/**
 * Save tasks to localStorage
 */
const saveTasks = () => {
    try {
        localStorage.setItem('tasks', JSON.stringify(APP_STATE.tasks));
    } catch (error) {
        console.error('Error saving tasks:', error);
        showNotification('خطأ', 'فشل حفظ المهام', 'error');
    }
};

// ===================================
// Task CRUD Operations
// ===================================

/**
 * Create new task
 */
const createTask = (taskData) => {
    const newTask = {
        id: generateId(),
        title: taskData.title,
        description: taskData.description,
        priority: taskData.priority,
        status: taskData.status,
        dueDate: taskData.dueDate,
        tags: taskData.tags,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
    };

    APP_STATE.tasks.unshift(newTask);
    saveTasks();
    renderTasks();
    showNotification('نجاح', 'تم إضافة المهمة بنجاح', 'success');
    checkTaskNotifications();
};

/**
 * Update existing task
 */
const updateTask = (id, taskData) => {
    const taskIndex = APP_STATE.tasks.findIndex(task => task.id === id);

    if (taskIndex !== -1) {
        APP_STATE.tasks[taskIndex] = {
            ...APP_STATE.tasks[taskIndex],
            ...taskData,
            updatedAt: new Date().toISOString()
        };
        saveTasks();
        renderTasks();
        showNotification('نجاح', 'تم تحديث المهمة بنجاح', 'success');
        checkTaskNotifications();
    }
};

/**
 * Delete task
 */
const deleteTask = (id) => {
    if (confirm('هل أنت متأكد من حذف هذه المهمة؟')) {
        APP_STATE.tasks = APP_STATE.tasks.filter(task => task.id !== id);
        saveTasks();
        renderTasks();
        showNotification('نجاح', 'تم حذف المهمة بنجاح', 'success');
    }
};

/**
 * Get task by ID
 */
const getTaskById = (id) => {
    return APP_STATE.tasks.find(task => task.id === id);
};

// ===================================
// Filter & Search Functions
// ===================================

/**
 * Apply all filters and search
 */
const getFilteredTasks = () => {
    let filtered = [...APP_STATE.tasks];

    // Priority filter
    if (APP_STATE.filters.priority !== 'all') {
        filtered = filtered.filter(task => task.priority === APP_STATE.filters.priority);
    }

    // Status filter
    if (APP_STATE.filters.status !== 'all') {
        filtered = filtered.filter(task => task.status === APP_STATE.filters.status);
    }

    // Search filter
    if (APP_STATE.filters.search) {
        const searchLower = APP_STATE.filters.search.toLowerCase();
        filtered = filtered.filter(task => {
            return task.title.toLowerCase().includes(searchLower) ||
                   task.description.toLowerCase().includes(searchLower) ||
                   task.tags.some(tag => tag.toLowerCase().includes(searchLower));
        });
    }

    // Sort
    filtered.sort((a, b) => {
        switch (APP_STATE.filters.sortBy) {
            case 'priority':
                const priorityOrder = { high: 0, medium: 1, low: 2 };
                return priorityOrder[a.priority] - priorityOrder[b.priority];
            case 'title':
                return a.title.localeCompare(b.title, 'ar');
            case 'date':
            default:
                return new Date(b.createdAt) - new Date(a.createdAt);
        }
    });

    return filtered;
};

// ===================================
// Render Functions
// ===================================

/**
 * Render single task card
 */
const renderTaskCard = (task) => {
    const isTaskOverdue = isOverdue(task.dueDate);
    const searchTerm = APP_STATE.filters.search;

    return `
        <article
            class="task-card priority-${task.priority}"
            draggable="true"
            data-task-id="${task.id}"
            role="listitem"
        >
            <div class="task-header">
                <span class="task-status status-${task.status}">
                    ${task.status === 'completed' ? 'مكتملة' :
                      task.status === 'in-progress' ? 'قيد التنفيذ' : 'قيد الانتظار'}
                </span>
                <div class="task-actions">
                    <button
                        class="task-action-btn edit"
                        onclick="openEditModal('${task.id}')"
                        aria-label="تعديل المهمة"
                    >✏️</button>
                    <button
                        class="task-action-btn delete"
                        onclick="deleteTask('${task.id}')"
                        aria-label="حذف المهمة"
                    >🗑️</button>
                </div>
            </div>

            <h3 class="task-title">${highlightText(task.title, searchTerm)}</h3>

            ${task.description ?
                `<p class="task-description">${highlightText(task.description, searchTerm)}</p>`
                : ''}

            <div class="task-meta">
                ${task.dueDate ?
                    `<div class="task-due-date ${isTaskOverdue ? 'overdue' : ''}">
                        <span>📅</span>
                        <span>${formatDate(task.dueDate)}</span>
                    </div>`
                    : ''}

                <div>
                    <span>الأولوية: </span>
                    <strong>${task.priority === 'high' ? 'عالية' :
                              task.priority === 'medium' ? 'متوسطة' : 'منخفضة'}</strong>
                </div>
            </div>

            ${task.tags.length > 0 ?
                `<div class="task-tags">
                    ${task.tags.map(tag =>
                        `<span class="task-tag">${highlightText(tag, searchTerm)}</span>`
                    ).join('')}
                </div>`
                : ''}
        </article>
    `;
};

/**
 * Render all tasks
 */
const renderTasks = () => {
    const container = document.getElementById('tasksContainer');
    const emptyState = document.getElementById('emptyState');
    const filteredTasks = getFilteredTasks();

    if (filteredTasks.length === 0) {
        container.innerHTML = '';
        emptyState.classList.add('visible');
    } else {
        emptyState.classList.remove('visible');
        container.innerHTML = filteredTasks.map(task => renderTaskCard(task)).join('');
        initDragAndDrop();
    }
};

// ===================================
// Drag and Drop
// ===================================

let draggedElement = null;

const initDragAndDrop = () => {
    const taskCards = document.querySelectorAll('.task-card');

    taskCards.forEach(card => {
        card.addEventListener('dragstart', handleDragStart);
        card.addEventListener('dragend', handleDragEnd);
        card.addEventListener('dragover', handleDragOver);
        card.addEventListener('drop', handleDrop);
    });
};

const handleDragStart = (e) => {
    draggedElement = e.target;
    e.target.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move';
};

const handleDragEnd = (e) => {
    e.target.classList.remove('dragging');
};

const handleDragOver = (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';

    const afterElement = getDragAfterElement(e.currentTarget.parentElement, e.clientY);
    const dragging = document.querySelector('.dragging');

    if (afterElement == null) {
        e.currentTarget.parentElement.appendChild(dragging);
    } else {
        e.currentTarget.parentElement.insertBefore(dragging, afterElement);
    }
};

const handleDrop = (e) => {
    e.preventDefault();

    // Reorder tasks in state
    const container = document.getElementById('tasksContainer');
    const newOrder = Array.from(container.querySelectorAll('.task-card'))
        .map(card => card.dataset.taskId);

    APP_STATE.tasks.sort((a, b) => {
        return newOrder.indexOf(a.id) - newOrder.indexOf(b.id);
    });

    saveTasks();
    showNotification('نجاح', 'تم إعادة ترتيب المهام', 'success');
};

const getDragAfterElement = (container, y) => {
    const draggableElements = [...container.querySelectorAll('.task-card:not(.dragging)')];

    return draggableElements.reduce((closest, child) => {
        const box = child.getBoundingClientRect();
        const offset = y - box.top - box.height / 2;

        if (offset < 0 && offset > closest.offset) {
            return { offset: offset, element: child };
        } else {
            return closest;
        }
    }, { offset: Number.NEGATIVE_INFINITY }).element;
};

// ===================================
// Modal Functions
// ===================================

/**
 * Open task modal for creating/editing
 */
const openTaskModal = () => {
    const modal = document.getElementById('taskModal');
    const modalTitle = document.getElementById('modalTitle');
    const form = document.getElementById('taskForm');

    APP_STATE.currentEditId = null;
    modalTitle.textContent = 'مهمة جديدة';
    form.reset();

    modal.classList.add('active');
    document.getElementById('taskTitle').focus();
};

const openEditModal = (taskId) => {
    const task = getTaskById(taskId);
    if (!task) return;

    const modal = document.getElementById('taskModal');
    const modalTitle = document.getElementById('modalTitle');

    APP_STATE.currentEditId = taskId;
    modalTitle.textContent = 'تعديل المهمة';

    document.getElementById('taskTitle').value = task.title;
    document.getElementById('taskDescription').value = task.description;
    document.getElementById('taskPriority').value = task.priority;
    document.getElementById('taskStatus').value = task.status;

    if (task.dueDate) {
        const date = new Date(task.dueDate);
        const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000)
            .toISOString()
            .slice(0, 16);
        document.getElementById('taskDueDate').value = localDate;
    }

    document.getElementById('taskTags').value = task.tags.join(', ');

    modal.classList.add('active');
    document.getElementById('taskTitle').focus();
};

const closeTaskModal = () => {
    const modal = document.getElementById('taskModal');
    modal.classList.remove('active');
    document.getElementById('taskForm').reset();
    APP_STATE.currentEditId = null;
};

/**
 * Handle task form submission
 */
const handleTaskFormSubmit = (e) => {
    e.preventDefault();

    const taskData = {
        title: document.getElementById('taskTitle').value.trim(),
        description: document.getElementById('taskDescription').value.trim(),
        priority: document.getElementById('taskPriority').value,
        status: document.getElementById('taskStatus').value,
        dueDate: document.getElementById('taskDueDate').value,
        tags: document.getElementById('taskTags').value
            .split(',')
            .map(tag => tag.trim())
            .filter(tag => tag)
    };

    if (APP_STATE.currentEditId) {
        updateTask(APP_STATE.currentEditId, taskData);
    } else {
        createTask(taskData);
    }

    closeTaskModal();
};

// ===================================
// Statistics Functions
// ===================================

/**
 * Calculate statistics
 */
const calculateStats = () => {
    const total = APP_STATE.tasks.length;
    const completed = APP_STATE.tasks.filter(t => t.status === 'completed').length;
    const pending = APP_STATE.tasks.filter(t => t.status === 'pending').length;
    const inProgress = APP_STATE.tasks.filter(t => t.status === 'in-progress').length;
    const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;

    return {
        total,
        completed,
        pending,
        inProgress,
        completionRate,
        byPriority: {
            high: APP_STATE.tasks.filter(t => t.priority === 'high').length,
            medium: APP_STATE.tasks.filter(t => t.priority === 'medium').length,
            low: APP_STATE.tasks.filter(t => t.priority === 'low').length
        }
    };
};

/**
 * Render statistics
 */
const renderStatistics = () => {
    const stats = calculateStats();

    document.getElementById('totalTasks').textContent = stats.total;
    document.getElementById('completedTasks').textContent = stats.completed;
    document.getElementById('pendingTasks').textContent = stats.pending;
    document.getElementById('completionRate').textContent = `${stats.completionRate}%`;

    renderStatusChart(stats);
    renderPriorityChart(stats);
};

/**
 * Simple chart rendering using Canvas
 */
const renderStatusChart = (stats) => {
    const canvas = document.getElementById('statusChart');
    const ctx = canvas.getContext('2d');

    canvas.width = canvas.offsetWidth;
    canvas.height = 300;

    const data = [
        { label: 'قيد الانتظار', value: stats.pending, color: '#f59e0b' },
        { label: 'قيد التنفيذ', value: stats.inProgress, color: '#3b82f6' },
        { label: 'مكتملة', value: stats.completed, color: '#10b981' }
    ];

    drawBarChart(ctx, canvas.width, canvas.height, data);
};

const renderPriorityChart = (stats) => {
    const canvas = document.getElementById('priorityChart');
    const ctx = canvas.getContext('2d');

    canvas.width = canvas.offsetWidth;
    canvas.height = 300;

    const data = [
        { label: 'عالية', value: stats.byPriority.high, color: '#ef4444' },
        { label: 'متوسطة', value: stats.byPriority.medium, color: '#f59e0b' },
        { label: 'منخفضة', value: stats.byPriority.low, color: '#10b981' }
    ];

    drawBarChart(ctx, canvas.width, canvas.height, data);
};

const drawBarChart = (ctx, width, height, data) => {
    const padding = 40;
    const barWidth = (width - padding * 2) / data.length - 20;
    const maxValue = Math.max(...data.map(d => d.value), 1);

    ctx.clearRect(0, 0, width, height);
    ctx.textAlign = 'center';
    ctx.font = '14px Arial';

    data.forEach((item, index) => {
        const barHeight = (item.value / maxValue) * (height - padding * 2);
        const x = padding + index * ((width - padding * 2) / data.length);
        const y = height - padding - barHeight;

        // Draw bar
        ctx.fillStyle = item.color;
        ctx.fillRect(x, y, barWidth, barHeight);

        // Draw value
        ctx.fillStyle = '#64748b';
        ctx.fillText(item.value, x + barWidth / 2, y - 10);

        // Draw label
        ctx.fillText(item.label, x + barWidth / 2, height - padding + 20);
    });
};

/**
 * Open statistics modal
 */
const openStatsModal = () => {
    const modal = document.getElementById('statsModal');
    renderStatistics();
    modal.classList.add('active');
};

const closeStatsModal = () => {
    document.getElementById('statsModal').classList.remove('active');
};

// ===================================
// Pomodoro Timer Functions
// ===================================

const openPomodoroModal = () => {
    const modal = document.getElementById('pomodoroModal');
    updatePomodoroDisplay();
    modal.classList.add('active');
};

const closePomodoroModal = () => {
    document.getElementById('pomodoroModal').classList.remove('active');
};

const updatePomodoroDisplay = () => {
    const minutes = Math.floor(APP_STATE.pomodoro.timeLeft / 60);
    const seconds = APP_STATE.pomodoro.timeLeft % 60;

    document.getElementById('pomodoroTime').textContent =
        `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;

    // Update progress circle
    const totalTime = APP_STATE.pomodoro.isWorkSession ?
        APP_STATE.pomodoro.workDuration : APP_STATE.pomodoro.breakDuration;
    const progress = (APP_STATE.pomodoro.timeLeft / totalTime) * 565;

    document.getElementById('pomodoroProgress').style.strokeDashoffset = 565 - progress;

    // Update sessions count
    document.getElementById('dailySessions').textContent = APP_STATE.pomodoro.dailySessions;
};

const startPomodoro = () => {
    if (APP_STATE.pomodoro.isRunning) {
        pausePomodoro();
        return;
    }

    APP_STATE.pomodoro.isRunning = true;
    document.getElementById('pomodoroStartBtn').textContent = 'إيقاف مؤقت';

    APP_STATE.pomodoro.interval = setInterval(() => {
        APP_STATE.pomodoro.timeLeft--;

        if (APP_STATE.pomodoro.timeLeft <= 0) {
            clearInterval(APP_STATE.pomodoro.interval);
            pomodoroComplete();
        }

        updatePomodoroDisplay();
    }, 1000);
};

const pausePomodoro = () => {
    APP_STATE.pomodoro.isRunning = false;
    clearInterval(APP_STATE.pomodoro.interval);
    document.getElementById('pomodoroStartBtn').textContent = 'استئناف';
};

const resetPomodoro = () => {
    pausePomodoro();
    APP_STATE.pomodoro.timeLeft = APP_STATE.pomodoro.workDuration;
    APP_STATE.pomodoro.isWorkSession = true;
    document.getElementById('pomodoroStartBtn').textContent = 'ابدأ';
    updatePomodoroDisplay();
};

const pomodoroComplete = () => {
    APP_STATE.pomodoro.isRunning = false;

    if (APP_STATE.pomodoro.isWorkSession) {
        APP_STATE.pomodoro.dailySessions++;
        localStorage.setItem('dailySessions', APP_STATE.pomodoro.dailySessions.toString());
        showNotification('انتهت جلسة العمل!', 'حان وقت الاستراحة', 'success');
        APP_STATE.pomodoro.timeLeft = APP_STATE.pomodoro.breakDuration;
        APP_STATE.pomodoro.isWorkSession = false;
    } else {
        showNotification('انتهت الاستراحة!', 'استعد لجلسة عمل جديدة', 'info');
        APP_STATE.pomodoro.timeLeft = APP_STATE.pomodoro.workDuration;
        APP_STATE.pomodoro.isWorkSession = true;
    }

    document.getElementById('pomodoroStartBtn').textContent = 'ابدأ';
    updatePomodoroDisplay();

    // Play notification sound (browser notification API)
    if ('Notification' in window && Notification.permission === 'granted') {
        new Notification('مؤقت بومودورو', {
            body: APP_STATE.pomodoro.isWorkSession ? 'استعد لجلسة عمل جديدة' : 'حان وقت الاستراحة',
            icon: '⏱️'
        });
    }
};

const updatePomodoroDurations = () => {
    const workDuration = parseInt(document.getElementById('workDuration').value) * 60;
    const breakDuration = parseInt(document.getElementById('breakDuration').value) * 60;

    APP_STATE.pomodoro.workDuration = workDuration;
    APP_STATE.pomodoro.breakDuration = breakDuration;

    if (!APP_STATE.pomodoro.isRunning) {
        APP_STATE.pomodoro.timeLeft = APP_STATE.pomodoro.isWorkSession ? workDuration : breakDuration;
        updatePomodoroDisplay();
    }
};

// ===================================
// Export Functions
// ===================================

const openExportModal = () => {
    document.getElementById('exportModal').classList.add('active');
};

const closeExportModal = () => {
    document.getElementById('exportModal').classList.remove('active');
};

const exportToJSON = () => {
    const dataStr = JSON.stringify(APP_STATE.tasks, null, 2);
    const dataUri = 'data:application/json;charset=utf-8,' + encodeURIComponent(dataStr);

    const exportFileDefaultName = `tasks_${new Date().toISOString().split('T')[0]}.json`;

    const linkElement = document.createElement('a');
    linkElement.setAttribute('href', dataUri);
    linkElement.setAttribute('download', exportFileDefaultName);
    linkElement.click();

    showNotification('نجاح', 'تم تصدير المهام كملف JSON', 'success');
    closeExportModal();
};

const exportToCSV = () => {
    const headers = ['العنوان', 'الوصف', 'الأولوية', 'الحالة', 'تاريخ الاستحقاق', 'الوسوم'];
    const rows = APP_STATE.tasks.map(task => [
        task.title,
        task.description,
        task.priority,
        task.status,
        task.dueDate || '',
        task.tags.join('; ')
    ]);

    let csvContent = '\ufeff'; // UTF-8 BOM for Arabic support
    csvContent += headers.join(',') + '\n';
    csvContent += rows.map(row => row.map(cell => `"${cell}"`).join(',')).join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);

    const linkElement = document.createElement('a');
    linkElement.setAttribute('href', url);
    linkElement.setAttribute('download', `tasks_${new Date().toISOString().split('T')[0]}.csv`);
    linkElement.click();

    showNotification('نجاح', 'تم تصدير المهام كملف CSV', 'success');
    closeExportModal();
};

// ===================================
// Theme Functions
// ===================================

const toggleTheme = () => {
    APP_STATE.theme = APP_STATE.theme === 'light' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', APP_STATE.theme);
    localStorage.setItem('theme', APP_STATE.theme);

    const icon = document.querySelector('#themeToggle .icon');
    icon.textContent = APP_STATE.theme === 'dark' ? '☀️' : '🌙';
};

// ===================================
// Notification System for Due Tasks
// ===================================

const checkTaskNotifications = () => {
    const now = new Date();
    const upcomingTasks = APP_STATE.tasks.filter(task => {
        if (!task.dueDate || task.status === 'completed') return false;

        const dueDate = new Date(task.dueDate);
        const diff = dueDate - now;
        const hoursDiff = diff / (1000 * 60 * 60);

        return hoursDiff > 0 && hoursDiff <= 24;
    });

    if (upcomingTasks.length > 0) {
        showNotification(
            'تذكير بالمهام',
            `لديك ${upcomingTasks.length} مهمة مستحقة خلال 24 ساعة`,
            'warning'
        );
    }
};

// Request notification permission
const requestNotificationPermission = () => {
    if ('Notification' in window && Notification.permission === 'default') {
        Notification.requestPermission();
    }
};

// ===================================
// Event Listeners
// ===================================

const initEventListeners = () => {
    // Modal controls
    document.getElementById('addTaskBtn').addEventListener('click', openTaskModal);
    document.getElementById('closeModal').addEventListener('click', closeTaskModal);
    document.getElementById('cancelBtn').addEventListener('click', closeTaskModal);
    document.querySelector('#taskModal .modal-overlay').addEventListener('click', closeTaskModal);

    // Form submission
    document.getElementById('taskForm').addEventListener('submit', handleTaskFormSubmit);

    // Theme toggle
    document.getElementById('themeToggle').addEventListener('click', toggleTheme);

    // Stats modal
    document.getElementById('statsToggle').addEventListener('click', openStatsModal);
    document.getElementById('closeStatsModal').addEventListener('click', closeStatsModal);
    document.querySelector('#statsModal .modal-overlay').addEventListener('click', closeStatsModal);

    // Pomodoro modal
    document.getElementById('pomodoroToggle').addEventListener('click', openPomodoroModal);
    document.getElementById('closePomodoroModal').addEventListener('click', closePomodoroModal);
    document.querySelector('#pomodoroModal .modal-overlay').addEventListener('click', closePomodoroModal);
    document.getElementById('pomodoroStartBtn').addEventListener('click', startPomodoro);
    document.getElementById('pomodoroResetBtn').addEventListener('click', resetPomodoro);
    document.getElementById('workDuration').addEventListener('change', updatePomodoroDurations);
    document.getElementById('breakDuration').addEventListener('change', updatePomodoroDurations);

    // Export modal
    document.getElementById('exportBtn').addEventListener('click', openExportModal);
    document.getElementById('closeExportModal').addEventListener('click', closeExportModal);
    document.querySelector('#exportModal .modal-overlay').addEventListener('click', closeExportModal);
    document.getElementById('exportJSON').addEventListener('click', exportToJSON);
    document.getElementById('exportCSV').addEventListener('click', exportToCSV);

    // Search
    const searchInput = document.getElementById('searchInput');
    searchInput.addEventListener('input', debounce((e) => {
        APP_STATE.filters.search = e.target.value;
        renderTasks();
    }, 300));

    // Filters
    document.getElementById('priorityFilter').addEventListener('change', (e) => {
        APP_STATE.filters.priority = e.target.value;
        renderTasks();
    });

    document.getElementById('statusFilter').addEventListener('change', (e) => {
        APP_STATE.filters.status = e.target.value;
        renderTasks();
    });

    document.getElementById('sortBy').addEventListener('change', (e) => {
        APP_STATE.filters.sortBy = e.target.value;
        renderTasks();
    });

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
        // Escape to close modals
        if (e.key === 'Escape') {
            closeTaskModal();
            closeStatsModal();
            closePomodoroModal();
            closeExportModal();
        }

        // Ctrl/Cmd + N for new task
        if ((e.ctrlKey || e.metaKey) && e.key === 'n') {
            e.preventDefault();
            openTaskModal();
        }
    });
};

// ===================================
// Initialization
// ===================================

const init = () => {
    // Show loading
    showLoading();

    // Load data
    loadTasks();

    // Set theme
    document.documentElement.setAttribute('data-theme', APP_STATE.theme);
    const themeIcon = document.querySelector('#themeToggle .icon');
    themeIcon.textContent = APP_STATE.theme === 'dark' ? '☀️' : '🌙';

    // Initialize event listeners
    initEventListeners();

    // Initial render
    renderTasks();

    // Request notification permission
    requestNotificationPermission();

    // Check for due tasks
    checkTaskNotifications();

    // Set up periodic notification check (every hour)
    setInterval(checkTaskNotifications, 60 * 60 * 1000);

    // Reset daily sessions at midnight
    const now = new Date();
    const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const timeUntilMidnight = tomorrow - now;

    setTimeout(() => {
        APP_STATE.pomodoro.dailySessions = 0;
        localStorage.setItem('dailySessions', '0');
        // Set up daily reset
        setInterval(() => {
            APP_STATE.pomodoro.dailySessions = 0;
            localStorage.setItem('dailySessions', '0');
        }, 24 * 60 * 60 * 1000);
    }, timeUntilMidnight);

    // Hide loading
    setTimeout(hideLoading, 500);
};

// Start the app when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}

// Make functions globally accessible for inline event handlers
window.openEditModal = openEditModal;
window.deleteTask = deleteTask;
