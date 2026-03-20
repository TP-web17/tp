// main.js
// Este script gerencia a apresentação do site da TP. Ele carrega
// dinamicamente as últimas notícias, injeta os textos do arquivo de
// configuração e adiciona animações de revelação para melhorar a
// experiência do usuário.

// Aguarda o carregamento do DOM para iniciar as ações
document.addEventListener('DOMContentLoaded', () => {
  const updateContainers = document.querySelectorAll('#updates-container');

  // Carrega posts somente se houver containers de atualizações
  if (updateContainers.length) {
    fetch('/api/posts')
      .then((response) => response.json())
      .then((posts) => {
        // Ordena os posts da mais recente para a mais antiga
        posts.sort((a, b) => new Date(b.date) - new Date(a.date));
        updateContainers.forEach((container) => {
          const isFullPage = container.closest('.updates-page-section') !== null;
          const limit = isFullPage ? posts.length : 3;
          const slice = posts.slice(0, limit);
          if (slice.length === 0) {
            container.innerHTML = '<p>Nenhuma atualização foi publicada ainda.</p>';
            return;
          }
          container.innerHTML = '';
          slice.forEach((post) => {
            const card = document.createElement('article');
            card.className = 'update-card reveal';
            card.innerHTML = `
              ${post.image ? `<img src="${post.image}" alt="Imagem da notícia">` : ''}
              <h3>${escapeHtml(post.title)}</h3>
              <p>${escapeHtml(post.content).substring(0, 200)}${post.content.length > 200 ? '…' : ''}</p>
              <div class="meta">${formatDate(post.date)} • ${escapeHtml(post.author)}</div>
            `;
            container.appendChild(card);
          });
        });
        // Inicializa revelação após inserir cards
        initReveal();
      })
      .catch((error) => {
        console.error('Erro ao carregar posts:', error);
        updateContainers.forEach((c) => {
          c.innerHTML = '<p>Erro ao carregar atualizações. Por favor, tente novamente mais tarde.</p>';
        });
      });
  }

  // Carrega configuração do site
  fetch('/api/config')
    .then((res) => res.json())
    .then((config) => {
      // Hero
      const heroTitleEl = document.getElementById('hero-title');
      const heroSubtitleEl = document.getElementById('hero-subtitle');
      if (heroTitleEl && config.heroTitle) heroTitleEl.textContent = config.heroTitle;
      if (heroSubtitleEl && config.heroSubtitle) heroSubtitleEl.textContent = config.heroSubtitle;
      // Sobre
      const aboutP1 = document.getElementById('about-p1');
      const aboutP2 = document.getElementById('about-p2');
      if (aboutP1 && Array.isArray(config.aboutParagraphs) && config.aboutParagraphs[0]) {
        aboutP1.textContent = config.aboutParagraphs[0];
      }
      if (aboutP2 && Array.isArray(config.aboutParagraphs) && config.aboutParagraphs[1]) {
        aboutP2.textContent = config.aboutParagraphs[1];
      }
      // Investigation page specific
      const investProcess = document.getElementById('invest-process');
      if (investProcess && config.investigationProcess) investProcess.textContent = config.investigationProcess;
      const noActionsList = document.getElementById('no-actions');
      if (noActionsList && Array.isArray(config.noActions)) {
        noActionsList.innerHTML = '';
        config.noActions.forEach((item) => {
          const li = document.createElement('li');
          li.textContent = item;
          noActionsList.appendChild(li);
        });
      }
      const alertaEl = document.getElementById('alerta');
      if (alertaEl && config.alerta) alertaEl.textContent = config.alerta;
      const reviewImg = document.getElementById('review-img');
      if (reviewImg && config.reviewImage) reviewImg.src = config.reviewImage;
      // Atualiza todos os links do Discord
      if (config.discordLink) {
        const discordLinks = document.querySelectorAll('a[href^="https://discord.gg"]');
        discordLinks.forEach((a) => {
          a.href = config.discordLink;
          a.textContent = config.discordLink;
        });
      }
    })
    .catch((err) => {
      console.error('Erro ao carregar configuração:', err);
    });

  // Inicializa animações de revelação para elementos já presentes
  initReveal();
});

// Formata a data ISO para DD/MM/AAAA
function formatDate(dateString) {
  const date = new Date(dateString);
  return date.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

// Escapa HTML simples
function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Inicializa IntersectionObserver para revelar elementos com classe 'reveal'
function initReveal() {
  const elements = document.querySelectorAll('.reveal');
  if (!('IntersectionObserver' in window) || elements.length === 0) return;
  const observer = new IntersectionObserver(
    (entries, obs) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('show');
          obs.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.1 }
  );
  elements.forEach((el) => observer.observe(el));
}