// ============================================
// OTP Auth - Login Page JavaScript
// ============================================
// Handles: email submission, OTP input UX, verification,
//          countdown timers, resend cooldown, and toasts

(function () {
  'use strict';

  // ---- State ----
  let currentEmail = '';
  let countdownInterval = null;
  let cooldownInterval = null;
  let otpExpiresAt = null;

  // ---- DOM Elements ----
  const stepEmail = document.getElementById('step-email');
  const stepOtp = document.getElementById('step-otp');
  const emailForm = document.getElementById('email-form');
  const otpForm = document.getElementById('otp-form');
  const emailInput = document.getElementById('email-input');
  const sendOtpBtn = document.getElementById('send-otp-btn');
  const verifyOtpBtn = document.getElementById('verify-otp-btn');
  const backToEmail = document.getElementById('back-to-email');
  const displayEmail = document.getElementById('display-email');
  const emailAlert = document.getElementById('email-alert');
  const otpAlert = document.getElementById('otp-alert');
  const countdownTimer = document.getElementById('countdown-timer');
  const resendBtn = document.getElementById('resend-btn');
  const resendCooldown = document.getElementById('resend-cooldown');
  const otpDigits = document.querySelectorAll('.otp-digit');
  const rememberDevice = document.getElementById('remember-device');
  const toastContainer = document.getElementById('toast-container');

  // ============================================
  // Check if already logged in
  // ============================================
  checkAuth();

  async function checkAuth() {
    try {
      const res = await fetch('/api/auth/check', { credentials: 'include' });
      if (res.ok) {
        // Already authenticated, redirect to dashboard
        window.location.href = '/dashboard';
      }
    } catch (e) {
      // Not logged in, stay on login page
    }
  }

  // ============================================
  // STEP 1: Send OTP
  // ============================================
  emailForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = emailInput.value.trim().toLowerCase();

    if (!email) {
      showAlert(emailAlert, 'Please enter your email address.', 'error');
      return;
    }

    if (!isValidEmail(email)) {
      showAlert(emailAlert, 'Please enter a valid email address.', 'error');
      return;
    }

    await sendOTP(email);
  });

  async function sendOTP(email) {
    setLoading(sendOtpBtn, true);
    hideAlert(emailAlert);

    try {
      const res = await fetch('/api/auth/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });

      const data = await res.json();

      if (data.success) {
        currentEmail = email;
        displayEmail.textContent = email;

        // Switch to OTP step
        switchStep('otp');

        // Start countdown timer (5 minutes)
        startCountdown(data.expiresIn || 5);

        // Start resend cooldown
        startResendCooldown(data.cooldown || 60);

        showToast('Verification code sent! Check your email.', 'success');

        // Focus first OTP digit
        setTimeout(() => otpDigits[0].focus(), 300);
      } else {
        // Handle cooldown response
        if (data.cooldownRemaining) {
          showAlert(
            emailAlert,
            `${data.message}`,
            'warning'
          );
        } else {
          showAlert(emailAlert, data.message, 'error');
        }
      }
    } catch (error) {
      console.error('Send OTP error:', error);
      showAlert(emailAlert, 'Network error. Please check your connection.', 'error');
    } finally {
      setLoading(sendOtpBtn, false);
    }
  }

  // ============================================
  // STEP 2: Verify OTP
  // ============================================
  otpForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const otp = getOTPValue();

    if (otp.length !== 6) {
      showAlert(otpAlert, 'Please enter the complete 6-digit code.', 'error');
      markOTPError();
      return;
    }

    await verifyOTPCode(otp);
  });

  async function verifyOTPCode(otp) {
    setLoading(verifyOtpBtn, true);
    hideAlert(otpAlert);

    try {
      const res = await fetch('/api/auth/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          email: currentEmail,
          otp,
          rememberDevice: rememberDevice.checked,
        }),
      });

      const data = await res.json();

      if (data.success) {
        showToast('Login successful! Redirecting...', 'success');
        clearTimers();

        // Small delay for visual feedback, then redirect
        setTimeout(() => {
          window.location.href = '/dashboard';
        }, 800);
      } else {
        // Show specific error messages
        if (data.expired) {
          showAlert(otpAlert, data.message, 'warning');
          clearTimers();
        } else if (data.maxAttempts) {
          showAlert(otpAlert, data.message, 'error');
          clearTimers();
        } else {
          showAlert(otpAlert, data.message, 'error');
          if (data.remainingAttempts !== undefined) {
            markOTPError();
          }
        }

        // Clear OTP inputs on error
        clearOTPInputs();
      }
    } catch (error) {
      console.error('Verify OTP error:', error);
      showAlert(otpAlert, 'Network error. Please try again.', 'error');
    } finally {
      setLoading(verifyOtpBtn, false);
    }
  }

  // ============================================
  // OTP Input UX - Auto-focus, paste, backspace
  // ============================================
  otpDigits.forEach((digit, index) => {
    // Handle input - move to next field
    digit.addEventListener('input', (e) => {
      const value = e.target.value;

      // Only allow digits
      if (!/^\d$/.test(value)) {
        e.target.value = '';
        return;
      }

      // Remove error state
      digit.classList.remove('error');
      digit.classList.add('filled');

      // Move to next input
      if (index < 5) {
        otpDigits[index + 1].focus();
      }

      // Enable verify button when all 6 digits entered
      updateVerifyButton();
    });

    // Handle backspace - move to previous field
    digit.addEventListener('keydown', (e) => {
      if (e.key === 'Backspace') {
        if (!digit.value && index > 0) {
          otpDigits[index - 1].focus();
          otpDigits[index - 1].value = '';
          otpDigits[index - 1].classList.remove('filled');
        } else {
          digit.value = '';
          digit.classList.remove('filled');
        }
        updateVerifyButton();
      }

      // Handle left/right arrow keys
      if (e.key === 'ArrowLeft' && index > 0) {
        otpDigits[index - 1].focus();
      }
      if (e.key === 'ArrowRight' && index < 5) {
        otpDigits[index + 1].focus();
      }
    });

    // Handle paste - distribute across inputs
    digit.addEventListener('paste', (e) => {
      e.preventDefault();
      const pastedData = (e.clipboardData || window.clipboardData)
        .getData('text')
        .replace(/\D/g, '') // Remove non-digits
        .slice(0, 6);

      if (pastedData.length > 0) {
        for (let i = 0; i < 6; i++) {
          if (pastedData[i]) {
            otpDigits[i].value = pastedData[i];
            otpDigits[i].classList.add('filled');
            otpDigits[i].classList.remove('error');
          }
        }

        // Focus the next empty or last filled
        const nextEmpty = [...otpDigits].findIndex((d) => !d.value);
        if (nextEmpty !== -1) {
          otpDigits[nextEmpty].focus();
        } else {
          otpDigits[5].focus();
        }

        updateVerifyButton();
      }
    });

    // Focus handling
    digit.addEventListener('focus', () => {
      digit.select();
    });
  });

  // ============================================
  // Countdown Timer (OTP Expiry)
  // ============================================
  function startCountdown(minutes) {
    clearInterval(countdownInterval);
    const duration = minutes * 60;
    let remaining = duration;
    otpExpiresAt = Date.now() + duration * 1000;

    updateTimerDisplay(remaining);

    countdownInterval = setInterval(() => {
      remaining--;
      updateTimerDisplay(remaining);

      if (remaining <= 0) {
        clearInterval(countdownInterval);
        countdownTimer.textContent = 'Expired';
        countdownTimer.style.color = 'var(--error)';
        showAlert(otpAlert, 'Verification code has expired. Please request a new one.', 'warning');
      }
    }, 1000);
  }

  function updateTimerDisplay(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    countdownTimer.textContent = `${mins}:${secs.toString().padStart(2, '0')}`;

    // Turn red when less than 1 minute
    if (seconds <= 60) {
      countdownTimer.style.color = 'var(--error)';
    } else {
      countdownTimer.style.color = '';
    }
  }

  // ============================================
  // Resend Cooldown Timer
  // ============================================
  function startResendCooldown(seconds) {
    clearInterval(cooldownInterval);
    let remaining = seconds;
    resendBtn.disabled = true;

    updateCooldownDisplay(remaining);

    cooldownInterval = setInterval(() => {
      remaining--;

      if (remaining <= 0) {
        clearInterval(cooldownInterval);
        resendBtn.disabled = false;
        resendCooldown.textContent = '';
      } else {
        updateCooldownDisplay(remaining);
      }
    }, 1000);
  }

  function updateCooldownDisplay(seconds) {
    resendCooldown.textContent = `(${seconds}s)`;
  }

  // Resend OTP button
  resendBtn.addEventListener('click', async () => {
    if (resendBtn.disabled) return;
    clearOTPInputs();
    hideAlert(otpAlert);
    await sendOTP(currentEmail);
  });

  // ============================================
  // Navigation
  // ============================================
  backToEmail.addEventListener('click', () => {
    switchStep('email');
    clearTimers();
    clearOTPInputs();
    hideAlert(otpAlert);
  });

  function switchStep(step) {
    if (step === 'otp') {
      stepEmail.classList.remove('active');
      stepOtp.classList.add('active');
    } else {
      stepOtp.classList.remove('active');
      stepEmail.classList.add('active');
      emailInput.focus();
    }
  }

  // ============================================
  // Helper Functions
  // ============================================

  function getOTPValue() {
    return [...otpDigits].map((d) => d.value).join('');
  }

  function clearOTPInputs() {
    otpDigits.forEach((d) => {
      d.value = '';
      d.classList.remove('filled', 'error');
    });
    verifyOtpBtn.disabled = true;
    otpDigits[0].focus();
  }

  function markOTPError() {
    otpDigits.forEach((d) => {
      d.classList.add('error');
    });
  }

  function updateVerifyButton() {
    const otp = getOTPValue();
    verifyOtpBtn.disabled = otp.length !== 6;
  }

  function clearTimers() {
    clearInterval(countdownInterval);
    clearInterval(cooldownInterval);
  }

  function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

  function setLoading(btn, loading) {
    if (loading) {
      btn.classList.add('btn-loading');
      btn.disabled = true;
    } else {
      btn.classList.remove('btn-loading');
      btn.disabled = false;
    }
  }

  // ---- Alert Messages ----
  function showAlert(el, message, type) {
    const iconMap = {
      error: '❌',
      success: '✅',
      warning: '⚠️',
    };

    el.className = `alert alert-${type}`;
    el.innerHTML = `<span class="alert-icon">${iconMap[type]}</span><span>${message}</span>`;
    el.classList.remove('hidden');
  }

  function hideAlert(el) {
    el.classList.add('hidden');
    el.innerHTML = '';
  }

  // ---- Toast Notifications ----
  function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    const iconMap = {
      success: '✅',
      error: '❌',
      info: 'ℹ️',
    };

    toast.className = `toast toast-${type}`;
    toast.innerHTML = `<span>${iconMap[type]}</span><span>${message}</span>`;
    toastContainer.appendChild(toast);

    // Remove after animation
    setTimeout(() => {
      if (toast.parentNode) {
        toast.remove();
      }
    }, 4000);
  }
})();
