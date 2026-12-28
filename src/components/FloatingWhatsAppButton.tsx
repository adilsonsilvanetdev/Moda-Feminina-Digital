import React from 'react';
import { WhatsAppIcon } from './WhatsAppIcon';
import { getStoreWhatsAppPhone } from '../utils/whatsappHelper';
import { useStore } from '../contexts/StoreContext';

interface FloatingWhatsAppButtonProps {
  hasActiveMalaItems?: boolean;
}

export const FloatingWhatsAppButton: React.FC<FloatingWhatsAppButtonProps> = ({
  hasActiveMalaItems = false,
}) => {
  const { currentStore } = useStore();

  const phone = getStoreWhatsAppPhone(currentStore);
  const storeName = currentStore.name || 'Jô Bolsas Glamour';

  const defaultMessage = encodeURIComponent(
    `Olá ${storeName}! Gostaria de informações sobre os seus produtos`
  );

  return (
    <aside
      aria-label={`Atendimento via WhatsApp ${storeName}`}
      className={`fixed right-4 sm:right-6 z-40 transition-all duration-300 pointer-events-auto ${
        hasActiveMalaItems ? 'bottom-24 sm:bottom-28' : 'bottom-6'
      }`}
    >
      <a
        href={`https://wa.me/${phone}?text=${defaultMessage}`}
        target="_blank"
        rel="noopener noreferrer"
        className="group flex items-center justify-center bg-[#25D366] hover:bg-[#20ba59] text-white w-14 h-14 rounded-full shadow-xl hover:shadow-2xl transition-all duration-200 hover:scale-105 border border-white/20 cursor-pointer"
        title={`WhatsApp - ${storeName}`}
        aria-label={`Falar no WhatsApp com ${storeName}`}
      >
        <WhatsAppIcon className="w-7 h-7 text-white shrink-0" />
      </a>
    </aside>
  );
};
