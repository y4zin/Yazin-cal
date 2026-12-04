'use client';

import { useState, useCallback, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import {
  Lock,
  Unlock,
  Shield,
  CreditCard,
  CheckCircle2,
  Delete,
  History,
  Trash2,
  Copy,
  Check,
  Crown,
  Sparkles,
  Receipt,
  AlertCircle,
  FileText,
  Scale,
  Calculator,
} from 'lucide-react';

type CardBrand = 'mada' | 'visa' | 'mastercard' | 'amex' | 'unknown';
type PlanType = 'single' | 'pro';

interface HistoryItem {
  id: string;
  expression: string;
  result: string;
  timestamp: string;
  plan: PlanType;
}

interface ReceiptData {
  reference: string;
  date: string;
  last4: string;
  brand: CardBrand;
  amount: string;
  planLabel: string;
}

const MADA_BINS = [
  '440647', '440795', '446404', '457865', '484783', '486094', '489318', '489319',
  '504300', '508160', '529415', '535825', '543085', '549760', '554180', '588845',
  '636120', '968201', '968202', '968203', '968204', '968205', '968206', '968207',
  '968208', '968209', '968211', '417633', '468540', '468541', '468542', '468543',
  '409201', '458456', '483010', '483011', '483012', '422817', '422818', '422819',
  '428671', '428672', '428673', '432328', '434107', '439954', '440533', '445564',
  '446393', '446672', '455036', '455708', '457997', '462220', '486095', '486096',
  '513213', '520058', '521076', '524130', '524514', '529741', '530060', '530906',
  '531095', '531196', '532013', '535989', '536023', '537767', '539931', '543357',
  '549799', '557606', '558563', '585265', '588846', '588847', '588848', '588849',
  '588850', '588851', '588982', '588983', '589005', '589206', '604906', '605141',
];

function detectCardBrand(digits: string): CardBrand {
  if (!digits) return 'unknown';
  if (digits.length >= 6 && MADA_BINS.includes(digits.slice(0, 6))) return 'mada';
  if (/^3[47]/.test(digits)) return 'amex';
  if (/^4/.test(digits)) return 'visa';
  if (/^(5[1-5]|222[1-9]|22[3-9]\d|2[3-6]\d{2}|27[01]\d|2720)/.test(digits)) return 'mastercard';
  return 'unknown';
}

function luhnCheck(digits: string): boolean {
  let sum = 0;
  let shouldDouble = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let d = parseInt(digits.charAt(i), 10);
    if (Number.isNaN(d)) return false;
    if (shouldDouble) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    shouldDouble = !shouldDouble;
  }
  return sum % 10 === 0;
}

function formatCardNumber(value: string, brand: CardBrand): string {
  const digits = value.replace(/\D/g, '').slice(0, brand === 'amex' ? 15 : 16);
  if (brand === 'amex') {
    const p1 = digits.slice(0, 4);
    const p2 = digits.slice(4, 10);
    const p3 = digits.slice(10, 15);
    return [p1, p2, p3].filter(Boolean).join(' ');
  }
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
}

function formatExpiry(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 4);
  if (digits.length >= 3) {
    return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  }
  return digits;
}

function formatNumberWithCommas(numStr: string): string {
  if (!numStr || numStr === 'خطأ') return numStr;
  const isNeg = numStr.startsWith('-');
  const unsigned = isNeg ? numStr.slice(1) : numStr;
  const [intPart, decPart] = unsigned.split('.');
  const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const sign = isNeg ? '-' : '';
  if (numStr.includes('.')) {
    return `${sign}${formattedInt}.${decPart ?? ''}`;
  }
  return `${sign}${formattedInt}`;
}

function formatExpressionDisplay(expr: string): string {
  return expr
    .split(' ')
    .map((part) => (/^-?\d+(\.\d*)?$/.test(part) ? formatNumberWithCommas(part) : part))
    .join(' ');
}

function evaluateExpression(expr: string): string {
  const normalized = expr.replace(/×/g, '*').replace(/÷/g, '/').replace(/,/g, '').trim();
  const tokens: string[] = [];
  let i = 0;
  while (i < normalized.length) {
    const ch = normalized[i];
    if (ch === ' ') {
      i++;
      continue;
    }
    if (
      /[0-9.]/.test(ch) ||
      (ch === '-' && (tokens.length === 0 || ['+', '-', '*', '/', '%'].includes(tokens[tokens.length - 1])))
    ) {
      let num = ch;
      i++;
      while (i < normalized.length && /[0-9.]/.test(normalized[i])) {
        num += normalized[i];
        i++;
      }
      tokens.push(num);
    } else if (['+', '-', '*', '/', '%'].includes(ch)) {
      tokens.push(ch);
      i++;
    } else {
      return 'خطأ';
    }
  }
  if (tokens.length === 0) return '0';

  const output: (number | string)[] = [];
  const ops: string[] = [];
  const prec: Record<string, number> = { '+': 1, '-': 1, '*': 2, '/': 2, '%': 2 };

  for (const t of tokens) {
    if (!['+', '-', '*', '/', '%'].includes(t)) {
      const n = parseFloat(t);
      if (Number.isNaN(n)) return 'خطأ';
      output.push(n);
    } else {
      while (ops.length > 0 && prec[ops[ops.length - 1]] >= prec[t]) {
        output.push(ops.pop()!);
      }
      ops.push(t);
    }
  }
  while (ops.length > 0) output.push(ops.pop()!);

  const stack: number[] = [];
  for (const item of output) {
    if (typeof item === 'number') {
      stack.push(item);
    } else {
      const b = stack.pop();
      const a = stack.pop();
      if (a === undefined || b === undefined) return 'خطأ';
      if (item === '+') stack.push(a + b);
      else if (item === '-') stack.push(a - b);
      else if (item === '*') stack.push(a * b);
      else if (item === '/') {
        if (b === 0) return 'خطأ';
        stack.push(a / b);
      } else if (item === '%') {
        if (b === 0) return 'خطأ';
        stack.push(a % b);
      }
    }
  }
  if (stack.length !== 1 || !Number.isFinite(stack[0])) return 'خطأ';
  const rounded = Number(stack[0].toPrecision(12));
  return String(rounded);
}

const BRAND_LABELS: Record<CardBrand, { name: string; badgeClass: string }> = {
  mada: { name: 'مدى Mada', badgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' },
  visa: { name: 'Visa', badgeClass: 'bg-blue-500/20 text-blue-300 border-blue-500/40' },
  mastercard: { name: 'Mastercard', badgeClass: 'bg-orange-500/20 text-orange-300 border-orange-500/40' },
  amex: { name: 'Amex', badgeClass: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40' },
  unknown: { name: 'بطاقة بنكية', badgeClass: 'bg-zinc-700/50 text-zinc-300 border-zinc-600' },
};

export default function CalculatorPage() {
  const [expression, setExpression] = useState<string>('');
  const [currentInput, setCurrentInput] = useState<string>('0');
  const [result, setResult] = useState<string | null>(null);
  const [isResultLocked, setIsResultLocked] = useState<boolean>(false);
  const [hasSingleUnlock, setHasSingleUnlock] = useState<boolean>(false);
  const [isPro, setIsPro] = useState<boolean>(false);
  const [history, setHistory] = useState<HistoryItem[]>([]);

  const [paymentOpen, setPaymentOpen] = useState<boolean>(false);
  const [historyOpen, setHistoryOpen] = useState<boolean>(false);
  const [termsOpen, setTermsOpen] = useState<boolean>(false);
  const [privacyOpen, setPrivacyOpen] = useState<boolean>(false);

  const [selectedPlan, setSelectedPlan] = useState<PlanType>('single');
  const [cardNumber, setCardNumber] = useState<string>('');
  const [expiry, setExpiry] = useState<string>('');
  const [cvv, setCvv] = useState<string>('');
  const [cardName, setCardName] = useState<string>('');
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);
  const [copiedReceipt, setCopiedReceipt] = useState<boolean>(false);

  useEffect(() => {
    try {
      const savedPro = localStorage.getItem('calcpay_pro_active');
      if (savedPro === 'true') setIsPro(true);
      const savedHistory = localStorage.getItem('calcpay_history');
      if (savedHistory) {
        const parsed = JSON.parse(savedHistory) as HistoryItem[];
        if (Array.isArray(parsed)) setHistory(parsed);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('calcpay_pro_active', isPro ? 'true' : 'false');
    } catch {
      // ignore storage errors
    }
  }, [isPro]);

  useEffect(() => {
    try {
      localStorage.setItem('calcpay_history', JSON.stringify(history));
    } catch {
      // ignore storage errors
    }
  }, [history]);

  const cardDigits = useMemo(() => cardNumber.replace(/\D/g, ''), [cardNumber]);
  const cardBrand = useMemo(() => detectCardBrand(cardDigits), [cardDigits]);

  const addHistoryEntry = useCallback((expr: string, res: string, plan: PlanType) => {
    const item: HistoryItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      expression: expr,
      result: res,
      timestamp: new Date().toLocaleString('ar-SA', {
        hour: '2-digit',
        minute: '2-digit',
        day: '2-digit',
        month: 'short',
      }),
      plan,
    };
    setHistory((prev) => [item, ...prev].slice(0, 50));
  }, []);

  const handleDigit = useCallback(
    (digit: string) => {
      if (result !== null || isResultLocked) {
        setExpression('');
        setCurrentInput(digit === '.' ? '0.' : digit);
        setResult(null);
        setIsResultLocked(false);
        setHasSingleUnlock(false);
        return;
      }
      setCurrentInput((prev) => {
        if (digit === '.') {
          if (prev.includes('.')) return prev;
          return `${prev}.`;
        }
        if (prev === '0') return digit;
        if (prev.replace(/\D/g, '').length >= 15) return prev;
        return `${prev}${digit}`;
      });
    },
    [result, isResultLocked]
  );

  const handleOperator = useCallback(
    (op: string) => {
      const displayOp = op === '*' ? '×' : op === '/' ? '÷' : op;
      if (isResultLocked) {
        setIsResultLocked(false);
        setHasSingleUnlock(false);
        setExpression(`${currentInput} ${displayOp} `);
        setCurrentInput('0');
        return;
      }
      if (result !== null) {
        const base = result === 'خطأ' ? '0' : result;
        setExpression(`${base} ${displayOp} `);
        setCurrentInput('0');
        setResult(null);
        setHasSingleUnlock(false);
        return;
      }
      setExpression((prev) => {
        if (!prev) return `${currentInput} ${displayOp} `;
        if (currentInput === '0' && /[+\-×÷%]\s$/.test(prev)) {
          return `${prev.slice(0, -3)} ${displayOp} `;
        }
        return `${prev}${currentInput} ${displayOp} `;
      });
      setCurrentInput('0');
    },
    [currentInput, result, isResultLocked]
  );

  const handleBackspace = useCallback(() => {
    if (result !== null || isResultLocked) {
      setResult(null);
      setIsResultLocked(false);
      return;
    }
    setCurrentInput((prev) => {
      if (prev.length <= 1 || (prev.length === 2 && prev.startsWith('-'))) {
        return '0';
      }
      return prev.slice(0, -1);
    });
  }, [result, isResultLocked]);

  const handleClear = useCallback(() => {
    setExpression('');
    setCurrentInput('0');
    setResult(null);
    setIsResultLocked(false);
    setHasSingleUnlock(false);
  }, []);

  const handleToggleSign = useCallback(() => {
    if (isResultLocked) return;
    setCurrentInput((prev) => {
      if (prev === '0') return '0';
      return prev.startsWith('-') ? prev.slice(1) : `-${prev}`;
    });
  }, [isResultLocked]);

  const handleEquals = useCallback(() => {
    const fullExpr = expression ? `${expression}${currentInput}` : currentInput;
    if (!fullExpr.trim()) return;

    if (isPro || hasSingleUnlock) {
      const computed = evaluateExpression(fullExpr);
      setExpression(fullExpr);
      setResult(computed);
      setIsResultLocked(false);
      addHistoryEntry(fullExpr, computed, isPro ? 'pro' : 'single');
      if (hasSingleUnlock && !isPro) {
        setHasSingleUnlock(false);
      }
    } else {
      setExpression(fullExpr);
      setResult(null);
      setIsResultLocked(true);
      setReceipt(null);
      setFormErrors({});
      setPaymentOpen(true);
    }
  }, [expression, currentInput, isPro, hasSingleUnlock, addHistoryEntry]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (paymentOpen || historyOpen || termsOpen || privacyOpen) return;
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      if (/^[0-9.]$/.test(e.key)) {
        e.preventDefault();
        handleDigit(e.key);
      } else if (['+', '-', '*', '/', '%'].includes(e.key)) {
        e.preventDefault();
        handleOperator(e.key);
      } else if (e.key === 'Enter' || e.key === '=') {
        e.preventDefault();
        handleEquals();
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        handleClear();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    paymentOpen,
    historyOpen,
    termsOpen,
    privacyOpen,
    handleDigit,
    handleOperator,
    handleEquals,
    handleBackspace,
    handleClear,
  ]);

  const handleCardNumberChange = (val: string) => {
    const raw = val.replace(/\D/g, '');
    const detected = detectCardBrand(raw);
    setCardNumber(formatCardNumber(raw, detected));
    if (formErrors.cardNumber) setFormErrors((p) => ({ ...p, cardNumber: '' }));
  };

  const handleExpiryChange = (val: string) => {
    setExpiry(formatExpiry(val));
    if (formErrors.expiry) setFormErrors((p) => ({ ...p, expiry: '' }));
  };

  const handleCvvChange = (val: string) => {
    const maxLen = cardBrand === 'amex' ? 4 : 3;
    setCvv(val.replace(/\D/g, '').slice(0, maxLen));
    if (formErrors.cvv) setFormErrors((p) => ({ ...p, cvv: '' }));
  };

  const handleFillTestData = () => {
    setCardNumber('4242 4242 4242 4242');
    setExpiry('12/28');
    setCvv('424');
    setCardName('TARIQ ALMANSOUR');
    setFormErrors({});
  };

  const validatePayment = (): boolean => {
    const errors: Record<string, string> = {};
    const expectedLen = cardBrand === 'amex' ? 15 : 16;
    if (cardDigits.length !== expectedLen || !luhnCheck(cardDigits)) {
      errors.cardNumber = 'رقم البطاقة غير صالح. تأكد من صحة الأرقام.';
    }

    const expMatch = expiry.match(/^(\d{2})\/(\d{2})$/);
    if (!expMatch) {
      errors.expiry = 'أدخل تاريخ انتهاء بصيغة MM/YY.';
    } else {
      const month = parseInt(expMatch[1], 10);
      const year = 2000 + parseInt(expMatch[2], 10);
      const now = new Date();
      const currentMonth = now.getMonth() + 1;
      const currentYear = now.getFullYear();
      if (month < 1 || month > 12) {
        errors.expiry = 'الشهر يجب أن يكون بين 01 و 12.';
      } else if (year < currentYear || (year === currentYear && month < currentMonth)) {
        errors.expiry = 'البطاقة منتهية الصلاحية.';
      }
    }

    const expectedCvv = cardBrand === 'amex' ? 4 : 3;
    if (cvv.length !== expectedCvv) {
      errors.cvv = `رمز الأمان يجب أن يكون ${expectedCvv} أرقام.`;
    }

    if (cardName.trim().length < 3 || !/^[a-zA-Z\u0600-\u06FF\s'-]+$/.test(cardName.trim())) {
      errors.cardName = 'يرجى إدخال اسم حامل البطاقة بشكل صحيح.';
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handlePaymentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validatePayment()) return;

    setIsProcessing(true);
    setTimeout(() => {
      const refCode = `TXN-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
      const nowStr = new Date().toLocaleString('ar-SA', {
        year: 'numeric',
        month: 'short',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      });
      const amount = selectedPlan === 'pro' ? '$9.99' : '$0.99';
      const planLabel = selectedPlan === 'pro' ? 'اشتراك Pro غير محدود' : 'فتح نتيجة عملية واحدة';

      setReceipt({
        reference: refCode,
        date: nowStr,
        last4: cardDigits.slice(-4),
        brand: cardBrand,
        amount,
        planLabel,
      });

      if (selectedPlan === 'pro') {
        setIsPro(true);
      } else {
        setHasSingleUnlock(true);
      }

      if (expression) {
        const computed = evaluateExpression(expression);
        setResult(computed);
        setIsResultLocked(false);
        addHistoryEntry(expression, computed, selectedPlan);
        if (selectedPlan === 'single') {
          setHasSingleUnlock(false);
        }
      }

      setIsProcessing(false);
    }, 800);
  };

  const handleCopyReceipt = async () => {
    if (!receipt) return;
    const text = [
      'إيصال دفع إلكتروني',
      `المرجع: ${receipt.reference}`,
      `التاريخ: ${receipt.date}`,
      `الباقة: ${receipt.planLabel}`,
      `المبلغ: ${receipt.amount}`,
      `البطاقة: ${BRAND_LABELS[receipt.brand].name} •••• ${receipt.last4}`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedReceipt(true);
      setTimeout(() => setCopiedReceipt(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDowngradeToFree = () => {
    setIsPro(false);
    setHasSingleUnlock(false);
    setResult(null);
    setIsResultLocked(false);
  };

  const calcButtons = [
    { label: 'AC', type: 'action', onClick: handleClear },
    { label: '⌫', type: 'action', onClick: handleBackspace, isBackspace: true },
    { label: '%', type: 'op', onClick: () => handleOperator('%') },
    { label: '÷', type: 'op', onClick: () => handleOperator('/') },
    { label: '7', type: 'num', onClick: () => handleDigit('7') },
    { label: '8', type: 'num', onClick: () => handleDigit('8') },
    { label: '9', type: 'num', onClick: () => handleDigit('9') },
    { label: '×', type: 'op', onClick: () => handleOperator('*') },
    { label: '4', type: 'num', onClick: () => handleDigit('4') },
    { label: '5', type: 'num', onClick: () => handleDigit('5') },
    { label: '6', type: 'num', onClick: () => handleDigit('6') },
    { label: '-', type: 'op', onClick: () => handleOperator('-') },
    { label: '1', type: 'num', onClick: () => handleDigit('1') },
    { label: '2', type: 'num', onClick: () => handleDigit('2') },
    { label: '3', type: 'num', onClick: () => handleDigit('3') },
    { label: '+', type: 'op', onClick: () => handleOperator('+') },
    { label: '±', type: 'action', onClick: handleToggleSign },
    { label: '0', type: 'num', onClick: () => handleDigit('0') },
    { label: '.', type: 'num', onClick: () => handleDigit('.') },
    { label: '=', type: 'equals', onClick: handleEquals },
  ];

  return (
    <div dir="rtl" className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col">
      <header className="border-b border-zinc-800/80 bg-zinc-900/60 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-5xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <Calculator className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-white">حاسبة الدفع الذكية</h1>
              <p className="text-xs text-zinc-400">دقة حسابية محمية ببوابة دفع متكاملة</p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {isPro ? (
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-amber-500/15 text-amber-300 border border-amber-500/30">
                  <Crown className="w-3.5 h-3.5" />
                  اشتراك Pro مفعّل
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleDowngradeToFree}
                  className="h-8 text-xs border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-300"
                >
                  العودة للوضع المجاني
                </Button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-zinc-800 text-zinc-300 border border-zinc-700">
                  <Lock className="w-3.5 h-3.5 text-zinc-400" />
                  الوضع المجاني
                </span>
                <Button
                  size="sm"
                  onClick={() => {
                    setSelectedPlan('pro');
                    setReceipt(null);
                    setFormErrors({});
                    setPaymentOpen(true);
                  }}
                  className="h-8 text-xs bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold"
                >
                  <Sparkles className="w-3.5 h-3.5 ml-1" />
                  ترقية إلى Pro
                </Button>
              </div>
            )}

            <Button
              variant="outline"
              size="sm"
              onClick={() => setHistoryOpen(true)}
              className="h-8 text-xs border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-200"
            >
              <History className="w-3.5 h-3.5 ml-1.5" />
              سجل العمليات
              {history.length > 0 && (
                <span className="mr-1.5 px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px]">
                  {history.length}
                </span>
              )}
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md bg-zinc-900/90 border border-zinc-800 rounded-3xl p-5 shadow-2xl shadow-black/60"
        >
          <div className="flex items-center justify-between mb-3 text-xs">
            <span className="text-zinc-400 flex items-center gap-1.5">
              {isPro ? (
                <>
                  <Unlock className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-emerald-400">النتائج مفتوحة غير محدودة</span>
                </>
              ) : (
                <>
                  <Lock className="w-3.5 h-3.5 text-amber-400" />
                  <span>إظهار النتيجة يتطلب الدفع</span>
                </>
              )}
            </span>
            <span className="text-zinc-500">لوحة المفاتيح مدعومة</span>
          </div>

          <div
            dir="ltr"
            className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4 mb-4 min-h-[116px] flex flex-col justify-between text-right overflow-hidden"
          >
            <div className="text-xs text-zinc-400 truncate min-h-[18px]">
              {expression ? formatExpressionDisplay(expression) : '\u00A0'}
            </div>

            <AnimatePresence mode="wait">
              {isResultLocked ? (
                <motion.div
                  key="locked"
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0 }}
                  className="flex items-center justify-between gap-2 pt-2"
                >
                  <Button
                    size="sm"
                    onClick={() => {
                      setReceipt(null);
                      setFormErrors({});
                      setPaymentOpen(true);
                    }}
                    className="bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold text-xs h-8"
                  >
                    <Lock className="w-3.5 h-3.5 mr-1" />
                    ادفع لإظهار النتيجة
                  </Button>
                  <div className="text-2xl font-bold tracking-widest text-amber-400/90 select-none">
                    •••.••
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key="value"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="text-3xl sm:text-4xl font-bold tracking-tight text-white truncate pt-1"
                >
                  {result !== null
                    ? formatNumberWithCommas(result)
                    : formatNumberWithCommas(currentInput)}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div dir="ltr" className="grid grid-cols-4 gap-2.5">
            {calcButtons.map((btn) => {
              const baseClass =
                btn.type === 'equals'
                  ? 'bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold'
                  : btn.type === 'op'
                  ? 'bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/25 font-semibold'
                  : btn.type === 'action'
                  ? 'bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-medium'
                  : 'bg-zinc-800/60 hover:bg-zinc-700/80 text-white font-semibold';

              return (
                <Button
                  key={btn.label}
                  type="button"
                  onClick={btn.onClick}
                  className={`h-14 rounded-2xl text-lg transition-transform active:scale-95 ${baseClass}`}
                >
                  {btn.isBackspace ? <Delete className="w-5 h-5" /> : btn.label}
                </Button>
              );
            })}
          </div>
        </motion.div>
      </main>

      <footer className="border-t border-zinc-800/80 bg-zinc-900/40 py-4 px-4">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-3 text-xs text-zinc-400">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-emerald-400" />
            <span>بوابة دفع مشفّرة ومحاكاة فورية للعمليات الحسابية</span>
          </div>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setTermsOpen(true)}
              className="hover:text-white transition-colors inline-flex items-center gap-1 cursor-pointer"
            >
              <Scale className="w-3.5 h-3.5" />
              شروط الخدمة
            </button>
            <button
              type="button"
              onClick={() => setPrivacyOpen(true)}
              className="hover:text-white transition-colors inline-flex items-center gap-1 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              سياسة الخصوصية
            </button>
          </div>
        </div>
      </footer>

      <Dialog open={paymentOpen} onOpenChange={setPaymentOpen}>
        <DialogContent dir="rtl" className="bg-zinc-900 border-zinc-800 text-zinc-100 max-w-md">
          <DialogHeader className="text-right">
            <DialogTitle className="flex items-center gap-2 text-lg">
              {receipt ? (
                <>
                  <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                  تم الدفع بنجاح
                </>
              ) : (
                <>
                  <CreditCard className="w-5 h-5 text-emerald-400" />
                  إتمام الدفع لإظهار النتيجة
                </>
              )}
            </DialogTitle>
            <DialogDescription className="text-zinc-400 text-xs">
              {receipt
                ? 'تم فك قفل العملية الحسابية وإصدار إيصال الدفع.'
                : 'لا تظهر نتيجة أي عملية حسابية بدون إتمام الدفع أو تفعيل اشتراك Pro.'}
            </DialogDescription>
          </DialogHeader>

          {receipt ? (
            <div className="space-y-4 pt-2">
              {result !== null && (
                <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-2xl p-4 text-center">
                  <div className="text-xs text-emerald-300 mb-1">النتيجة الحقيقية للعملية</div>
                  <div dir="ltr" className="text-3xl font-bold text-white">
                    {formatNumberWithCommas(result)}
                  </div>
                </div>
              )}

              <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4 space-y-2.5 text-xs">
                <div className="flex items-center justify-between text-zinc-400">
                  <span className="flex items-center gap-1.5">
                    <Receipt className="w-4 h-4 text-emerald-400" />
                    إيصال الدفع
                  </span>
                  <span dir="ltr" className="font-mono text-zinc-200">{receipt.reference}</span>
                </div>
                <Separator className="bg-zinc-800" />
                <div className="flex justify-between">
                  <span className="text-zinc-400">التاريخ</span>
                  <span className="text-zinc-200">{receipt.date}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-400">الباقة</span>
                  <span className="text-zinc-200">{receipt.planLabel}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-400">البطاقة</span>
                  <span dir="ltr" className="text-zinc-200">
                    {BRAND_LABELS[receipt.brand].name} •••• {receipt.last4}
                  </span>
                </div>
                <div className="flex justify-between font-semibold text-sm pt-1">
                  <span className="text-zinc-300">المبلغ المدفوع</span>
                  <span className="text-emerald-400">{receipt.amount}</span>
                </div>
              </div>

              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleCopyReceipt}
                  className="flex-1 border-zinc-700 bg-zinc-800 hover:bg-zinc-700 text-zinc-100"
                >
                  {copiedReceipt ? (
                    <>
                      <Check className="w-4 h-4 ml-1.5 text-emerald-400" />
                      تم نسخ الإيصال
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4 ml-1.5" />
                      نسخ الإيصال
                    </>
                  )}
                </Button>
                <Button
                  type="button"
                  onClick={() => setPaymentOpen(false)}
                  className="flex-1 bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold"
                >
                  إغلاق
                </Button>
              </div>
            </div>
          ) : (
            <form onSubmit={handlePaymentSubmit} className="space-y-4 pt-1">
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setSelectedPlan('single')}
                  className={`p-3 rounded-xl border text-right transition-all cursor-pointer ${
                    selectedPlan === 'single'
                      ? 'bg-emerald-500/15 border-emerald-500 text-white'
                      : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:border-zinc-700'
                  }`}
                >
                  <div className="text-xs font-semibold">عملية واحدة</div>
                  <div className="text-lg font-bold text-emerald-400 mt-0.5">$0.99</div>
                  <div className="text-[11px] text-zinc-400">تُقفل العملية التالية مجدداً</div>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedPlan('pro')}
                  className={`p-3 rounded-xl border text-right transition-all cursor-pointer ${
                    selectedPlan === 'pro'
                      ? 'bg-amber-500/15 border-amber-500 text-white'
                      : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:border-zinc-700'
                  }`}
                >
                  <div className="text-xs font-semibold flex items-center gap-1">
                    <Crown className="w-3.5 h-3.5 text-amber-400" />
                    اشتراك Pro
                  </div>
                  <div className="text-lg font-bold text-amber-400 mt-0.5">$9.99/شهر</div>
                  <div className="text-[11px] text-zinc-400">عمليات غير محدودة</div>
                </button>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-xs text-zinc-400">بيانات البطاقة البنكية</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleFillTestData}
                  className="h-7 text-xs text-emerald-400 hover:text-emerald-300 hover:bg-emerald-500/10"
                >
                  تعبئة بيانات تجريبية
                </Button>
              </div>

              <div className="space-y-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <Label htmlFor="cardNumber" className="text-xs text-zinc-300">
                      رقم البطاقة
                    </Label>
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full border ${BRAND_LABELS[cardBrand].badgeClass}`}
                    >
                      {BRAND_LABELS[cardBrand].name}
                    </span>
                  </div>
                  <Input
                    id="cardNumber"
                    dir="ltr"
                    inputMode="numeric"
                    placeholder="4242 4242 4242 4242"
                    value={cardNumber}
                    onChange={(e) => handleCardNumberChange(e.target.value)}
                    className="bg-zinc-950 border-zinc-800 text-white font-mono"
                  />
                  {formErrors.cardNumber && (
                    <p className="text-[11px] text-red-400 mt-1 flex items-center gap-1">
                      <AlertCircle className="w-3 h-3" />
                      {formErrors.cardNumber}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="expiry" className="text-xs text-zinc-300 mb-1 block">
                      تاريخ الانتهاء
                    </Label>
                    <Input
                      id="expiry"
                      dir="ltr"
                      inputMode="numeric"
                      placeholder="MM/YY"
                      value={expiry}
                      onChange={(e) => handleExpiryChange(e.target.value)}
                      className="bg-zinc-950 border-zinc-800 text-white font-mono"
                    />
                    {formErrors.expiry && (
                      <p className="text-[11px] text-red-400 mt-1">{formErrors.expiry}</p>
                    )}
                  </div>
                  <div>
                    <Label htmlFor="cvv" className="text-xs text-zinc-300 mb-1 block">
                      رمز الأمان (CVV)
                    </Label>
                    <Input
                      id="cvv"
                      dir="ltr"
                      inputMode="numeric"
                      placeholder={cardBrand === 'amex' ? '1234' : '123'}
                      value={cvv}
                      onChange={(e) => handleCvvChange(e.target.value)}
                      className="bg-zinc-950 border-zinc-800 text-white font-mono"
                    />
                    {formErrors.cvv && (
                      <p className="text-[11px] text-red-400 mt-1">{formErrors.cvv}</p>
                    )}
                  </div>
                </div>

                <div>
                  <Label htmlFor="cardName" className="text-xs text-zinc-300 mb-1 block">
                    اسم حامل البطاقة
                  </Label>
                  <Input
                    id="cardName"
                    dir="ltr"
                    placeholder="FULL NAME"
                    value={cardName}
                    onChange={(e) => {
                      setCardName(e.target.value);
                      if (formErrors.cardName) setFormErrors((p) => ({ ...p, cardName: '' }));
                    }}
                    className="bg-zinc-950 border-zinc-800 text-white"
                  />
                  {formErrors.cardName && (
                    <p className="text-[11px] text-red-400 mt-1">{formErrors.cardName}</p>
                  )}
                </div>
              </div>

              <Button
                type="submit"
                disabled={isProcessing}
                className="w-full h-11 bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold rounded-xl"
              >
                {isProcessing
                  ? 'جاري التحقق وإتمام الدفع...'
                  : `ادفع الآن ${selectedPlan === 'pro' ? '$9.99' : '$0.99'}`}
              </Button>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={historyOpen} onOpenChange={setHistoryOpen}>
        <DialogContent dir="rtl" className="bg-zinc-900 border-zinc-800 text-zinc-100 max-w-md">
          <DialogHeader className="text-right">
            <DialogTitle className="flex items-center justify-between">
              <span className="flex items-center gap-2">
                <History className="w-5 h-5 text-emerald-400" />
                سجل العمليات الحسابية
              </span>
              {history.length > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setHistory([])}
                  className="text-xs text-red-400 hover:text-red-300 hover:bg-red-500/10 h-7"
                >
                  <Trash2 className="w-3.5 h-3.5 ml-1" />
                  مسح السجل
                </Button>
              )}
            </DialogTitle>
            <DialogDescription className="text-zinc-400 text-xs">
              تُحفظ هنا جميع العمليات التي تم دفع قيمتها أو تنفيذها ضمن اشتراك Pro.
            </DialogDescription>
          </DialogHeader>

          <div className="max-h-80 overflow-y-auto space-y-2 pt-2">
            {history.length === 0 ? (
              <div className="text-center py-8 text-xs text-zinc-500">
                لا توجد عمليات مسجلة بعد.
              </div>
            ) : (
              history.map((item) => (
                <div
                  key={item.id}
                  className="bg-zinc-950 border border-zinc-800 rounded-xl p-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div dir="ltr" className="text-xs text-zinc-400 truncate text-right">
                      {formatExpressionDisplay(item.expression)}
                    </div>
                    <div dir="ltr" className="text-base font-bold text-emerald-400 truncate text-right">
                      = {formatNumberWithCommas(item.result)}
                    </div>
                  </div>
                  <div className="text-left shrink-0">
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full border ${
                        item.plan === 'pro'
                          ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                          : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                      }`}
                    >
                      {item.plan === 'pro' ? 'Pro' : 'عملية'}
                    </span>
                    <div className="text-[10px] text-zinc-500 mt-1">{item.timestamp}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={termsOpen} onOpenChange={setTermsOpen}>
        <DialogContent dir="rtl" className="bg-zinc-900 border-zinc-800 text-zinc-100 max-w-md">
          <DialogHeader className="text-right">
            <DialogTitle className="flex items-center gap-2">
              <Scale className="w-5 h-5 text-emerald-400" />
              شروط الخدمة
            </DialogTitle>
            <DialogDescription className="text-zinc-400 text-xs">
              الضوابط المنظمة لاستخدام حاسبة الدفع الذكية
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-xs text-zinc-300 leading-relaxed">
            <p>1. لا يتم عرض أي نتيجة حسابية إلا بعد إتمام الدفع لعملية واحدة أو تفعيل باقة Pro.</p>
            <p>2. الدفع لعملية واحدة يتيح كشف نتيجة العملية الحالية فقط، وتُقفل العملية التالية تلقائياً.</p>
            <p>3. اشتراك Pro يمنحك وصولاً غير محدود مع إمكانية العودة للوضع المجاني في أي وقت.</p>
            <p>4. نموذج الدفع الحالي يعمل للتحقق التجريبي من صحة البطاقات دون خصم مبالغ حقيقية.</p>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={privacyOpen} onOpenChange={setPrivacyOpen}>
        <DialogContent dir="rtl" className="bg-zinc-900 border-zinc-800 text-zinc-100 max-w-md">
          <DialogHeader className="text-right">
            <DialogTitle className="flex items-center gap-2">
              <FileText className="w-5 h-5 text-emerald-400" />
              سياسة الخصوصية
            </DialogTitle>
            <DialogDescription className="text-zinc-400 text-xs">
              كيفية التعامل مع بيانات العمليات وسجل الحسابات
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-xs text-zinc-300 leading-relaxed">
            <p>1. يتم حفظ حالة اشتراك Pro وسجل العمليات محلياً داخل متصفحك فقط.</p>
            <p>2. لا يتم تخزين أو إرسال أرقام البطاقات أو رموز الأمان إلى أي خادم خارجي.</p>
            <p>3. يمكنك مسح سجل العمليات أو العودة للوضع المجاني في أي وقت بنقرة واحدة.</p>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
