import { useState, useEffect, useCallback, useRef } from 'react'
import ColonyTreeVisualizer from './components/ColonyTreeVisualizer'
import ColonyShareCard from './components/ColonyShareCard'
import AuthLandingPage from './components/AuthLandingPage'
import AdminDashboard from './components/AdminDashboard'
import TermsModal from './components/TermsModal'
import { ToastContainer, toast } from './components/Toast'
import { apiService, generateIdempotencyKey } from './services/apiService'
import { tFor } from './i18n/translations'
import './App.css'

const LEVEL_CHART_ROWS = [
  { level: 1, ants: 5, multiplierLabel: '5 Direct Base', bonus: 100 },
  { level: 2, ants: 25, multiplierLabel: '5× Multiplier', bonus: 200 },
  { level: 3, ants: 125, multiplierLabel: '5× Multiplier', bonus: 300 },
  { level: 4, ants: 625, multiplierLabel: '5× Multiplier', bonus: 400 },
  { level: 5, ants: 3125, multiplierLabel: '5× Multiplier', bonus: 500 },
  { level: 6, ants: 15625, multiplierLabel: '5× Multiplier', bonus: 600 },
  { level: 7, ants: 78125, multiplierLabel: '5× Multiplier', bonus: 700 },
  { level: 8, ants: 390625, multiplierLabel: '5× Multiplier', bonus: 800 },
  { level: 9, ants: 1953125, multiplierLabel: '5× Multiplier', bonus: 900 },
  { level: 10, ants: 9765625, multiplierLabel: '5× Multiplier', bonus: 1000 }
]

function normalizeStatusLabel(status, tr) {
  const s = String(status || '').toLowerCase()
  if (s === 'paid') return { cls: 'status-pill paid', label: tr.statusPaid }
  if (s.includes('approved')) return { cls: 'status-pill approved', label: tr.statusApproved }
  if (s.includes('rejected')) return { cls: 'status-pill rejected', label: tr.statusRejected }
  if (s.includes('settled')) return { cls: 'status-pill settled', label: tr.statusSettled }
  return { cls: 'status-pill pending', label: tr.statusPending }
}

function getCategoryLabel(cat, lang) {
  const map = {
    Cashback: lang === 'ta' ? 'கேஷ்பேக்' : 'Cashback',
    PendingCashback: lang === 'ta' ? 'நிலுவை கேஷ்பேக்' : 'Pending Cashback',
    Withdrawal: lang === 'ta' ? 'பணம் எடுப்பு' : 'Withdrawal',
    WithdrawalRefund: lang === 'ta' ? 'திருப்பி அளிப்பு' : 'Refund',
    DirectBonus: lang === 'ta' ? 'நேரடி போனஸ்' : 'Direct Referral',
    Milestone: lang === 'ta' ? 'நிலை போனஸ்' : 'Milestone Bonus',
    Swap: lang === 'ta' ? 'மாற்றம்' : 'Conversion'
  }
  return map[cat] || cat || (lang === 'ta' ? 'செயல்பாடு' : 'Activity')
}

export default function App() {
  // Primary tabs: 'home' | 'cashback' | 'colony' | 'vault' | 'admin'
  const [activeTab, setActiveTab] = useState(() => {
    try {
      const tabParam = new URLSearchParams(window.location.search).get('tab')
      if (tabParam && ['home', 'cashback', 'colony', 'vault'].includes(tabParam)) {
        return tabParam
      }
    } catch {
      // Ignore
    }
    return 'home'
  })
  const [lang, setLang] = useState(() => localStorage.getItem('affinovas_lang') || 'en')
  const [isDemoMode, setIsDemoMode] = useState(() => apiService.isDemoMode())
  const [currentUser, setCurrentUser] = useState(() => apiService.getCurrentUser())

  // Menus & Modals
  const [profileMenuOpen, setProfileMenuOpen] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const [termsOpen, setTermsOpen] = useState(false)
  const [deferredPrompt, setDeferredPrompt] = useState(null)
  const profileRef = useRef(null)

  // Live capabilities & connectivity error state
  const [capabilities, setCapabilities] = useState(null)
  const [capabilitiesError, setCapabilitiesError] = useState('')
  const [syncError, setSyncError] = useState('')
  const [syncing, setSyncing] = useState(false)

  // Balances & Ledger
  const [cashbackBalance, setCashbackBalance] = useState(() => Number(apiService.getCurrentUser()?.cashbackBalance ?? 0))
  const [pendingCashbackBalance, setPendingCashbackBalance] = useState(() => Number(apiService.getCurrentUser()?.pendingCashbackBalance ?? 0))
  const [userGrains, setUserGrains] = useState(() => Number(apiService.getCurrentUser()?.grainsBalance ?? 0))
  const [matrixStatus, setMatrixStatus] = useState(null)
  const [walletData, setWalletData] = useState(null)
  const [passbookList, setPassbookList] = useState([])
  const [withdrawalRequests, setWithdrawalRequests] = useState([])

  // Shop state
  const [merchantsList, setMerchantsList] = useState([])
  const [merchantCategory, setMerchantCategory] = useState('All')
  const [merchantSearch, setMerchantSearch] = useState('')
  const [selectedMerchant, setSelectedMerchant] = useState(null)

  // Referrals state
  const [referralsSubTab, setReferralsSubTab] = useState('overview') // 'overview' | 'tree' | 'chart'
  const [showSharePanel, setShowSharePanel] = useState(false)
  const [copiedInvite, setCopiedInvite] = useState(false)

  // Wallet Withdrawal state
  const [withdrawAmount, setWithdrawAmount] = useState('')
  const [withdrawUpi, setWithdrawUpi] = useState(() => apiService.getCurrentUser()?.upiId || '')
  const [withdrawPassword, setWithdrawPassword] = useState('')
  const [withdrawReviewOpen, setWithdrawReviewOpen] = useState(false)
  const [withdrawIdempotencyKey, setWithdrawIdempotencyKey] = useState(() => generateIdempotencyKey())
  const [withdrawSubmitting, setWithdrawSubmitting] = useState(false)
  const [withdrawError, setWithdrawError] = useState('')
  const [expandedWithdrawalId, setExpandedWithdrawalId] = useState(null)

  const tr = tFor(lang)

  const handleLanguageChange = (nextLang) => {
    setLang(nextLang)
    localStorage.setItem('affinovas_lang', nextLang)
  }

  // Listen for PWA install prompt
  useEffect(() => {
    const handlePrompt = (e) => {
      e.preventDefault()
      setDeferredPrompt(e)
    }
    window.addEventListener('beforeinstallprompt', handlePrompt)
    return () => window.removeEventListener('beforeinstallprompt', handlePrompt)
  }, [])

  // Close profile menu on outside click
  useEffect(() => {
    const handleOutside = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [])

  // Preserve ?ref= invite param even when logged out
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const refParam = params.get('ref')?.trim()
    if (refParam) {
      try {
        sessionStorage.setItem('affinovas_invite_ref', refParam)
      } catch {
        // Ignore
      }
    }
  }, [])

  const currentUserId = currentUser?.id
  const currentUserType = Number(
    currentUser?.userType ??
    (currentUser?.role === 'superadmin' ? 0 : currentUser?.role === 'admin' ? 1 : currentUser?.role === 'manager' ? 2 : 3)
  )
  const canAccessAdmin = currentUserType === 0 || currentUserType === 1 || currentUserType === 2

  // Load server capabilities (safe before & after auth)
  const loadCapabilities = useCallback(async () => {
    try {
      const caps = await apiService.getCapabilities()
      setCapabilitiesError('')
      setCapabilities(caps)
    } catch (err) {
      setCapabilitiesError(err.message || tr.apiUnavailableDesc)
    }
  }, [tr.apiUnavailableDesc])

  // Load member state (merchants, wallet, matrix, fresh profile)
  const loadMemberData = useCallback(async () => {
    setSyncing(true)
    setSyncError('')
    try {
      const [caps, merchants] = await Promise.all([
        apiService.getCapabilities(),
        apiService.getMerchants()
      ])
      if (caps) setCapabilities(caps)
      if (Array.isArray(merchants)) setMerchantsList(merchants)

      if (currentUserId) {
        const [freshUser, wallet, matrix] = await Promise.all([
          apiService.refreshMe(),
          apiService.getWallet(),
          apiService.getColonyMatrixStatus(currentUserId)
        ])

        if (freshUser) {
          setCurrentUser(freshUser)
        }
        if (wallet) {
          setWalletData(wallet)
          const cb = Number(wallet.cashbackBalance ?? 0)
          const minW = Number(wallet.minimumWithdrawalInr ?? caps?.minimumWithdrawalInr ?? 50)
          setCashbackBalance(cb)
          setPendingCashbackBalance(Number(wallet.pendingCashbackBalance ?? 0))
          setUserGrains(Number(wallet.grainsBalance ?? 0))
          setPassbookList(Array.isArray(wallet.transactions) ? wallet.transactions : [])
          setWithdrawalRequests(Array.isArray(wallet.withdrawals) ? wallet.withdrawals : [])
          setWithdrawUpi((prev) => prev || wallet.upiId || '')
          if (cb >= minW) {
            setWithdrawAmount((prev) => prev || String(cb))
          }
        }
        if (matrix) {
          setMatrixStatus(matrix)
          if (matrix.totalHarvestedGrains !== undefined) {
            setUserGrains(Number(matrix.totalHarvestedGrains))
          }
          if (matrix.cashbackBalance !== undefined) {
            setCashbackBalance(Number(matrix.cashbackBalance))
          }
          if (matrix.pendingCashbackBalance !== undefined) {
            setPendingCashbackBalance(Number(matrix.pendingCashbackBalance))
          }
        }
      }
    } catch (err) {
      if (err.status === 401 && currentUserId) {
        apiService.logout()
        setCurrentUser(null)
        toast.warning('Session expired. Please sign in again.', 'Signed Out')
      } else {
        setSyncError(err.message || tr.apiUnavailableDesc)
      }
    } finally {
      setSyncing(false)
    }
  }, [currentUserId, tr.apiUnavailableDesc])

  useEffect(() => {
    let active = true
      ; (async () => {
        if (!active) return
        await loadCapabilities()
      })()
    return () => { active = false }
  }, [loadCapabilities, isDemoMode])

  useEffect(() => {
    if (!currentUserId) return
    let active = true
      ; (async () => {
        if (!active) return
        await loadMemberData()
      })()
    return () => { active = false }
  }, [currentUserId, isDemoMode, loadMemberData])

  const handleToggleDemoMode = (enable) => {
    if (enable) {
      apiService.enableDemoMode()
      setIsDemoMode(true)
    } else {
      apiService.disableDemoMode()
      setIsDemoMode(false)
    }
    setCurrentUser(null)
    setPassbookList([])
    setWithdrawalRequests([])
    setMatrixStatus(null)
    setWalletData(null)
    setSyncError('')
    setCapabilitiesError('')
    setProfileMenuOpen(false)
  }

  const handleLogout = () => {
    apiService.logout()
    setCurrentUser(null)
    setProfileMenuOpen(false)
    setActiveTab('home')
    setCashbackBalance(0)
    setPendingCashbackBalance(0)
    setUserGrains(0)
    setPassbookList([])
    setWithdrawalRequests([])
  }

  const handleInstallPwa = async () => {
    if (!deferredPrompt) return
    deferredPrompt.prompt()
    const { outcome } = await deferredPrompt.userChoice
    if (outcome === 'accepted') {
      toast.success('Affinovas installed!', tr.installApp)
      setDeferredPrompt(null)
    }
  }

  // Merchant search & filter
  const filteredMerchants = merchantsList.filter((m) => {
    if (m.isActive === false) return false
    const matchesCat =
      merchantCategory === 'All' ||
      (m.category && m.category.toLowerCase().includes(merchantCategory.toLowerCase()))
    const q = merchantSearch.trim().toLowerCase()
    const matchesSearch =
      !q ||
      (m.name && m.name.toLowerCase().includes(q)) ||
      (m.category && m.category.toLowerCase().includes(q))
    return matchesCat && matchesSearch
  })

  const handleOpenMerchantExternal = async (merchant) => {
    try {
      const res = await apiService.trackMerchantClick(merchant.id)
      const url = res?.redirectUrl || merchant.redirectUrl
      setSelectedMerchant(null)
      if (url) {
        window.open(url, '_blank', 'noopener,noreferrer')
      }
    } catch (err) {
      toast.error(err.message || tr.apiUnavailableDesc, tr.apiUnavailableTitle)
    }
  }

  // Referrals sharing
  const refCode = currentUser?.referralCode || 'AFF-MEMBER'
  const origin = typeof window !== 'undefined' && window.location?.origin ? window.location.origin : 'https://affinovas.online'
  const inviteUrl = `${origin}/?ref=${encodeURIComponent(refCode)}`

  const handleShareInvite = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Affinovas Invite',
          text:
            lang === 'ta'
              ? `Affinovas-இல் இணைய என் அழைப்பு குறியீடு: ${refCode}`
              : `Join Affinovas with my invite code ${refCode}:`,
          url: inviteUrl
        })
        return
      } catch {
        // Fallback to copy + open panel
      }
    }
    try {
      await navigator.clipboard?.writeText(inviteUrl)
      setCopiedInvite(true)
      toast.success(tr.copiedBtn, tr.shareInviteBtn)
      setTimeout(() => setCopiedInvite(false), 3000)
    } catch {
      setShowSharePanel(true)
    }
  }

  const handleAdminSettingsUpdated = useCallback((s) => {
    setCapabilities((prev) => ({ ...(prev || {}), ...s }))
    setWalletData((prev) => (prev ? {
      ...prev,
      minimumWithdrawalInr: s.minimumWithdrawalInr ?? prev.minimumWithdrawalInr,
      cashbackToGrainMultiplier: s.cashbackToGrainMultiplier ?? prev.cashbackToGrainMultiplier
    } : prev))
  }, [])

  const handleAdminMerchantsUpdated = useCallback((m) => {
    setMerchantsList(m)
  }, [])

  // Withdrawal Validation & Submission
  const minWithdrawalInr = Number(capabilities?.minimumWithdrawalInr ?? walletData?.minimumWithdrawalInr ?? 50)

  const handleOpenWithdrawReview = (e) => {
    e.preventDefault()
    setWithdrawError('')

    const amt = Number(withdrawAmount)
    if (Number.isNaN(amt) || amt < minWithdrawalInr) {
      setWithdrawError(
        lang === 'ta'
          ? `குறைந்தபட்ச எடுப்புத் தொகை ₹${minWithdrawalInr}.`
          : `Minimum withdrawal amount is ₹${minWithdrawalInr}.`
      )
      return
    }
    if (amt > cashbackBalance) {
      setWithdrawError(
        lang === 'ta'
          ? `எடுக்கக்கூடிய இருப்பு போதவில்லை (இருப்பு: ₹${cashbackBalance.toFixed(2)}).`
          : `Amount exceeds available balance (₹${cashbackBalance.toFixed(2)}).`
      )
      return
    }
    if (!withdrawUpi.trim() || !withdrawUpi.includes('@') || withdrawUpi.trim().length < 5) {
      setWithdrawError(
        lang === 'ta' ? 'சரியான UPI முகவரியை உள்ளிடவும் (எ.கா. name@bank).' : 'Enter a valid UPI ID (e.g. name@bank).'
      )
      return
    }
    if (!withdrawPassword) {
      setWithdrawError(
        lang === 'ta' ? 'உறுதிப்படுத்த உங்கள் கணக்கு கடவுச்சொல்லை உள்ளிடவும்.' : 'Enter your account password to authorize this withdrawal.'
      )
      return
    }

    setWithdrawReviewOpen(true)
  }

  const handleConfirmWithdrawalSubmit = async () => {
    setWithdrawSubmitting(true)
    setWithdrawError('')
    try {
      const res = await apiService.requestWithdrawal({
        userId: currentUser.id,
        amount: Number(withdrawAmount),
        upiId: withdrawUpi.trim(),
        idempotencyKey: withdrawIdempotencyKey,
        verificationPassword: withdrawPassword
      })

      setWithdrawReviewOpen(false)
      setWithdrawPassword('')
      // Reset idempotency key ONLY after confirmed success so retries reuse the same key!
      setWithdrawIdempotencyKey(generateIdempotencyKey())
      setCashbackBalance(Number(res.cashbackBalance ?? Math.max(0, cashbackBalance - Number(withdrawAmount))))
      setWithdrawAmount('')

      toast.success(res.message || 'Withdrawal request submitted.', tr.requestRefLabel)
      await loadMemberData()
    } catch (err) {
      setWithdrawError(err.message || 'Withdrawal failed.')
      toast.error(err.message || 'Withdrawal failed.', 'Error')
      // Note: keep same withdrawIdempotencyKey if retryable so retry doesn't duplicate
      if (!err.isRetryable) {
        setWithdrawReviewOpen(false)
      }
    } finally {
      setWithdrawSubmitting(false)
    }
  }

  const handleSwapCashback = async () => {
    try {
      const res = await apiService.swapCashback(currentUser.id, 100)
      toast.success(
        lang === 'ta'
          ? `₹100 கேஷ்பேக் +${res.grainsCredited} தானியங்களாக மாற்றப்பட்டது.`
          : `Converted ₹100 cashback to +${res.grainsCredited} Grains.`,
        'Grains Added'
      )
      await loadMemberData()
    } catch (err) {
      toast.error(err.message || 'Swap failed.', 'Error')
    }
  }

  const handleExportPassbookCsv = () => {
    if (passbookList.length === 0) {
      toast.warning(tr.noActivityTitle, tr.transactionsTitle)
      return
    }

    const headers = ['Date', 'Type', 'Description', 'Amount', 'Status']
    const rows = passbookList.map((tx) => [
      `"${tx.date || ''}"`,
      `"${tx.cat || ''}"`,
      `"${(tx.desc || '').replace(/"/g, '""')}"`,
      `"${tx.amount || ''}"`,
      `"${tx.status || ''}"`
    ])
    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n')
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.setAttribute('href', url)
    link.setAttribute('download', `Affinovas_Statement_${new Date().toISOString().slice(0, 10)}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
    toast.success('Statement downloaded as CSV.', tr.exportCsvBtn)
  }

  // Unauthenticated Entry Screen
  if (!currentUser) {
    return (
      <div className="affinovas-app">
        <AuthLandingPage
          lang={lang}
          onLangChange={handleLanguageChange}
          capabilities={capabilities}
          capabilitiesError={capabilitiesError}
          onRetryCapabilities={loadCapabilities}
          isDemoMode={isDemoMode}
          onToggleDemoMode={handleToggleDemoMode}
          onLoginSuccess={(u) => {
            setCurrentUser(u)
            setCashbackBalance(Number(u.cashbackBalance ?? 0))
            setPendingCashbackBalance(Number(u.pendingCashbackBalance ?? 0))
            setUserGrains(Number(u.grainsBalance ?? 0))
            setWithdrawUpi(u.upiId || '')
            const uType = Number(u.userType ?? 3)
            setActiveTab(uType <= 2 ? 'admin' : 'home')
          }}
        />
        <ToastContainer />
      </div>
    )
  }

  const directCount = matrixStatus?.directAntsCount ?? currentUser.directAntsCount ?? 0
  const directProgressPct = Math.min(100, (directCount / 5) * 100)
  const directBonusValue = Number(capabilities?.directBonusGrains ?? 20)
  const swapMultiplier = Number(capabilities?.cashbackToGrainMultiplier ?? walletData?.cashbackToGrainMultiplier ?? 1.5)
  const firstName = (currentUser.name || 'Member').split(' ')[0]

  return (
    <div className="affinovas-app">
      {/* Top Header */}
      <header className="master-nav">
        <div className="brand-section" onClick={() => setActiveTab('home')}>
          <div className="affinovas-logo-badge">A</div>
          <div className="brand-meta">
            <span className="brand-name-main">{tr.brandName}</span>
            <span className="brand-domain-chip">{tr.brandDomain}</span>
          </div>
        </div>

        {/* Desktop Primary Navigation (4 Core Tabs + Optional Admin for Operators) */}
        <nav className="module-switcher" aria-label="Primary navigation">
          <button
            type="button"
            className={`module-tab-btn ${activeTab === 'home' ? 'active' : ''}`}
            onClick={() => setActiveTab('home')}
          >
            {tr.navHome}
          </button>
          <button
            type="button"
            className={`module-tab-btn ${activeTab === 'cashback' ? 'active' : ''}`}
            onClick={() => setActiveTab('cashback')}
          >
            {tr.navShop}
          </button>
          <button
            type="button"
            className={`module-tab-btn ${activeTab === 'colony' ? 'active' : ''}`}
            onClick={() => setActiveTab('colony')}
          >
            {tr.navReferrals}
          </button>
          <button
            type="button"
            className={`module-tab-btn ${activeTab === 'vault' ? 'active' : ''}`}
            onClick={() => setActiveTab('vault')}
          >
            {tr.navWallet}
          </button>
          {canAccessAdmin && (
            <button
              id="nav-tab-admin"
              type="button"
              className={`module-tab-btn ${activeTab === 'admin' ? 'active' : ''}`}
              onClick={() => setActiveTab('admin')}
            >
              {tr.navAdmin}
            </button>
          )}
        </nav>

        {/* Right: Quick Wallet Badge (Desktop) & Profile Menu (Language + Help + Account) */}
        <div className="nav-right-actions" ref={profileRef}>
          {isDemoMode && (
            <span className="demo-header-pill">DEMO</span>
          )}

          <button
            type="button"
            className="profile-trigger-btn"
            aria-expanded={profileMenuOpen}
            aria-haspopup="menu"
            onClick={() => setProfileMenuOpen((v) => !v)}
          >
            <span className="profile-avatar-circle">{firstName[0]?.toUpperCase() || 'A'}</span>
            <span className="profile-name-text">{firstName}</span>
            <span className="profile-caret">▾</span>
          </button>

          {profileMenuOpen && (
            <div className="profile-dropdown-menu" role="menu">
              <div className="profile-menu-header">
                <strong>{currentUser.name}</strong>
                <span>{currentUser.phoneNumber ? `+91 ${currentUser.phoneNumber}` : currentUser.email}</span>
                <div className="profile-ref-row">
                  <span>{tr.memberIdLabel}: <code>{refCode}</code></span>
                </div>
              </div>

              <div className="profile-menu-section">
                <span className="profile-section-label">{tr.languageLabel}</span>
                <div className="profile-lang-switch">
                  <button
                    type="button"
                    className={`profile-lang-btn ${lang === 'en' ? 'active' : ''}`}
                    onClick={() => handleLanguageChange('en')}
                  >
                    {tr.langEnglish}
                  </button>
                  <button
                    type="button"
                    className={`profile-lang-btn ${lang === 'ta' ? 'active' : ''}`}
                    onClick={() => handleLanguageChange('ta')}
                  >
                    {tr.langTamil}
                  </button>
                </div>
              </div>

              <div className="profile-menu-links">
                <button
                  type="button"
                  className="profile-menu-item"
                  onClick={() => {
                    setProfileMenuOpen(false)
                    setHelpOpen(true)
                  }}
                >
                  {tr.helpAndFaq}
                </button>
                <button
                  type="button"
                  className="profile-menu-item"
                  onClick={() => {
                    setProfileMenuOpen(false)
                    setTermsOpen(true)
                  }}
                >
                  {tr.termsAndPrivacy}
                </button>
                {deferredPrompt && (
                  <button
                    type="button"
                    className="profile-menu-item"
                    onClick={() => {
                      setProfileMenuOpen(false)
                      handleInstallPwa()
                    }}
                  >
                    {tr.installApp}
                  </button>
                )}
                {canAccessAdmin && (
                  <button
                    type="button"
                    className="profile-menu-item highlight"
                    onClick={() => {
                      setProfileMenuOpen(false)
                      setActiveTab('admin')
                    }}
                  >
                    {tr.adminConsole}
                  </button>
                )}
                {isDemoMode && (
                  <button
                    type="button"
                    className="profile-menu-item"
                    onClick={() => handleToggleDemoMode(false)}
                  >
                    {tr.exitDemo}
                  </button>
                )}
              </div>

              <button type="button" className="profile-logout-item" onClick={handleLogout}>
                {tr.signOut}
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className={`main-wrapper app-member-main ${activeTab === 'admin' ? 'admin-wide' : ''}`}>
        {/* Visible Demo Mode Banner */}
        {isDemoMode && (
          <div className="app-mode-banner demo" role="status">
            <div>
              <strong>{tr.demoBannerTitle}</strong>
              <span>{tr.demoBannerDesc}</span>
            </div>
            <button type="button" className="banner-action-btn" onClick={() => handleToggleDemoMode(false)}>
              {tr.exitDemo}
            </button>
          </div>
        )}

        {/* Retryable Live API Error Banner */}
        {!isDemoMode && syncError && (
          <div className="app-mode-banner error" role="alert">
            <div>
              <strong>{tr.apiUnavailableTitle}</strong>
              <span>{syncError}</span>
            </div>
            <button type="button" className="banner-action-btn primary" onClick={loadMemberData} disabled={syncing}>
              {syncing ? tr.loading : tr.retryBtn}
            </button>
          </div>
        )}

        {/* ======================================================== */}
        {/* 1. MEMBER HOME                                           */}
        {/* ======================================================== */}
        {activeTab === 'home' && (
          <section className="member-home-section">
            <div className="home-top-bar">
              <div>
                <p className="home-greeting-kicker">{tr.homeGreeting}</p>
                <h1 className="home-greeting-name">{firstName}</h1>
              </div>
              {canAccessAdmin && (
                <button
                  type="button"
                  className="home-admin-chip"
                  onClick={() => setActiveTab('admin')}
                >
                  {tr.navAdmin} →
                </button>
              )}
            </div>

            {/* Three Clearly Labeled Balances */}
            <div className="home-balances-grid">
              <div className="balance-card primary-balance" onClick={() => setActiveTab('vault')}>
                <span className="balance-card-label">{tr.availableWithdrawLabel}</span>
                <div className="balance-card-value emerald">₹{cashbackBalance.toFixed(2)}</div>
                <span className="balance-card-sub">{tr.availableWithdrawSub}</span>
              </div>

              <div className="balance-card" onClick={() => setActiveTab('vault')}>
                <span className="balance-card-label">{tr.pendingCashbackLabel}</span>
                <div className="balance-card-value">₹{pendingCashbackBalance.toFixed(2)}</div>
                <span className="balance-card-sub">{tr.pendingCashbackSub}</span>
              </div>

              <div className="balance-card" onClick={() => setActiveTab('colony')}>
                <span className="balance-card-label">{tr.grainsEarnedLabel}</span>
                <div className="balance-card-value gold">{userGrains.toLocaleString()} Grains</div>
                <span className="balance-card-sub">{tr.grainsEarnedSub}</span>
              </div>
            </div>

            {/* Primary Action: Shop and Earn */}
            <div className="home-actions-bar">
              <button
                type="button"
                className="home-primary-cta"
                onClick={() => setActiveTab('cashback')}
              >
                {tr.shopAndEarnCta} →
              </button>
              <div className="home-secondary-actions">
                <button
                  type="button"
                  className="home-secondary-btn"
                  onClick={() => setActiveTab('colony')}
                >
                  {tr.shareInviteCta}
                </button>
                <button
                  type="button"
                  className="home-secondary-btn"
                  onClick={() => setActiveTab('vault')}
                >
                  {tr.openWalletCta}
                </button>
              </div>
            </div>

            {/* Recent Activity Below Balances */}
            <div className="home-activity-card">
              <div className="home-activity-header">
                <h2>{tr.recentActivityTitle}</h2>
                <button
                  type="button"
                  className="text-link-btn"
                  onClick={() => setActiveTab('vault')}
                >
                  {tr.viewAllLink} →
                </button>
              </div>

              {passbookList.length === 0 ? (
                <div className="empty-activity-state">
                  <strong>{tr.noActivityTitle}</strong>
                  <p>{tr.noActivitySub}</p>
                </div>
              ) : (
                <div className="activity-feed-list">
                  {passbookList.slice(0, 5).map((tx) => {
                    const pill = normalizeStatusLabel(tx.status, tr)
                    return (
                      <div key={tx.id} className="activity-feed-row">
                        <div className="activity-feed-left">
                          <span className="activity-type-tag">{getCategoryLabel(tx.cat, lang)}</span>
                          <strong className="activity-desc-text">{tx.desc}</strong>
                          <span className="activity-date-text">{tx.date}</span>
                        </div>
                        <div className="activity-feed-right">
                          <span className={`activity-amount ${tx.isNegative ? 'neg' : tx.isGrains ? 'grains' : 'pos'}`}>
                            {tx.amount}
                          </span>
                          <span className={pill.cls}>{pill.label}</span>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </section>
        )}

        {/* ======================================================== */}
        {/* 2. SHOP                                                  */}
        {/* ======================================================== */}
        {activeTab === 'cashback' && (
          <section className="shop-section">
            <div className="section-page-header">
              <h1>{tr.shopTitle}</h1>
              <p>{tr.shopSub}</p>
            </div>

            {/* Prominent Search & Category Toolbar */}
            <div className="shop-toolbar">
              <div className="shop-search-box">
                <input
                  type="search"
                  value={merchantSearch}
                  onChange={(e) => setMerchantSearch(e.target.value)}
                  placeholder={tr.searchMerchantsPlaceholder}
                  aria-label={tr.searchMerchantsPlaceholder}
                />
                {merchantSearch && (
                  <button
                    type="button"
                    className="clear-search-btn"
                    onClick={() => setMerchantSearch('')}
                    aria-label={tr.clearFiltersBtn}
                  >
                    ✕
                  </button>
                )}
              </div>

              <div className="shop-category-pills" role="group">
                {[
                  { key: 'All', label: tr.allCategories },
                  { key: 'Electronics', label: 'Electronics' },
                  { key: 'Fashion', label: 'Fashion' },
                  { key: 'Food', label: 'Food & Grocery' },
                  { key: 'Flights', label: 'Travel' }
                ].map((cat) => (
                  <button
                    key={cat.key}
                    type="button"
                    className={`category-pill-btn ${merchantCategory === cat.key ? 'active' : ''}`}
                    onClick={() => setMerchantCategory(cat.key)}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredMerchants.length === 0 ? (
              <div className="empty-activity-state" style={{ background: '#fff', borderRadius: '16px', border: '1px dashed var(--border-emerald)' }}>
                <strong>{tr.noMerchantsFound}</strong>
                <button
                  type="button"
                  className="text-link-btn"
                  style={{ marginTop: '0.5rem' }}
                  onClick={() => {
                    setMerchantSearch('')
                    setMerchantCategory('All')
                  }}
                >
                  {tr.clearFiltersBtn}
                </button>
              </div>
            ) : (
              <div className="shop-merchants-grid">
                {filteredMerchants.map((merchant) => (
                  <article key={merchant.id} className="shop-merchant-card">
                    <div className="merchant-card-top">
                      <div className="merchant-card-identity">
                        <div className="merchant-logo">{merchant.logo || '🛍️'}</div>
                        <div>
                          <h3 className="merchant-name">{merchant.name}</h3>
                          <span className="merchant-cat">{merchant.category}</span>
                        </div>
                      </div>
                      <span className="merchant-rate-badge">
                        {merchant.cashbackRate}% {tr.cashbackRateSuffix}
                      </span>
                    </div>

                    <div className="merchant-terms-list">
                      <div className="merchant-term-row">
                        <span className="term-label">{tr.trackingTimelineLabel}:</span>
                        <span className={merchant.trackingTimeline ? 'term-value' : 'term-value muted'}>
                          {merchant.trackingTimeline || tr.trackingNotSpecified}
                        </span>
                      </div>
                      <div className="merchant-term-row">
                        <span className="term-label">{tr.exclusionsLabel}:</span>
                        <span className={merchant.exclusions ? 'term-value' : 'term-value muted'}>
                          {merchant.exclusions || tr.exclusionsNotSpecified}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      className="merchant-action-btn"
                      onClick={() => setSelectedMerchant(merchant)}
                    >
                      {tr.viewOfferBtn} →
                    </button>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {/* ======================================================== */}
        {/* 3. REFERRALS (COLONY)                                    */}
        {/* ======================================================== */}
        {activeTab === 'colony' && (
          <section className="referrals-section">
            <div className="section-page-header">
              <h1>{tr.referralsTitle}</h1>
              <p>
                {directBonusValue === 0
                  ? tr.brandExplainerZero
                  : tr.brandExplainer.replace('{directBonus}', String(directBonusValue))}
              </p>
            </div>

            {/* Lead Progress Card + Share Invite Link Primary Action */}
            <div className="referral-lead-card">
              <div className="referral-lead-top">
                <div>
                  <span className="referral-kicker">{tr.inviteCodeLabel}: <code>{refCode}</code></span>
                  <h2 className="referral-progress-heading">
                    {directCount >= 5
                      ? tr.level1CompleteText.replace('{count}', directCount)
                      : tr.directProgressFormat.replace('{count}', directCount)}
                  </h2>
                </div>
                <div className="referral-lead-actions">
                  <button type="button" className="home-primary-cta" onClick={handleShareInvite}>
                    {copiedInvite ? tr.copiedBtn : tr.shareInviteBtn}
                  </button>
                  <button
                    type="button"
                    className="home-secondary-btn"
                    onClick={() => setShowSharePanel((v) => !v)}
                  >
                    {showSharePanel ? tr.helpClose : 'QR & Message'}
                  </button>
                </div>
              </div>

              <div className="referral-progress-bar-wrap">
                <div className="referral-progress-track">
                  <div className="referral-progress-fill" style={{ width: `${directProgressPct}%` }} />
                </div>
                <div className="referral-steps-dots">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <span key={n} className={`step-dot ${directCount >= n ? 'filled' : ''}`}>
                      {n}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {showSharePanel && (
              <div style={{ marginBottom: '1.5rem' }}>
                <ColonyShareCard lang={lang} colonyConfig={capabilities} currentUser={currentUser} />
              </div>
            )}

            {/* Secondary View Switcher */}
            <div className="referrals-subtabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={referralsSubTab === 'overview'}
                className={`referrals-subtab-btn ${referralsSubTab === 'overview' ? 'active' : ''}`}
                onClick={() => setReferralsSubTab('overview')}
              >
                {tr.subTabOverview}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={referralsSubTab === 'tree'}
                className={`referrals-subtab-btn ${referralsSubTab === 'tree' ? 'active' : ''}`}
                onClick={() => setReferralsSubTab('tree')}
              >
                {tr.subTabTree}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={referralsSubTab === 'chart'}
                className={`referrals-subtab-btn ${referralsSubTab === 'chart' ? 'active' : ''}`}
                onClick={() => setReferralsSubTab('chart')}
              >
                {tr.subTabChart}
              </button>
            </div>

            {referralsSubTab === 'overview' && (
              <div className="referrals-overview-stack">
                {/* Credited by Server Summary */}
                <div className="credited-summary-card">
                  <h3>{tr.creditedSummaryTitle}</h3>
                  <div className="credited-metrics-row">
                    <div className="credited-metric">
                      <span>{tr.creditedDirectLabel}</span>
                      <strong>{(matrixStatus?.creditedDirectGrains ?? 0).toLocaleString()} Grains</strong>
                    </div>
                    <div className="credited-metric">
                      <span>{tr.creditedMilestonesLabel}</span>
                      <strong>{(matrixStatus?.creditedMilestoneGrains ?? 0).toLocaleString()} Grains</strong>
                    </div>
                    <div className="credited-metric">
                      <span>{tr.totalGrainsLabel}</span>
                      <strong className="gold">{userGrains.toLocaleString()} Grains</strong>
                    </div>
                  </div>
                </div>

                {/* Milestone Rewards Tied to Real API Credits */}
                <div className="milestones-card">
                  <div className="milestones-card-header">
                    <h3>{tr.milestoneRewardsTitle}</h3>
                    <p>{tr.milestoneRewardsNote}</p>
                  </div>

                  <div className="milestones-list">
                    {(matrixStatus?.tiers || LEVEL_CHART_ROWS.map((r) => ({
                      level: r.level,
                      antsRequired: r.ants,
                      multiplier: r.multiplierLabel,
                      milestoneBonus: r.bonus,
                      currentAnts: r.level === 1 ? directCount : 0,
                      isUnlocked: false,
                      isCredited: false
                    }))).map((tier) => (
                      <div key={tier.level} className={`milestone-tier-row ${tier.isCredited ? 'credited' : ''}`}>
                        <div className="tier-left">
                          <span className="tier-level-badge">Level {tier.level}</span>
                          <div>
                            <strong>+{tier.milestoneBonus.toLocaleString()} Grains</strong>
                            <span>
                              {tr.membersAtLevel}: {Number(tier.currentAnts || 0).toLocaleString()} / {Number(tier.antsRequired).toLocaleString()} ({tier.multiplier})
                            </span>
                          </div>
                        </div>
                        <div>
                          {tier.isCredited ? (
                            <span className="status-pill settled">{tr.statusCredited}</span>
                          ) : tier.isUnlocked ? (
                            <span className="status-pill approved">{tr.statusUnlockedPending}</span>
                          ) : (
                            <span className="status-pill neutral">{tr.statusLocked}</span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {referralsSubTab === 'tree' && (
              <ColonyTreeVisualizer
                lang={lang}
                currentUser={currentUser}
                matrixStatus={matrixStatus}
                onShareInvite={handleShareInvite}
              />
            )}

            {referralsSubTab === 'chart' && (
              <div className="table-card" style={{ background: '#fff' }}>
                <table className="styled-table">
                  <thead>
                    <tr>
                      <th>Level</th>
                      <th>{lang === 'ta' ? 'தேவையான உறுப்பினர்கள்' : 'Members Required'}</th>
                      <th>{lang === 'ta' ? 'பெருக்கி' : 'Multiplier'}</th>
                      <th>{tr.bonusLabel}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {LEVEL_CHART_ROWS.map((row) => (
                      <tr key={row.level}>
                        <td style={{ fontWeight: 800 }}>Level {row.level}</td>
                        <td>{row.ants.toLocaleString()}</td>
                        <td><span className="growth-badge">{row.multiplierLabel}</span></td>
                        <td style={{ fontWeight: 800, color: 'var(--emerald-deep)' }}>+{row.bonus.toLocaleString()} Grains</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* ======================================================== */}
        {/* 4. WALLET                                                */}
        {/* ======================================================== */}
        {activeTab === 'vault' && (
          <section className="wallet-section">
            <div className="section-page-header">
              <h1>{tr.walletTitle}</h1>
              <p>{tr.walletSub}</p>
            </div>

            {/* Separated Balances */}
            <div className="home-balances-grid" style={{ marginBottom: '1.5rem' }}>
              <div className="balance-card primary-balance">
                <span className="balance-card-label">{tr.availableWithdrawLabel}</span>
                <div className="balance-card-value emerald">₹{cashbackBalance.toFixed(2)}</div>
                <span className="balance-card-sub">{tr.minWithdrawRule.replace('{min}', String(minWithdrawalInr))}</span>
              </div>

              <div className="balance-card">
                <span className="balance-card-label">{tr.pendingCashbackLabel}</span>
                <div className="balance-card-value">₹{pendingCashbackBalance.toFixed(2)}</div>
                <span className="balance-card-sub">{tr.pendingCashbackSub}</span>
              </div>

              <div className="balance-card">
                <span className="balance-card-label">{tr.grainsEarnedLabel}</span>
                <div className="balance-card-value gold">{userGrains.toLocaleString()} Grains</div>
                <span className="balance-card-sub">{tr.grainsEarnedSub}</span>
              </div>
            </div>

            {/* UPI Withdrawal Form + Cashback Conversion */}
            <div className="wallet-action-grid">
              <form className="wallet-withdraw-card" onSubmit={handleOpenWithdrawReview}>
                <div className="wallet-card-head">
                  <h2>{tr.withdrawBtn}</h2>
                  <span className="min-rule-chip">₹{minWithdrawalInr} min</span>
                </div>

                {withdrawError && (
                  <div className="auth-error-banner" role="alert" style={{ marginBottom: '0.85rem' }}>
                    {withdrawError}
                  </div>
                )}

                <div className="wallet-field-group">
                  <label htmlFor="w-amount">{tr.withdrawAmountLabel}</label>
                  <input
                    id="w-amount"
                    type="number"
                    step="0.01"
                    min={minWithdrawalInr}
                    max={cashbackBalance > 0 ? cashbackBalance : undefined}
                    placeholder={String(minWithdrawalInr)}
                    value={withdrawAmount}
                    onChange={(e) => setWithdrawAmount(e.target.value)}
                    required
                  />
                </div>

                <div className="wallet-field-group">
                  <label htmlFor="w-upi">{tr.upiIdLabel}</label>
                  <input
                    id="w-upi"
                    type="text"
                    placeholder={tr.upiIdPlaceholder}
                    value={withdrawUpi}
                    onChange={(e) => setWithdrawUpi(e.target.value)}
                    required
                  />
                </div>

                <div className="wallet-field-group">
                  <label htmlFor="w-pwd">{tr.verifyPasswordLabel}</label>
                  <input
                    id="w-pwd"
                    type="password"
                    placeholder="••••••••"
                    value={withdrawPassword}
                    onChange={(e) => setWithdrawPassword(e.target.value)}
                    required
                  />
                </div>

                <button
                  type="submit"
                  className="home-primary-cta"
                  style={{ width: '100%' }}
                  disabled={cashbackBalance < minWithdrawalInr}
                >
                  {tr.reviewWithdrawalBtn}
                </button>
              </form>

              <div className="wallet-swap-card">
                <h3>{tr.swapBtn}</h3>
                <p>
                  {lang === 'ta'
                    ? `எடுக்கக்கூடிய ₹100 கேஷ்பேக்கை ${Math.floor(100 * swapMultiplier)} தானியங்களாக (${swapMultiplier}× விகிதம்) மாற்றலாம். இது ஒருவழி மாற்றம் — தானியங்களை மீண்டும் பணமாக மாற்றவோ எடுக்கவோ முடியாது.`
                    : `Convert ₹100 of withdrawable cashback into ${Math.floor(100 * swapMultiplier)} Colony Grains (${swapMultiplier}× rate). One-way conversion — Grains cannot be converted back to cash or withdrawn.`}
                </p>
                <button
                  type="button"
                  className="home-secondary-btn"
                  disabled={cashbackBalance < 100}
                  onClick={handleSwapCashback}
                >
                  {tr.swapBtn} ({Math.floor(100 * swapMultiplier)} Grains)
                </button>
              </div>
            </div>

            {/* Withdrawal Requests with Reference & Status History */}
            <div className="wallet-history-card">
              <div className="home-activity-header">
                <h2>{tr.withdrawalRequestsTitle}</h2>
              </div>

              {withdrawalRequests.length === 0 ? (
                <p style={{ color: 'var(--text-muted)', margin: 0 }}>{tr.noWithdrawalsText}</p>
              ) : (
                <div className="withdrawal-requests-list">
                  {withdrawalRequests.map((w) => {
                    const pill = normalizeStatusLabel(w.statusLabel || w.status, tr)
                    const isOpen = expandedWithdrawalId === w.id
                    return (
                      <div key={w.id} className="withdrawal-request-item">
                        <div className="withdrawal-item-top">
                          <div>
                            <code className="wdr-ref-badge">{w.referenceCode}</code>
                            <strong className="wdr-amount">₹{Number(w.amount).toFixed(2)}</strong>
                            <span className="wdr-upi">→ {w.upiId}</span>
                          </div>
                          <div className="withdrawal-item-meta">
                            <span className={pill.cls}>{pill.label}</span>
                            <button
                              type="button"
                              className="text-link-btn"
                              onClick={() => setExpandedWithdrawalId(isOpen ? null : w.id)}
                            >
                              {tr.statusHistoryLabel} {isOpen ? '▲' : '▼'}
                            </button>
                          </div>
                        </div>

                        <div className="wdr-sub-row">
                          <span>{new Date(w.createdAtUtc || w.createdAt).toLocaleString()}</span>
                          {w.utrNumber && <span>Payout Ref: <strong>{w.utrNumber}</strong></span>}
                        </div>

                        {isOpen && (
                          <div className="wdr-history-drawer">
                            {(w.auditLogs || []).map((log) => (
                              <div key={log.id} className="wdr-audit-entry">
                                <div>
                                  <strong>{log.status}</strong> • <span>{log.actorName} ({log.actorRole})</span>
                                </div>
                                <div className="wdr-audit-time">{new Date(log.createdAtUtc).toLocaleString()}</div>
                                {log.note && <div className="wdr-audit-note">{log.note}</div>}
                                {log.payoutReference && (
                                  <div className="wdr-audit-note">Ref: <code>{log.payoutReference}</code></div>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            {/* Transaction Ledger + CSV Export */}
            <div className="wallet-history-card">
              <div className="home-activity-header">
                <h2>{tr.transactionsTitle}</h2>
                <button type="button" className="export-csv-btn" onClick={handleExportPassbookCsv}>
                  {tr.exportCsvBtn}
                </button>
              </div>

              {passbookList.length === 0 ? (
                <div className="empty-activity-state">
                  <strong>{tr.noActivityTitle}</strong>
                </div>
              ) : (
                <>
                  <div className="table-card wallet-desktop-ledger">
                    <table className="styled-table">
                      <thead>
                        <tr>
                          <th>{tr.colDate}</th>
                          <th>{tr.colType}</th>
                          <th>{tr.colDetails}</th>
                          <th>{tr.colAmount}</th>
                          <th>{tr.colStatus}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {passbookList.map((tx) => {
                          const pill = normalizeStatusLabel(tx.status, tr)
                          return (
                            <tr key={tx.id}>
                              <td style={{ color: 'var(--text-muted)', fontSize: '0.84rem' }}>{tx.date}</td>
                              <td>
                                <span className="activity-type-tag">{getCategoryLabel(tx.cat, lang)}</span>
                              </td>
                              <td style={{ fontWeight: 600, color: 'var(--text-dark)' }}>{tx.desc}</td>
                              <td style={{ fontWeight: 800, color: tx.isNegative ? '#b91c1c' : tx.isGrains ? '#b45309' : 'var(--emerald-deep)' }}>
                                {tx.amount}
                              </td>
                              <td>
                                <span className={pill.cls}>{pill.label}</span>
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile Transaction Cards (no clipped columns) */}
                  <div className="wallet-mobile-ledger">
                    {passbookList.map((tx) => {
                      const pill = normalizeStatusLabel(tx.status, tr)
                      return (
                        <div key={tx.id} className="activity-feed-row">
                          <div className="activity-feed-left">
                            <span className="activity-type-tag">{getCategoryLabel(tx.cat, lang)}</span>
                            <strong className="activity-desc-text">{tx.desc}</strong>
                            <span className="activity-date-text">{tx.date}</span>
                          </div>
                          <div className="activity-feed-right">
                            <span className={`activity-amount ${tx.isNegative ? 'neg' : tx.isGrains ? 'grains' : 'pos'}`}>
                              {tx.amount}
                            </span>
                            <span className={pill.cls}>{pill.label}</span>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </>
              )}
            </div>
          </section>
        )}

        {/* ======================================================== */}
        {/* 5. ADMIN CONSOLE                                         */}
        {/* ======================================================== */}
        {activeTab === 'admin' && canAccessAdmin && (
          <AdminDashboard
            currentUser={currentUser}
            lang={lang}
            onSettingsUpdated={handleAdminSettingsUpdated}
            onMerchantsUpdated={handleAdminMerchantsUpdated}
          />
        )}
      </main>

      {/* Mobile Bottom Navigation Bar (Strictly Home, Shop, Referrals, Wallet) */}
      <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
        {[
          { key: 'home', label: tr.navHome, icon: '⌂' },
          { key: 'cashback', label: tr.navShop, icon: '◈' },
          { key: 'colony', label: tr.navReferrals, icon: '◎' },
          { key: 'vault', label: tr.navWallet, icon: '▣' }
        ].map((item) => (
          <button
            key={item.key}
            type="button"
            className={`mobile-nav-btn ${activeTab === item.key ? 'active' : ''}`}
            onClick={() => setActiveTab(item.key)}
          >
            <span className="mobile-nav-icon" aria-hidden="true">{item.icon}</span>
            <span className="mobile-nav-label">{item.label}</span>
          </button>
        ))}
      </nav>

      {/* Merchant Pre-Visit Terms Confirmation Modal */}
      {selectedMerchant && (
        <div className="app-modal-overlay" onClick={() => setSelectedMerchant(null)}>
          <div className="app-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="app-modal-header">
              <div>
                <span className="merchant-rate-badge">{selectedMerchant.cashbackRate}% {tr.cashbackRateSuffix}</span>
                <h3>{selectedMerchant.name}</h3>
              </div>
              <button type="button" className="prompt-close-btn" onClick={() => setSelectedMerchant(null)}>✕</button>
            </div>
            <p className="app-modal-sub">{tr.merchantRedirectSub}</p>

            <div className="merchant-confirm-box">
              <div className="merchant-term-row">
                <span className="term-label">{tr.trackingTimelineLabel}:</span>
                <span className="term-value">{selectedMerchant.trackingTimeline || tr.trackingNotSpecified}</span>
              </div>
              <div className="merchant-term-row">
                <span className="term-label">{tr.exclusionsLabel}:</span>
                <span className="term-value">{selectedMerchant.exclusions || tr.exclusionsNotSpecified}</span>
              </div>
            </div>

            <div className="app-modal-actions">
              <button type="button" className="home-secondary-btn" onClick={() => setSelectedMerchant(null)}>
                {tr.cancelBtn}
              </button>
              <button type="button" className="home-primary-cta" onClick={() => handleOpenMerchantExternal(selectedMerchant)}>
                {tr.continueToMerchantBtn} →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Withdrawal Pre-Confirmation Modal */}
      {withdrawReviewOpen && (
        <div className="app-modal-overlay" onClick={() => !withdrawSubmitting && setWithdrawReviewOpen(false)}>
          <div className="app-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="app-modal-header">
              <div>
                <h3>{tr.confirmWithdrawalTitle}</h3>
              </div>
              <button
                type="button"
                className="prompt-close-btn"
                disabled={withdrawSubmitting}
                onClick={() => setWithdrawReviewOpen(false)}
              >
                ✕
              </button>
            </div>
            <p className="app-modal-sub">{tr.confirmWithdrawalSub}</p>

            {withdrawError && (
              <div className="auth-error-banner" role="alert">{withdrawError}</div>
            )}

            <div className="merchant-confirm-box">
              <div className="confirm-kv-row">
                <span>{tr.withdrawAmountLabel}</span>
                <strong style={{ color: 'var(--emerald-deep)', fontSize: '1.15rem' }}>
                  ₹{Number(withdrawAmount || 0).toFixed(2)}
                </strong>
              </div>
              <div className="confirm-kv-row">
                <span>{tr.upiIdLabel}</span>
                <code>{withdrawUpi}</code>
              </div>
              <div className="confirm-kv-row">
                <span>{tr.minWithdrawRule.split(':')[0]}</span>
                <span>₹{minWithdrawalInr}</span>
              </div>
            </div>

            <div className="app-modal-actions">
              <button
                type="button"
                className="home-secondary-btn"
                disabled={withdrawSubmitting}
                onClick={() => setWithdrawReviewOpen(false)}
              >
                {tr.cancelBtn}
              </button>
              <button
                type="button"
                className="home-primary-cta"
                disabled={withdrawSubmitting}
                onClick={handleConfirmWithdrawalSubmit}
              >
                {withdrawSubmitting ? tr.submitting : tr.submitWithdrawalBtn}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Help & FAQs Modal */}
      {helpOpen && (
        <div className="app-modal-overlay" onClick={() => setHelpOpen(false)}>
          <div className="app-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="app-modal-header">
              <h3>{tr.helpTitle}</h3>
              <button type="button" className="prompt-close-btn" onClick={() => setHelpOpen(false)}>✕</button>
            </div>
            <div className="help-faq-list">
              <div className="help-faq-item">
                <strong>{lang === 'ta' ? 'கேஷ்பேக் எப்போது எடுக்க முடியும்?' : 'When can I withdraw cashback?'}</strong>
                <p>{lang === 'ta' ? `கடை உறுதிசெய்த பிறகு "எடுக்கக்கூடிய இருப்பு"-இல் ₹${minWithdrawalInr} அல்லது அதற்கு மேல் இருந்தால் UPI மூலம் எடுக்கலாம்.` : `Once merchant cashback moves from Pending to Available to withdraw, you can request a UPI payout starting at ₹${minWithdrawalInr}.`}</p>
              </div>
              <div className="help-faq-item">
                <strong>{lang === 'ta' ? 'காலனி (Colony) மற்றும் தானியங்கள் (Grains) என்றால் என்ன?' : 'What are Colony and Grains?'}</strong>
                <p>
                  {directBonusValue === 0
                    ? tr.brandExplainerZero
                    : tr.brandExplainer.replace('{directBonus}', String(directBonusValue))}
                </p>
              </div>
            </div>
            <div className="app-modal-actions">
              <button type="button" className="home-primary-cta" onClick={() => setHelpOpen(false)}>
                {tr.helpClose}
              </button>
            </div>
          </div>
        </div>
      )}

      <TermsModal isOpen={termsOpen} onClose={() => setTermsOpen(false)} />
      <ToastContainer />
    </div>
  )
}
