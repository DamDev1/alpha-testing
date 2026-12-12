'use client';

import React, { useRef } from 'react';

interface OtpCodeInputProps {
  value: string;
  onChange: (nextValue: string) => void;
  disabled?: boolean;
  idPrefix?: string;
}

export default function OtpCodeInput({
  value,
  onChange,
  disabled = false,
  idPrefix = 'otp-digit',
}: OtpCodeInputProps) {
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length: 6 }, (_, i) => value[i] ?? '');

  function updateDigitAt(index: number, char: string) {
    const clean = char.replace(/\D/g, '');
    if (!clean) {
      const next = digits.map((d, i) => (i === index ? '' : d)).join('');
      onChange(next);
      return;
    }

    if (clean.length > 1) {
      const merged = (value.slice(0, index) + clean).slice(0, 6);
      onChange(merged);
      const focusIdx = Math.min(5, index + clean.length - 1);
      inputRefs.current[focusIdx]?.focus();
      return;
    }

    const nextDigits = [...digits];
    nextDigits[index] = clean[0];
    onChange(nextDigits.join(''));
    if (index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  }

  function handleKeyDown(index: number, e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Backspace') {
      if (digits[index]) {
        e.preventDefault();
        const nextDigits = [...digits];
        nextDigits[index] = '';
        onChange(nextDigits.join(''));
      } else if (index > 0) {
        e.preventDefault();
        const nextDigits = [...digits];
        nextDigits[index - 1] = '';
        onChange(nextDigits.join(''));
        inputRefs.current[index - 1]?.focus();
      }
      return;
    }
    if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 5) {
      e.preventDefault();
      inputRefs.current[index + 1]?.focus();
    }
  }

  function handlePaste(e: React.ClipboardEvent<HTMLInputElement>) {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    e.preventDefault();
    onChange(pasted);
    const focusIdx = Math.min(5, Math.max(0, pasted.length - 1));
    inputRefs.current[focusIdx]?.focus();
  }

  return (
    <div className="grid grid-cols-6 gap-2 sm:gap-2.5" role="group" aria-label="6-digit verification code">
      {digits.map((digit, index) => (
        <input
          key={index}
          ref={(el) => {
            inputRefs.current[index] = el;
          }}
          id={`${idPrefix}-${index}`}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={6}
          autoComplete={index === 0 ? 'one-time-code' : 'off'}
          aria-label={`Digit ${index + 1}`}
          value={digit}
          disabled={disabled}
          onChange={(e) => updateDigitAt(index, e.target.value)}
          onKeyDown={(e) => handleKeyDown(index, e)}
          onPaste={handlePaste}
          className={`h-12 w-full rounded-xl border text-center font-mono text-lg font-extrabold text-[#111614] outline-none transition-all duration-200 focus:border-[#0B5B37] focus:bg-white focus:ring-2 focus:ring-[#0B5B37]/20 disabled:opacity-50 ${
            digit
              ? 'border-[#0B5B37]/50 bg-[#E3F1E8]/45'
              : 'border-[#DFD9CB] bg-[#FAF7F0]/75'
          }`}
        />
      ))}
    </div>
  );
}
