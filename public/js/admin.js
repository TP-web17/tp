// admin.js
// Gerencia o processo de login simples e a criação/remoção de notícias
// para o painel administrativo. As credenciais são verificadas no
// front-end e a API também valida a senha na criação/exclusão de posts.

document.addEventListener('DOMContentLoaded', () => {
  const loginContainer = document.getElementById('login-container');
  const adminPanel = document.getElementById('admin-panel');
  const loginForm = document.getElementById('login-form');
  const newPostForm = document.getElementById('new-post-form');
  const adminPostsContainer = document.getElementById('admin-posts');
  const registerForm = document.getElementById('register-form');
  const adminUsersContainer = document.getElementById('admin-users');
  const configForm = document.getElementById('config-form');
  // Variável para armazenar a senha da sessão; será usada para autenticar operações
  let sessionPassword = null;

  // Se já estiver logado, restaura sessão
  const storedUsername = localStorage.getItem('tp-admin-user');
  const storedPassword = localStorage.getItem('tp-admin-pass');
  if (storedUsername && storedPassword) {
    sessionPassword = storedPassword;
    loginContainer.style.display = 'none';
    adminPanel.style.display = 'block';
    initializeAdminPanel();
  }

  // Login
  loginForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const username = document.getElementById('username').value.trim();
    const password = document.getElementById('password').value.trim();
    if (!username || !password) {
      alert('Informe usuário e senha');
      return;
    }
    // Verifica no servidor se o usuário existe
    fetch('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    })
      .then((res) => {
        if (!res.ok) throw new Error('Falha no login');
        return res.json();
      })
      .then(() => {
        // Guarda no localStorage
        localStorage.setItem('tp-admin-user', username);
        localStorage.setItem('tp-admin-pass', password);
        sessionPassword = password;
        loginContainer.style.display = 'none';
        adminPanel.style.display = 'block';
        initializeAdminPanel();
      })
      .catch(() => {
        alert('Usuário ou senha incorretos.');
      });
  });

  function initializeAdminPanel() {
    loadPosts();
    loadAdmins();
    loadConfig();
  }

  // Criação de nova publicação
  newPostForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const title = document.getElementById('post-title').value.trim();
    const author = document.getElementById('post-author').value.trim();
    const image = document.getElementById('post-image').value.trim();
    const content = document.getElementById('post-content').value.trim();
    if (!title || !content) {
      alert('Título e conteúdo são obrigatórios.');
      return;
    }
    fetch('/api/posts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, author, image, content, password: sessionPassword }),
    })
      .then((res) => {
        if (!res.ok) throw new Error('Erro ao publicar notícia');
        return res.json();
      })
      .then(() => {
        newPostForm.reset();
        document.getElementById('post-author').value = storedUsername || '';
        loadPosts();
      })
      .catch(() => {
        alert('Erro ao publicar notícia');
      });
  });

  // Registro de novo administrador
  registerForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const username = document.getElementById('new-username').value.trim();
    const password = document.getElementById('new-password').value.trim();
    if (!username || !password) {
      alert('Informe usuário e senha');
      return;
    }
    fetch('/api/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    })
      .then((res) => {
        if (!res.ok) throw new Error('Erro no registro');
        return res.json();
      })
      .then(() => {
        registerForm.reset();
        loadAdmins();
        alert('Novo administrador registrado');
      })
      .catch((err) => {
        err.response?.json?.().then((d) => alert(d.message)) || alert('Erro no registro');
      });
  });

  // Envio de configuração do site
  configForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const config = {
      siteName: 'TP Análise & Investigação',
      heroTitle: document.getElementById('config-hero-title').value.trim(),
      heroSubtitle: document.getElementById('config-hero-subtitle').value.trim(),
      aboutParagraphs: [
        document.getElementById('config-about-1').value.trim(),
        document.getElementById('config-about-2').value.trim(),
      ],
      investigationProcess: document.getElementById('config-investigation-process').value.trim(),
      noActions: document
        .getElementById('config-no-actions')
        .value.split(/\n+/)
        .map((l) => l.trim())
        .filter((l) => l),
      alerta: document.getElementById('config-alerta').value.trim(),
      discordLink: document.getElementById('config-discord').value.trim(),
      reviewImage: document.getElementById('config-review-image').value.trim(),
    };
    fetch('/api/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ config, password: sessionPassword }),
    })
      .then((res) => {
        if (!res.ok) throw new Error('Erro ao salvar configurações');
        return res.json();
      })
      .then(() => {
        alert('Configurações salvas com sucesso');
      })
      .catch(() => {
        alert('Erro ao salvar configurações');
      });
  });

  // Carrega posts existentes
  function loadPosts() {
    fetch('/api/posts')
      .then((res) => res.json())
      .then((posts) => {
        posts.sort((a, b) => new Date(b.date) - new Date(a.date));
        adminPostsContainer.innerHTML = '';
        if (posts.length === 0) {
          adminPostsContainer.innerHTML = '<p>Não há publicações.</p>';
          return;
        }
        posts.forEach((post) => {
          const item = document.createElement('div');
          item.className = 'admin-post-item';
          item.innerHTML = `
            <h3>${escapeHtml(post.title)}</h3>
            <div class="meta">${formatDate(post.date)} • ${escapeHtml(post.author)}</div>
            <p>${escapeHtml(post.content).substring(0, 200)}${post.content.length > 200 ? '…' : ''}</p>
            <div class="actions"><button data-id="${post.id}">Excluir</button></div>
          `;
          item.querySelector('button').addEventListener('click', () => {
            if (confirm('Tem certeza que deseja excluir esta publicação?')) deletePost(post.id);
          });
          adminPostsContainer.appendChild(item);
        });
      });
  }

  // Carrega lista de administradores
  function loadAdmins() {
    fetch('/api/users')
      .then((res) => res.json())
      .then((users) => {
        adminUsersContainer.innerHTML = '';
        users.forEach((u) => {
          const div = document.createElement('div');
          div.className = 'admin-post-item';
          div.textContent = u.username;
          adminUsersContainer.appendChild(div);
        });
      });
  }

  // Carrega configurações atuais e preenche formulário
  function loadConfig() {
    fetch('/api/config')
      .then((res) => res.json())
      .then((conf) => {
        document.getElementById('config-hero-title').value = conf.heroTitle || '';
        document.getElementById('config-hero-subtitle').value = conf.heroSubtitle || '';
        document.getElementById('config-about-1').value = (conf.aboutParagraphs && conf.aboutParagraphs[0]) || '';
        document.getElementById('config-about-2').value = (conf.aboutParagraphs && conf.aboutParagraphs[1]) || '';
        document.getElementById('config-investigation-process').value = conf.investigationProcess || '';
        document.getElementById('config-no-actions').value = (conf.noActions || []).join('\n');
        document.getElementById('config-alerta').value = conf.alerta || '';
        document.getElementById('config-discord').value = conf.discordLink || '';
        document.getElementById('config-review-image').value = conf.reviewImage || '';
      });
  }

  // Exclui publicação
  function deletePost(id) {
    fetch(`/api/posts/${id}?password=${encodeURIComponent(sessionPassword)}`, { method: 'DELETE' })
      .then((res) => {
        if (!res.ok) throw new Error('Erro ao excluir');
        return res.json();
      })
      .then(() => loadPosts())
      .catch(() => {
        alert('Erro ao excluir publicação');
      });
  }

  function formatDate(dateString) {
    const date = new Date(dateString);
    return date.toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  }

  function escapeHtml(str) {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
});