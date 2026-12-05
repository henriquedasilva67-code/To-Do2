(() => {
  'use strict';

  // =========================================================================
  // Estado em memória (sem persistência em storage)
  // =========================================================================
  let tasks = [
    {
      id: 1,
      description: 'Enviar relatório de métricas para a equipe',
      priority: 'alta',
      category: 'Trabalho',
      dueDate: '2026-12-05',
      completed: false,
      createdAt: 1
    },
    {
      id: 2,
      description: 'Agendar consulta de rotina no dentista',
      priority: 'baixa',
      category: 'Pessoal',
      dueDate: '2026-12-10',
      completed: false,
      createdAt: 2
    },
    {
      id: 3,
      description: 'Estudar padrões de arquitetura limpa em TypeScript',
      priority: 'media',
      category: 'Estudos',
      dueDate: '2026-12-08',
      completed: false,
      createdAt: 3
    },
    {
      id: 4,
      description: 'Revisar apresentação do planejamento semanal',
      priority: 'alta',
      category: 'Trabalho',
      dueDate: '2026-12-06',
      completed: false,
      createdAt: 4
    },
    {
      id: 5,
      description: 'Organizar mesa de trabalho e cadernos',
      priority: 'baixa',
      category: 'Pessoal',
      dueDate: '2026-12-05',
      completed: true,
      createdAt: 5
    },
    {
      id: 6,
      description: 'Concluir módulo de acessibilidade web (WCAG)',
      priority: 'media',
      category: 'Estudos',
      dueDate: '2026-12-04',
      completed: true,
      createdAt: 6
    }
  ];

  let nextId = 7;
  let currentFilter = 'todas';
  let currentSort = 'created';
  let taskPendingDeleteId = null;

  // =========================================================================
  // Referências do DOM
  // =========================================================================
  const dom = {
    currentDate: document.getElementById('current-date'),
    headerSummary: document.getElementById('header-summary'),
    themeToggle: document.getElementById('theme-toggle'),
    themeIcon: document.getElementById('theme-icon'),
    themeLabel: document.getElementById('theme-label'),

    statTotal: document.getElementById('stat-total'),
    statPending: document.getElementById('stat-pending'),
    statCompleted: document.getElementById('stat-completed'),

    taskForm: document.getElementById('task-form'),
    taskDescription: document.getElementById('task-description'),
    taskPriority: document.getElementById('task-priority'),
    taskCategory: document.getElementById('task-category'),
    taskDueDate: document.getElementById('task-due-date'),
    formError: document.getElementById('form-error'),

    filterPills: document.querySelectorAll('.filter-pill'),
    sortSelect: document.getElementById('sort-select'),

    taskList: document.getElementById('task-list'),
    emptyState: document.getElementById('empty-state'),
    emptyTitle: document.getElementById('empty-title'),
    emptySubtitle: document.getElementById('empty-subtitle'),

    editModal: document.getElementById('edit-modal'),
    editForm: document.getElementById('edit-form'),
    editTaskId: document.getElementById('edit-task-id'),
    editTaskDescription: document.getElementById('edit-task-description'),
    editTaskPriority: document.getElementById('edit-task-priority'),
    editTaskCategory: document.getElementById('edit-task-category'),
    editTaskDueDate: document.getElementById('edit-task-due-date'),
    editFormError: document.getElementById('edit-form-error'),
    closeEditModal: document.getElementById('close-edit-modal'),
    cancelEditBtn: document.getElementById('cancel-edit-btn'),

    deleteModal: document.getElementById('delete-modal'),
    deleteTaskName: document.getElementById('delete-task-name'),
    closeDeleteModal: document.getElementById('close-delete-modal'),
    cancelDeleteBtn: document.getElementById('cancel-delete-btn'),
    confirmDeleteBtn: document.getElementById('confirm-delete-btn'),

    toastContainer: document.getElementById('toast-container')
  };

  // =========================================================================
  // Utilitários
  // =========================================================================
  const PRIORITY_WEIGHT = { alta: 1, media: 2, baixa: 3 };
  const PRIORITY_LABEL = { alta: 'Alta', media: 'Média', baixa: 'Baixa' };

  function formatCurrentDateBR() {
    const now = new Date();
    const formatted = now.toLocaleDateString('pt-BR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
    return formatted.replace(/(^\w|\s\w)/g, (char) => char.toUpperCase());
  }

  function formatDateBR(isoDate) {
    if (!isoDate) return '';
    const [year, month, day] = isoDate.split('-');
    if (!year || !month || !day) return isoDate;
    return `${day}/${month}/${year}`;
  }

  function showToast(message) {
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.innerHTML = `<i class="fa-solid fa-circle-check" aria-hidden="true"></i><span></span>`;
    toast.querySelector('span').textContent = message;
    dom.toastContainer.appendChild(toast);

    setTimeout(() => {
      toast.remove();
    }, 2800);
  }

  // =========================================================================
  // Tema Claro / Escuro
  // =========================================================================
  function toggleTheme() {
    const html = document.documentElement;
    const isDark = html.getAttribute('data-theme') === 'dark';
    const nextTheme = isDark ? 'light' : 'dark';
    html.setAttribute('data-theme', nextTheme);

    if (nextTheme === 'dark') {
      dom.themeIcon.className = 'fa-regular fa-sun';
      dom.themeLabel.textContent = 'Modo claro';
    } else {
      dom.themeIcon.className = 'fa-regular fa-moon';
      dom.themeLabel.textContent = 'Modo noturno';
    }
  }

  // =========================================================================
  // Indicadores, Filtros e Ordenação
  // =========================================================================
  function updateIndicators() {
    const total = tasks.length;
    const completed = tasks.filter((t) => t.completed).length;
    const pending = total - completed;

    dom.statTotal.textContent = String(total);
    dom.statPending.textContent = String(pending);
    dom.statCompleted.textContent = String(completed);

    const pendingLabel = pending === 1 ? 'pendente' : 'pendentes';
    const completedLabel = completed === 1 ? 'concluída' : 'concluídas';
    dom.headerSummary.textContent = `${pending} ${pendingLabel} · ${completed} ${completedLabel}`;
  }

  function getFilteredAndSortedTasks() {
    const filtered = tasks.filter((task) => {
      if (currentFilter === 'pendentes') return !task.completed;
      if (currentFilter === 'concluidas') return task.completed;
      return true;
    });

    return filtered.slice().sort((a, b) => {
      if (currentSort === 'priority') {
        const diff = PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority];
        return diff !== 0 ? diff : a.createdAt - b.createdAt;
      }

      if (currentSort === 'dueDate') {
        if (!a.dueDate && !b.dueDate) return a.createdAt - b.createdAt;
        if (!a.dueDate) return 1;
        if (!b.dueDate) return -1;
        return a.dueDate.localeCompare(b.dueDate);
      }

      return a.createdAt - b.createdAt;
    });
  }

  function updateEmptyState(visibleCount) {
    if (visibleCount > 0) {
      dom.emptyState.classList.add('hidden');
      return;
    }

    dom.emptyState.classList.remove('hidden');
    if (tasks.length === 0) {
      dom.emptyTitle.textContent = 'Nenhuma tarefa cadastrada';
      dom.emptySubtitle.textContent = 'Adicione uma nova tarefa acima para começar a organizar seu dia.';
    } else if (currentFilter === 'pendentes') {
      dom.emptyTitle.textContent = 'Nenhuma tarefa pendente';
      dom.emptySubtitle.textContent = 'Você concluiu todas as suas tarefas pendentes.';
    } else if (currentFilter === 'concluidas') {
      dom.emptyTitle.textContent = 'Nenhuma tarefa concluída';
      dom.emptySubtitle.textContent = 'Marque uma tarefa como concluída para vê-la aqui.';
    } else {
      dom.emptyTitle.textContent = 'Nenhuma tarefa encontrada';
      dom.emptySubtitle.textContent = 'Tente alterar os filtros para visualizar suas tarefas.';
    }
  }

  // =========================================================================
  // Renderização da Lista
  // =========================================================================
  function createTaskElement(task) {
    const li = document.createElement('li');
    li.className = `task-item${task.completed ? ' completed' : ''}`;
    li.dataset.id = String(task.id);

    const leftDiv = document.createElement('div');
    leftDiv.className = 'task-left';

    const checkBtn = document.createElement('button');
    checkBtn.type = 'button';
    checkBtn.className = 'task-check-btn';
    checkBtn.setAttribute(
      'aria-label',
      task.completed ? `Reabrir tarefa "${task.description}"` : `Concluir tarefa "${task.description}"`
    );
    checkBtn.innerHTML = '<i class="fa-solid fa-check" aria-hidden="true"></i>';
    checkBtn.addEventListener('click', () => toggleTaskCompletion(task.id));

    const contentDiv = document.createElement('div');
    contentDiv.className = 'task-content';

    const titleSpan = document.createElement('span');
    titleSpan.className = 'task-title';
    titleSpan.textContent = task.description;

    const badgesDiv = document.createElement('div');
    badgesDiv.className = 'task-badges';

    const prioBadge = document.createElement('span');
    prioBadge.className = `badge badge-prio-${task.priority}`;
    prioBadge.innerHTML = `<i class="fa-regular fa-flag" aria-hidden="true"></i> ${PRIORITY_LABEL[task.priority]}`;
    badgesDiv.appendChild(prioBadge);

    const catBadge = document.createElement('span');
    catBadge.className = 'badge badge-category';
    catBadge.textContent = task.category;
    badgesDiv.appendChild(catBadge);

    if (task.completed) {
      const doneBadge = document.createElement('span');
      doneBadge.className = 'badge badge-completed';
      doneBadge.innerHTML = '<i class="fa-solid fa-check" aria-hidden="true"></i> Concluída';
      badgesDiv.appendChild(doneBadge);
    }

    if (task.dueDate) {
      const dateSpan = document.createElement('span');
      dateSpan.className = 'task-due-date';
      dateSpan.innerHTML = `<i class="fa-regular fa-calendar" aria-hidden="true"></i> ${formatDateBR(task.dueDate)}`;
      badgesDiv.appendChild(dateSpan);
    }

    contentDiv.appendChild(titleSpan);
    contentDiv.appendChild(badgesDiv);

    leftDiv.appendChild(checkBtn);
    leftDiv.appendChild(contentDiv);

    const actionsDiv = document.createElement('div');
    actionsDiv.className = 'task-actions';

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'action-btn edit-btn';
    editBtn.setAttribute('aria-label', `Editar tarefa "${task.description}"`);
    editBtn.innerHTML = '<i class="fa-solid fa-pen" aria-hidden="true"></i>';
    editBtn.addEventListener('click', () => openEditModal(task.id));

    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.className = 'action-btn delete-btn';
    deleteBtn.setAttribute('aria-label', `Excluir tarefa "${task.description}"`);
    deleteBtn.innerHTML = '<i class="fa-regular fa-trash-can" aria-hidden="true"></i>';
    deleteBtn.addEventListener('click', () => openDeleteModal(task.id));

    actionsDiv.appendChild(editBtn);
    actionsDiv.appendChild(deleteBtn);

    li.appendChild(leftDiv);
    li.appendChild(actionsDiv);

    return li;
  }

  function render() {
    updateIndicators();
    const visibleTasks = getFilteredAndSortedTasks();
    dom.taskList.innerHTML = '';

    visibleTasks.forEach((task) => {
      dom.taskList.appendChild(createTaskElement(task));
    });

    updateEmptyState(visibleTasks.length);
  }

  // =========================================================================
  // Operações CRUD
  // =========================================================================
  function handleAddTask(event) {
    event.preventDefault();
    const description = dom.taskDescription.value.trim();

    if (!description) {
      dom.formError.textContent = 'Por favor, informe a descrição da tarefa.';
      dom.taskDescription.focus();
      return;
    }

    dom.formError.textContent = '';

    const newTask = {
      id: nextId++,
      description,
      priority: dom.taskPriority.value,
      category: dom.taskCategory.value,
      dueDate: dom.taskDueDate.value,
      completed: false,
      createdAt: Date.now() + nextId
    };

    tasks.unshift(newTask);
    dom.taskForm.reset();
    dom.taskPriority.value = 'media';
    dom.taskCategory.value = 'Trabalho';
    dom.taskDescription.focus();

    render();
    showToast('Tarefa adicionada com sucesso.');
  }

  function toggleTaskCompletion(id) {
    const task = tasks.find((t) => t.id === id);
    if (!task) return;

    task.completed = !task.completed;
    render();
    showToast(task.completed ? 'Tarefa marcada como concluída.' : 'Tarefa reaberta.');
  }

  // =========================================================================
  // Modal de Edição
  // =========================================================================
  function openEditModal(id) {
    const task = tasks.find((t) => t.id === id);
    if (!task) return;

    dom.editTaskId.value = String(task.id);
    dom.editTaskDescription.value = task.description;
    dom.editTaskPriority.value = task.priority;
    dom.editTaskCategory.value = task.category;
    dom.editTaskDueDate.value = task.dueDate || '';
    dom.editFormError.textContent = '';

    dom.editModal.classList.remove('hidden');
    dom.editTaskDescription.focus();
  }

  function closeEditModal() {
    dom.editModal.classList.add('hidden');
    dom.editFormError.textContent = '';
  }

  function handleSaveEdit(event) {
    event.preventDefault();
    const id = Number(dom.editTaskId.value);
    const description = dom.editTaskDescription.value.trim();

    if (!description) {
      dom.editFormError.textContent = 'A descrição da tarefa não pode ficar vazia.';
      dom.editTaskDescription.focus();
      return;
    }

    const task = tasks.find((t) => t.id === id);
    if (!task) return;

    task.description = description;
    task.priority = dom.editTaskPriority.value;
    task.category = dom.editTaskCategory.value;
    task.dueDate = dom.editTaskDueDate.value;

    closeEditModal();
    render();
    showToast('Tarefa atualizada com sucesso.');
  }

  // =========================================================================
  // Modal de Confirmação de Exclusão
  // =========================================================================
  function openDeleteModal(id) {
    const task = tasks.find((t) => t.id === id);
    if (!task) return;

    taskPendingDeleteId = id;
    dom.deleteTaskName.textContent = `"${task.description}"`;
    dom.deleteModal.classList.remove('hidden');
    dom.confirmDeleteBtn.focus();
  }

  function closeDeleteModal() {
    taskPendingDeleteId = null;
    dom.deleteModal.classList.add('hidden');
  }

  function confirmDelete() {
    if (taskPendingDeleteId === null) return;
    tasks = tasks.filter((t) => t.id !== taskPendingDeleteId);
    closeDeleteModal();
    render();
    showToast('Tarefa excluída.');
  }

  // =========================================================================
  // Eventos e Inicialização
  // =========================================================================
  function bindEvents() {
    dom.themeToggle.addEventListener('click', toggleTheme);
    dom.taskForm.addEventListener('submit', handleAddTask);

    dom.taskDescription.addEventListener('input', () => {
      if (dom.formError.textContent) {
        dom.formError.textContent = '';
      }
    });

    dom.filterPills.forEach((pill) => {
      pill.addEventListener('click', () => {
        dom.filterPills.forEach((btn) => {
          btn.classList.remove('active');
          btn.setAttribute('aria-selected', 'false');
        });
        pill.classList.add('active');
        pill.setAttribute('aria-selected', 'true');
        currentFilter = pill.dataset.filter;
        render();
      });
    });

    dom.sortSelect.addEventListener('change', (event) => {
      currentSort = event.target.value;
      render();
    });

    dom.editForm.addEventListener('submit', handleSaveEdit);
    dom.closeEditModal.addEventListener('click', closeEditModal);
    dom.cancelEditBtn.addEventListener('click', closeEditModal);

    dom.closeDeleteModal.addEventListener('click', closeDeleteModal);
    dom.cancelDeleteBtn.addEventListener('click', closeDeleteModal);
    dom.confirmDeleteBtn.addEventListener('click', confirmDelete);

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        if (!dom.editModal.classList.contains('hidden')) closeEditModal();
        if (!dom.deleteModal.classList.contains('hidden')) closeDeleteModal();
      }
    });

    dom.editModal.addEventListener('click', (event) => {
      if (event.target === dom.editModal) closeEditModal();
    });

    dom.deleteModal.addEventListener('click', (event) => {
      if (event.target === dom.deleteModal) closeDeleteModal();
    });
  }

  function init() {
    dom.currentDate.textContent = formatCurrentDateBR();
    bindEvents();
    render();
  }

  init();
})();
