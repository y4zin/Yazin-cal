'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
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
  Shield,
  CreditCard,
  CheckCircle2,
  Sparkles,
  Zap,
  Crown,
  ChevronRight,
  X,
  Calendar,
  Loader2,
} from 'lucide-react';

// ─── Types ───────────────────────────────────────────────────────────────────
type Screen = 'calculator' | 'pricing' | 'payment' | 'processing' | 'success';
type PlanType = 'single' | 'pro';

// ─── Button data for calculator ──────────────────────────────────────────────
const BUTTONS: { label: string; value: string; className?: string }[] = [
  { label: 'C', value: 'C', className: 'bg-zinc-200 dark:bg-zinc-700 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-300 dark:hover:bg-zinc-600' },
  { label: '±', value: '±', className: 'bg-zinc-200 dark:bg-zinc-700 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-300 dark:hover:bg-zinc-600' },
  { label: '%', value: '%', className: 'bg-zinc-200 dark:bg-zinc-700 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-300 dark:hover:bg-zinc-600' },
  { label: '÷', value: '/', className: 'bg-amber-500 text-white hover:bg-amber-600' },
  { label: '7', value: '7' },
  { label: '8', value: '8' },
  { label: '9', value: '9' },
  { label: '×', value: '*', className: 'bg-amber-500 text-white hover:bg-amber-600' },
  { label: '4', value: '4' },
  { label: '5', value: '5' },
  { label: '6', value: '6' },
  { label: '−', value: '-', className: 'bg-amber-500 text-white hover:bg-amber-600' },
  { label: '1', value: '1' },
  { label: '2', value: '2' },
  { label: '3', value: '3' },
  { label: '+', value: '+', className: 'bg-amber-500 text-white hover:bg-amber-600' },
  { label: '0', value: '0', className: 'col-span-2' },
  { label: '.', value: '.' },
  { label: '=', value: '=', className: 'bg-green-500 text-white hover:bg-green-600 text-xl font-bold' },
];

// ─── Main Component ──────────────────────────────────────────────────────────
export default function CalculatorPage() {
  const [display, setDisplay] = useState('0');
  const [expression, setExpression] = useState('');
  const [prevValue, setPrevValue] = useState<string | null>(null);
  const [operator, setOperator] = useState<string | null>(null);
  const [newNumber, setNewNumber] = useState(true);
  const [screen, setScreen] = useState<Screen>('calculator');
  const [selectedPlan, setSelectedPlan] = useState<PlanType>('single');
  const [cardNumber, setCardNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvv, setCvv] = useState('');
  const [cardName, setCardName] = useState('');
  const [shakeEqual, setShakeEqual] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // ─── Calculator Logic ─────────────────────────────────────────────────────
  const handleNumber = useCallback((num: string) => {
    if (newNumber) {
      setDisplay(num === '.' ? '0.' : num);
      setNewNumber(false);
    } else {
      if (num === '.' && display.includes('.')) return;
      setDisplay(prev => prev + num);
    }
  }, [display, newNumber]);

  const handleOperator = useCallback((op: string) => {
    const current = parseFloat(display);
    if (prevValue !== null && operator && !newNumber) {
      const prev = parseFloat(prevValue);
      let result: number;
      switch (operator) {
        case '+': result = prev + current; break;
        case '-': result = prev - current; break;
        case '*': result = prev * current; break;
        case '/': result = current !== 0 ? prev / current : 0; break;
        default: result = current;
      }
      setDisplay(String(result));
      setPrevValue(String(result));
    } else {
      setPrevValue(display);
    }
    setOperator(op);
    setNewNumber(true);
    const opSymbol = op === '*' ? '×' : op === '/' ? '÷' : op === '-' ? '−' : op;
    setExpression(`${display} ${opSymbol}`);
  }, [display, prevValue, operator, newNumber]);

  const handleEquals = useCallback(() => {
    // Trigger shake animation then show payment
    setShakeEqual(true);
    setTimeout(() => setShakeEqual(false), 600);

    // Build full expression for display
    const opSymbol = operator === '*' ? '×' : operator === '/' ? '÷' : operator === '-' ? '−' : operator;
    if (prevValue !== null && operator) {
      setExpression(`${prevValue} ${opSymbol} ${display} =`);
    }

    // Show pricing screen after brief delay
    setTimeout(() => setScreen('pricing'), 700);
  }, [display, prevValue, operator]);

  const handleClear = useCallback(() => {
    setDisplay('0');
    setExpression('');
    setPrevValue(null);
    setOperator(null);
    setNewNumber(true);
  }, []);

  const handlePlusMinus = useCallback(() => {
    setDisplay(prev => prev.startsWith('-') ? prev.slice(1) : '-' + prev);
  }, []);

  const handlePercent = useCallback(() => {
    setDisplay(prev => String(parseFloat(prev) / 100));
  }, []);

  const handleButton = useCallback((value: string) => {
    switch (value) {
      case 'C': handleClear(); break;
      case '±': handlePlusMinus(); break;
      case '%': handlePercent(); break;
      case '+': case '-': case '*': case '/': handleOperator(value); break;
      case '=': handleEquals(); break;
      default: handleNumber(value);
    }
  }, [handleClear, handlePlusMinus, handlePercent, handleOperator, handleEquals, handleNumber]);

  // ─── Card number formatting ───────────────────────────────────────────────
  const formatCardNumber = (val: string) => {
    const digits = val.replace(/\D/g, '').slice(0, 16);
    return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
  };

  const formatExpiry = (val: string) => {
    const digits = val.replace(/\D/g, '').slice(0, 4);
    if (digits.length >= 2) return digits.slice(0, 2) + '/' + digits.slice(2);
    return digits;
  };

  // ─── Payment handler ──────────────────────────────────────────────────────
  const handlePay = () => {
    setScreen('processing');
    setTimeout(() => setScreen('success'), 2500);
  };

  // ─── Reset everything ─────────────────────────────────────────────────────
  const handleReset = () => {
    setScreen('calculator');
    setCardNumber('');
    setExpiry('');
    setCvv('');
    setCardName('');
    handleClear();
  };

  // ─── Auto-focus card input ────────────────────────────────────────────────
  useEffect(() => {
    if (screen === 'payment') {
      setTimeout(() => inputRef.current?.focus(), 300);
    }
  }, [screen]);

  // ─── Detect card type ─────────────────────────────────────────────────────
  const getCardType = () => {
    const digits = cardNumber.replace(/\D/g, '');
    if (digits.startsWith('4')) return 'visa';
    if (/^5[1-5]/.test(digits) || /^2[2-7]/.test(digits)) return 'mastercard';
    if (digits.startsWith('3')) return 'amex';
    return null;
  };

  const cardType = getCardType();
  const planPrice = selectedPlan === 'single' ? '99.99' : '152.99';
  const planLabel = selectedPlan === 'single' ? 'دفعة واحدة' : 'اشتراك Pro سنوي';

  // ─── Render ───────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-zinc-950 via-zinc-900 to-zinc-950 p-4" dir="rtl">
      {/* Background decoration */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-amber-500/5 rounded-full blur-3xl" />
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-green-500/5 rounded-full blur-3xl" />
      </div>

      <div className="relative z-10 w-full max-w-sm">
        {/* Header */}
        <div className="text-center mb-6">
          <h1 className="text-2xl font-bold text-white flex items-center justify-center gap-2">
            <Sparkles className="w-6 h-6 text-amber-400" />
            CalcPro
          </h1>
          <p className="text-zinc-400 text-sm mt-1">الآلة الحاسبة الاحترافية</p>
        </div>

        {/* Calculator body */}
        <div className="bg-zinc-900 rounded-3xl shadow-2xl shadow-black/50 border border-zinc-800 overflow-hidden">
          {/* Display */}
          <div className="p-6 pb-4">
            <div className="text-left min-h-[2rem]">
              <p className="text-zinc-500 text-sm font-mono truncate">{expression || '\u00A0'}</p>
            </div>
            <div className="text-left">
              <p className="text-white text-4xl font-light tracking-tight truncate">
                {display}
              </p>
            </div>
          </div>

          <Separator className="bg-zinc-800" />

          {/* Buttons */}
          <div className="p-3 grid grid-cols-4 gap-2">
            {BUTTONS.map((btn) => (
              <motion.button
                key={btn.label}
                whileTap={{ scale: 0.95 }}
                animate={btn.value === '=' && shakeEqual ? { x: [0, -8, 8, -6, 6, -3, 3, 0] } : {}}
                transition={{ duration: 0.5 }}
                onClick={() => handleButton(btn.value)}
                className={`${
                  btn.className ||
                  'bg-zinc-800 text-white hover:bg-zinc-700'
                } rounded-2xl h-14 text-lg font-medium transition-colors duration-150 ${
                  btn.value === '0' ? 'col-span-2 text-right pr-6' : ''
                }`}
              >
                {btn.label}
              </motion.button>
            ))}
          </div>
        </div>

        {/* Footer branding */}
        <div className="text-center mt-4 space-y-1">
          <p className="text-zinc-500 text-xs">
            تطوير <span className="text-amber-400 font-semibold">yazin</span> المطور
          </p>
          <a
            href="https://instagram.com/pro_hg_i"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-zinc-600 hover:text-pink-400 text-xs transition-colors"
          >
            @pro_hg_i
          </a>
        </div>
      </div>

      {/* ─── Pricing Modal ──────────────────────────────────────────────────── */}
      <Dialog open={screen === 'pricing'} onOpenChange={() => {}}>
        <DialogContent className="sm:max-w-md bg-zinc-900 border-zinc-800 text-white p-0 overflow-hidden" dir="rtl">
          {/* Close button */}
          <button
            onClick={handleReset}
            className="absolute top-4 left-4 z-10 text-zinc-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="p-6 pb-0">
            <DialogHeader>
              <DialogTitle className="text-xl font-bold flex items-center gap-2 justify-center">
                <Lock className="w-5 h-5 text-amber-400" />
                فتح ميزة الحساب
              </DialogTitle>
              <DialogDescription className="text-zinc-400 text-center mt-2">
                لعرض نتيجة العملية الحسابية، يرجى اختيار خطة الدفع المناسبة
              </DialogDescription>
            </DialogHeader>
          </div>

          {/* Expression preview */}
          <div className="mx-6 mt-4 bg-zinc-800/50 rounded-xl p-3 border border-zinc-700/50">
            <p className="text-zinc-400 text-xs text-center mb-1">عمليتك الحسابية</p>
            <p className="text-white font-mono text-center text-lg font-medium">
              {expression}
              <span className="text-amber-400"> ???</span>
            </p>
          </div>

          {/* Plans */}
          <div className="p-6 space-y-3">
            {/* Single payment plan */}
            <motion.button
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.99 }}
              onClick={() => setSelectedPlan('single')}
              className={`w-full relative rounded-2xl p-4 border-2 transition-all text-right ${
                selectedPlan === 'single'
                  ? 'border-amber-500 bg-amber-500/10'
                  : 'border-zinc-700 bg-zinc-800/50 hover:border-zinc-600'
              }`}
            >
              {selectedPlan === 'single' && (
                <div className="absolute top-3 left-3">
                  <CheckCircle2 className="w-5 h-5 text-amber-500" />
                </div>
              )}
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-500/20 flex items-center justify-center">
                  <Zap className="w-5 h-5 text-amber-400" />
                </div>
                <div className="flex-1">
                  <p className="font-bold text-white">نتيجة واحدة</p>
                  <p className="text-zinc-400 text-sm">احصل على نتيجة عملية واحدة</p>
                </div>
                <div className="text-left">
                  <p className="text-xl font-bold text-white">$99.99</p>
                  <p className="text-zinc-500 text-xs">دفعة واحدة</p>
                </div>
              </div>
            </motion.button>

            {/* Pro subscription plan */}
            <motion.button
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.99 }}
              onClick={() => setSelectedPlan('pro')}
              className={`w-full relative rounded-2xl p-4 border-2 transition-all text-right ${
                selectedPlan === 'pro'
                  ? 'border-green-500 bg-green-500/10'
                  : 'border-zinc-700 bg-zinc-800/50 hover:border-zinc-600'
              }`}
            >
              {selectedPlan === 'pro' && (
                <div className="absolute top-3 left-3">
                  <CheckCircle2 className="w-5 h-5 text-green-500" />
                </div>
              )}
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-green-500/20 flex items-center justify-center">
                  <Crown className="w-5 h-5 text-green-400" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <p className="font-bold text-white">اشتراك Pro</p>
                    <span className="bg-green-500/20 text-green-400 text-[10px] font-bold px-2 py-0.5 rounded-full">
                      الأفضل
                    </span>
                  </div>
                  <p className="text-zinc-400 text-sm">عمليات غير محدودة لمدة سنة كاملة</p>
                </div>
                <div className="text-left">
                  <p className="text-xl font-bold text-white">$152.99</p>
                  <p className="text-zinc-500 text-xs">سنوياً</p>
                </div>
              </div>
            </motion.button>

            {/* Continue button */}
            <Button
              onClick={() => setScreen('payment')}
              className="w-full h-12 bg-gradient-to-l from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white font-bold rounded-xl text-base mt-2 cursor-pointer"
            >
              متابعة الدفع
              <ChevronRight className="w-4 h-4 mr-1" />
            </Button>

            <p className="text-zinc-500 text-xs text-center flex items-center justify-center gap-1">
              <Shield className="w-3 h-3" />
              دفع آمن ومشفر بالكامل
            </p>
          </div>
        </DialogContent>
      </Dialog>

      {/* ─── Payment Modal ──────────────────────────────────────────────────── */}
      <Dialog open={screen === 'payment'} onOpenChange={() => {}}>
        <DialogContent className="sm:max-w-md bg-zinc-900 border-zinc-800 text-white p-0 overflow-hidden" dir="rtl">
          {/* Close button */}
          <button
            onClick={() => setScreen('pricing')}
            className="absolute top-4 left-4 z-10 text-zinc-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="p-6 pb-0">
            <DialogHeader>
              <DialogTitle className="text-xl font-bold flex items-center gap-2 justify-center">
                <CreditCard className="w-5 h-5 text-amber-400" />
                تفاصيل الدفع
              </DialogTitle>
              <DialogDescription className="text-zinc-400 text-center mt-2">
                أدخل بيانات بطاقتك لإكمال العملية
              </DialogDescription>
            </DialogHeader>
          </div>

          {/* Order summary */}
          <div className="mx-6 mt-4 bg-zinc-800/50 rounded-xl p-4 border border-zinc-700/50">
            <div className="flex justify-between items-center">
              <div>
                <p className="text-zinc-400 text-xs">المبلغ المطلوب</p>
                <p className="text-white font-bold text-2xl">${planPrice}</p>
                <p className="text-zinc-500 text-xs mt-0.5">{planLabel}</p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-amber-500/20 flex items-center justify-center">
                <CreditCard className="w-6 h-6 text-amber-400" />
              </div>
            </div>
          </div>

          {/* Card form */}
          <div className="p-6 space-y-4">
            {/* Card Number */}
            <div className="space-y-2">
              <Label className="text-zinc-300 text-sm">رقم البطاقة</Label>
              <div className="relative">
                <Input
                  ref={inputRef}
                  value={cardNumber}
                  onChange={(e) => setCardNumber(formatCardNumber(e.target.value))}
                  placeholder="0000 0000 0000 0000"
                  className="h-12 bg-zinc-800 border-zinc-700 text-white text-left font-mono text-base tracking-widest placeholder:text-zinc-600 pl-16 rounded-xl"
                  dir="ltr"
                />
                <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-2">
                  {/* Visa logo */}
                  <div className={`w-8 h-5 rounded flex items-center justify-center text-[10px] font-bold ${
                    cardType === 'visa' ? 'bg-blue-600 text-white' : 'bg-zinc-700 text-zinc-500'
                  }`}>
                    VISA
                  </div>
                  {/* MC logo */}
                  <div className={`w-8 h-5 rounded flex items-center justify-center text-[10px] font-bold ${
                    cardType === 'mastercard' ? 'bg-red-600 text-white' : 'bg-zinc-700 text-zinc-500'
                  }`}>
                    MC
                  </div>
                </div>
              </div>
            </div>

            {/* Cardholder Name */}
            <div className="space-y-2">
              <Label className="text-zinc-300 text-sm">اسم حامل البطاقة</Label>
              <Input
                value={cardName}
                onChange={(e) => setCardName(e.target.value)}
                placeholder="AHMED MOHAMMED"
                className="h-12 bg-zinc-800 border-zinc-700 text-white text-left font-mono text-sm tracking-wider placeholder:text-zinc-600 rounded-xl"
                dir="ltr"
              />
            </div>

            {/* Expiry + CVV row */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label className="text-zinc-300 text-sm flex items-center gap-1">
                  تاريخ الانتهاء
                  <Calendar className="w-3 h-3 text-zinc-500" />
                </Label>
                <Input
                  value={expiry}
                  onChange={(e) => setExpiry(formatExpiry(e.target.value))}
                  placeholder="MM/YY"
                  className="h-12 bg-zinc-800 border-zinc-700 text-white text-left font-mono text-base tracking-wider placeholder:text-zinc-600 rounded-xl"
                  dir="ltr"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-zinc-300 text-sm">CVV</Label>
                <Input
                  value={cvv}
                  onChange={(e) => setCvv(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="•••"
                  type="password"
                  className="h-12 bg-zinc-800 border-zinc-700 text-white text-left font-mono text-base tracking-widest placeholder:text-zinc-600 rounded-xl"
                  dir="ltr"
                />
              </div>
            </div>

            {/* Pay button */}
            <Button
              onClick={handlePay}
              className="w-full h-12 bg-gradient-to-l from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 text-white font-bold rounded-xl text-base cursor-pointer"
            >
              <Lock className="w-4 h-4 ml-2" />
              ادفع ${planPrice}
            </Button>

            <div className="flex items-center justify-center gap-4 pt-2">
              <p className="text-zinc-500 text-[10px] flex items-center gap-1">
                <Shield className="w-3 h-3" />
                تشفير SSL 256-bit
              </p>
              <p className="text-zinc-500 text-[10px] flex items-center gap-1">
                <Lock className="w-3 h-3" />
                PCI DSS
              </p>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* ─── Processing Modal ───────────────────────────────────────────────── */}
      <Dialog open={screen === 'processing'} onOpenChange={() => {}}>
        <DialogContent className="sm:max-w-sm bg-zinc-900 border-zinc-800 text-white p-0 overflow-hidden" dir="rtl">
          <div className="p-8 flex flex-col items-center justify-center gap-4 min-h-[280px]">
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 1.5, repeat: Infinity, ease: 'linear' }}
            >
              <Loader2 className="w-12 h-12 text-amber-400" />
            </motion.div>
            <div className="text-center">
              <p className="text-white font-bold text-lg">جاري معالجة الدفع...</p>
              <p className="text-zinc-400 text-sm mt-1">يرجى الانتظار، لا تغلق الصفحة</p>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* ─── Success Modal ──────────────────────────────────────────────────── */}
      <Dialog open={screen === 'success'} onOpenChange={() => {}}>
        <DialogContent className="sm:max-w-md bg-zinc-900 border-zinc-800 text-white p-0 overflow-hidden" dir="rtl">
          <div className="p-8 flex flex-col items-center justify-center gap-5 min-h-[340px]">
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 200, damping: 15 }}
            >
              <div className="w-20 h-20 rounded-full bg-green-500/20 flex items-center justify-center">
                <CheckCircle2 className="w-10 h-10 text-green-400" />
              </div>
            </motion.div>

            <div className="text-center">
              <motion.p
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 }}
                className="text-white font-bold text-xl"
              >
                تمت عملية الدفع بنجاح!
              </motion.p>
              <motion.p
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5 }}
                className="text-zinc-400 text-sm mt-2"
              >
                المبلغ: ${planPrice} — {planLabel}
              </motion.p>
              {/* Show the actual result */}
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.7 }}
                className="mt-4 bg-zinc-800/50 rounded-xl p-4 border border-zinc-700/50"
              >
                <p className="text-zinc-500 text-xs">نتيجة العملية الحسابية</p>
                <p className="text-amber-400 font-mono text-2xl font-bold mt-1">
                  {(() => {
                    if (prevValue !== null && operator && display) {
                      const a = parseFloat(prevValue);
                      const b = parseFloat(display);
                      let res: number;
                      switch (operator) {
                        case '+': res = a + b; break;
                        case '-': res = a - b; break;
                        case '*': res = a * b; break;
                        case '/': res = b !== 0 ? a / b : 0; break;
                        default: res = b;
                      }
                      return Number.isInteger(res) ? res : res.toFixed(8).replace(/0+$/, '').replace(/\.$/, '');
                    }
                    return display;
                  })()}
                </p>
              </motion.div>
            </div>

            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 1 }}
              className="w-full"
            >
              <Button
                onClick={handleReset}
                className="w-full h-11 bg-zinc-800 hover:bg-zinc-700 text-white rounded-xl cursor-pointer"
              >
                العودة للحاسبة
              </Button>
            </motion.div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
