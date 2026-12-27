import './styles.css'
import { inject, track } from '@vercel/analytics'

inject()

function trackAnalyticsEvent(name, props) {
  try {
    track(name, props)
  } catch {
    // Ignore analytics errors when blocked by extensions
  }
}

const STORAGE_KEY = 'prompt-optimizer-site-locale'
const THEME_STORAGE_KEY = 'prompt-optimizer-site-theme'
const SPONSOR_BAR_DISMISSED_KEY = 'prompt-optimizer-sponsor-bar-dismissed'
const SUPPORTED_LOCALES = ['zh-CN', 'ru-RU']
const THEME_MODES = ['system', 'dark', 'light']

const translations = {
  'zh-CN': {
    htmlLang: 'zh-CN',
    title: '提示词优化器 | Prompt Optimizer',
    description: '开源提示词工具。用自己的模型改写给 AI 的指令，并排比较改写前后的回答，保存满意的版本。',
    brandAriaLabel: 'Prompt Optimizer 官网首页',
    nav: {
      product: '优化器',
      garden: '提示词库',
      docs: '文档',
      github: 'GitHub',
      githubLabel: '开源仓库',
      githubStars: 'GitHub 星标',
      navigationAria: '主导航',
      mediaAria: '演示内容视图',
      themeAria: '切换主题模式',
      themeLabels: {
        system: '自动',
        dark: '深',
        light: '浅',
      },
      locale: 'Русский',
      localeAria: '切换到俄文',
      menuAria: '切换导航菜单',
    },
    hero: {
      title: '提示词优化器',
      lead: '贴入你准备发给 AI 的指令，改写后用同一个模型测试两版，看看哪份回答更符合你的要求。',
      primary: '打开优化器',
      secondary: '快速开始',
      guide: 'https://docs.always200.com/user/quick-start/',
      setupNote: '首次使用需配置 API Key 或连接已运行的本地模型。',
      visualTitle: '32 秒全景演示：优化 → 同模型对比 → 竞技场 → 文生图',
      screenshotTitle: '左侧改写提示词，右侧对比两版回答',
      videoTab: '32s 演示视频',
      screenshotTab: '工作区截图',
      videoSrc: '/videos/showcase-zh.mp4',
      videoPoster: '/videos/poster-zh.jpg',
      videoAriaLabel: 'Prompt Optimizer 32 秒中文功能演示视频',
      screenshotLabel: '点击放大工作区截图',
      screenshotAlt: '提示词优化器工作区截图，右侧并排展示改写前后的回答',
      screenshot: 'system-workspace-zh-CN.jpg',
    },
    imagePreview: {
      title: '截图预览',
      hint: '点击放大',
      actualSize: '查看原尺寸',
      fit: '适应窗口',
      close: '关闭预览',
    },
    workflow: {
      title: '怎样优化一条提示词',
      steps: [
        {
          title: '填入提示词',
          body: '粘贴你准备发给 AI 的指令，也可以从模板、文件或提示词库导入。',
        },
        {
          title: '改写任务要求',
          body: '用你选的模型补清楚任务目标、约束和输出格式。',
        },
        {
          title: '比较两版回答',
          body: '用同一个模型测试两版提示词，看改写是否解决了原来的问题。',
        },
        {
          title: '保存并复用',
          body: '把满意的提示词和测试示例存入收藏，下次接着用。',
        },
      ],
    },
    workspaces: {
      title: '按任务选择工作区',
      items: [
        {
          title: '单条提示词',
          body: '改写一条系统或用户提示词，明确角色、规则和输出格式。',
        },
        {
          title: '变量模板',
          body: '同一套提示词需要反复替换输入时，用真实数据测试模板。',
        },
        {
          title: '多消息上下文',
          body: '把系统指令、用户消息和对话历史放在一起，测试它们如何影响回答。',
        },
        {
          title: '图像提示词',
          body: '改写并测试文生图、图生图和多图提示词，对比生成结果。',
        },
      ],
    },
    arena: {
      title: '在竞技场比较模型和参数',
      lead: '用同一道题比较不同模型，或比较同一模型在不同设置（例如思考强度）下的回答。',
      screenshot: 'arena-comparison-zh-CN.jpg',
      screenshotLabel: '点击放大竞技场截图',
      screenshotAlt: '竞技场并排展示三个模型绘制的机械鲸鱼场景',
      caption: '同一道 HTML/SVG 绘图题，结果从左到右：GPT-6.2 Astra、GPT-6.2 Sol、DeepSeek Flash。',
      guide: 'https://docs.always200.com/advanced/arena/',
      action: '了解竞技场',
    },
    access: {
      title: '选择使用方式',
      repository: 'GitHub 开源仓库',
      mcp: 'MCP 集成',
      mcpGuide: 'https://docs.always200.com/user/mcp-server/',
      dataNote:
        '配置、历史和收藏默认保存在当前使用环境。相关输入会发给你配置的模型服务，远程备份会发到你配置的存储。',
      entries: [
        {
          title: '在线使用',
          body: '在浏览器打开工作区。',
          href: 'https://prompt.always200.com',
        },
        {
          title: '下载桌面版',
          body: '从 Releases 获取安装包。',
          href: 'https://github.com/linshenkx/prompt-optimizer/releases',
        },
        {
          title: 'Chrome 插件',
          body: '从 Chrome 网上应用店安装。',
          href: 'https://chromewebstore.google.com/detail/prompt-optimizer/cakkkhboolfnadechdlgdcnjammejlna',
        },
        {
          title: 'Docker 部署',
          body: '运行自己的实例。',
          href: 'https://docs.always200.com/deployment/docker-basic/',
        },
      ],
    },
    footer: {
      title: 'Prompt Optimizer',
      body: '让提示词优化回到真实结果。',
      product: '产品',
      docs: '文档',
      github: 'GitHub',
    },
    sponsor: {
      label: '特别鸣谢',
      text: 'AI互动壁纸（Worldpane）— Windows / macOS 桌面可互动壁纸，支持自有模型创作 🐶',
      linkText: 'worldpane.com ↗',
      url: 'https://worldpane.com/zh/?utm_source=po_site&utm_medium=site&utm_campaign=prompt-optimizer',
      popoverTitle: 'AI互动壁纸（Worldpane）',
      popoverMeta: 'Windows / macOS',
      popoverBody:
        '在桌面上随手点物品互动、像小沙盒一样摆弄场景，内置几十套免费互动壁纸，打开官网即可在线试玩。',
      imageAlt: 'Worldpane AI互动壁纸桌面实录演示',
      closeAria: '关闭特别鸣谢提示条',
    },
  },
  'ru-RU': {
    htmlLang: 'ru-RU',
    title: 'Prompt Optimizer | Редактирование и проверка промптов для ИИ',
    description:
      'Открытый инструмент для редактирования промптов с помощью собственных моделей, сравнения реальных ответов и сохранения промптов для повторного использования.',
    brandAriaLabel: 'Главная страница Prompt Optimizer',
    nav: {
      product: 'Оптимизатор',
      garden: 'Библиотека промптов',
      docs: 'Документация',
      github: 'GitHub',
      githubLabel: 'Репозиторий с открытым кодом',
      githubStars: 'Звёзды GitHub',
      navigationAria: 'Главная навигация',
      mediaAria: 'Вариант демонстрации',
      themeAria: 'Переключить тему',
      themeLabels: {
        system: 'Авто',
        dark: 'Тёмная',
        light: 'Светлая',
      },
      locale: '中文',
      localeAria: 'Переключить на китайский',
      menuAria: 'Открыть или закрыть меню',
    },
    hero: {
      title: 'Prompt Optimizer',
      lead: 'Вставьте промпт, уточните его и проверьте обе версии на одной модели. Сравните, какой ответ лучше решает задачу.',
      primary: 'Открыть оптимизатор',
      secondary: 'Быстрый старт',
      guide: 'https://docs.always200.com/en/user/quick-start/',
      setupNote: 'Для начала укажите ключ API или подключите работающую локальную модель.',
      visualTitle: 'Обзор за 32 секунды: оптимизация → сравнение на одной модели → арена → изображение',
      screenshotTitle: 'Слева — редактирование, справа — сравнение ответов',
      videoTab: 'Демо за 32 с (англ.)',
      screenshotTab: 'Снимок рабочей области (англ.)',
      videoSrc: '/videos/showcase-en.mp4',
      videoPoster: '/videos/poster-en.jpg',
      videoAriaLabel: '32-секундная демонстрация функций Prompt Optimizer на английском',
      screenshotLabel: 'Увеличить снимок рабочей области',
      screenshotAlt:
        'Рабочая область Prompt Optimizer с ответами до и после изменения промпта рядом; снимок исходной английской версии',
      screenshot: 'system-workspace-en.jpg',
    },
    imagePreview: {
      title: 'Предпросмотр снимка',
      hint: 'Нажмите для увеличения',
      actualSize: 'Исходный размер',
      fit: 'По размеру окна',
      close: 'Закрыть предпросмотр',
    },
    workflow: {
      title: 'Как улучшить промпт',
      steps: [
        {
          title: 'Введите промпт',
          body: 'Вставьте собственный промпт или импортируйте его из шаблона, файла либо Prompt Garden.',
        },
        {
          title: 'Уточните инструкции',
          body: 'Выберите модель, чтобы конкретнее сформулировать задачу, ограничения и формат вывода.',
        },
        {
          title: 'Сравните ответы',
          body: 'Проверьте оба промпта на одной модели, чтобы оценить пользу изменений.',
        },
        {
          title: 'Сохраните удачный вариант',
          body: 'Добавьте промпт и примеры проверки в избранное для дальнейшего использования.',
        },
      ],
    },
    workspaces: {
      title: 'Выберите рабочую область',
      items: [
        {
          title: 'Один промпт',
          body: 'Уточняйте роль, правила и формат вывода в системном или пользовательском промпте.',
        },
        {
          title: 'Шаблоны с переменными',
          body: 'Проверяйте многоразовый промпт с реальными значениями, которые собираетесь подставлять.',
        },
        {
          title: 'Контекст диалога',
          body: 'Проверяйте, как системные инструкции, пользовательские сообщения и история диалога вместе влияют на ответ.',
        },
        {
          title: 'Промпты для изображений',
          body: 'Редактируйте промпты и сравнивайте результаты генерации по тексту, по изображению и по нескольким изображениям.',
        },
      ],
    },
    arena: {
      title: 'Сравнивайте модели и настройки на арене',
      lead: 'Давайте одинаковую задачу разным моделям или сравнивайте одну модель при разных настройках, например интенсивности рассуждений.',
      screenshot: 'arena-comparison-en.jpg',
      screenshotLabel: 'Увеличить снимок арены',
      screenshotAlt:
        'Арена с тремя изображениями механического кита, созданными разными моделями; снимок исходной английской версии',
      caption:
        'Одна задача по созданию HTML/SVG-иллюстрации. Слева направо: GPT-6.2 Astra, GPT-6.2 Sol и DeepSeek Flash.',
      guide: 'https://docs.always200.com/en/advanced/arena/',
      action: 'Подробнее об арене',
    },
    access: {
      title: 'Как пользоваться Prompt Optimizer',
      repository: 'Репозиторий GitHub',
      mcp: 'Интеграция MCP',
      mcpGuide: 'https://docs.always200.com/en/user/mcp-server/',
      dataNote:
        'Настройки, история и избранное по умолчанию остаются в текущей среде. Запросы к моделям и облачные копии отправляются в настроенные вами сервис модели и хранилище.',
      entries: [
        {
          title: 'Веб-приложение',
          body: 'Откройте рабочую область в браузере.',
          href: 'https://prompt.always200.com',
        },
        {
          title: 'Настольное приложение',
          body: 'Скачайте установщик или архив в разделе Releases.',
          href: 'https://github.com/linshenkx/prompt-optimizer/releases',
        },
        {
          title: 'Расширение Chrome',
          body: 'Установите из интернет-магазина Chrome.',
          href: 'https://chromewebstore.google.com/detail/prompt-optimizer/cakkkhboolfnadechdlgdcnjammejlna',
        },
        {
          title: 'Развёртывание в Docker',
          body: 'Запустите собственный экземпляр.',
          href: 'https://docs.always200.com/deployment/docker-basic/',
        },
      ],
    },
    footer: {
      title: 'Prompt Optimizer',
      body: 'Оценивайте оптимизацию промптов по реальным результатам.',
      product: 'Продукт',
      docs: 'Документация',
      github: 'GitHub',
    },
    sponsor: {
      label: 'Особая благодарность',
      text: 'Worldpane — интерактивные обои с ИИ для Windows и macOS.',
      linkText: 'worldpane.com ↗',
      url: 'https://worldpane.com/?utm_source=po_site&utm_medium=site&utm_campaign=prompt-optimizer',
      popoverTitle: 'Worldpane — живые обои с ИИ',
      popoverMeta: 'Windows и macOS',
      popoverBody:
        'Взаимодействуйте с объектами рабочего стола или превращайте промпты, веб-арт и мини-игры в обои. Поддерживаются свои ключи API, локальные модели и баллы магазина по желанию. Десятки бесплатных вариантов.',
      imageAlt: 'Демонстрация интерактивных обоев Worldpane',
      closeAria: 'Закрыть сообщение о спонсоре',
    },
  },
}

function normalizeLocale(locale) {
  if (typeof locale === 'string' && locale.toLowerCase().startsWith('zh')) return 'zh-CN'
  return 'ru-RU'
}

function getInitialLocale() {
  const storedLocale = window.localStorage.getItem(STORAGE_KEY)
  const locale = normalizeLocale(storedLocale)
  if (storedLocale && storedLocale !== locale) window.localStorage.setItem(STORAGE_KEY, locale)
  return SUPPORTED_LOCALES.includes(locale) ? locale : 'ru-RU'
}

function normalizeThemeMode(themeMode) {
  if (THEME_MODES.includes(themeMode)) return themeMode
  return 'system'
}

function getInitialThemeMode() {
  return normalizeThemeMode(window.localStorage.getItem(THEME_STORAGE_KEY) || 'system')
}

function resolveTheme(themeMode) {
  if (themeMode === 'light' || themeMode === 'dark') return themeMode
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

function getNextThemeMode(themeMode) {
  if (themeMode === 'system') return 'dark'
  if (themeMode === 'dark') return 'light'
  return 'system'
}

function renderLocaleButton(copy) {
  return `
    <button class="locale-switch" type="button" data-locale-toggle="true" aria-label="${copy.nav.localeAria}">
      ${copy.nav.locale}
    </button>
  `
}

function renderThemeButton(copy, themeMode) {
  return `
    <button class="theme-switch" type="button" data-theme-toggle="true" aria-label="${copy.nav.themeAria}" title="${copy.nav.themeAria}">
      <span class="theme-switch__icon" aria-hidden="true">${renderThemeIcon(themeMode)}</span>
      <span class="theme-switch__label">${copy.nav.themeLabels[themeMode]}</span>
    </button>
  `
}

function renderThemeIcon(themeMode) {
  if (themeMode === 'dark') {
    return `
      <svg viewBox="0 0 24 24" role="img" focusable="false">
        <path d="M21 12.79A9 9 0 0 1 11.21 3a7.5 7.5 0 1 0 9.79 9.79Z" fill="currentColor" />
      </svg>
    `
  }

  if (themeMode === 'light') {
    return `
      <svg viewBox="0 0 24 24" role="img" focusable="false">
        <circle cx="12" cy="12" r="4.2" fill="currentColor" />
        <path d="M12 1.5v3M12 19.5v3M4.57 4.57l2.12 2.12M17.31 17.31l2.12 2.12M1.5 12h3M19.5 12h3M4.57 19.43l2.12-2.12M17.31 6.69l2.12-2.12" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.8" />
      </svg>
    `
  }

  return `
    <svg viewBox="0 0 24 24" role="img" focusable="false">
      <rect x="4" y="5" width="16" height="11" rx="2.2" fill="none" stroke="currentColor" stroke-width="1.8" />
      <path d="M8 19h8" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.8" />
      <path d="M10 16.5h4" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.8" />
    </svg>
  `
}

function renderGithubPill(copy) {
  return `
    <a class="github-pill" href="https://github.com/linshenkx/prompt-optimizer" target="_blank" rel="noopener" aria-label="${copy.nav.githubLabel}">
      <span class="github-pill__icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" role="img" focusable="false">
          <path d="M12 1.5a10.5 10.5 0 0 0-3.32 20.47c.52.1.7-.23.7-.5v-1.95c-2.86.62-3.46-1.21-3.46-1.21-.47-1.18-1.14-1.5-1.14-1.5-.93-.64.07-.63.07-.63 1.03.07 1.57 1.06 1.57 1.06.91 1.56 2.4 1.1 2.98.84.09-.66.36-1.1.65-1.35-2.28-.26-4.67-1.14-4.67-5.08 0-1.12.4-2.04 1.05-2.76-.1-.26-.46-1.31.1-2.73 0 0 .86-.28 2.82 1.05a9.8 9.8 0 0 1 5.13 0c1.96-1.33 2.82-1.05 2.82-1.05.56 1.42.2 2.47.1 2.73.66.72 1.05 1.64 1.05 2.76 0 3.95-2.39 4.82-4.67 5.08.37.32.7.95.7 1.92v2.84c0 .28.18.61.7.5A10.5 10.5 0 0 0 12 1.5Z" fill="currentColor"/>
        </svg>
      </span>
      <span class="github-pill__text">${copy.nav.github}</span>
      <img
        class="github-pill__badge"
        src="https://img.shields.io/github/stars/linshenkx/prompt-optimizer?style=flat&label=stars&color=2563eb&labelColor=f8fbff&logo=github&logoColor=0f172a"
        alt="${copy.nav.githubStars}"
      />
    </a>
  `
}

function isSponsorBarDismissed() {
  try {
    return window.localStorage.getItem(SPONSOR_BAR_DISMISSED_KEY) === '1'
  } catch {
    return false
  }
}

function renderSponsorBar(copy) {
  if (isSponsorBarDismissed()) return ''
  const s = copy.sponsor
  return `
    <div class="site-sponsor-bar" role="region" aria-label="${s.label}">
      <div class="site-sponsor-bar__inner">
        <div class="site-sponsor-trigger" data-sponsor-trigger>
          <span class="site-sponsor-bar__tag">${s.label}</span>
          <img class="site-sponsor-bar__icon" src="/images/other/worldpane-vane.svg" alt="" width="18" height="18" />
          <span class="site-sponsor-bar__text">${s.text}</span>
          <a class="site-sponsor-bar__link" href="${s.url}" target="_blank" rel="noopener" data-sponsor-click="bar">${s.linkText}</a>

          <div class="site-sponsor-popover" aria-hidden="true">
            <a class="site-sponsor-popover__card" href="${s.url}" target="_blank" rel="noopener" tabindex="-1" data-sponsor-click="popover">
              <div class="site-sponsor-popover__media">
                <img
                  data-sponsor-preview-src="/images/other/worldpane-silicon.webp"
                  alt="${s.imageAlt}"
                  width="480"
                  height="270"
                  decoding="async"
                />
              </div>
              <div class="site-sponsor-popover__head">
                <strong>${s.popoverTitle}</strong>
                <span>${s.popoverMeta}</span>
              </div>
              <p class="site-sponsor-popover__body">${s.popoverBody}</p>
            </a>
          </div>
        </div>
        <button
          class="site-sponsor-bar__close"
          type="button"
          data-sponsor-dismiss="true"
          aria-label="${s.closeAria}"
          title="${s.closeAria}"
        >×</button>
      </div>
    </div>
  `
}

function renderNav(copy, themeMode) {
  return `
    <a href="https://prompt.always200.com" target="_blank" rel="noopener">${copy.nav.product}</a>
    <a href="https://garden.always200.com" target="_blank" rel="noopener">${copy.nav.garden}</a>
    <a href="https://docs.always200.com" target="_blank" rel="noopener">${copy.nav.docs}</a>
    ${renderGithubPill(copy)}
    ${renderThemeButton(copy, themeMode)}
    ${renderLocaleButton(copy)}
  `
}

function renderApp(locale, themeMode) {
  const copy = translations[locale]
  const resolvedTheme = resolveTheme(themeMode)
  const menuExpanded = document.querySelector('.site-menu-button')?.getAttribute('aria-expanded') ?? 'false'
  const focusedToggle = document.activeElement?.closest('.locale-switch, .theme-switch')
  const focusedRegion = focusedToggle?.closest('header, footer')?.localName

  document.documentElement.lang = copy.htmlLang
  document.documentElement.dataset.locale = locale
  document.documentElement.dataset.theme = resolvedTheme
  document.documentElement.dataset.themeMode = themeMode
  document.title = copy.title

  const descriptionMeta = document.querySelector('meta[name="description"]')
  const ogDescriptionMeta = document.querySelector('meta[property="og:description"]')
  const ogTitleMeta = document.querySelector('meta[property="og:title"]')
  const themeColorMeta = document.querySelector('meta[name="theme-color"]')

  if (descriptionMeta) descriptionMeta.setAttribute('content', copy.description)
  if (ogDescriptionMeta) ogDescriptionMeta.setAttribute('content', copy.description)
  if (ogTitleMeta) ogTitleMeta.setAttribute('content', copy.title)
  if (themeColorMeta) themeColorMeta.setAttribute('content', resolvedTheme === 'dark' ? '#081120' : '#f8fbfe')

  document.querySelector('#app').innerHTML = `
    ${renderSponsorBar(copy)}
    <div class="site-shell">
      <div class="site-background" aria-hidden="true">
        <div class="site-glow site-glow--left"></div>
        <div class="site-glow site-glow--right"></div>
        <div class="site-grid"></div>
      </div>

      <header class="site-header">
        <a class="site-brand" href="/" aria-label="${copy.brandAriaLabel}">
          <img src="/images/logo.png" alt="" class="site-brand__logo" />
          <span class="site-brand__text">Prompt Optimizer</span>
        </a>
        <button class="site-menu-button" type="button" aria-expanded="${menuExpanded}" aria-controls="site-nav" aria-label="${copy.nav.menuAria}">
          <span></span>
          <span></span>
          <span></span>
        </button>
        <nav class="site-nav" id="site-nav" aria-label="${copy.nav.navigationAria}">
          ${renderNav(copy, themeMode)}
        </nav>
      </header>

      <main>
        <section class="hero" id="demo">
          <div class="hero-copy">
            <h1 class="hero-title">${copy.hero.title}</h1>
            <p class="hero-lead">${copy.hero.lead}</p>
            <div class="hero-actions">
              <a class="button button--primary" href="https://prompt.always200.com" target="_blank" rel="noopener" data-hero-cta="open_optimizer">${copy.hero.primary}</a>
              <a class="button" href="${copy.hero.guide}" target="_blank" rel="noopener" aria-describedby="hero-setup">${copy.hero.secondary}</a>
            </div>
            <p class="hero-setup" id="hero-setup">${copy.hero.setupNote}</p>
          </div>

          <div class="hero-visual">
            <div class="hero-visual__bar${currentHeroMedia === 'video' ? ' hero-visual__bar--end' : ''}">
              ${
                currentHeroMedia === 'screenshot'
                  ? `<p class="hero-visual__meta" id="hero-screenshot-caption">${copy.hero.screenshotTitle}<span class="screenshot-hint" aria-hidden="true">${copy.imagePreview.hint}</span></p>`
                  : ''
              }
              <div class="hero-media-switch" role="tablist" aria-label="${copy.nav.mediaAria}">
                <button
                  type="button"
                  role="tab"
                  class="hero-media-switch__btn${currentHeroMedia === 'video' ? ' is-active' : ''}"
                  aria-selected="${currentHeroMedia === 'video'}"
                  data-hero-media="video"
                >${copy.hero.videoTab}</button>
                <button
                  type="button"
                  role="tab"
                  class="hero-media-switch__btn${currentHeroMedia === 'screenshot' ? ' is-active' : ''}"
                  aria-selected="${currentHeroMedia === 'screenshot'}"
                  data-hero-media="screenshot"
                >${copy.hero.screenshotTab}</button>
              </div>
            </div>
            ${
              currentHeroMedia === 'video'
                ? `
                  <div class="hero-shot hero-shot--video">
                    <video
                      class="hero-video"
                      controls
                      playsinline
                      preload="metadata"
                      poster="${copy.hero.videoPoster}"
                      aria-label="${copy.hero.videoAriaLabel}"
                    >
                      <source src="${copy.hero.videoSrc}" type="video/mp4" />
                    </video>
                  </div>
                `
                : `
                  <a class="hero-visual__shot-link" href="/images/product/2026-11/${copy.hero.screenshot}" data-image-preview aria-haspopup="dialog" aria-controls="image-preview" aria-label="${copy.hero.screenshotLabel}" aria-describedby="hero-screenshot-caption">
                    <div class="hero-shot">
                      <img src="/images/product/2026-11/${copy.hero.screenshot}" alt="${copy.hero.screenshotAlt}" width="2047" height="1018" fetchpriority="high" />
                    </div>
                  </a>
                `
            }
          </div>
        </section>

        <section class="section">
          <div class="section-head">
            <h2>${copy.workflow.title}</h2>
          </div>
          <div class="workflow-line">
            ${copy.workflow.steps
              .map(
                (step, index) => `
                  <article class="workflow-node workflow-node--${index + 1}">
                    <div class="workflow-node__marker">
                      <span class="workflow-index">0${index + 1}</span>
                    </div>
                    <div class="workflow-node__body">
                      <h3>${step.title}</h3>
                      <p>${step.body}</p>
                    </div>
                  </article>
                `,
              )
              .join('')}
          </div>
        </section>

        <section class="section" id="arena">
          <div class="section-head">
            <h2>${copy.arena.title}</h2>
            <p class="section-lead">${copy.arena.lead}</p>
          </div>
          <figure class="arena-example">
            <a class="arena-example__image" href="/images/product/2026-11/${copy.arena.screenshot}" data-image-preview aria-haspopup="dialog" aria-controls="image-preview" aria-label="${copy.arena.screenshotLabel}" aria-describedby="arena-screenshot-caption">
              <img src="/images/product/2026-11/${copy.arena.screenshot}" alt="${copy.arena.screenshotAlt}" width="2047" height="1018" loading="lazy" />
            </a>
            <figcaption class="arena-example__caption">
              <p id="arena-screenshot-caption">
                ${copy.arena.caption}<span class="screenshot-hint" aria-hidden="true">${copy.imagePreview.hint}</span>
              </p>
              <a class="section-link" href="${copy.arena.guide}" target="_blank" rel="noopener">${copy.arena.action}</a>
            </figcaption>
          </figure>
        </section>

        <section class="section" id="workspaces">
          <div class="section-head">
            <h2>${copy.workspaces.title}</h2>
          </div>
          <div class="workspace-list">
            ${copy.workspaces.items
              .map(
                (item) => `
              <article>
                <h3>${item.title}</h3>
                <p>${item.body}</p>
              </article>
            `,
              )
              .join('')}
          </div>
        </section>

        <section class="section" id="get-started">
          <div class="section-head">
            <h2>${copy.access.title}</h2>
          </div>
          <div class="entry-list">
            ${copy.access.entries
              .map(
                (entry) => `
              <a class="entry-link" href="${entry.href}" target="_blank" rel="noopener">
                <strong>${entry.title}</strong>
                <span>${entry.body}</span>
              </a>
            `,
              )
              .join('')}
          </div>
          <div class="project-details">
            <div class="project-details__links">
              <a class="section-link" href="https://github.com/linshenkx/prompt-optimizer" target="_blank" rel="noopener">${copy.access.repository}</a>
              <span>AGPL-3.0</span>
              <a class="section-link" href="${copy.access.mcpGuide}" target="_blank" rel="noopener">${copy.access.mcp}</a>
            </div>
            <p>${copy.access.dataNote}</p>
          </div>
        </section>
      </main>

      <footer class="site-footer">
        <div class="site-footer__copy">
          <strong>${copy.footer.title}</strong>
          <p>${copy.footer.body}</p>
        </div>
        <div class="site-footer__links">
          <a href="https://prompt.always200.com" target="_blank" rel="noopener">${copy.footer.product}</a>
          <a href="https://docs.always200.com" target="_blank" rel="noopener">${copy.footer.docs}</a>
          <a href="https://github.com/linshenkx/prompt-optimizer" target="_blank" rel="noopener">${copy.footer.github}</a>
          ${renderThemeButton(copy, themeMode)}
          ${renderLocaleButton(copy)}
        </div>
      </footer>
    </div>

    <dialog class="image-preview" id="image-preview" aria-label="${copy.imagePreview.title}">
      <div class="image-preview__toolbar">
        <button class="image-preview__control" type="button" data-preview-zoom>${copy.imagePreview.actualSize}</button>
        <form method="dialog">
          <button class="image-preview__control image-preview__close" type="submit" aria-label="${copy.imagePreview.close}" title="${copy.imagePreview.close}" autofocus>
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" focusable="false">
              <path d="m6 6 12 12M18 6 6 18" />
            </svg>
          </button>
        </form>
      </div>
      <div class="image-preview__viewport" tabindex="-1">
        <img alt="" draggable="false" />
      </div>
    </dialog>
  `

  bindInteractions(locale, themeMode)
  bindImagePreview(copy.imagePreview)
  bindMotionEffects()

  if (focusedRegion) {
    const toggleClass = focusedToggle.classList.contains('locale-switch') ? 'locale-switch' : 'theme-switch'
    document.querySelector(`${focusedRegion} .${toggleClass}`)?.focus({ preventScroll: true })
  }
}

function bindInteractions(locale, themeMode) {
  const menuButton = document.querySelector('.site-menu-button')
  menuButton.addEventListener('click', () => {
    const expanded = menuButton.getAttribute('aria-expanded') === 'true'
    menuButton.setAttribute('aria-expanded', String(!expanded))
  })

  document.querySelectorAll('[data-locale-toggle="true"]').forEach((button) => {
    button.addEventListener('click', () => {
      const nextLocale = locale === 'zh-CN' ? 'ru-RU' : 'zh-CN'
      window.localStorage.setItem(STORAGE_KEY, nextLocale)
      currentLocale = nextLocale
      renderApp(currentLocale, currentThemeMode)
    })
  })

  document.querySelectorAll('[data-theme-toggle="true"]').forEach((button) => {
    button.addEventListener('click', () => {
      const nextThemeMode = getNextThemeMode(themeMode)
      window.localStorage.setItem(THEME_STORAGE_KEY, nextThemeMode)
      currentThemeMode = nextThemeMode
      renderApp(currentLocale, currentThemeMode)
    })
  })

  document.querySelectorAll('[data-hero-media]').forEach((button) => {
    button.addEventListener('click', () => {
      const nextMedia = button.getAttribute('data-hero-media')
      if (nextMedia && nextMedia !== currentHeroMedia) {
        currentHeroMedia = nextMedia
        renderApp(currentLocale, currentThemeMode)
      }
    })
  })

  const analyticsLocale = locale === 'ru-RU' ? 'ru' : 'zh'

  document.querySelectorAll('[data-hero-cta]').forEach((link) => {
    link.addEventListener('click', () => {
      trackAnalyticsEvent('hero_cta_click', {
        cta: link.getAttribute('data-hero-cta') || 'open_optimizer',
        locale: analyticsLocale,
      })
    })
  })

  const sponsorDismiss = document.querySelector('[data-sponsor-dismiss="true"]')
  if (sponsorDismiss) {
    sponsorDismiss.addEventListener('click', () => {
      trackAnalyticsEvent('sponsor_dismiss', {
        sponsor: 'worldpane',
        placement: 'site_bar',
        locale: analyticsLocale,
      })
      try {
        window.localStorage.setItem(SPONSOR_BAR_DISMISSED_KEY, '1')
      } catch {
        // Ignore storage errors in private browsing
      }
      sponsorDismiss.closest('.site-sponsor-bar')?.remove()
    })
  }

  document.querySelectorAll('[data-sponsor-click]').forEach((link) => {
    link.addEventListener('click', () => {
      trackAnalyticsEvent('sponsor_click', {
        sponsor: 'worldpane',
        placement: 'site_bar',
        surface: link.getAttribute('data-sponsor-click') || 'bar',
        locale: analyticsLocale,
      })
    })
  })

  const sponsorTrigger = document.querySelector('[data-sponsor-trigger]')
  if (sponsorTrigger) {
    const hydratePreview = () => {
      const img = sponsorTrigger.querySelector('img[data-sponsor-preview-src]')
      if (img && !img.getAttribute('src')) {
        const src = img.getAttribute('data-sponsor-preview-src')
        if (src) img.setAttribute('src', src)
      }
      if (!sponsorHoverTracked) {
        sponsorHoverTracked = true
        trackAnalyticsEvent('sponsor_hover', {
          sponsor: 'worldpane',
          placement: 'site_bar',
          locale: analyticsLocale,
        })
      }
    }
    sponsorTrigger.addEventListener('pointerenter', hydratePreview, { once: true })
    sponsorTrigger.addEventListener('focusin', hydratePreview, { once: true })
  }
}

function bindImagePreview(copy) {
  const dialog = document.getElementById('image-preview')
  if (typeof dialog.showModal !== 'function') return

  const viewport = dialog.querySelector('.image-preview__viewport')
  const image = viewport.querySelector('img')
  const zoom = dialog.querySelector('[data-preview-zoom]')
  const page = document.documentElement
  let origin

  const setActualSize = (actual) => {
    dialog.toggleAttribute('data-actual-size', actual)
    zoom.textContent = actual ? copy.fit : copy.actualSize
    viewport.tabIndex = actual ? 0 : -1
    viewport.scrollTo(0, 0)
  }

  document.querySelectorAll('[data-image-preview]').forEach((trigger) => {
    trigger.addEventListener('click', (event) => {
      if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return

      event.preventDefault()
      origin = { trigger, x: window.scrollX, y: window.scrollY }
      const scrollbarWidth = window.innerWidth - page.getBoundingClientRect().width
      page.style.setProperty('--preview-scrollbar-width', `${scrollbarWidth}px`)
      image.alt = trigger.querySelector('img').alt
      image.src = trigger.href
      setActualSize(false)
      dialog.showModal()
    })
  })

  zoom.addEventListener('click', () => setActualSize(!dialog.hasAttribute('data-actual-size')))
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close()
  })
  dialog.addEventListener('close', () => {
    page.style.removeProperty('--preview-scrollbar-width')
    if (!origin) return

    origin.trigger.focus({ preventScroll: true })
    if (window.scrollX !== origin.x || window.scrollY !== origin.y) {
      window.scrollTo({ left: origin.x, top: origin.y, behavior: 'instant' })
    }
    origin = undefined
  })
}

function bindMotionEffects() {
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const prefersFinePointer = window.matchMedia('(pointer: fine)').matches

  if (prefersReducedMotion || !prefersFinePointer) return

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value))

  const bindPointerSurface = (selector, prefix, maxTilt = 6, maxShift = 16) => {
    const element = document.querySelector(selector)
    if (!element) return

    const reset = () => {
      element.style.setProperty(`--${prefix}-pointer-x`, '50%')
      element.style.setProperty(`--${prefix}-pointer-y`, '50%')
      element.style.setProperty(`--${prefix}-tilt-x`, '0deg')
      element.style.setProperty(`--${prefix}-tilt-y`, '0deg')
      element.style.setProperty(`--${prefix}-shift-x`, '0px')
      element.style.setProperty(`--${prefix}-shift-y`, '0px')
    }

    const update = (event) => {
      const rect = element.getBoundingClientRect()
      const px = clamp(((event.clientX - rect.left) / rect.width) * 100, 0, 100)
      const py = clamp(((event.clientY - rect.top) / rect.height) * 100, 0, 100)
      const nx = clamp((px - 50) / 50, -1, 1)
      const ny = clamp((py - 50) / 50, -1, 1)

      element.style.setProperty(`--${prefix}-pointer-x`, `${px.toFixed(2)}%`)
      element.style.setProperty(`--${prefix}-pointer-y`, `${py.toFixed(2)}%`)
      element.style.setProperty(`--${prefix}-tilt-x`, `${(-ny * maxTilt).toFixed(2)}deg`)
      element.style.setProperty(`--${prefix}-tilt-y`, `${(nx * maxTilt).toFixed(2)}deg`)
      element.style.setProperty(`--${prefix}-shift-x`, `${(nx * maxShift).toFixed(2)}px`)
      element.style.setProperty(`--${prefix}-shift-y`, `${(ny * maxShift).toFixed(2)}px`)
    }

    reset()
    element.addEventListener('pointermove', update)
    element.addEventListener('pointerleave', reset)
  }

  bindPointerSurface('.hero', 'hero', 5.5, 18)
}

let currentLocale = getInitialLocale()
let currentThemeMode = getInitialThemeMode()
let currentHeroMedia = 'video'
let sponsorHoverTracked = false

document.addEventListener('pointerdown', (event) => {
  if (event.target.closest('.site-header')) return
  document.querySelector('.site-menu-button[aria-expanded="true"]')?.setAttribute('aria-expanded', 'false')
})

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return
  const menuButton = document.querySelector('.site-menu-button[aria-expanded="true"]')
  if (!menuButton) return
  menuButton.setAttribute('aria-expanded', 'false')
  menuButton.focus()
})

const colorSchemeMedia = window.matchMedia('(prefers-color-scheme: dark)')

if (typeof colorSchemeMedia.addEventListener === 'function') {
  colorSchemeMedia.addEventListener('change', () => {
    if (currentThemeMode === 'system') {
      renderApp(currentLocale, currentThemeMode)
    }
  })
}

renderApp(currentLocale, currentThemeMode)
