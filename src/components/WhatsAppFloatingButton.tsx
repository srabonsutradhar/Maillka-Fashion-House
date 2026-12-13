import { motion } from 'motion/react';
import { MessageCircle } from 'lucide-react';
import type { UITranslationKeys } from '../lib/i18n';
import { LUXURY_EASE } from './MotionPrimitives';

interface WhatsAppFloatingButtonProps {
  whatsappNumber?: string;
  t: UITranslationKeys;
}

export function WhatsAppFloatingButton({
  whatsappNumber,
  t,
}: WhatsAppFloatingButtonProps) {
  const digits = (whatsappNumber || '').replace(/[^0-9]/g, '');
  if (digits.length < 6) return null;

  const href = `https://wa.me/${digits}?text=${encodeURIComponent(t.whatsappPrefillMsg)}`;

  return (
    <motion.a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={t.whatsappChatLabel}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay: 0.4, ease: LUXURY_EASE }}
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.97 }}
      className="fixed bottom-5 left-5 z-40 inline-flex items-center gap-2.5 px-4 py-3 min-h-[46px] rounded-full bg-[#15803D] hover:bg-[#166534] text-white text-sm font-semibold shadow-lg border border-white/20 transition-colors"
    >
      <MessageCircle className="w-5 h-5 shrink-0" />
      <span className="hidden sm:inline whitespace-nowrap">
        {t.whatsappChatLabel}
      </span>
    </motion.a>
  );
}
