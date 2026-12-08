import { useState, useEffect } from 'react'
import { apiService } from '../services/apiService'
import { tFor } from '../i18n/translations'
import { toast } from './Toast'
import TermsModal from './TermsModal'
import './AuthLandingPage.css'

const INVITE_REF_STORAGE_KEY = 'affinovas_invite_ref'
const COPYRIGHT_YEAR = new Date().getFullYear()

function getInitialReferralCode() {
  try {
    const params = new URLSearchParams(window.location.search)
    const fromUrl = params.get('ref')?.trim()
    if (fromUrl) {
      sessionStorage.setItem(INVITE_REF_STORAGE_KEY, fromUrl)
      return { code: fromUrl, fromLink: true }
    }
    const stored = sessionStorage.getItem(INVITE_REF_STORAGE_KEY)?.trim()
    if (stored) {
      return { code: stored, fromLink: true }
    }
  } catch {
    // Ignore storage access errors
  }
  return { code: '', fromLink: false }
}

function maskMobileNumber(digits) {
  const clean = String(digits || '').replace(/\D/g, '')
  if (clean.length < 4) return clean
  return `+91 ******${clean.slice(-4)}`
}

export default function AuthLandingPage({
  onLoginSuccess,
  lang = 'en',
  onLangChange,
  capabilities,
  capabilitiesError,
  onRetryCapabilities,
  isDemoMode,
  onToggleDemoMode
}) {
  const tr = tFor(lang)
  const initialRef = getInitialReferralCode()

  // Simplified 2-tab entry: 'mobile-otp' | 'password-login'
  const [authMethod, setAuthMethod] = useState('mobile-otp')
  // Inside 'password-login': 'signin' | 'register'
  const [passwordSubMode, setPasswordSubMode] = useState('signin')
  const [showTermsModal, setShowTermsModal] = useState(false)

  // Preserved form fields across steps & back navigation
  const [phoneNumber, setPhoneNumber] = useState('')
  const [otpStep, setOtpStep] = useState('phone') // 'phone' | 'otp'
  const [maskedPhoneDisplay, setMaskedPhoneDisplay] = useState('')
  const [otpCode, setOtpCode] = useState('')
  const [demoOtpHint, setDemoOtpHint] = useState('')
  const [resendSeconds, setResendSeconds] = useState(0)

  const [antName, setAntName] = useState('')
  const [newUserPassword, setNewUserPassword] = useState('')
  const [showNewUserPassword, setShowNewUserPassword] = useState(false)
  const [refCode, setRefCode] = useState(initialRef.code)
  const [hasInviteLinkRef] = useState(initialRef.fromLink)
  const [isNewUser, setIsNewUser] = useState(false)

  // Password login states
  const [loginIdentifier, setLoginIdentifier] = useState('')
  const [memberPassword, setMemberPassword] = useState('')
  const [showMemberPassword, setShowMemberPassword] = useState(false)

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [smsDisabledDetails, setSmsDisabledDetails] = useState(null)

  const registrationsOpen = capabilities?.registrationsOpen ?? true
  const requireReferralCode = capabilities?.requireReferralCode ?? false
  const smsConfigured = capabilities?.smsDeliveryConfigured ?? false

  // Persist manual edits to referral code during signup session so back navigation retains it
  const handleRefCodeChange = (val) => {
    setRefCode(val)
    try {
      if (val.trim()) {
        sessionStorage.setItem(INVITE_REF_STORAGE_KEY, val.trim())
      } else {
        sessionStorage.removeItem(INVITE_REF_STORAGE_KEY)
      }
    } catch {
      // Ignore
    }
  }

  // Resend timer countdown
  useEffect(() => {
    if (resendSeconds <= 0) return
    const timer = setInterval(() => {
      setResendSeconds((prev) => (prev <= 1 ? 0 : prev - 1))
    }, 1000)
    return () => clearInterval(timer)
  }, [resendSeconds])

  const handleSendOtp = async (e) => {
    e?.preventDefault()
    setError('')
    setSmsDisabledDetails(null)

    const cleanDigits = phoneNumber.replace(/\D/g, '')
    if (cleanDigits.length !== 10) {
      setError(tr.mobileInvalid)
      return
    }

    setLoading(true)
    try {
      const res = await apiService.sendOtp(cleanDigits)
      setIsNewUser(Boolean(res.isNewUser))
      setMaskedPhoneDisplay(res.maskedPhone || maskMobileNumber(cleanDigits))
      setOtpStep('otp')
      setResendSeconds(30)
      if (isDemoMode && res.demoOnlyOtp) {
        setDemoOtpHint(res.demoOnlyOtp)
      } else {
        setDemoOtpHint('')
      }
      toast.success(res.message || tr.otpSentTo, 'OTP')
    } catch (err) {
      if (err.code === 'SMS_NOT_CONFIGURED') {
        setSmsDisabledDetails(err.missingConfig || ['SmsGateway:Provider', 'SmsGateway:ApiKey', 'SmsGateway:SenderId'])
        setError(tr.smsDisabledTitle)
      } else {
        setError(err.message || tr.apiUnavailableDesc)
      }
    } finally {
      setLoading(false)
    }
  }

  const handleVerifyOtp = async (e) => {
    e?.preventDefault()
    setError('')

    if (otpCode.trim().length !== 6) {
      setError(tr.otpInvalid)
      return
    }

    if (isNewUser) {
      if (!registrationsOpen) {
        setError(tr.registrationsPausedErr)
        return
      }
      if (!antName.trim()) {
        setError(tr.nameRequired)
        return
      }
      if (requireReferralCode && !refCode.trim()) {
        setError(tr.referralRequiredErr)
        return
      }
    }

    setLoading(true)
    try {
      const cleanDigits = phoneNumber.replace(/\D/g, '')
      const res = await apiService.verifyOtp({
        phoneNumber: cleanDigits,
        otpCode: otpCode.trim(),
        antName: isNewUser ? antName.trim() : undefined,
        referralCode: isNewUser ? refCode.trim() : undefined,
        password: isNewUser && newUserPassword.trim() ? newUserPassword.trim() : undefined
      })
      try {
        sessionStorage.removeItem(INVITE_REF_STORAGE_KEY)
      } catch {
        // Ignore
      }
      onLoginSuccess?.(res.user)
    } catch (err) {
      setError(err.message || tr.otpInvalid)
    } finally {
      setLoading(false)
    }
  }

  const handlePasswordSubmit = async (e) => {
    e?.preventDefault()
    setError('')

    if (passwordSubMode === 'signin') {
      if (!loginIdentifier.trim() || !memberPassword) {
        setError(tr.identifierLabel)
        return
      }
      setLoading(true)
      try {
        const data = await apiService.login(loginIdentifier.trim(), memberPassword)
        onLoginSuccess?.(data.user)
      } catch (err) {
        setError(err.message || 'Authentication failed.')
      } finally {
        setLoading(false)
      }
      return
    }

    // Mobile & Password Registration (live fallback when SMS is disabled, or direct preference)
    if (!registrationsOpen) {
      setError(tr.registrationsPausedErr)
      return
    }
    const cleanDigits = phoneNumber.replace(/\D/g, '')
    if (cleanDigits.length !== 10) {
      setError(tr.mobileInvalid)
      return
    }
    if (!antName.trim()) {
      setError(tr.nameRequired)
      return
    }
    if (!newUserPassword || newUserPassword.trim().length < 6) {
      setError(tr.passwordMinErr)
      return
    }
    if (requireReferralCode && !refCode.trim()) {
      setError(tr.referralRequiredErr)
      return
    }

    setLoading(true)
    try {
      const data = await apiService.register({
        phoneNumber: cleanDigits,
        password: newUserPassword.trim(),
        name: antName.trim(),
        referralCode: refCode.trim() || null
      })
      try {
        sessionStorage.removeItem(INVITE_REF_STORAGE_KEY)
      } catch {
        // Ignore
      }
      onLoginSuccess?.(data.user)
    } catch (err) {
      setError(err.message || 'Registration failed.')
    } finally {
      setLoading(false)
    }
  }

  const switchToPasswordRegisterWithPhone = () => {
    setAuthMethod('password-login')
    setPasswordSubMode('register')
    setError('')
    setSmsDisabledDetails(null)
  }

  return (
    <div className="auth-landing-root">
      <div className="auth-ambient-wrapper">
        <div className="auth-glow-orb orb-1" />
        <div className="auth-glow-orb orb-2" />
        <div className="auth-mesh-grid" />
      </div>

      <header className="auth-landing-nav">
        <div className="auth-brand">
          <div className="auth-brand-logo">A</div>
          <div>
            <span className="auth-brand-title">{tr.brandName}</span>
            <span className="auth-brand-tag">{tr.brandDomain}</span>
          </div>
        </div>

        <div className="auth-nav-right">
          <div className="auth-lang-pill" role="group" aria-label={tr.languageLabel}>
            <button
              type="button"
              className={`auth-lang-btn ${lang === 'en' ? 'active' : ''}`}
              onClick={() => onLangChange?.('en')}
            >
              {tr.langEnglish}
            </button>
            <button
              type="button"
              className={`auth-lang-btn ${lang === 'ta' ? 'active' : ''}`}
              onClick={() => onLangChange?.('ta')}
            >
              {tr.langTamil}
            </button>
          </div>
        </div>
      </header>

      <main className="auth-landing-container-clean">
        {isDemoMode && (
          <div className="mode-status-banner demo" role="status">
            <div>
              <strong>{tr.demoBannerTitle}</strong>
              <span>{tr.demoBannerDesc}</span>
            </div>
              <button type="button" className="mode-banner-btn" onClick={() => {
                setOtpStep('phone')
                setOtpCode('')
                setDemoOtpHint('')
                onToggleDemoMode?.(false)
              }}>
                {tr.exitDemo}
              </button>
          </div>
        )}

        {!isDemoMode && capabilitiesError && (
          <div className="mode-status-banner error" role="alert">
            <div>
              <strong>{tr.apiUnavailableTitle}</strong>
              <span>{capabilitiesError}</span>
            </div>
            <div className="mode-banner-actions">
              <button type="button" className="mode-banner-btn primary" onClick={onRetryCapabilities}>
                {tr.retryBtn}
              </button>
              <button type="button" className="mode-banner-btn" onClick={() => onToggleDemoMode?.(true)}>
                {tr.switchToDemo}
              </button>
            </div>
          </div>
        )}

        <div className="auth-header-clean">
          <h1 className="auth-title-clean">{tr.authWelcome}</h1>
          <p className="auth-subtitle-clean">{tr.authTagline}</p>
        </div>

        <div className="auth-glass-card">
          {/* 2 Simplified Entry Tabs */}
          <div className="auth-method-switcher two-cols" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={authMethod === 'mobile-otp'}
              className={`method-switch-btn ${authMethod === 'mobile-otp' ? 'active' : ''}`}
              onClick={() => {
                setAuthMethod('mobile-otp')
                setError('')
              }}
            >
              {tr.tabMobileOtp}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={authMethod === 'password-login'}
              className={`method-switch-btn ${authMethod === 'password-login' ? 'active' : ''}`}
              onClick={() => {
                setAuthMethod('password-login')
                setPasswordSubMode('signin')
                setError('')
              }}
            >
              {tr.tabPasswordLogin}
            </button>
          </div>

          {error && (
            <div className="auth-error-banner" role="alert">
              <span>{error}</span>
            </div>
          )}

          {/* LIVE SMS NOT CONFIGURED NOTICE */}
          {authMethod === 'mobile-otp' && !isDemoMode && (smsDisabledDetails || (capabilities && !smsConfigured)) && (
            <div className="auth-config-warning">
              <strong>{tr.smsDisabledTitle}</strong>
              <p>{tr.smsDisabledHint}</p>
              <div className="config-keys-row">
                <span>{tr.missingConfigLabel}</span>
                <code>{(smsDisabledDetails || capabilities?.missingSmsConfig || []).join(', ')}</code>
              </div>
              <div className="config-warning-actions">
                <button
                  type="button"
                  className="auth-secondary-action-btn"
                  onClick={switchToPasswordRegisterWithPhone}
                >
                  {tr.usePasswordSignupBtn}
                </button>
                <button
                  type="button"
                  className="auth-link-action-btn"
                  onClick={() => onToggleDemoMode?.(true)}
                >
                  {tr.switchToDemo}
                </button>
              </div>
            </div>
          )}

          {/* FLOW 1: CONTINUE WITH MOBILE NUMBER */}
          {authMethod === 'mobile-otp' && (
            <div className="mobile-otp-flow">
              <div className="auth-form-header">
                <h2>{otpStep === 'phone' ? tr.mobileStepTitle : tr.otpStepTitle}</h2>
                <p>
                  {otpStep === 'phone'
                    ? tr.mobileStepSub
                    : `${tr.otpSentTo} ${maskedPhoneDisplay || maskMobileNumber(phoneNumber)}`}
                </p>
              </div>

              {otpStep === 'phone' ? (
                <form onSubmit={handleSendOtp} className="auth-form-body">
                  <div className="auth-input-group">
                    <label htmlFor="auth-phone">{tr.mobileLabel}</label>
                    <div className="auth-input-wrap phone-input-wrap">
                      <span className="phone-country-code">+91</span>
                      <input
                        id="auth-phone"
                        type="tel"
                        inputMode="numeric"
                        maxLength={10}
                        placeholder={tr.mobilePlaceholder}
                        value={phoneNumber}
                        onChange={(e) => setPhoneNumber(e.target.value.replace(/\D/g, '').slice(0, 10))}
                        required
                      />
                    </div>
                  </div>

                  {refCode && (
                    <div className="preserved-ref-pill">
                      <span>{tr.referralCodeLabel}: <strong>{refCode}</strong></span>
                      {hasInviteLinkRef && <span className="ref-tag">{tr.referralAppliedBadge}</span>}
                    </div>
                  )}

                  <button
                    type="submit"
                    className="auth-submit-btn"
                    disabled={loading || phoneNumber.replace(/\D/g, '').length !== 10 || (!isDemoMode && capabilities && !smsConfigured)}
                  >
                    {loading ? tr.sendingOtp : tr.continueBtn}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleVerifyOtp} className="auth-form-body">
                  <div className="masked-phone-bar">
                    <span className="masked-phone-text">{maskedPhoneDisplay || maskMobileNumber(phoneNumber)}</span>
                    <button
                      type="button"
                      className="change-phone-link"
                      onClick={() => {
                        setOtpStep('phone')
                        setError('')
                      }}
                    >
                      {tr.changeNumber}
                    </button>
                  </div>

                  {isDemoMode && demoOtpHint && (
                    <div className="demo-otp-notice">
                      <span>Demo Mode OTP:</span>
                      <strong>{demoOtpHint}</strong>
                    </div>
                  )}

                  {isNewUser && (
                    <>
                      <div className="new-user-welcome-chip">{tr.newMemberPrompt}</div>

                      <div className="auth-input-group">
                        <label htmlFor="auth-new-name">{tr.nameLabel}</label>
                        <div className="auth-input-wrap no-icon">
                          <input
                            id="auth-new-name"
                            type="text"
                            placeholder={tr.namePlaceholder}
                            value={antName}
                            onChange={(e) => setAntName(e.target.value)}
                            required
                          />
                        </div>
                      </div>

                      <div className="auth-input-group">
                        <div className="label-with-badge">
                          <label htmlFor="auth-new-pwd">{tr.setPasswordLabel}</label>
                          <span className="ref-tag">{tr.recommendedTag}</span>
                        </div>
                        <div className="auth-input-wrap no-icon">
                          <input
                            id="auth-new-pwd"
                            type={showNewUserPassword ? 'text' : 'password'}
                            placeholder={tr.passwordPlaceholder}
                            value={newUserPassword}
                            onChange={(e) => setNewUserPassword(e.target.value)}
                          />
                          <button
                            type="button"
                            className="toggle-pwd-btn"
                            onClick={() => setShowNewUserPassword(!showNewUserPassword)}
                            aria-label="Toggle password visibility"
                          >
                            {showNewUserPassword ? 'Hide' : 'Show'}
                          </button>
                        </div>
                        <span className="input-hint">{tr.setPasswordHint}</span>
                      </div>

                      <div className="auth-input-group">
                        <div className="label-with-badge">
                          <label htmlFor="auth-new-ref">{tr.referralCodeLabel}</label>
                          {hasInviteLinkRef && refCode ? (
                            <span className="ref-tag">{tr.referralAppliedBadge}</span>
                          ) : (
                            <span className={`ref-tag ${requireReferralCode ? 'required' : ''}`}>
                              {requireReferralCode ? tr.requiredTag : tr.optionalTag}
                            </span>
                          )}
                        </div>
                        <div className="auth-input-wrap no-icon">
                          <input
                            id="auth-new-ref"
                            type="text"
                            placeholder={tr.referralPlaceholder}
                            value={refCode}
                            onChange={(e) => handleRefCodeChange(e.target.value)}
                            required={requireReferralCode}
                          />
                        </div>
                      </div>
                    </>
                  )}

                  <div className="auth-input-group">
                    <label htmlFor="auth-otp">{tr.otpLabel}</label>
                    <div className="auth-input-wrap no-icon">
                      <input
                        id="auth-otp"
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        placeholder={tr.otpPlaceholder}
                        className="otp-code-input"
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        required
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="auth-submit-btn"
                    disabled={loading || otpCode.trim().length !== 6}
                  >
                    {loading ? tr.verifying : tr.verifyAndContinue}
                  </button>

                  <div className="resend-otp-row">
                    <span>{tr.didNotReceive}</span>
                    {resendSeconds > 0 ? (
                      <span className="resend-timer-text">{tr.resendIn} {resendSeconds}s</span>
                    ) : (
                      <button
                        type="button"
                        onClick={handleSendOtp}
                        disabled={loading}
                        className="resend-link-btn"
                      >
                        {tr.resendCode}
                      </button>
                    )}
                  </div>
                </form>
              )}
            </div>
          )}

          {/* FLOW 2: SIGN IN WITH PASSWORD (OR CREATE ACCOUNT WITH PASSWORD) */}
          {authMethod === 'password-login' && (
            <div className="password-login-flow">
              <div className="auth-form-header">
                <h2>{passwordSubMode === 'signin' ? tr.passwordTitle : tr.createAccountTitle}</h2>
                <p>{passwordSubMode === 'signin' ? tr.passwordSub : tr.createAccountSub}</p>
              </div>

              <form onSubmit={handlePasswordSubmit} className="auth-form-body">
                {passwordSubMode === 'signin' ? (
                  <>
                    <div className="auth-input-group">
                      <label htmlFor="auth-member-id">{tr.identifierLabel}</label>
                      <div className="auth-input-wrap no-icon">
                        <input
                          id="auth-member-id"
                          type="text"
                          placeholder={tr.identifierPlaceholder}
                          value={loginIdentifier}
                          onChange={(e) => setLoginIdentifier(e.target.value)}
                          required
                        />
                      </div>
                    </div>

                    <div className="auth-input-group">
                      <label htmlFor="auth-member-pwd">{tr.passwordLabel}</label>
                      <div className="auth-input-wrap no-icon">
                        <input
                          id="auth-member-pwd"
                          type={showMemberPassword ? 'text' : 'password'}
                          placeholder={tr.passwordPlaceholder}
                          value={memberPassword}
                          onChange={(e) => setMemberPassword(e.target.value)}
                          required
                        />
                        <button
                          type="button"
                          className="toggle-pwd-btn"
                          onClick={() => setShowMemberPassword(!showMemberPassword)}
                        >
                          {showMemberPassword ? 'Hide' : 'Show'}
                        </button>
                      </div>
                    </div>

                    <button
                      type="submit"
                      className="auth-submit-btn"
                      disabled={loading || !loginIdentifier.trim() || !memberPassword}
                    >
                      {loading ? tr.signingIn : tr.signInBtn}
                    </button>

                    <div className="resend-otp-row">
                      <span>{tr.noPasswordYet}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setPasswordSubMode('register')
                          setError('')
                        }}
                        className="resend-link-btn"
                      >
                        {tr.createPasswordAccountLink}
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    {!registrationsOpen && (
                      <div className="auth-error-banner" role="alert">
                        <span>{tr.registrationsPausedErr}</span>
                      </div>
                    )}

                    <div className="auth-input-group">
                      <label htmlFor="reg-phone">{tr.mobileLabel}</label>
                      <div className="auth-input-wrap phone-input-wrap">
                        <span className="phone-country-code">+91</span>
                        <input
                          id="reg-phone"
                          type="tel"
                          inputMode="numeric"
                          maxLength={10}
                          placeholder={tr.mobilePlaceholder}
                          value={phoneNumber}
                          onChange={(e) => setPhoneNumber(e.target.value.replace(/\D/g, '').slice(0, 10))}
                          required
                        />
                      </div>
                    </div>

                    <div className="auth-input-group">
                      <label htmlFor="reg-name">{tr.nameLabel}</label>
                      <div className="auth-input-wrap no-icon">
                        <input
                          id="reg-name"
                          type="text"
                          placeholder={tr.namePlaceholder}
                          value={antName}
                          onChange={(e) => setAntName(e.target.value)}
                          required
                        />
                      </div>
                    </div>

                    <div className="auth-input-group">
                      <label htmlFor="reg-pwd">{tr.setPasswordLabel}</label>
                      <div className="auth-input-wrap no-icon">
                        <input
                          id="reg-pwd"
                          type={showNewUserPassword ? 'text' : 'password'}
                          placeholder={tr.passwordPlaceholder}
                          value={newUserPassword}
                          onChange={(e) => setNewUserPassword(e.target.value)}
                          required
                        />
                        <button
                          type="button"
                          className="toggle-pwd-btn"
                          onClick={() => setShowNewUserPassword(!showNewUserPassword)}
                        >
                          {showNewUserPassword ? 'Hide' : 'Show'}
                        </button>
                      </div>
                      <span className="input-hint">{tr.setPasswordHint}</span>
                    </div>

                    <div className="auth-input-group">
                      <div className="label-with-badge">
                        <label htmlFor="reg-ref">{tr.referralCodeLabel}</label>
                        {hasInviteLinkRef && refCode ? (
                          <span className="ref-tag">{tr.referralAppliedBadge}</span>
                        ) : (
                          <span className={`ref-tag ${requireReferralCode ? 'required' : ''}`}>
                            {requireReferralCode ? tr.requiredTag : tr.optionalTag}
                          </span>
                        )}
                      </div>
                      <div className="auth-input-wrap no-icon">
                        <input
                          id="reg-ref"
                          type="text"
                          placeholder={tr.referralPlaceholder}
                          value={refCode}
                          onChange={(e) => handleRefCodeChange(e.target.value)}
                          required={requireReferralCode}
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      className="auth-submit-btn"
                      disabled={loading || !registrationsOpen}
                    >
                      {loading ? tr.verifying : tr.createAccountBtn}
                    </button>

                    <div className="resend-otp-row">
                      <span>{tr.alreadyHaveAccount}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setPasswordSubMode('signin')
                          setError('')
                        }}
                        className="resend-link-btn"
                      >
                        {tr.backToSignInLink}
                      </button>
                    </div>
                  </>
                )}
              </form>
            </div>
          )}

          {isDemoMode && (
            <div className="demo-quick-hint">
              <span>Demo credentials: <code>9876543210</code> / <code>demo123</code> (Member) • <code>admin@affinovas.com</code> / <code>admin123</code> (Admin)</span>
            </div>
          )}

          <div className="auth-card-footer">
            <button
              type="button"
              className="auth-terms-btn"
              onClick={() => setShowTermsModal(true)}
            >
              {tr.termsNotice}
            </button>
          </div>
        </div>
      </main>

      <footer className="auth-landing-footer">
        <span>© {COPYRIGHT_YEAR} Affinovas. {tr.brandDomain}</span>
      </footer>

      <TermsModal isOpen={showTermsModal} onClose={() => setShowTermsModal(false)} />
    </div>
  )
}
