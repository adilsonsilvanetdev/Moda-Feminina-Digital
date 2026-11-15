import React, { useState } from 'react';
import { WhatsAppIcon } from './WhatsAppIcon';
import { STORE_WHATSAPP_NUMBER, STORE_WHATSAPP_DISPLAY, cleanPhoneNumber } from '../utils/whatsappHelper';
import { useStore } from '../contexts/StoreContext';

interface FloatingWhatsAppButtonProps {
  hasActiveMalaItems?: boolean;
}

export const FloatingWhatsAppButton: React.FC<FloatingWhatsAppButtonProps> = ({
  hasActiveMalaItems = false,
}) => {
  const [isHovered, setIsHovered] = useState(false);
  const { currentStore } = useStore();

  const phone = cleanPhoneNumber(currentStore.whatsappNumber || STORE_WHATSAPP_NUMBER);
  const displayPhone = currentStore.whatsappDisplay || STORE_WHATSAPP_DISPLAY;
  const storeName = currentStore.name || 'Jô Bolsas Glamour';
  const consultantName = currentStore.consultantName || 'Josy';

  const defaultMessage = encodeURIComponent(
    `Olá ${consultantName} da ${storeName}! Gostaria de consultar peças, valores e compras pelo WhatsApp.`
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
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        className="group flex items-center gap-2.5 bg-[#25D366] hover:bg-[#20ba59] text-white p-3 sm:px-4 sm:py-3 rounded-full shadow-xl hover:shadow-2xl transition-all duration-200 hover:scale-105 border border-white/20 cursor-pointer"
        title={`Falar no WhatsApp com ${consultantName}: ${displayPhone}`}
      >
        <WhatsAppIcon className="w-6 h-6 text-white shrink-0" />
        <div className="hidden sm:flex flex-col text-left leading-tight pr-1">
          <span className="text-[10px] font-medium opacity-90 uppercase tracking-wider">
            Compre ou Tire Dúvidas
          </span>
          <span className="text-xs font-bold tracking-tight">
            {displayPhone}
          </span>
        </div>
      </a>
    </aside>
  );
};
