document.addEventListener('DOMContentLoaded', () => {
  const siteHeader = document.getElementById('siteHeader');
  const mobileMenuBtn = document.getElementById('mobileMenuBtn');
  const navWrapper = document.getElementById('navWrapper');
  const dropdownItems = document.querySelectorAll('.nav-item.has-dropdown');

  const searchToggleBtn = document.getElementById('searchToggleBtn');
  const searchBar = document.getElementById('searchBar');
  const searchBackBtn = document.getElementById('searchBackBtn');
  const searchInput = document.getElementById('siteSearchInput');
  const searchStatus = document.getElementById('searchStatus');
  const mainContent = document.getElementById('mainContent');

  const infoBtn = document.getElementById('infoBtn');
  const infoTooltip = document.getElementById('infoTooltip');

  // 0. Corrección de Error 153 de YouTube al abrir por protocolo local (file://)
  // Los navegadores no envían cabecera Referer desde file://, por lo que YouTube
  // muestra "Error 153". En http://localhost o servidor web reproduce inline normal;
  // en file:// mostramos la miniatura oficial HD con botón Play sin pantalla de error.
  if (window.location.protocol === 'file:') {
    document.querySelectorAll('iframe[src*="youtube.com/embed/"], iframe[src*="youtube-nocookie.com/embed/"]').forEach((iframe) => {
      const match = iframe.src.match(/embed\/([a-zA-Z0-9_-]{11})/);
      if (!match) return;
      const videoId = match[1];
      const videoTitle = iframe.getAttribute('title') || 'Ver video en YouTube';
      const wrapper = iframe.parentElement;
      if (!wrapper) return;

      const card = document.createElement('a');
      card.className = 'yt-local-card';
      card.href = `https://www.youtube.com/watch?v=${videoId}`;
      card.target = '_blank';
      card.rel = 'noopener noreferrer';
      card.title = `${videoTitle} (Para reproducir incrustado aquí mismo, abre el proyecto con Live Server o http://localhost:8080)`;

      const thumb = document.createElement('img');
      thumb.src = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
      thumb.alt = videoTitle;

      const titleBar = document.createElement('span');
      titleBar.className = 'yt-local-title';
      titleBar.textContent = videoTitle;

      const playBadge = document.createElement('span');
      playBadge.className = 'yt-local-play';
      playBadge.innerHTML =
        '<svg viewBox="0 0 24 24" width="26" height="26" fill="#ffffff"><polygon points="8,5 19,12 8,19"></polygon></svg>';

      card.appendChild(thumb);
      card.appendChild(titleBar);
      card.appendChild(playBadge);
      wrapper.replaceChild(card, iframe);
    });
  }

  // 1. Detección automática de imágenes manuales en recuadros [IMAGEN]
  // Cuando coloques una ruta o URL dentro de <img src="tu-imagen.jpg">,
  // el recuadro [IMAGEN] desaparecerá automáticamente y mostrará tu foto.
  const imageSlots = document.querySelectorAll('.manual-image-slot');
  imageSlots.forEach((slot) => {
    const img = slot.querySelector('img');
    if (!img) return;

    const rawSrc = (img.getAttribute('src') || '').trim();
    if (!rawSrc) {
      slot.classList.remove('has-image');
      return;
    }

    const showImage = () => slot.classList.add('has-image');
    const showPlaceholder = () => slot.classList.remove('has-image');

    img.addEventListener('load', showImage);
    img.addEventListener('error', showPlaceholder);

    if (img.complete && img.naturalWidth > 0) {
      showImage();
    }
  });

  // 2. Efecto de fondo sólido en el encabezado al hacer scroll
  const updateHeaderOnScroll = () => {
    if (!siteHeader) return;
    if (window.scrollY > 24) {
      siteHeader.classList.add('scrolled');
    } else {
      siteHeader.classList.remove('scrolled');
    }
  };

  window.addEventListener('scroll', updateHeaderOnScroll, { passive: true });
  updateHeaderOnScroll();

  // 3. Menú móvil responsive
  if (mobileMenuBtn && navWrapper) {
    mobileMenuBtn.addEventListener('click', () => {
      const isOpen = navWrapper.classList.toggle('open');
      mobileMenuBtn.setAttribute('aria-expanded', String(isOpen));
    });
  }

  // 4. Control de submenús desplegables en pantallas táctiles / móviles
  dropdownItems.forEach((item) => {
    const trigger = item.querySelector('.nav-link');
    const chevron = trigger?.querySelector('.chevron-icon');

    if (chevron) {
      chevron.addEventListener('click', (e) => {
        if (window.innerWidth <= 1040) {
          e.preventDefault();
          e.stopPropagation();
          const isOpen = item.classList.toggle('open');
          trigger.setAttribute('aria-expanded', String(isOpen));
        }
      });
    }
  });

  // Cerrar menús al hacer clic en un enlace de ancla o fuera del header
  document.querySelectorAll('.dropdown-menu a').forEach((sublink) => {
    sublink.addEventListener('click', () => {
      dropdownItems.forEach((item) => item.classList.remove('open'));
      if (navWrapper) {
        navWrapper.classList.remove('open');
        mobileMenuBtn?.setAttribute('aria-expanded', 'false');
      }
    });
  });

  document.addEventListener('click', (e) => {
    if (!e.target.closest('.site-header')) {
      dropdownItems.forEach((item) => item.classList.remove('open'));
      if (navWrapper) {
        navWrapper.classList.remove('open');
        mobileMenuBtn?.setAttribute('aria-expanded', 'false');
      }
    }
  });

  // 5. Buscador interactivo en la página actual
  const clearHighlights = () => {
    if (!mainContent) return;
    const marks = mainContent.querySelectorAll('mark.search-highlight');
    marks.forEach((mark) => {
      const parent = mark.parentNode;
      parent.replaceChild(document.createTextNode(mark.textContent), mark);
      parent.normalize();
    });
  };

  const highlightMatches = (term) => {
    clearHighlights();
    if (!term.trim() || !mainContent) {
      if (searchStatus) searchStatus.textContent = '';
      return;
    }

    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(${escaped})`, 'gi');
    let count = 0;

    const walker = document.createTreeWalker(mainContent, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const parent = node.parentElement;
        if (!parent) return NodeFilter.FILTER_REJECT;
        if (
          parent.closest('.image-placeholder-box') ||
          parent.tagName === 'SCRIPT' ||
          parent.tagName === 'STYLE' ||
          parent.tagName === 'IFRAME'
        ) {
          return NodeFilter.FILTER_REJECT;
        }
        return NodeFilter.FILTER_ACCEPT;
      }
    });

    const textNodes = [];
    while (walker.nextNode()) {
      textNodes.push(walker.currentNode);
    }

    textNodes.forEach((node) => {
      const text = node.nodeValue;
      if (!regex.test(text)) return;
      regex.lastIndex = 0;

      const fragment = document.createDocumentFragment();
      let lastIndex = 0;
      let match;

      while ((match = regex.exec(text)) !== null) {
        if (match.index > lastIndex) {
          fragment.appendChild(document.createTextNode(text.slice(lastIndex, match.index)));
        }
        const mark = document.createElement('mark');
        mark.className = 'search-highlight';
        mark.textContent = match[0];
        fragment.appendChild(mark);
        count += 1;
        lastIndex = regex.lastIndex;
      }

      if (lastIndex < text.length) {
        fragment.appendChild(document.createTextNode(text.slice(lastIndex)));
      }

      node.parentNode.replaceChild(fragment, node);
    });

    if (searchStatus) {
      searchStatus.textContent = count === 1 ? '1 coincidencia' : `${count} coincidencias`;
    }
  };

  if (searchToggleBtn && searchBar && searchInput) {
    searchToggleBtn.addEventListener('click', () => {
      searchBar.hidden = false;
      searchInput.focus();
    });

    const closeSearch = () => {
      searchBar.hidden = true;
      searchInput.value = '';
      if (searchStatus) searchStatus.textContent = '';
      clearHighlights();
    };

    searchBackBtn?.addEventListener('click', closeSearch);

    searchInput.addEventListener('input', (e) => {
      highlightMatches(e.target.value);
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !searchBar.hidden) {
        closeSearch();
      }
    });
  }

  // 6. Botón inferior izquierdo de información
  if (infoBtn && infoTooltip) {
    infoBtn.addEventListener('click', () => {
      const isHidden = infoTooltip.hasAttribute('hidden');
      if (isHidden) {
        infoTooltip.removeAttribute('hidden');
        infoBtn.setAttribute('aria-expanded', 'true');
      } else {
        infoTooltip.setAttribute('hidden', '');
        infoBtn.setAttribute('aria-expanded', 'false');
      }
    });
  }
});
