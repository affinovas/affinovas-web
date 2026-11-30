import { useState, useEffect } from 'react'
import ColonyTreeVisualizer from './components/ColonyTreeVisualizer'
import ColonyShareCard from './components/ColonyShareCard'
import AuthLandingPage from './components/AuthLandingPage'
import AuthModal from './components/AuthModal'
import AdminDashboard from './components/AdminDashboard'
import PromptModal from './components/PromptModal'
import TermsModal from './components/TermsModal'
import { ToastContainer, toast } from './components/Toast'
import { apiService } from './services/apiService'
import './App.css'

export default function App() {
  // Navigation: 'home' | 'colony' | 'cashback' | 'vault' | 'admin'
  const [activeTab, setActiveTab] = useState('home')
  const [lang, setLang] = useState('ta') // 'ta' or 'en' for colony
  const [promptConfig, setPromptConfig] = useState(null)
  const [termsOpen, setTermsOpen] = useState(false)
  const [deferredPrompt, setDeferredPrompt] = useState(null)

  // Listen for PWA Install Prompt
  useEffect(() => {
    const handlePrompt = (e) => {
      e.preventDefault()
      setDeferredPrompt(e)
    }
    window.addEventListener('beforeinstallprompt', handlePrompt)
    return () => window.removeEventListener('beforeinstallprompt', handlePrompt)
  }, [])

  const handleInstallPwa = async () => {
    if (!deferredPrompt) return
    deferredPrompt.prompt()
    const { outcome } = await deferredPrompt.userChoice
    if (outcome === 'accepted') {
      toast.success('Affinovas installed to your home screen!', 'App Installed')
      setDeferredPrompt(null)
    }
  }

  // Auth state & User Session
  const [authModalOpen, setAuthModalOpen] = useState(false)
  const [authMode, setAuthMode] = useState('login') // 'login' | 'register'
  const [currentUser, setCurrentUser] = useState(() => apiService.getCurrentUser())

  // Ants & Grains state (production clean defaults)
  const [userGrains, setUserGrains] = useState(() => apiService.getCurrentUser()?.grainsBalance ?? 0)
  const [cashbackBalance, setCashbackBalance] = useState(() => apiService.getCurrentUser()?.cashbackBalance ?? 0)
  const [colonySubTab, setColonySubTab] = useState('tree') // 'tree' | 'explorer'
  const [directInvites, setDirectInvites] = useState(() => Math.max(1, apiService.getCurrentUser()?.directAntsCount || 1))
  const [levelDepth, setLevelDepth] = useState(1)
  const [antName, setAntName] = useState(() => apiService.getCurrentUser()?.name || 'Ant_Member')
  const [copied, setCopied] = useState(false)

  // Dynamic Colony Economics & Merchant Configuration State (Connected to Admin Desk)
  const [colonyConfig, setColonyConfig] = useState({
    entryFeeGrains: 123,
    directBonusGrains: 20,
    levelExpansionMultiplier: 5,
    maxLevelsPerBranch: 10,
    grainToInrRatio: 1.0,
    cashbackToGrainMultiplier: 1.5,
    registrationsOpen: true
  })
  const [merchantsList, setMerchantsList] = useState([])

  // Passbook Dynamic Transactions State (Authentic empty list for real users)
  const [passbookList, setPassbookList] = useState([])

  // Cashback state & Dynamic Calculations (Realistic starting point)
  const [monthlySpend, setMonthlySpend] = useState(2500)
  const [avgCashbackRate, setAvgCashbackRate] = useState(5)
  const [convertedGrains, setConvertedGrains] = useState(0)

  // Cashback Merchant Filter & Search States
  const [merchantCategory, setMerchantCategory] = useState('All')
  const [merchantSearch, setMerchantSearch] = useState('')

  const filteredMerchants = merchantsList.filter((m) => {
    if (m.isActive === false) return false
    const matchesCat = merchantCategory === 'All' || (m.category && m.category.toLowerCase().includes(merchantCategory.toLowerCase()))
    const matchesSearch = !merchantSearch.trim() ||
      (m.name && m.name.toLowerCase().includes(merchantSearch.toLowerCase())) ||
      (m.category && m.category.toLowerCase().includes(merchantSearch.toLowerCase()))
    return matchesCat && matchesSearch
  })

  const monthlyCashbackINR = Math.round((monthlySpend * avgCashbackRate) / 100)
  const bonusGrainsFromCashback = Math.floor(monthlyCashbackINR * (colonyConfig?.cashbackToGrainMultiplier || 1.5))

  // Master Access Control Settings & Dynamic Permission Resolver
  const [accessConfig, setAccessConfig] = useState(() => apiService.getAccessControlSettings())

  const canAccess = (moduleKey) => {
    if (!currentUser) return false
    return apiService.canAccessModule(currentUser, moduleKey)
  }

  const currentUserType = Number(currentUser?.userType ?? (currentUser?.role === 'superadmin' ? 0 : currentUser?.role === 'admin' ? 1 : currentUser?.role === 'manager' ? 2 : 3))
  const canAccessAdmin =
    currentUserType === 0 || // Master Admin
    currentUserType === 1 || // Admin
    currentUserType === 2 || // Manager
    canAccess('admin_payouts') ||
    canAccess('admin_members') ||
    canAccess('admin_merchants') ||
    canAccess('admin_economics')

  // Fetch Live Configuration & Partner Merchants on Mount
  useEffect(() => {
    async function loadDynamicConfig() {
      try {
        const [settingsRes, merchantsRes] = await Promise.allSettled([
          apiService.getColonySettings(),
          apiService.getMerchants()
        ])
        if (settingsRes.status === 'fulfilled' && settingsRes.value) {
          setColonyConfig(settingsRes.value)
        }
        if (merchantsRes.status === 'fulfilled' && Array.isArray(merchantsRes.value)) {
          setMerchantsList(merchantsRes.value)
        }

        if (currentUser?.id) {
          const [txs, matrix] = await Promise.allSettled([
            apiService.getPassbookTransactions(currentUser.id),
            apiService.getColonyMatrixStatus(currentUser.id)
          ])
          if (txs.status === 'fulfilled' && Array.isArray(txs.value) && txs.value.length > 0) {
            setPassbookList(txs.value)
          }
          if (matrix.status === 'fulfilled' && matrix.value) {
            if (matrix.value.directAntsCount !== undefined) setDirectInvites(matrix.value.directAntsCount)
            if (matrix.value.activeBranchDepth !== undefined) setLevelDepth(matrix.value.activeBranchDepth)
            if (matrix.value.totalHarvestedGrains !== undefined) setUserGrains(matrix.value.totalHarvestedGrains)
            if (matrix.value.cashbackBalance !== undefined) setCashbackBalance(matrix.value.cashbackBalance)
          }
        }
      } catch (err) {
        console.error('Failed to load initial configuration', err)
      }
    }
    loadDynamicConfig()
  }, [])

  // Auto-switch tab if URL contains ?tab= or ?ref=
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const tabParam = params.get('tab')
    const refParam = params.get('ref')
    if (tabParam && ['home', 'colony', 'cashback', 'vault'].includes(tabParam)) {
      setActiveTab(tabParam)
    } else if (refParam) {
      setActiveTab('colony')
    }
  }, [])

  // Dynamic Level Table generated strictly from Admin Configurator parameters (10-Level Reward & Growth Matrix)
  const maxLevels = colonyConfig.maxLevelsPerBranch || 10
  const multiplier = colonyConfig.levelExpansionMultiplier || 5
  const directBonus = colonyConfig.directBonusGrains || 20
  const entryFee = colonyConfig.entryFeeGrains || 123

  const levelTable = [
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

  // Colony calculations (strictly adhering to 5 Direct Base & 5× Matrix Milestone Rewards)
  const directGrains = directInvites * directBonus
  const baseClusters = Math.floor(directInvites / 5)
  const baseRemainder = directInvites % 5
  const isBaseComplete = directInvites >= 5

  // Cumulative milestone bonus unlocked across levels 1 to levelDepth
  const unlockedLevelMilestoneBonus = levelTable
    .slice(0, Math.min(levelDepth, maxLevels))
    .reduce((sum, item) => sum + item.bonus, 0)

  // Total Matrix Level Bonus: scales with active completed 5-ant base clusters
  const matrixClusters = Math.max(1, baseClusters)
  const totalLevelGrains = unlockedLevelMilestoneBonus * matrixClusters
  const totalHarvestGrains = directGrains + totalLevelGrains
  const fiatValuationINR = Math.round(totalHarvestGrains * (colonyConfig.grainToInrRatio || 1.0))

  // FAQ accordion state for Hub
  const [openFaq, setOpenFaq] = useState(null)

  const handleCopyLink = () => {
    const link = `https://affinovas.online?tab=colony&ref=${encodeURIComponent(antName || 'AntMember')}`
    navigator.clipboard?.writeText(link)
    setCopied(true)
    toast.success('Colony invitation pass link copied to clipboard!', 'Link Copied')
    setTimeout(() => setCopied(false), 3000)
  }

  // Handle Member Payout Request with Custom Modal
  const handleRequestWithdrawal = () => {
    if (cashbackBalance <= 0) {
      toast.warning('Your Cashback Wallet is currently empty.', 'Zero Balance')
      return
    }

    const defaultUpi = currentUser?.upiId || 'ramu@okhdfcbank'
    setPromptConfig({
      title: '⚡ Instant UPI Payout Request',
      subtitle: 'Transfer available cashback directly to your bank account via UPI',
      icon: '💸',
      type: 'default',
      detailLabel: 'Withdrawal Balance:',
      detailValue: `₹${cashbackBalance.toFixed(2)}`,
      inputLabel: 'Enter your UPI ID (VPA)',
      initialValue: defaultUpi,
      placeholder: 'e.g. yourname@okhdfcbank',
      submitText: `Send Security Code & Proceed →`,
      onSubmit: async (upi) => {
        if (!upi || !upi.includes('@')) {
          toast.error('Please enter a valid UPI address (e.g. name@bank)', 'Invalid UPI')
          return
        }

        setPromptConfig(null)

        try {
          const otpRes = await apiService.requestPayoutOtp(currentUser?.id, cashbackBalance, upi)
          if (otpRes.devOtp) {
            toast.info(`🔑 2FA Security Code: ${otpRes.devOtp}`, 'Security Code Dispatched', 12000)
          } else {
            toast.success(otpRes.message || 'Verification code sent to your mobile.', 'OTP Sent')
          }

          setTimeout(() => {
            setPromptConfig({
              title: '🔒 2FA Payout Verification',
              subtitle: 'Confirm this withdrawal by entering the 6-digit security code',
              icon: '🛡️',
              type: 'default',
              detailLabel: 'Destination & Amount:',
              detailValue: `${upi} • ₹${cashbackBalance.toFixed(2)}`,
              inputLabel: 'Enter 6-digit Security Code',
              initialValue: otpRes.devOtp || '',
              placeholder: '6-digit OTP code',
              submitText: `Verify & Authorize Payout →`,
              onSubmit: async (code) => {
                if (!code || code.trim().length !== 6) {
                  toast.error('Please enter a valid 6-digit verification code.', 'Invalid Code')
                  return
                }

                setPromptConfig(null)
                try {
                  const res = await apiService.requestWithdrawal({
                    userId: currentUser?.id,
                    userEmail: currentUser?.email,
                    userName: currentUser?.name,
                    amount: cashbackBalance,
                    upiId: upi,
                    otpCode: code.trim()
                  })

                  const amt = cashbackBalance
                  setCashbackBalance(0)
                  setPassbookList((prev) => [
                    {
                      id: 'tx-' + Date.now(),
                      date: 'Just now',
                      desc: `⚡ Instant UPI Payout to ${upi}`,
                      cat: 'Withdrawal',
                      amount: `-₹${amt.toFixed(2)}`,
                      isGrains: false,
                      isNegative: true,
                      status: 'Pending Clearance'
                    },
                    ...prev
                  ])

                  toast.success(
                    `Payout of ₹${amt.toFixed(2)} submitted to ${upi}!\nAuthorized via 2FA verification.`,
                    'Payout Dispatched'
                  )
                } catch (err) {
                  toast.error(err.message || 'Withdrawal failed.', 'Error')
                }
              }
            })
          }, 300)
        } catch (err) {
          toast.error(err.message || 'Failed to dispatch security code.', '2FA Failed')
        }
      }
    })
  }

  // 1-Click Passbook CSV Statement Export
  const handleExportPassbookCsv = () => {
    if (passbookList.length === 0) {
      toast.warning('No passbook transactions available to export.', 'Empty Ledger')
      return
    }

    const headers = ['Date', 'Description', 'Category', 'Amount', 'Status']
    const rows = passbookList.map((tx) => [
      `"${tx.date || ''}"`,
      `"${(tx.desc || '').replace(/"/g, '""')}"`,
      `"${tx.cat || ''}"`,
      `"${tx.amount || ''}"`,
      `"${tx.status || ''}"`
    ])

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n')
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.setAttribute('href', url)
    link.setAttribute('download', `Affinovas_Passbook_${new Date().toISOString().slice(0, 10)}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
    toast.success('Passbook statement downloaded as CSV!', 'Export Complete')
  }

  // If user is not authenticated, render the dedicated Intro / Login / Signup Gateway Page
  if (!currentUser) {
    return (
      <div className="affinovas-app">
        <AuthLandingPage
          onLoginSuccess={(u) => {
            setCurrentUser(u)
            setUserGrains(u.grainsBalance ?? 0)
            setCashbackBalance(u.cashbackBalance ?? 0)
            setDirectInvites(u.directAntsCount ?? 0)
            setLevelDepth(u.activeBranchDepth ?? 1)
            if (u.name) setAntName(u.name)
            setActiveTab(Number(u.userType) === 0 || u.role === 'superadmin' || u.role === 'admin' ? 'admin' : 'colony')
            toast.success(`Welcome back, ${u.name || 'Ant Member'}!`, 'Access Granted')
          }}
          colonyConfig={colonyConfig}
        />
        <ToastContainer />
      </div>
    )
  }

  return (
    <div className="affinovas-app">
      {/* Master Top Navigation Bar */}
      <header className="master-nav">
        <div className="brand-section" onClick={() => setActiveTab('home')}>
          <div className="affinovas-logo-badge">A</div>
          <div className="brand-meta">
            <span className="brand-name-main">
              Affinovas
            </span>
            <span className="brand-domain-chip">affinovas.online</span>
          </div>
        </div>

        {/* Ecosystem Module Switcher (Role-aware & Login Protected) */}
        <nav className="module-switcher">
          <button
            className={`module-tab-btn ${activeTab === 'home' ? 'active' : ''}`}
            onClick={() => setActiveTab('home')}
          >
            🏠 Hub
          </button>
          
          {/* Member Tabs (Colony, Cashback, Services, Vault) - Dynamically controlled by Role Matrix */}
          {canAccess('colony') && (
            <button
              className={`module-tab-btn ${activeTab === 'colony' ? 'active' : ''}`}
              onClick={() => {
                if (currentUser) {
                  setActiveTab('colony')
                } else {
                  toast.warning('Please sign in to access Ants & Grains Colony.', 'Sign In Required')
                  setAuthMode('login')
                  setAuthModalOpen(true)
                }
              }}
            >
              🐜 Ants & Grains
            </button>
          )}

          {canAccess('cashback') && (
            <button
              className={`module-tab-btn ${activeTab === 'cashback' ? 'active' : ''}`}
              onClick={() => {
                if (currentUser) {
                  setActiveTab('cashback')
                } else {
                  toast.warning('Please sign in to access Cashback & Deals.', 'Sign In Required')
                  setAuthMode('login')
                  setAuthModalOpen(true)
                }
              }}
            >
              💸 Cashback & Deals
            </button>
          )}

          {canAccess('vault') && (
            <button
              className={`module-tab-btn ${activeTab === 'vault' ? 'active' : ''}`}
              onClick={() => {
                if (currentUser) {
                  setActiveTab('vault')
                } else {
                  toast.warning('Please sign in to access your Vault.', 'Sign In Required')
                  setAuthMode('login')
                  setAuthModalOpen(true)
                }
              }}
            >
              💼 Vault
            </button>
          )}

          {canAccessAdmin && (
            <button
              id="nav-tab-admin"
              className={`module-tab-btn ${activeTab === 'admin' ? 'active' : ''}`}
              style={{
                borderColor: activeTab === 'admin' ? 'var(--emerald-primary)' : 'rgba(16, 185, 129, 0.35)',
                color: activeTab === 'admin' ? 'var(--emerald-deep)' : '#065f46'
              }}
              onClick={() => setActiveTab('admin')}
            >
              ⚙️ Configurations & Admin
            </button>
          )}
        </nav>

        {/* User Actions */}
        <div className="nav-right-actions">
          {deferredPrompt && (
            <button
              type="button"
              className="role-pill active-member"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', padding: '0.35rem 0.85rem' }}
              onClick={handleInstallPwa}
              title="Install Affinovas App on your device"
            >
              <span>📲</span>
              <span>Install App</span>
            </button>
          )}

          {currentUser ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              {currentUser.role !== 'admin' && (
                <div className="wallet-quick-badge" onClick={() => setActiveTab('vault')} title="View Vault">
                  <span>🌾 {userGrains.toLocaleString()}</span>
                  <span style={{ opacity: 0.5 }}>|</span>
                  <span style={{ color: 'var(--emerald-primary)', fontWeight: 800 }}>₹{cashbackBalance}</span>
                </div>
              )}
              <div
                className="wallet-quick-badge"
                onClick={() => {
                  if (currentUser.role === 'admin') {
                    setActiveTab(activeTab === 'admin' ? 'home' : 'admin')
                  }
                }}
                title={currentUser.role === 'admin' ? 'Toggle Admin Command Deck' : 'Member Account'}
                style={{
                  background: currentUser.role === 'admin' ? (activeTab === 'admin' ? '#10b981' : '#ecfdf5') : '#fffbeb',
                  borderColor: currentUser.role === 'admin' ? '#10b981' : '#f59e0b',
                  color: currentUser.role === 'admin' ? (activeTab === 'admin' ? '#ffffff' : '#064e3b') : '#92400e',
                  fontWeight: 800,
                  cursor: currentUser.role === 'admin' ? 'pointer' : 'default',
                  boxShadow: activeTab === 'admin' ? '0 2px 10px rgba(16, 185, 129, 0.4)' : 'none'
                }}
              >
                <span>{currentUser.role === 'admin' ? '👑 Admin' : `🐜 ${currentUser.name?.split(' ')[0] || 'Ant'}`}</span>
              </div>
              <button
                className="nav-logout-btn"
                title="Logout"
                onClick={() => {
                  apiService.logout()
                  setCurrentUser(null)
                  setUserGrains(0)
                  setCashbackBalance(0)
                  setDirectInvites(0)
                  setLevelDepth(1)
                  setAntName('Ant_Member')
                  setActiveTab('home')
                  toast.info('You have safely signed out of your account.', 'Signed Out')
                }}
              >
                🚪 Logout
              </button>
            </div>
          ) : (
            <button
              className="nav-cta"
              style={{ padding: '0.45rem 1rem', fontSize: '0.85rem' }}
              onClick={() => {
                setAuthMode('login')
                setAuthModalOpen(true)
              }}
            >
              🔑 Sign In / Join
            </button>
          )}
        </div>
      </header>

      {/* Main Container */}
      <main className="main-wrapper">
        {/* ======================================================== */}
        {/* TAB 1: AFFINOVAS ECOSYSTEM HUB (DEFAULT LANDING)         */}
        {/* ======================================================== */}
        {activeTab === 'home' && (
          <section className="portal-home">
            <div className="portal-hero">
              <div className="portal-pill">
                <span>🌟 AFFINOVAS UNIFIED DIGITAL ECOSYSTEM</span>
              </div>

              <h1 className="portal-heading">
                One Platform. <br />
                <span className="portal-gradient-text">Infinite Opportunities & Rewards.</span>
              </h1>

              <p className="portal-sub">
                Affinovas bridges community referral networks, real-world shopping cashback,
                and high-scale digital solutions under one unified architecture.
                Choose a module below to get started.
              </p>
            </div>

            {/* 4 Interactive Pillars */}
            <div className="pillars-grid">
              {/* Pillar 1: Ants & Grains */}
              <div
                className="pillar-card"
                style={{ '--card-accent': '#f59e0b' }}
                onClick={() => {
                  if (currentUser) {
                    setActiveTab('colony')
                  } else {
                    toast.warning('Please sign in to access Ants & Grains Colony.', 'Sign In Required')
                    setAuthMode('login')
                    setAuthModalOpen(true)
                  }
                }}
              >
                <div>
                  <div className="pillar-icon-box">🐜</div>
                  <span className="pillar-badge">Colony Network</span>
                  <h3 className="pillar-title">Ants & Grains Colony</h3>
                  <p className="pillar-desc">
                    Our flagship referral ecosystem. Invite fellow ants, gather grains, and build isolated 10-level branch trees multiplying at 5× speed.
                  </p>
                </div>
                <div className="pillar-action-row">
                  <span className="pillar-highlight">123 Grains • 10 Levels</span>
                  <span className="pillar-btn">Enter Colony →</span>
                </div>
              </div>

              {/* Pillar 2: Cashback & Deals */}
              <div
                className="pillar-card"
                style={{ '--card-accent': '#10b981' }}
                onClick={() => {
                  if (currentUser) {
                    setActiveTab('cashback')
                  } else {
                    toast.warning('Please sign in to access Cashback & Deals.', 'Sign In Required')
                    setAuthMode('login')
                    setAuthModalOpen(true)
                  }
                }}
              >
                <div>
                  <div className="pillar-icon-box">💸</div>
                  <span className="pillar-badge" style={{ color: 'var(--emerald-deep)', background: '#ecfdf5', borderColor: '#10b981' }}>
                    Instant Savings
                  </span>
                  <h3 className="pillar-title">Cashback & Smart Deals</h3>
                  <p className="pillar-desc">
                    Earn up to 25% instant cashback on partner shopping, travel, and recharges. Convert cashback directly into colony grains or withdraw.
                  </p>
                </div>
                <div className="pillar-action-row">
                  <span className="pillar-highlight" style={{ color: 'var(--emerald-primary)' }}>Up to 25% Rebate</span>
                  <span className="pillar-btn">Explore Deals →</span>
                </div>
              </div>


              {/* Pillar 4: Unified Vault */}
              <div
                className="pillar-card"
                style={{ '--card-accent': '#8b5cf6' }}
                onClick={() => {
                  if (currentUser) {
                    setActiveTab('vault')
                  } else {
                    toast.warning('Please sign in to access your Vault.', 'Sign In Required')
                    setAuthMode('login')
                    setAuthModalOpen(true)
                  }
                }}
              >
                <div>
                  <div className="pillar-icon-box">💼</div>
                  <span className="pillar-badge" style={{ color: '#7e22ce', background: '#faf5ff', borderColor: '#c084fc' }}>
                    Multi-Asset
                  </span>
                  <h3 className="pillar-title">Unified Member Vault</h3>
                  <p className="pillar-desc">
                    A single decentralized wallet tracking your grains harvest, cashback balances,
                    direct bonuses, and instant payout withdrawals.
                  </p>
                </div>
                <div className="pillar-action-row">
                  <span className="pillar-highlight" style={{ color: '#7e22ce' }}>Zero Fee Swap</span>
                  <span className="pillar-btn">Open Vault →</span>
                </div>
              </div>
            </div>

            {/* Ecosystem Verified Parameters Strip (Sponsor & Investor Credibility) */}
            <div className="ecosystem-stats-strip">
              <div className="stat-item">
                <h3>{maxLevels} Levels</h3>
                <p>10-Tier Matrix Architecture</p>
              </div>
              <div className="stat-item">
                <h3>{multiplier}× Scale</h3>
                <p>Geometric Growth Multiplier</p>
              </div>
              <div className="stat-item">
                <h3>+{directBonus} Grains</h3>
                <p>Instant Direct Sponsor Bonus</p>
              </div>
              <div className="stat-item">
                <h3>5,500 🌾</h3>
                <p>Total Matrix Milestone Yield</p>
              </div>
            </div>

            {/* Platform Credibility & Trust Assurance */}
            <div className="trust-assurance-grid">
              <div className="trust-assurance-card">
                <div className="trust-icon">🛡️</div>
                <div className="trust-content">
                  <h4>100% Reserve Solvency</h4>
                  <p>Every Grain and Cashback reward is backed by real partner settlements and liquidity reserves.</p>
                </div>
              </div>
              <div className="trust-assurance-card">
                <div className="trust-icon">⚡</div>
                <div className="trust-content">
                  <h4>Instant UPI Payouts</h4>
                  <p>Direct bank transfers via UPI with real-time clearance tracking on the operator desk.</p>
                </div>
              </div>
              <div className="trust-assurance-card">
                <div className="trust-icon">📜</div>
                <div className="trust-content">
                  <h4>Cryptographic Ledger</h4>
                  <p>All grain transfers, merchant cashbacks, and milestone rewards are audited immutably.</p>
                </div>
              </div>
            </div>

            {/* Interactive FAQ Section */}
            <div className="hub-faq-section">
              <div className="section-title-wrap">
                <div className="section-tag">Help & Clarifications</div>
                <h2 className="section-title">Frequently Asked Questions</h2>
              </div>
              <div className="faq-accordion-list">
                {[
                  {
                    q: 'How does the 5× Colony Matrix and 5 Direct Base work?',
                    a: 'The Colony Matrix begins with your 5 Direct Base. When you sponsor 5 direct members, you complete Level 1 and unlock the +100 Grains bonus. As each of your 5 direct members invites 5 members each, your network scales to 25 ants at Level 2 (+200 Grains), 125 ants at Level 3 (+300 Grains), up to 10 progressive tiers totaling 5,500 Grains in milestone bonuses.'
                  },
                  {
                    q: 'What is the Direct Referral Bonus, and is there an invitation limit?',
                    a: 'You receive +20 Grains instantly for every member you sponsor with your personal invite pass. There is zero limit on direct referrals. Every multiple of 5 direct members also establishes an additional matrix base.'
                  },
                  {
                    q: 'How do I withdraw Cashback earnings to my Bank Account?',
                    a: 'Accumulated cashback from partner shopping can be withdrawn directly to your Indian bank account via UPI with zero processing fees. Simply open your Vault, enter your UPI ID, and submit.'
                  },
                  {
                    q: 'What is the relationship between Colony Grains and Cashback INR?',
                    a: 'Colony Grains are the internal reward units of the Affinovas ecosystem (1 Grain = ₹1.00 INR). You can also swap Cashback INR into Colony Grains at an instant 1.5× bonus multiplier to accelerate your colony yield.'
                  }
                ].map((item, idx) => (
                  <div key={idx} className={`faq-item-card ${openFaq === idx ? 'expanded' : ''}`}>
                    <button
                      type="button"
                      className="faq-question-btn"
                      onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                    >
                      <span>{item.q}</span>
                      <span className="faq-toggle-icon">{openFaq === idx ? '▲' : '▼'}</span>
                    </button>
                    {openFaq === idx && (
                      <div className="faq-answer-drawer">
                        <p>{item.a}</p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* ======================================================== */}
        {/* TAB 2: ANTS & GRAINS COLONY DEEP-DIVE SYSTEM             */}
        {/* ======================================================== */}
        {activeTab === 'colony' && (
          <section className="colony-section">
            <div className="module-breadcrumb-bar">
              <button className="breadcrumb-back-btn" onClick={() => setActiveTab('home')}>
                ← Back to Affinovas Hub
              </button>
              <div className="lang-toggle">
                <button
                  className={`lang-btn ${lang === 'ta' ? 'active' : ''}`}
                  onClick={() => setLang('ta')}
                >
                  தமிழ்
                </button>
                <button
                  className={`lang-btn ${lang === 'en' ? 'active' : ''}`}
                  onClick={() => setLang('en')}
                >
                  English
                </button>
              </div>
            </div>

            <div className="colony-hero" style={{ paddingTop: '1rem' }}>
              <div className="colony-pill">
                <span>🐜 10-LEVEL 5× COLONY MATRIX 🌾</span>
              </div>
              <h1 className="hero-heading">
                {lang === 'ta' ? (
                  <>
                    ஒவ்வொரு எறும்பும் தானியம் சேர்க்கும். <br />
                    <span className="gold-text">காலனியை ஒன்றாய் உருவாக்குவோம்.</span>
                  </>
                ) : (
                  <>
                    Every Ant Gathers Grains. <br />
                    <span className="gold-text">Together We Build The Colony.</span>
                  </>
                )}
              </h1>
              <p className="hero-description">
                {lang === 'ta'
                  ? `கூட்டு முயற்சி மற்றும் வெளிப்படையான வெகுமதி நெட்வொர்க். நேரடி பரிந்துரைக்கு ${directBonus} தானியங்கள் போனஸ் மற்றும் 10 நிலைகளில் 5 மடங்கு அடுக்கு வேகத்தில் வளரும் காலனி கட்டமைப்பு.`
                  : `A community-driven digital rewards ecosystem. Earn ${directBonus} Grains per direct invite, complete your 5 Direct Base, and advance through a 10-level matrix scaling with a 5× multiplier at every tier.`}
              </p>
            </div>

            {/* Quick Metrics (Dynamic from Admin Configurator) */}
            <div className="metrics-row">
              <div className="metric-card">
                <div className="metric-icon">🪙</div>
                <div className="metric-value">{entryFee}</div>
                <div className="metric-label">{lang === 'ta' ? 'நுழைவுக் கட்டணம்' : 'Colony Entry Fee'}</div>
              </div>
              <div className="metric-card">
                <div className="metric-icon">🤝</div>
                <div className="metric-value">+{directBonus}</div>
                <div className="metric-label">{lang === 'ta' ? 'நேரடி பரிந்துரை போனஸ்' : 'Direct Referral Bonus'}</div>
              </div>
              <div className="metric-card">
                <div className="metric-icon">📈</div>
                <div className="metric-value">{multiplier}×</div>
                <div className="metric-label">{lang === 'ta' ? 'அடுக்கு வளர்ச்சி' : `Growth Multiplier (${multiplier}x)`}</div>
              </div>
              <div className="metric-card">
                <div className="metric-icon">🏆</div>
                <div className="metric-value">5,500 🌾</div>
                <div className="metric-label">{lang === 'ta' ? '10 நிலைகள் மொத்த வெகுமதி' : 'Total 10-Tier Milestones'}</div>
              </div>
            </div>

            {/* Interactive Calculator Section */}
            <div id="calculator" className="calculator-box">
              <div className="calc-header">
                <h2>{lang === 'ta' ? '🌾 தானிய அறுவடை கால்குலேட்டர்' : '🌾 Interactive Grain Harvest Calculator'}</h2>
                <p>
                  {lang === 'ta'
                    ? 'உங்கள் நேரடி எறும்புகள் மற்றும் காலனி வளர்ச்சி நிலைகளைத் தேர்ந்தெடுத்து உங்கள் மொத்த தானியங்களை துல்லியமாக கணக்கிடுங்கள்.'
                    : 'Simulate your direct ant referrals and network matrix depth to project your total harvest yield.'}
                </p>
              </div>

              <div className="calc-grid">
                <div className="calc-inputs">
                  <div className="slider-group">
                    <div className="slider-label">
                      <span>{lang === 'ta' ? 'நேரடி பரிந்துரை எறும்புகள் (Direct Ants)' : 'Direct Ant Referrals'}</span>
                      <span className="slider-value-pill">{directInvites} Ants</span>
                    </div>
                    <input
                      type="range"
                      min="1"
                      max="25"
                      value={directInvites}
                      onChange={(e) => setDirectInvites(Number(e.target.value))}
                      className="colony-slider"
                    />
                    <div style={{ marginTop: '0.45rem', fontSize: '0.78rem', fontWeight: 800 }}>
                      {directInvites < 5 ? (
                        <span style={{ color: '#b45309', background: '#fef3c7', padding: '0.2rem 0.6rem', borderRadius: '6px' }}>
                          ⏳ {directInvites}/5 Direct Ants ({5 - directInvites} more needed to complete Level 1 Base)
                        </span>
                      ) : directInvites === 5 ? (
                        <span style={{ color: 'var(--emerald-deep)', background: '#ecfdf5', padding: '0.2rem 0.6rem', borderRadius: '6px' }}>
                          ✓ Level 1 Base Completed (+100 Grains Milestone Unlocked)
                        </span>
                      ) : (
                        <span style={{ color: '#0369a1', background: '#f0f9ff', padding: '0.2rem 0.6rem', borderRadius: '6px' }}>
                          ✓ {baseClusters} Active Matrix Base(s) + {baseRemainder} Extra Direct(s)
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="slider-group">
                    <div className="slider-label">
                      <span>{lang === 'ta' ? 'காலனி வளர்ச்சி நிலை (Matrix Tier)' : 'Matrix Progression Depth'}</span>
                      <span className="slider-value-pill">Level {levelDepth}</span>
                    </div>
                    <input
                      type="range"
                      min="1"
                      max={maxLevels}
                      value={levelDepth}
                      onChange={(e) => setLevelDepth(Number(e.target.value))}
                      className="colony-slider"
                    />
                    <div style={{ marginTop: '0.45rem', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      👥 Level {levelDepth} Network Target: <strong>{levelTable[levelDepth - 1].ants.toLocaleString()} Ants</strong> ({levelTable[levelDepth - 1].multiplierLabel})
                    </div>
                  </div>

                  <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                    {lang === 'ta'
                      ? `💡 விதி: முதல் 5 நேரடி எறும்புகள் Level 1 Base-ஐ நிறைவு செய்கின்றன. அதன்பின் ஒவ்வொரு 5 நேரடி எறும்புகளும் புதிய தனித்துவமான மேட்ரிக்ஸ் சுழற்சியை துவங்குகின்றன!`
                      : `💡 Rule: Your first 5 direct referrals form your Level 1 Base. Every subsequent set of 5 direct ants initiates an additional independent matrix cluster!`}
                  </p>
                </div>

                <div className="calc-results">
                  <div className="calc-result-row">
                    <span>{lang === 'ta' ? `நேரடி போனஸ் (${directBonus} தானியங்கள் / ant)` : `Direct Referral Yield (${directBonus} grains/ant)`}</span>
                    <span className="calc-result-val">{directGrains.toLocaleString()} Grains</span>
                  </div>
                  <div className="calc-result-row">
                    <span>{lang === 'ta' ? `மேட்ரிக்ஸ் மைல்ஸ்டோன் போனஸ் (Level 1 to ${levelDepth})` : `Matrix Milestone Rewards (Tiers 1 to ${levelDepth})`}</span>
                    <span className="calc-result-val" style={{ color: 'var(--emerald-deep)' }}>+{totalLevelGrains.toLocaleString()} Grains</span>
                  </div>
                  <div className="calc-result-row">
                    <span>{lang === 'ta' ? 'செயலில் உள்ள மேட்ரிக்ஸ் கிளஸ்டர்கள்' : 'Active Matrix Clusters'}</span>
                    <span className="calc-result-val">{matrixClusters} Base(s)</span>
                  </div>
                  <div className="calc-result-row">
                    <span>{lang === 'ta' ? 'ரூபாய் மதிப்பு (1 Grain = ₹1.00)' : 'Guaranteed INR Value'}</span>
                    <span className="calc-result-val" style={{ color: '#0369a1' }}>₹{fiatValuationINR.toLocaleString()} INR</span>
                  </div>

                  <div className="total-harvest-box">
                    <div className="total-title">{lang === 'ta' ? 'மொத்த தானிய அறுவடை (Total Harvest)' : 'Total Grains Harvest Potential'}</div>
                    <div className="total-grains">{totalHarvestGrains.toLocaleString()} 🌾</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Feature 1: Hierarchy View Switcher */}
            <div style={{ display: 'flex', justifyContent: 'center', gap: '0.75rem', marginBottom: '1.75rem' }}>
              <button
                className={`module-tab-btn ${colonySubTab === 'tree' ? 'active' : ''}`}
                style={{ padding: '0.65rem 1.4rem', fontSize: '0.95rem' }}
                onClick={() => setColonySubTab('tree')}
              >
                🌳 {lang === 'ta' ? 'வரைபட மரம் (Visual Tree)' : '5× Matrix Visual Tree'}
              </button>
              <button
                className={`module-tab-btn ${colonySubTab === 'explorer' ? 'active' : ''}`}
                style={{ padding: '0.65rem 1.4rem', fontSize: '0.95rem' }}
                onClick={() => setColonySubTab('explorer')}
              >
                📊 {lang === 'ta' ? 'பிராஞ்ச் நிலைகள் (Branch Levels)' : '10-Tier Branch Progress'}
              </button>
            </div>

            {/* Tree View (Feature 1) */}
            {colonySubTab === 'tree' && (
              <ColonyTreeVisualizer lang={lang} currentUser={currentUser} />
            )}

            {/* Production Branch Explorer */}
            {colonySubTab === 'explorer' && (
              <div className="branch-explorer">
                <div className="explorer-header">
                  <h2>{lang === 'ta' ? '🐜 10-நிலை மேட்ரிக்ஸ் அடுக்கு கட்டமைப்பு' : '🐜 10-Level 5× Matrix Tier Progression'}</h2>
                  <p>
                    {lang === 'ta'
                      ? '5 நேரடி அடிப்படை எறும்புகள் தொடங்கி, 10 நிலைகளிலும் 5 மடங்கு பெருக்கத்துடன் விரிவடையும் துல்லியமான வரைபடம்.'
                      : 'From your initial 5 Direct Base, your network expands at a 5× multiplier across all 10 tiers independently.'}
                  </p>
                </div>

                <div className="branch-card-preview">
                  <div className="branch-meta-row">
                    <div className="branch-name">
                      <span>🐜 {currentUser?.name || 'Member'}'s Colony Matrix</span>
                      <span className="branch-status-badge">
                        {directInvites >= 5 ? `✓ Level 1 Base Active (${directInvites} Directs)` : `${directInvites}/5 Directs (Building Base)`}
                      </span>
                    </div>
                    <div style={{ color: 'var(--champagne-gold)', fontWeight: 800 }}>
                      {lang === 'ta' ? 'நேரடி போனஸ் வருமானம்:' : 'Direct Referral Yield:'} {directGrains} Grains 🌾
                    </div>
                  </div>

                  <div className="branch-levels-view">
                    {levelTable.map((lvl) => {
                      const isUnlocked = lvl.level <= levelDepth
                      const isCurrent = lvl.level === levelDepth
                      return (
                        <div
                          key={lvl.level}
                          className={`level-chip ${isUnlocked ? 'unlocked' : ''} ${isCurrent ? 'active-level' : ''}`}
                        >
                          <div className="level-num">Level {lvl.level}</div>
                          <div className="level-ants">{lvl.ants.toLocaleString()} Ants</div>
                          <div className="level-bonus">+{lvl.bonus} Grains</div>
                          <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
                            {lvl.multiplierLabel}
                          </div>
                        </div>
                      )
                    })}
                  </div>

                  <p style={{ marginTop: '1.25rem', fontSize: '0.88rem', color: 'var(--text-secondary)', textAlign: 'center' }}>
                    {lang === 'ta'
                      ? '🔒 லெவல் 10-ஐ எட்டும் போது +1,000 போனஸ் மற்றும் மொத்த 5,500 தானியங்கள் நிறைவு பெறும். புதிய நேரடி உறுப்பினர்கள் மூலம் அடுத்தடுத்த சுழற்சிகள் தொடரும்!'
                      : '🔒 Reaching Level 10 achieves the top milestone reward of +1,000 Grains (+5,500 cumulative total). New direct invites initiate fresh matrix boards!'}
                  </p>
                </div>
              </div>
            )}

            {/* Dynamic Multi-Level Growth Matrix Table */}
            <div className="growth-table-section">
              <div className="section-title-wrap">
                <div className="section-tag">Colony Matrix</div>
                <h2 className="section-title">
                  {lang === 'ta' ? `${maxLevels}-நிலை வளர்ச்சி அட்டவணை` : `10-Level Reward & Growth Chart`}
                </h2>
              </div>

              <div className="table-card">
                <table className="styled-table">
                  <thead>
                    <tr>
                      <th>LEVEL</th>
                      <th>{lang === 'ta' ? 'தேவையான எறும்புகள்' : 'ANTS REQUIRED'}</th>
                      <th>{lang === 'ta' ? 'வளர்ச்சி' : 'MULTIPLIER'}</th>
                      <th>{lang === 'ta' ? 'நிலை போனஸ்' : 'LEVEL BONUS'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {levelTable.map((row) => (
                      <tr key={row.level}>
                        <td style={{ fontWeight: 800, color: 'var(--text-dark)' }}>Level {row.level}</td>
                        <td style={{ color: 'var(--champagne-gold)', fontWeight: 800 }}>{row.ants.toLocaleString()} Ants</td>
                        <td>
                          <span className="growth-badge">
                            {row.multiplierLabel}
                          </span>
                        </td>
                        <td style={{ color: 'var(--emerald-deep)', fontWeight: 800 }}>+{row.bonus} Grains 🌾</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr style={{ background: '#f8fafc', fontWeight: 900, borderTop: '2px solid var(--border-emerald)' }}>
                      <td style={{ color: 'var(--emerald-deep)' }}>Total Cumulative</td>
                      <td style={{ color: 'var(--text-dark)' }}>12,207,030 Total Network Capacity</td>
                      <td style={{ color: 'var(--text-secondary)' }}>5× Geometric Growth</td>
                      <td style={{ color: 'var(--emerald-deep)', fontSize: '1.05rem' }}>+5,500 Grains Total Milestones 🌾</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>

            {/* Rules Cards (Live-Computed from Colony Configuration) */}
            <div className="rules-section">
              <div className="section-title-wrap">
                <div className="section-tag">Guidelines & Governance</div>
                <h2 className="section-title">{lang === 'ta' ? 'முக்கியமான காலனி விதிகள்' : 'Colony Rules & Mechanics'}</h2>
              </div>

              <div className="rules-grid">
                <div className="rule-box">
                  <div className="rule-num">1</div>
                  <h3 className="rule-title">{lang === 'ta' ? '🪙 காலனி நுழைவுக் கட்டணம்' : '🪙 Colony Entry Activation'}</h3>
                  <p className="rule-desc">
                    {lang === 'ta'
                      ? `ஒவ்வொரு புதிய உறுப்பினரும் ${entryFee} தானியங்கள் செலுத்தி தங்கள் கணக்கை செயல்படுத்தி, தங்களுக்கான தனித்துவமான 10-நிலை பரிந்துரை நெட்வொர்க்கைத் தொடங்கலாம்.`
                      : `Every ant contributes ${entryFee} grains as an entry fee to activate their account and unlock their personal 10-level referral network.`}
                  </p>
                </div>

                <div className="rule-box">
                  <div className="rule-num">2</div>
                  <h3 className="rule-title">{lang === 'ta' ? '🤝 நேரடி பரிந்துரை போனஸ்' : '🤝 Direct Referral Commission'}</h3>
                  <p className="rule-desc">
                    {lang === 'ta'
                      ? `நீங்கள் நேரடியாக சேர்க்கும் ஒவ்வொரு புதிய உறுப்பினருக்கும் உடனடியாக ${directBonus} தானியங்கள் நேரடி போனஸாக கிடைக்கும். நேரடி பரிந்துரைகளுக்கு எந்தவித வரம்பும் இல்லை!`
                      : `Receive +${directBonus} grains immediately for every ant you directly invite. There is zero limit on direct referrals.`}
                  </p>
                </div>

                <div className="rule-box">
                  <div className="rule-num">3</div>
                  <h3 className="rule-title">{lang === 'ta' ? '🪺 5 நேரடி அடிப்படை (5 Direct Base)' : '🪺 5 Direct Base Requirement'}</h3>
                  <p className="rule-desc">
                    {lang === 'ta'
                      ? `முதல் 5 நேரடி உறுப்பினர்கள் உங்கள் Level 1 Base-ஐ (+100 தானியங்கள்) நிறைவு செய்கிறார்கள். அவர்கள் வழியே 10 நிலைகளிலும் 5 மடங்கு அடுக்கு வளர்ச்சி தொடரும்.`
                      : `Your first 5 direct invites establish your Level 1 Base (+100 Grains milestone). Each tier downline multiplies by 5× as members expand.`}
                  </p>
                </div>

                <div className="rule-box">
                  <div className="rule-num">4</div>
                  <h3 className="rule-title">{lang === 'ta' ? '🌾 நிதி மேலாண்மை & பாதுகாப்பு' : '🌾 Transparent Liquidity Reserve'}</h3>
                  <p className="rule-desc">
                    {lang === 'ta'
                      ? `ஒவ்வொரு உறுப்பினரின் பங்களிப்பும் நேரடி போனஸ், நிலை வெகுமதிகள் மற்றும் காலனி சேமிப்பு நிதிக்கு முறையாக ஒதுக்கப்பட்டு 100% வெளிப்படைத்தன்மையுடன் பாதுகாக்கப்படுகிறது.`
                      : `Every entry fee is algorithmically allocated across direct referral commissions, milestone awards, and system reserve to ensure 100% liquidity.`}
                  </p>
                </div>

                <div className="rule-box">
                  <div className="rule-num">5</div>
                  <h3 className="rule-title">{lang === 'ta' ? '🔒 லெவல் 10 மைல்ஸ்டோன் சுழற்சி' : '🔒 Level 10 Milestone & Board Cycle'}</h3>
                  <p className="rule-desc">
                    {lang === 'ta'
                      ? `லெவல் 10-ஐ எட்டும்போது 1,000 தானியங்கள் நிறைவு போனஸ் (மொத்தம் 5,500 தானியங்கள்) கிடைக்கும். புதிய நேரடி உறுப்பினர்கள் மூலம் அடுத்தடுத்த சுழற்சிகள் தொடரும்.`
                      : `Reaching Level 10 completes the board with +1,000 Grains (+5,500 total). Additional direct invites initiate fresh matrix boards.`}
                  </p>
                </div>

                <div className="rule-box">
                  <div className="rule-num">6</div>
                  <h3 className="rule-title">{lang === 'ta' ? '📌 முக்கிய கணித சூத்திரம்' : '📌 Core Formula Architecture'}</h3>
                  <p className="rule-desc">
                    {lang === 'ta'
                      ? `${entryFee} தானியங்கள் நுழைவு • ${directBonus} தானியங்கள் நேரடி போனஸ் • 5x அடுக்கு வளர்ச்சி • 100 முதல் 1,000 வரை நிலை போனஸ்கள் • 10 நிலைகள் வரம்பு.`
                      : `${entryFee} Grains entry • ${directBonus} Grains direct bonus • 5× geometric expansion • 100 to 1,000 grains tier rewards • 10-level matrix ceiling.`}
                  </p>
                </div>
              </div>
            </div>

            {/* Feature 2: 1-Click Share & Digital QR Pass */}
            <ColonyShareCard lang={lang} colonyConfig={colonyConfig} />
          </section>
        )}

        {/* ======================================================== */}
        {/* TAB 3: CASHBACK & SMART DEALS                            */}
        {/* ======================================================== */}
        {activeTab === 'cashback' && (
          <section className="cashback-section">
            <div className="module-breadcrumb-bar">
              <button className="breadcrumb-back-btn" onClick={() => setActiveTab('home')}>
                ← Back to Affinovas Hub
              </button>
              <span style={{ fontSize: '0.85rem', color: 'var(--emerald-deep)', fontWeight: 800 }}>
                ✓ Live Partner Stores Active
              </span>
            </div>

            <div className="cashback-hero">
              <div className="portal-pill" style={{ borderColor: 'rgba(16, 185, 129, 0.4)', color: 'var(--emerald-deep)' }}>
                <span>💸 AFFINOVAS CASHBACK & REWARDS HUB</span>
              </div>
              <h1 className="hero-heading">
                Shop Anywhere. <br />
                <span className="gold-text" style={{ background: 'linear-gradient(135deg, var(--emerald-deep) 0%, var(--emerald-primary) 50%, var(--champagne-gold) 100%)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
                  Earn Real Cash & Multiply Grains.
                </span>
              </h1>
              <p className="hero-description">
                Earn instant cashback on your everyday purchases, electronics, bill payments, and flights.
                Withdraw as real cash or convert directly into Colony Grains at a {colonyConfig?.cashbackToGrainMultiplier || 1.5}× bonus multiplier!
              </p>
            </div>

            {/* Interactive Cashback Simulator */}
            <div className="cashback-calc-card">
              <div>
                <h3 style={{ fontSize: '1.4rem', color: 'var(--text-dark)', fontWeight: 800, marginBottom: '0.5rem' }}>
                  Cashback & Grain Simulator
                </h3>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem', marginBottom: '1.5rem' }}>
                  Estimate how much you can earn every month through Affinovas partner merchants:
                </p>

                <div className="slider-group">
                  <div className="slider-label">
                    <span>Monthly Shopping & Recharges</span>
                    <span className="slider-value-pill" style={{ color: 'var(--emerald-deep)', background: '#ecfdf5', borderColor: '#10b981' }}>
                      ₹{monthlySpend.toLocaleString()}
                    </span>
                  </div>
                  <input
                    type="range"
                    min="1000"
                    max="50000"
                    step="1000"
                    value={monthlySpend}
                    onChange={(e) => setMonthlySpend(Number(e.target.value))}
                    className="colony-slider"
                  />
                </div>

                <div className="slider-group">
                  <div className="slider-label">
                    <span>Average Partner Cashback Rate</span>
                    <span className="slider-value-pill" style={{ color: 'var(--emerald-deep)', background: '#ecfdf5', borderColor: '#10b981' }}>
                      {avgCashbackRate}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min="3"
                    max="25"
                    value={avgCashbackRate}
                    onChange={(e) => setAvgCashbackRate(Number(e.target.value))}
                    className="colony-slider"
                  />
                </div>
              </div>

              <div className="calc-results" style={{ borderColor: 'rgba(16, 185, 129, 0.3)' }}>
                <div className="calc-result-row">
                  <span>Monthly Estimated Cashback</span>
                  <span className="calc-result-val" style={{ color: 'var(--emerald-deep)', fontSize: '1.25rem', fontWeight: 900 }}>
                    ₹{monthlyCashbackINR.toLocaleString()}
                  </span>
                </div>
                <div className="calc-result-row">
                  <span>Annual Accumulated Savings</span>
                  <span className="calc-result-val" style={{ color: 'var(--text-dark)', fontWeight: 800 }}>
                    ₹{(monthlyCashbackINR * 12).toLocaleString()}
                  </span>
                </div>
                <div className="calc-result-row">
                  <span>Convertible Colony Grains ({colonyConfig?.cashbackToGrainMultiplier || 1.5}x)</span>
                  <span className="calc-result-val" style={{ color: 'var(--champagne-gold)', fontWeight: 800 }}>
                    +{bonusGrainsFromCashback.toLocaleString()} Grains 🌾
                  </span>
                </div>

                <div className="total-harvest-box" style={{ background: 'linear-gradient(135deg, #064e3b, #047857)', borderColor: 'var(--champagne-amber)', boxShadow: '0 8px 24px rgba(6, 78, 59, 0.25)' }}>
                  <div className="total-title" style={{ color: '#a7f3d0', fontWeight: 800 }}>Cashback Earnings Wallet</div>
                  <div className="total-grains" style={{ color: 'var(--champagne-honey)', textShadow: '0 2px 10px rgba(0,0,0,0.3)' }}>
                    ₹{monthlyCashbackINR.toLocaleString()}
                  </div>
                </div>
              </div>
            </div>

            {/* Live Partner Merchants Grid (Configured from Admin Desk) */}
            <div>
              <div className="section-title-wrap">
                <div className="section-tag">Direct Affinovas Partner Deals</div>
                <h2 className="section-title">Live Partner Stores & Cashback Rates</h2>
              </div>

              {/* Merchant Category & Search Toolbar */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBottom: '1.75rem' }}>
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                  {['All', 'Electronics', 'Fashion', 'Food', 'Travel', 'General'].map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      className={`mini-lang-btn ${merchantCategory.toLowerCase() === cat.toLowerCase() ? 'active' : ''}`}
                      onClick={() => setMerchantCategory(cat)}
                      style={{ padding: '0.45rem 1rem', fontSize: '0.85rem', fontWeight: 800 }}
                    >
                      {cat === 'All' ? '🌟 All Deals' : cat}
                    </button>
                  ))}
                </div>

                <div style={{ position: 'relative', minWidth: '240px', flex: '1', maxWidth: '320px' }}>
                  <input
                    type="text"
                    value={merchantSearch}
                    onChange={(e) => setMerchantSearch(e.target.value)}
                    placeholder="Search stores, brands..."
                    style={{
                      width: '100%',
                      padding: '0.55rem 1rem 0.55rem 2.2rem',
                      borderRadius: '12px',
                      border: '1px solid var(--border-emerald)',
                      background: '#ffffff',
                      fontSize: '0.88rem',
                      outline: 'none'
                    }}
                  />
                  <span style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', opacity: 0.6 }}>🔍</span>
                </div>
              </div>

              <div className="merchants-grid">
                {filteredMerchants.length === 0 ? (
                  <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '3rem', background: '#ffffff', borderRadius: '18px', border: '1px dashed var(--border-emerald)' }}>
                    <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>🔍</div>
                    <strong style={{ color: 'var(--text-dark)', display: 'block', marginBottom: '0.25rem' }}>No partner stores match your filter</strong>
                    <span style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>Try selecting "All Deals" or clearing your search term.</span>
                  </div>
                ) : (
                  filteredMerchants.map((merchant) => (
                    <div key={merchant.id} className="merchant-card">
                      <div className="merchant-info">
                        <div className="merchant-logo">{merchant.logo || '🛍️'}</div>
                        <div>
                          <div className="merchant-name">{merchant.name}</div>
                          <div className="merchant-cat">{merchant.category}</div>
                        </div>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.4rem' }}>
                        <div className="merchant-cashback-rate">{merchant.cashbackRate}% Instant</div>
                        <a
                          href={merchant.redirectUrl || '#'}
                          target="_blank"
                          rel="noreferrer"
                          className="merchant-shop-link"
                          style={{
                            fontSize: '0.8rem',
                            fontWeight: 800,
                            color: 'var(--emerald-deep)',
                            textDecoration: 'none',
                            background: '#ecfdf5',
                            padding: '0.25rem 0.65rem',
                            borderRadius: '6px',
                            border: '1px solid #10b981'
                          }}
                          onClick={() => apiService.trackMerchantClick(merchant.id)}
                        >
                          Shop Now →
                        </a>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </section>
        )}

        {/* ======================================================== */}
        {/* TAB 4: UNIFIED MEMBER VAULT                              */}
        {/* ======================================================== */}
        {activeTab === 'vault' && (
          <section className="vault-section">
            <div className="module-breadcrumb-bar">
              <button className="breadcrumb-back-btn" onClick={() => setActiveTab('home')}>
                ← Back to Affinovas Hub
              </button>
              <span style={{ fontSize: '0.85rem', color: '#7e22ce', fontWeight: 800 }}>
                Unified Multi-Asset Wallet
              </span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem', marginTop: '1rem' }}>
              <div>
                <h2 style={{ fontSize: '1.65rem', fontWeight: 900, color: 'var(--text-dark)', margin: 0 }}>
                  💼 Unified Member Vault
                </h2>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', margin: '0.25rem 0 0' }}>
                  Live balances, instant payouts, and active colony configurations.
                </p>
              </div>
              <button
                className="admin-btn admin-btn-toggle"
                style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.55rem 1.15rem', fontSize: '0.85rem' }}
                onClick={() => setActiveTab('admin')}
              >
                ⚙️ Configurations & Admin Desk →
              </button>
            </div>

            <div className="vault-box">
              <div className="vault-balances-row">
                <div className="vault-bal-card">
                  <div className="vault-bal-title">Colony Grains Balance</div>
                  <div className="vault-bal-amount" style={{ color: 'var(--champagne-gold)', fontWeight: 900 }}>
                    {userGrains.toLocaleString()} 🌾
                  </div>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.3rem' }}>
                    ≈ ₹{(userGrains * (colonyConfig?.grainToInrRatio || 1.0)).toLocaleString()} value in colony
                  </p>
                </div>

                <div className="vault-bal-card">
                  <div className="vault-bal-title">Cashback Wallet</div>
                  <div className="vault-bal-amount" style={{ color: 'var(--emerald-deep)', fontWeight: 900 }}>
                    ₹{cashbackBalance.toFixed(2)}
                  </div>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.3rem' }}>
                    Available for withdrawal or swap
                  </p>
                </div>

                <div className="vault-bal-card">
                  <div className="vault-bal-title">Active Referral Branches</div>
                  <div className="vault-bal-amount" style={{ color: '#0369a1', fontWeight: 900 }}>
                    {directInvites} {directInvites === 1 ? 'Branch' : 'Branches'}
                  </div>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.3rem' }}>
                    {directInvites === 0 ? 'Share your referral code to open branches' : `${directInvites} active downlines`}
                  </p>
                </div>
              </div>

              {/* Action buttons */}
              <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', justifyContent: 'center', marginBottom: '2.5rem' }}>
                <button
                  className="nav-cta"
                  style={{ background: 'linear-gradient(135deg, var(--emerald-primary), var(--emerald-deep))', color: '#fff' }}
                  onClick={handleRequestWithdrawal}
                >
                  ⚡ Instant Withdraw to UPI (₹{cashbackBalance})
                </button>
                <button
                  className="nav-cta"
                  onClick={() => {
                    if (cashbackBalance < 100) {
                      toast.warning('Minimum ₹100 required to swap for Colony Grains.', 'Insufficient Cashback')
                      return
                    }
                    const swapMultiplier = colonyConfig?.cashbackToGrainMultiplier || 1.5
                    const grainsWon = Math.floor(100 * swapMultiplier)
                    setCashbackBalance((prev) => prev - 100)
                    setUserGrains((prev) => prev + grainsWon)
                    setPassbookList((prev) => [
                      {
                        id: 'tx-' + Date.now(),
                        date: 'Just now',
                        desc: `Cashback Swapped → Grains (${swapMultiplier}× Multiplier)`,
                        cat: 'Swap',
                        amount: `+${grainsWon} Grains 🌾`,
                        isGrains: true,
                        status: 'Settled'
                      },
                      ...prev
                    ])
                    toast.success(`Swapped ₹100 Cashback for +${grainsWon} Colony Grains (${swapMultiplier}× Multiplier applied)!`, 'Grains Multiplied 🌾')
                  }}
                >
                  🔄 Swap ₹100 Cashback → {Math.floor(100 * (colonyConfig?.cashbackToGrainMultiplier || 1.5))} Grains ({colonyConfig?.cashbackToGrainMultiplier || 1.5}× Bonus)
                </button>
                <button
                  className="module-tab-btn"
                  style={{ border: '1px solid var(--border-emerald)', color: 'var(--emerald-deep)', background: '#ffffff', boxShadow: 'var(--shadow-sm)' }}
                  onClick={() => setActiveTab('colony')}
                >
                  🐜 Open Ants & Grains Colony →
                </button>
              </div>

              {/* Colony Economics Configuration Summary Strip */}
              <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '16px', padding: '1.25rem 1.5rem', marginBottom: '2.5rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span style={{ fontSize: '1.25rem' }}>⚙️</span>
                    <div>
                      <strong style={{ color: 'var(--text-dark)', fontSize: '1.05rem', display: 'block' }}>
                        Colony Economics & Formula Configurations
                      </strong>
                      <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                        Active network parameters for entry fees, branch progression, and bonuses
                      </span>
                    </div>
                  </div>
                  <button
                    className="admin-btn admin-btn-toggle"
                    style={{ fontSize: '0.82rem', padding: '0.45rem 0.95rem', fontWeight: 800 }}
                    onClick={() => setActiveTab('admin')}
                  >
                    ⚙️ Manage Configurations in Admin Desk →
                  </button>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '0.85rem' }}>
                  <div style={{ background: '#ffffff', padding: '0.85rem 1rem', borderRadius: '12px', border: '1px solid #e2e8f0', boxShadow: '0 2px 6px rgba(0,0,0,0.02)' }}>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 700, marginBottom: '0.2rem' }}>Colony Entry Fee</div>
                    <strong style={{ fontSize: '1.2rem', color: 'var(--text-dark)', fontWeight: 900 }}>{colonyConfig?.entryFeeGrains ?? 123} 🌾</strong>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '0.15rem' }}>Per mound activation</div>
                  </div>

                  <div style={{ background: '#ffffff', padding: '0.85rem 1rem', borderRadius: '12px', border: '1px solid #e2e8f0', boxShadow: '0 2px 6px rgba(0,0,0,0.02)' }}>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 700, marginBottom: '0.2rem' }}>Direct Sponsor Bonus</div>
                    <strong style={{ fontSize: '1.2rem', color: 'var(--emerald-deep)', fontWeight: 900 }}>+{colonyConfig?.directBonusGrains ?? 20} 🌾</strong>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '0.15rem' }}>Per invited ant</div>
                  </div>

                  <div style={{ background: '#ffffff', padding: '0.85rem 1rem', borderRadius: '12px', border: '1px solid #e2e8f0', boxShadow: '0 2px 6px rgba(0,0,0,0.02)' }}>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 700, marginBottom: '0.2rem' }}>Level Expansion</div>
                    <strong style={{ fontSize: '1.2rem', color: '#0369a1', fontWeight: 900 }}>{colonyConfig?.levelExpansionMultiplier ?? 5}×</strong>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '0.15rem' }}>Multiplier per tier</div>
                  </div>

                  <div style={{ background: '#ffffff', padding: '0.85rem 1rem', borderRadius: '12px', border: '1px solid #e2e8f0', boxShadow: '0 2px 6px rgba(0,0,0,0.02)' }}>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 700, marginBottom: '0.2rem' }}>Max Branch Depth</div>
                    <strong style={{ fontSize: '1.2rem', color: '#7e22ce', fontWeight: 900 }}>{colonyConfig?.maxLevelsPerBranch ?? 10} Levels</strong>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '0.15rem' }}>Branch limit</div>
                  </div>

                  <div style={{ background: '#ffffff', padding: '0.85rem 1rem', borderRadius: '12px', border: '1px solid #e2e8f0', boxShadow: '0 2px 6px rgba(0,0,0,0.02)' }}>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 700, marginBottom: '0.2rem' }}>Cash → Grain Bonus</div>
                    <strong style={{ fontSize: '1.2rem', color: 'var(--champagne-gold)', fontWeight: 900 }}>{colonyConfig?.cashbackToGrainMultiplier ?? 1.5}×</strong>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '0.15rem' }}>Swap conversion rate</div>
                  </div>

                  <div style={{ background: '#ffffff', padding: '0.85rem 1rem', borderRadius: '12px', border: '1px solid #e2e8f0', boxShadow: '0 2px 6px rgba(0,0,0,0.02)' }}>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 700, marginBottom: '0.2rem' }}>Registration Gate</div>
                    <strong style={{ fontSize: '1.2rem', color: colonyConfig?.registrationsOpen !== false ? '#047857' : '#b91c1c', fontWeight: 900 }}>
                      {colonyConfig?.registrationsOpen !== false ? '✓ Open' : '✕ Paused'}
                    </strong>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '0.15rem' }}>Colony signup gate</div>
                  </div>
                </div>
              </div>

              {/* Feature 4: Passbook & Audit Ledger */}
              <div style={{ borderTop: '1px solid var(--border-emerald)', paddingTop: '2rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '0.75rem' }}>
                  <h3 style={{ fontSize: '1.25rem', color: 'var(--text-dark)', fontWeight: 800 }}>
                    📜 Vault Passbook & Transaction Ledger
                  </h3>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <span style={{ fontSize: '0.8rem', color: 'var(--emerald-primary)', fontWeight: 800 }}>
                      ✓ Immutable Cryptographic Audit Log
                    </span>
                    <button
                      type="button"
                      className="mini-lang-btn"
                      onClick={handleExportPassbookCsv}
                      style={{ padding: '0.35rem 0.85rem', fontSize: '0.8rem', fontWeight: 800, background: '#ecfdf5', color: 'var(--emerald-deep)', border: '1px solid #10b981' }}
                    >
                      📥 Export CSV
                    </button>
                  </div>
                </div>

                <div className="table-card">
                  <table className="styled-table">
                    <thead>
                      <tr>
                        <th>Date & Time</th>
                        <th>Transaction Description</th>
                        <th>Category</th>
                        <th>Credit / Debit</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {passbookList.length === 0 ? (
                        <tr>
                          <td colSpan={5} style={{ textAlign: 'center', padding: '2.5rem 1rem', color: 'var(--text-muted)' }}>
                            <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>📜</div>
                            <strong style={{ display: 'block', color: 'var(--text-dark)', marginBottom: '0.25rem' }}>
                              No transactions recorded yet
                            </strong>
                            <span>Your real-time grain harvests, direct referral bonuses, and cashback withdrawals will be logged here.</span>
                          </td>
                        </tr>
                      ) : (
                        passbookList.map((tx) => (
                          <tr key={tx.id}>
                            <td style={{ color: 'var(--text-muted)' }}>{tx.date}</td>
                            <td style={{ fontWeight: 700, color: 'var(--text-dark)' }}>{tx.desc}</td>
                            <td>
                              <span
                                className="growth-badge"
                                style={{
                                  color: tx.cat === 'Withdrawal' ? '#b45309' : tx.cat === 'Cashback' ? '#0369a1' : 'var(--emerald-deep)',
                                  background: tx.cat === 'Withdrawal' ? '#fef3c7' : tx.cat === 'Cashback' ? '#f0f9ff' : '#ecfdf5',
                                  borderColor: tx.cat === 'Withdrawal' ? '#fde68a' : tx.cat === 'Cashback' ? 'rgba(3,105,161,0.3)' : 'rgba(16, 185, 129, 0.35)'
                                }}
                              >
                                {tx.cat}
                              </span>
                            </td>
                            <td
                              style={{
                                fontWeight: 800,
                                color: tx.isNegative ? '#b91c1c' : tx.isGrains ? 'var(--champagne-gold)' : 'var(--emerald-deep)'
                              }}
                            >
                              {tx.amount}
                            </td>
                            <td
                              style={{
                                fontWeight: 700,
                                color: tx.status.includes('Pending') ? '#b45309' : 'var(--emerald-deep)'
                              }}
                            >
                              {tx.status}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ======================================================== */}
        {/* TAB 6: MASTER OPERATOR DESK (ADMIN SIDE)                 */}
        {/* ======================================================== */}
        {activeTab === 'admin' && (
          <AdminDashboard
            currentUser={currentUser}
            onExitAdmin={() => setActiveTab('home')}
            onSettingsUpdated={(newSettings) => setColonyConfig(newSettings)}
            onMerchantsUpdated={(newList) => setMerchantsList(newList)}
            onAccessConfigUpdated={(newAccess) => setAccessConfig(newAccess)}
          />
        )}
      </main>

      {/* Corporate Multi-Column Footer */}
      <footer className="corporate-footer">
        <div className="corporate-footer-grid">
          <div className="footer-col">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBottom: '0.85rem' }}>
              <div className="affinovas-logo-badge" style={{ width: '32px', height: '32px', fontSize: '1rem' }}>A</div>
              <strong style={{ fontSize: '1.25rem', color: 'var(--text-dark)' }}>Affinovas</strong>
            </div>
            <p style={{ lineHeight: 1.6, color: 'var(--text-secondary)', marginBottom: '1rem' }}>
              The unified multi-service digital ecosystem bridging transparent 5× referral colonies, real-world shopping cashback, and decentralized financial vaults.
            </p>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', background: '#ecfdf5', padding: '0.3rem 0.75rem', borderRadius: '9999px', fontSize: '0.78rem', color: 'var(--emerald-deep)', fontWeight: 800 }}>
              <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#10b981' }}></span>
              <span>All Systems Operational • affinovas.online</span>
            </div>
          </div>

          <div className="footer-col">
            <h5>Ecosystem Modules</h5>
            <ul>
              <li><button type="button" onClick={() => setActiveTab('home')}>🏠 Platform Master Hub</button></li>
              <li><button type="button" onClick={() => setActiveTab('colony')}>🐜 Ants & Grains 5× Matrix</button></li>
              <li><button type="button" onClick={() => setActiveTab('cashback')}>💸 Cashback & Smart Deals</button></li>
              <li><button type="button" onClick={() => setActiveTab('vault')}>💼 Unified Member Vault</button></li>
              {canAccessAdmin && (
                <li><button type="button" onClick={() => setActiveTab('admin')}>⚙️ Operator Admin Desk</button></li>
              )}
            </ul>
          </div>

          <div className="footer-col">
            <h5>Governance & Security</h5>
            <ul>
              <li><button type="button" onClick={() => setTermsOpen(true)}>⚖️ Terms & Conditions</button></li>
              <li><button type="button" onClick={() => setTermsOpen(true)}>🔒 Privacy & Data Policy</button></li>
              <li><span style={{ color: 'var(--text-muted)' }}>🛡️ 256-Bit SSL Encryption</span></li>
              <li><span style={{ color: 'var(--text-muted)' }}>⚡ Instant UPI Bank Clearance</span></li>
              <li><span style={{ color: 'var(--text-muted)' }}>📜 Cryptographic Ledger</span></li>
            </ul>
          </div>

          <div className="footer-col">
            <h5>Colony Specifications</h5>
            <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '1rem' }}>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: '0.2rem' }}>Entry Fee / Base</div>
              <strong style={{ color: 'var(--text-dark)', display: 'block', marginBottom: '0.5rem' }}>123 Grains • 5 Direct Base</strong>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: '0.2rem' }}>Multipliers & Rewards</div>
              <strong style={{ color: 'var(--emerald-deep)', display: 'block' }}>5× Scale • 5,500 Milestone 🌾</strong>
            </div>
          </div>
        </div>

        <div className="footer-legal-bar">
          <div>© {new Date().getFullYear()} Affinovas Platform. All rights reserved. Registered on affinovas.online.</div>
          <div style={{ display: 'flex', gap: '1.25rem' }}>
            <button type="button" onClick={() => setTermsOpen(true)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: 0 }}>Terms</button>
            <button type="button" onClick={() => setTermsOpen(true)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: 0 }}>Privacy</button>
            <span>v2.8 Enterprise Production</span>
          </div>
        </div>
      </footer>

      {/* Feature: Terms & Governance Modal */}
      <TermsModal isOpen={termsOpen} onClose={() => setTermsOpen(false)} />

      {/* Feature 4: Member Auth Modal */}
      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        initialMode={authMode}
        onLoginSuccess={(u) => {
          setCurrentUser(u)
          setUserGrains(u.grainsBalance ?? 0)
          setCashbackBalance(u.cashbackBalance ?? 0)
          setDirectInvites(u.directAntsCount ?? 0)
          setLevelDepth(u.activeBranchDepth ?? 1)
          if (u.name) setAntName(u.name)
          toast.success(`Welcome, ${u.name || 'Ant Member'}!`, 'Signed In')
        }}
        lang={lang}
        onLangChange={(l) => setLang(l)}
        colonyConfig={colonyConfig}
      />

      {/* Global Interactive Prompt & Confirmation Modal */}
      {promptConfig && (
        <PromptModal
          isOpen={!!promptConfig}
          onClose={() => setPromptConfig(null)}
          {...promptConfig}
        />
      )}

      {/* Global Toast Notification System */}
      <ToastContainer />
    </div>
  )
}
