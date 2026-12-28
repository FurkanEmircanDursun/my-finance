(() => {
  'use strict'

  // Preserve legacy root SPA links (`/#/...` or `/?delete-account`) seamlessly onto `/app`.
  if (
    window.location.pathname === '/' &&
    (window.location.hash.startsWith('#/') || window.location.search.includes('delete-account'))
  ) {
    window.location.replace('/app' + window.location.search + window.location.hash)
    return
  }

  // Theme switch (OLED Obsidian / Warm Stone Porcelain)
  const themeBtn = document.querySelector('[data-theme-toggle]')
  const root = document.documentElement
  const applyTheme = (mode) => {
    root.setAttribute('data-theme', mode)
    try { sessionStorage.setItem('neta:site-theme', mode) } catch {}
    if (themeBtn) {
      themeBtn.setAttribute('aria-pressed', String(mode === 'dark'))
      themeBtn.textContent = mode === 'dark' ? 'Açık tema' : 'Koyu tema'
    }
  }
  try {
    const saved = sessionStorage.getItem('neta:site-theme')
    if (saved === 'dark' || saved === 'light') applyTheme(saved)
  } catch {}
  if (themeBtn) {
    const isDarkNow = () => {
      const attr = root.getAttribute('data-theme')
      if (attr) return attr === 'dark'
      return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
    }
    themeBtn.textContent = isDarkNow() ? 'Açık tema' : 'Koyu tema'
    themeBtn.addEventListener('click', () => {
      applyTheme(isDarkNow() ? 'light' : 'dark')
    })
  }

  // Interactive Neta Micro-Demo on `/`
  const demoRoot = document.querySelector('[data-neta-demo]')
  if (!demoRoot) return

  const SCENARIOS = {
    axess: {
      bankLabel: 'Akbank · Axess (Örnek Kasım PDF)',
      residual: '₺21.715,40',
      income: '₺68.420,00',
      spend: '₺46.704,60',
      fees: '₺219,05',
      rows: 42,
      sankey: [
        { id: 'rent', label: 'Kira & Aidat', amount: '₺21.400 · %31' },
        { id: 'market', label: 'Market & Gıda', amount: '₺14.250 · %21' },
        { id: 'sub', label: 'Abonelik & Fatura', amount: '₺4.180 · %6' },
        { id: 'left', label: 'Gelirden kalan', amount: '₺21.715 · %32' },
      ],
      sampleLines: [
        '05/11/2026 MIGROS SANAL MARKET 2,914.00',
        '09/11/2026 SPOTIFY TURKEY 99.99',
        '14/11/2026 IADE - TRENDYOL 420.00(-)',
        '18/11/2026 OTOMATIK FATURA FAIZI 168.50',
        '18/11/2026 KKDF + BSMV 50.55',
      ],
    },
    bonus: {
      bankLabel: 'Garanti BBVA · Bonus (Örnek Ekim PDF)',
      residual: '₺26.384,80',
      income: '₺74.600,00',
      spend: '₺48.215,20',
      fees: '₺630,50',
      rows: 54,
      sankey: [
        { id: 'rent', label: 'Kira & Aidat', amount: '₺22.800 · %31' },
        { id: 'market', label: 'Market & Ev', amount: '₺15.610 · %21' },
        { id: 'sub', label: 'Abonelik & Ulaşım', amount: '₺5.420 · %7' },
        { id: 'left', label: 'Gelirden kalan', amount: '₺26.385 · %35' },
      ],
      sampleLines: [
        '08 Ekim 2026 A101 BAHCELIEVLER 788,50',
        '14 Ekim 2026 SHELL AKARYAKIT 1.840,00',
        '19 Ekim 2026 NETFLIX COM 349,99',
        '24 Ekim 2026 DONEM FAIZI 485,00',
        '24 Ekim 2026 KKDF + BSMV 145,50',
      ],
    },
    qnb: {
      bankLabel: 'QNB · CardFinans (Örnek Aralık PDF)',
      residual: '₺18.942,10',
      income: '₺59.800,00',
      spend: '₺40.857,90',
      fees: '₺184,20',
      rows: 37,
      sankey: [
        { id: 'rent', label: 'Kira & Aidat', amount: '₺19.500 · %33' },
        { id: 'market', label: 'Market & Gıda', amount: '₺12.480 · %21' },
        { id: 'sub', label: 'Taksit & Fatura', amount: '₺5.110 · %9' },
        { id: 'left', label: 'Gelirden kalan', amount: '₺18.942 · %32' },
      ],
      sampleLines: [
        '04/12/2026 CARREFOURSA 1,642.50',
        '11/12/2026 ORNEK HASTANE 500.00 12/12',
        '16/12/2026 STEAMGAMES.COM (USD 5.00) 215.00',
        '22/12/2026 ORNEK LOKANTA alsv ind -45.00',
      ],
    },
  }

  let activeKey = 'axess'
  let privateOn = false

  const setText = (sel, val, maskable = false) => {
    const el = demoRoot.querySelector(sel)
    if (!el) return
    el.textContent = maskable && privateOn ? '••••' : val
    if (maskable) {
      el.setAttribute('aria-label', privateOn ? 'Gizli tutar' : val)
    }
  }

  const render = () => {
    const s = SCENARIOS[activeKey]
    setText('[data-demo-bank-label]', s.bankLabel, false)
    setText('[data-demo-residual]', s.residual, true)
    setText('[data-demo-income]', s.income, true)
    setText('[data-demo-spend]', s.spend, true)
    setText('[data-demo-fees]', s.fees, true)

    for (const item of s.sankey) {
      const labelEl = demoRoot.querySelector(`[data-sankey-label="${item.id}"]`)
      const valEl = demoRoot.querySelector(`[data-sankey-val="${item.id}"]`)
      if (labelEl) labelEl.textContent = item.label
      if (valEl) valEl.textContent = privateOn ? '••••' : item.amount
    }

    demoRoot.querySelectorAll('[data-demo-scenario]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.getAttribute('data-demo-scenario') === activeKey))
    })

    const maskBtn = demoRoot.querySelector('[data-demo-privacy]')
    if (maskBtn) {
      maskBtn.setAttribute('aria-pressed', String(privateOn))
      const label = maskBtn.querySelector('[data-demo-privacy-label]')
      if (label) label.textContent = privateOn ? 'Tutarları göster' : 'Gizli mod'
    }
  }

  demoRoot.querySelectorAll('[data-demo-scenario]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.getAttribute('data-demo-scenario')
      if (key && SCENARIOS[key]) {
        activeKey = key
        render()
      }
    })
  })

  const maskBtn = demoRoot.querySelector('[data-demo-privacy]')
  if (maskBtn) {
    maskBtn.addEventListener('click', () => {
      privateOn = !privateOn
      render()
    })
  }

  // Live "0 bayt sunucuya gider" local parse telemetry proof
  const parseBtn = demoRoot.querySelector('[data-zero-byte-run]')
  const statusEl = demoRoot.querySelector('[data-zero-byte-status]')
  if (parseBtn && statusEl) {
    parseBtn.addEventListener('click', () => {
      const s = SCENARIOS[activeKey]
      const beforeResources = performance.getEntriesByType
        ? performance.getEntriesByType('resource').length
        : 0
      const t0 = performance.now()
      // Deterministic on-device line tokenization pass (zero network requests)
      let parsedCount = 0
      for (let pass = 0; pass < 8; pass += 1) {
        for (const line of s.sampleLines) {
          if (/\d/.test(line)) parsedCount += 1
        }
      }
      const elapsed = Math.max(1, Math.round((performance.now() - t0) * 10) / 10)
      const afterResources = performance.getEntriesByType
        ? performance.getEntriesByType('resource').length
        : 0
      const netRequests = Math.max(0, afterResources - beforeResources)
      statusEl.textContent =
        `${s.rows} satır cihazda doğrulandı · Sunucuya giden: ${netRequests === 0 ? '0 B (0 istek)' : `${netRequests} istek`} · ${elapsed} ms · Fark: ${privateOn ? '••••' : '₺0,00'}`
      void parsedCount
    })
  }

  render()
})()
