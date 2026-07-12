import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { PASSWORD_REQUIREMENTS_TEXT } from '../../shared/accountModel.js';
import { useAppContext } from '../context/AppContext';
import { ROLE_HOME } from '../utils/appUtils';

function EmailIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 6.75A2.75 2.75 0 0 1 6.75 4h10.5A2.75 2.75 0 0 1 20 6.75v10.5A2.75 2.75 0 0 1 17.25 20H6.75A2.75 2.75 0 0 1 4 17.25V6.75Zm2.16-.25 5.84 4.56 5.84-4.56H6.16Zm11.34 1.95-5.03 3.93a.75.75 0 0 1-.94 0L6.5 8.45v8.8c0 .14.11.25.25.25h10.5a.25.25 0 0 0 .25-.25v-8.8Z" />
    </svg>
  );
}

function PersonIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 12a4.5 4.5 0 1 0-4.5-4.5A4.5 4.5 0 0 0 12 12Zm0 2.25c-4.2 0-7.5 2.14-7.5 4.88A.87.87 0 0 0 5.38 20h13.24a.87.87 0 0 0 .88-.87c0-2.74-3.3-4.88-7.5-4.88Z" />
    </svg>
  );
}

function BuildingIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4.75 3.75A1.75 1.75 0 0 0 3 5.5v13A1.75 1.75 0 0 0 4.75 20.25h14.5A1.75 1.75 0 0 0 21 18.5v-8.76a1.75 1.75 0 0 0-.51-1.24l-4.99-4.99a1.75 1.75 0 0 0-1.24-.51H4.75Zm9.75 1.9 4.6 4.6h-3.35a1.25 1.25 0 0 1-1.25-1.25v-3.35ZM6.5 8.25A.75.75 0 0 1 7.25 7.5h2.5a.75.75 0 0 1 0 1.5h-2.5A.75.75 0 0 1 6.5 8.25Zm0 4A.75.75 0 0 1 7.25 11.5h2.5a.75.75 0 0 1 0 1.5h-2.5A.75.75 0 0 1 6.5 12.25Zm0 4a.75.75 0 0 1 .75-.75h9.5a.75.75 0 0 1 0 1.5h-9.5a.75.75 0 0 1-.75-.75Z" />
    </svg>
  );
}

function LockIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 1.75A4.75 4.75 0 0 0 7.25 6.5v2H6A2.75 2.75 0 0 0 3.25 11.25v7A2.75 2.75 0 0 0 6 21h12a2.75 2.75 0 0 0 2.75-2.75v-7A2.75 2.75 0 0 0 18 8.5h-1.25v-2A4.75 4.75 0 0 0 12 1.75Zm-3.25 6.75v-2a3.25 3.25 0 1 1 6.5 0v2h-6.5Zm3.25 3a1.75 1.75 0 0 0-.75 3.33v1.42a.75.75 0 0 0 1.5 0v-1.42A1.75 1.75 0 0 0 12 11.5Z" />
    </svg>
  );
}

function PasswordField({
  value,
  onChange,
  placeholder,
  visible,
  onToggle,
  autoComplete = 'current-password',
  showToggle = true,
}) {
  return (
    <div
      className={`portal-input-group ${showToggle ? 'portal-input-group-with-action' : ''}`.trim()}
    >
      <span className="portal-input-icon">
        <LockIcon />
      </span>
      <input
        type={visible ? 'text' : 'password'}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        autoComplete={autoComplete}
      />
      {showToggle ? (
        <button
          type="button"
          className="portal-password-toggle-text"
          onClick={onToggle}
          aria-label={visible ? 'Hide password' : 'Show password'}
        >
          {visible ? 'Hide' : 'Show'}
        </button>
      ) : null}
    </div>
  );
}

function AuthField({ label, icon, children }) {
  return (
    <label className="portal-field-block">
      <span className="portal-field-label">{label}</span>
      {icon ? (
        <div className="portal-input-group">
          <span className="portal-input-icon">{icon}</span>
          {children}
        </div>
      ) : (
        children
      )}
    </label>
  );
}

function getViewCopy(view) {
  if (view === 'signup') {
    return {
      title: 'Create Your Account',
      subtitle: 'Register a new BizPermit owner account with a valid Gmail address.',
    };
  }

  if (view === 'verify') {
    return {
      title: 'Verify Your Code',
      subtitle: 'Enter the 6-digit verification code sent to your Gmail to finish creating your account.',
    };
  }

  if (view === 'forgot') {
    return {
      title: 'Reset Password',
      subtitle: 'Use your registered Gmail and recovery answer to set a new password.',
    };
  }

  return {
    title: 'Login to Your Account',
    subtitle: '',
  };
}

export default function Login() {
  const navigate = useNavigate();
  const {
    currentUser,
    error,
    loading,
    login,
    recoverPassword,
    registerOwnerAccount,
    resendRegistrationCode,
    runtime,
    verifyRegistrationCode,
  } = useAppContext();

  const [activeView, setActiveView] = useState('signin');
  const [formError, setFormError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [passwordVisibility, setPasswordVisibility] = useState({
    signin: false,
    signup: false,
    forgot: false,
  });

  const [signInForm, setSignInForm] = useState({ email: '', password: '' });
  const [signUpForm, setSignUpForm] = useState({
    name: '',
    email: '',
    businessName: '',
    password: '',
    confirmPassword: '',
    recoveryAnswer: '',
  });
  const [forgotForm, setForgotForm] = useState({
    email: '',
    recoveryAnswer: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [verifyForm, setVerifyForm] = useState({ email: '', code: '' });

  useEffect(() => {
    if (!loading && currentUser?.role) {
      navigate(ROLE_HOME[currentUser.role], { replace: true });
    }
  }, [currentUser, loading, navigate]);

  const clearMessages = useCallback((nextView) => {
    setFormError('');
    setSuccessMessage('');
    if (nextView) {
      setActiveView(nextView);
    }
  }, []);

  function togglePassword(key) {
    setPasswordVisibility((previous) => ({
      ...previous,
      [key]: !previous[key],
    }));
  }

  function buildVerificationAssistMessage(result, fallbackMessage) {
    const baseMessage = result?.message || fallbackMessage;

    if (result?.developmentCode) {
      return `${baseMessage} Demo code: ${result.developmentCode}`;
    }

    return baseMessage;
  }

  async function handleSignIn(event) {
    event.preventDefault();
    clearMessages();
    setIsSubmitting(true);

    try {
      const user = await login(signInForm);
      navigate(ROLE_HOME[user.role], { replace: true });
    } catch (loginError) {
      const message = loginError instanceof Error ? loginError.message : 'Unable to sign in.';
      setFormError(message);

      if (/6-digit verification code/i.test(message)) {
        setVerifyForm({ email: signInForm.email, code: '' });
        setSuccessMessage('Enter the code sent to your Gmail to finish your sign-up.');
        setActiveView('verify');
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleSignUp(event) {
    event.preventDefault();
    clearMessages();

    if (signUpForm.password !== signUpForm.confirmPassword) {
      setFormError('Password confirmation does not match.');
      return;
    }

    setIsSubmitting(true);

    try {
      const result = await registerOwnerAccount({
        name: signUpForm.name,
        email: signUpForm.email,
        businessName: signUpForm.businessName,
        password: signUpForm.password,
        recoveryAnswer: signUpForm.recoveryAnswer,
      });

      setVerifyForm({
        email: result.email || signUpForm.email,
        code: result.developmentCode || '',
      });
      setSuccessMessage(
        buildVerificationAssistMessage(
          result,
          'A 6-digit verification code was sent to your Gmail. Enter it to finish creating your account.'
        )
      );
      setActiveView('verify');
    } catch (registerError) {
      setFormError(
        registerError instanceof Error ? registerError.message : 'Unable to create the account.'
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleVerifyCode(event) {
    event.preventDefault();
    clearMessages();
    setIsSubmitting(true);

    try {
      const result = await verifyRegistrationCode({
        email: verifyForm.email,
        code: verifyForm.code,
      });

      setSuccessMessage(result.message || 'Verification successful.');
      if (result.user?.role) {
        navigate(ROLE_HOME[result.user.role], { replace: true });
      }
    } catch (verificationError) {
      setFormError(
        verificationError instanceof Error
          ? verificationError.message
          : 'Unable to verify the code.'
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleResendCode() {
    clearMessages();
    setIsSubmitting(true);

    try {
      const result = await resendRegistrationCode({ email: verifyForm.email });
      setSuccessMessage(
        buildVerificationAssistMessage(result, 'A new verification code was sent to your Gmail.')
      );
      setVerifyForm((previous) => ({
        ...previous,
        code: result.developmentCode || '',
      }));
    } catch (resendError) {
      setFormError(
        resendError instanceof Error
          ? resendError.message
          : 'Unable to send a new verification code.'
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleForgotPassword(event) {
    event.preventDefault();
    clearMessages();

    if (forgotForm.newPassword !== forgotForm.confirmPassword) {
      setFormError('New password confirmation does not match.');
      return;
    }

    setIsSubmitting(true);

    try {
      const result = await recoverPassword({
        email: forgotForm.email,
        recoveryAnswer: forgotForm.recoveryAnswer,
        newPassword: forgotForm.newPassword,
      });

      setSuccessMessage(result?.message || 'Password updated successfully. You may now sign in.');
      setForgotForm({
        email: forgotForm.email,
        recoveryAnswer: '',
        newPassword: '',
        confirmPassword: '',
      });
      setSignInForm((previous) => ({ ...previous, email: forgotForm.email }));
      setActiveView('signin');
    } catch (recoveryError) {
      setFormError(
        recoveryError instanceof Error
          ? recoveryError.message
          : 'Unable to reset the password.'
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  const viewCopy = getViewCopy(activeView);
  const activeErrorMessage = formError || error;

  return (
    <div className="portal-login-page">
      <div className="portal-login-shell">
        <div
          className={`portal-login-card portal-login-card-elevated ${
            activeView === 'signin' ? 'portal-login-card-signin' : ''
          }`}
        >
          <h1>{viewCopy.title}</h1>
          <div className="portal-divider" style={{ marginTop: 0, marginBottom: '24px' }} />

          {activeErrorMessage ? <div className="alert error">{activeErrorMessage}</div> : null}
          {successMessage ? <div className="alert success">{successMessage}</div> : null}
          {loading ? <div className="alert muted">Loading saved data...</div> : null}

          {viewCopy.subtitle ? <p className="portal-login-subcopy">{viewCopy.subtitle}</p> : null}

          {activeView === 'signin' ? (
            <>
              <form onSubmit={handleSignIn} className="portal-auth-form">
                <AuthField label="Email Address" icon={<EmailIcon />}>
                  <input
                    type="email"
                    value={signInForm.email}
                    onChange={(event) =>
                      setSignInForm((previous) => ({ ...previous, email: event.target.value }))
                    }
                    placeholder="name@gmail.com"
                    autoComplete="email"
                    inputMode="email"
                  />
                </AuthField>

                <AuthField label="Password">
                  <PasswordField
                    value={signInForm.password}
                    onChange={(event) =>
                      setSignInForm((previous) => ({ ...previous, password: event.target.value }))
                    }
                    placeholder="Password"
                    visible={passwordVisibility.signin}
                    onToggle={() => togglePassword('signin')}
                  />
                </AuthField>

                <button type="submit" className="portal-login-btn" disabled={isSubmitting}>
                  {isSubmitting ? 'Signing In...' : 'Login'}
                </button>
              </form>

              <div className="portal-inline-links">
                <button
                  type="button"
                  className="portal-inline-link"
                  onClick={() => clearMessages('forgot')}
                >
                  Forgot Password?
                </button>
                <button
                  type="button"
                  className="portal-inline-link portal-inline-link-muted"
                  onClick={() => clearMessages('signup')}
                >
                  Create an Account
                </button>
              </div>
            </>
          ) : null}

          {activeView === 'signup' ? (
            <form onSubmit={handleSignUp} className="portal-auth-form">
              <AuthField label="Full Name" icon={<PersonIcon />}>
                <input
                  type="text"
                  value={signUpForm.name}
                  onChange={(event) =>
                    setSignUpForm((previous) => ({ ...previous, name: event.target.value }))
                  }
                  placeholder="Full Name"
                  autoComplete="name"
                />
              </AuthField>

              <AuthField label="Gmail Address" icon={<EmailIcon />}>
                <input
                  type="email"
                  value={signUpForm.email}
                  onChange={(event) =>
                    setSignUpForm((previous) => ({ ...previous, email: event.target.value }))
                  }
                  placeholder="name@gmail.com"
                  autoComplete="email"
                  inputMode="email"
                />
              </AuthField>

              <AuthField label="Business Name" icon={<BuildingIcon />}>
                <input
                  type="text"
                  value={signUpForm.businessName}
                  onChange={(event) =>
                    setSignUpForm((previous) => ({ ...previous, businessName: event.target.value }))
                  }
                  placeholder="Business Name"
                />
              </AuthField>

              <AuthField label="Password">
                <PasswordField
                  value={signUpForm.password}
                  onChange={(event) =>
                    setSignUpForm((previous) => ({ ...previous, password: event.target.value }))
                  }
                  placeholder="Create Password"
                  visible={passwordVisibility.signup}
                  onToggle={() => togglePassword('signup')}
                  autoComplete="new-password"
                />
              </AuthField>

              <p className="portal-helper-copy">{PASSWORD_REQUIREMENTS_TEXT}</p>

              <AuthField label="Confirm Password">
                <PasswordField
                  value={signUpForm.confirmPassword}
                  onChange={(event) =>
                    setSignUpForm((previous) => ({
                      ...previous,
                      confirmPassword: event.target.value,
                    }))
                  }
                  placeholder="Confirm Password"
                  visible={passwordVisibility.signup}
                  onToggle={() => togglePassword('signup')}
                  autoComplete="new-password"
                  showToggle={false}
                />
              </AuthField>

              <AuthField label="Recovery Answer" icon={<LockIcon />}>
                <input
                  type="text"
                  value={signUpForm.recoveryAnswer}
                  onChange={(event) =>
                    setSignUpForm((previous) => ({
                      ...previous,
                      recoveryAnswer: event.target.value,
                    }))
                  }
                  placeholder="Recovery Answer"
                  autoComplete="off"
                />
              </AuthField>

              <button type="submit" className="portal-login-btn" disabled={isSubmitting}>
                {isSubmitting ? 'Creating Account...' : 'Create Account'}
              </button>
            </form>
          ) : null}

          {activeView === 'verify' ? (
            <form onSubmit={handleVerifyCode} className="portal-auth-form">
              <AuthField label="Registered Gmail" icon={<EmailIcon />}>
                <input
                  type="email"
                  value={verifyForm.email}
                  onChange={(event) =>
                    setVerifyForm((previous) => ({ ...previous, email: event.target.value }))
                  }
                  placeholder="name@gmail.com"
                  autoComplete="email"
                  inputMode="email"
                />
              </AuthField>

              <AuthField label="Verification Code" icon={<LockIcon />}>
                <input
                  type="text"
                  value={verifyForm.code}
                  onChange={(event) =>
                    setVerifyForm((previous) => ({
                      ...previous,
                      code: event.target.value.replace(/\D/g, '').slice(0, 6),
                    }))
                  }
                  placeholder="6-digit code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                />
              </AuthField>

              <button type="submit" className="portal-login-btn" disabled={isSubmitting}>
                {isSubmitting ? 'Verifying...' : 'Verify Code'}
              </button>

              <button
                type="button"
                className="portal-inline-link"
                onClick={handleResendCode}
                disabled={isSubmitting || !verifyForm.email}
                style={{ alignSelf: 'center' }}
              >
                Resend Code
              </button>
            </form>
          ) : null}

          {activeView === 'forgot' ? (
            <form onSubmit={handleForgotPassword} className="portal-auth-form">
              <AuthField label="Registered Gmail" icon={<EmailIcon />}>
                <input
                  type="email"
                  value={forgotForm.email}
                  onChange={(event) =>
                    setForgotForm((previous) => ({ ...previous, email: event.target.value }))
                  }
                  placeholder="name@gmail.com"
                  autoComplete="email"
                  inputMode="email"
                />
              </AuthField>

              <AuthField label="Recovery Answer" icon={<LockIcon />}>
                <input
                  type="text"
                  value={forgotForm.recoveryAnswer}
                  onChange={(event) =>
                    setForgotForm((previous) => ({
                      ...previous,
                      recoveryAnswer: event.target.value,
                    }))
                  }
                  placeholder="Recovery Answer"
                  autoComplete="off"
                />
              </AuthField>

              <AuthField label="New Password">
                <PasswordField
                  value={forgotForm.newPassword}
                  onChange={(event) =>
                    setForgotForm((previous) => ({
                      ...previous,
                      newPassword: event.target.value,
                    }))
                  }
                  placeholder="New Password"
                  visible={passwordVisibility.forgot}
                  onToggle={() => togglePassword('forgot')}
                  autoComplete="new-password"
                />
              </AuthField>

              <p className="portal-helper-copy">{PASSWORD_REQUIREMENTS_TEXT}</p>

              <AuthField label="Confirm New Password">
                <PasswordField
                  value={forgotForm.confirmPassword}
                  onChange={(event) =>
                    setForgotForm((previous) => ({
                      ...previous,
                      confirmPassword: event.target.value,
                    }))
                  }
                  placeholder="Confirm New Password"
                  visible={passwordVisibility.forgot}
                  onToggle={() => togglePassword('forgot')}
                  autoComplete="new-password"
                  showToggle={false}
                />
              </AuthField>

              <button type="submit" className="portal-login-btn" disabled={isSubmitting}>
                {isSubmitting ? 'Updating Password...' : 'Reset Password'}
              </button>
            </form>
          ) : null}

          {activeView !== 'signin' ? (
            <div className="portal-auth-switch" style={{ marginTop: '16px' }}>
              <button
                type="button"
                className="portal-inline-link"
                onClick={() => clearMessages('signin')}
              >
                Back to Login
              </button>
            </div>
          ) : null}

          <p className="portal-support-note">
            Real Google Sign-In is {runtime.googleAuthEnabled ? 'enabled' : 'ready to be configured'}.
            {runtime.emailAutomationEnabled
              ? ` Automated email notifications are connected through ${runtime.emailProvider}.`
              : ' Automated email notifications will activate after the Gmail sender OAuth setup is added to the server environment.'}
          </p>

          <Link to="/" className="portal-back-link portal-back-link-centered">
            Back to Main Page
          </Link>
        </div>
      </div>
    </div>
  );
}
