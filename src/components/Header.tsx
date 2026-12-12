import React from 'react';
import { ShoppingBag, Lock, ArrowLeft, Check, Flame } from 'lucide-react';
import { MalaItem } from '../types';
import { MAX_MALA_ITEMS } from '../data/products';
import { JoBolsasLogo } from './JoBolsasLogo';
import { useStore } from '../contexts/StoreContext';

interface HeaderProps {
  malaItems: MalaItem[];
  onOpenMala: () => void;
  activeView: 'store' | 'dashboard';
  setActiveView: (view: 'store' | 'dashboard') => void;
  onOpenSellerAuth: () => void;
  isSellerAuthenticated: boolean;
  addedToastMessage?: string | null;
  onNavigateToStore?: (category?: string) => void;
  onScrollToPromotions?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  malaItems,
  onOpenMala,
  activeView,
  setActiveView,
  onOpenSellerAuth,
  isSellerAuthenticated,
  addedToastMessage,
  onNavigateToStore,
  onScrollToPromotions,
}) => {
  const { currentStore, isDefaultStore } = useStore();

  const handleGoToStore = () => {
    if (onNavigateToStore) {
      onNavigateToStore('Todas');
    } else {
      setActiveView('store');
      setTimeout(() => {
        const el = document.getElementById('fotos-pecas') || document.getElementById('colecao');
        el?.scrollIntoView({ behavior: 'smooth' });
      }, 50);
    }
  };

  const handleScrollToPromotions = () => {
    if (onScrollToPromotions) {
      onScrollToPromotions();
      return;
    }
    if (activeView !== 'store') {
      setActiveView('store');
    }
    setTimeout(() => {
      const el = document.getElementById('promocoes') || document.getElementById('fotos-pecas');
      if (el) {
        const header = document.querySelector('header');
        const headerHeight = header ? header.getBoundingClientRect().height : 80;
        const targetRect = el.getBoundingClientRect();
        const offsetTop = targetRect.top + window.pageYOffset - (headerHeight + 16);
        window.scrollTo({
          top: Math.max(0, offsetTop),
          behavior: 'smooth',
        });
      }
    }, 50);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#FAF6F7]/95 backdrop-blur-md border-b border-[#F2DEE4]">

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between py-2 sm:py-3 md:py-4 min-h-[60px] sm:min-h-[80px] md:min-h-[100px] gap-2">
          
          {/* Zone 1: Brand Wordmark with Emblem Icon on the upper-left */}
          <button
            onClick={handleGoToStore}
            className="text-left group cursor-pointer flex items-center"
            aria-label={`Ir para página inicial ${currentStore.name}`}
          >
            {currentStore.logoUrl ? (
              <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                <img
                  src={currentStore.logoUrl}
                  alt={`Logomarca ${currentStore.name}`}
                  className="h-10 sm:h-12 md:h-14 w-auto max-w-[160px] sm:max-w-[210px] object-contain rounded-lg shrink-0"
                />
                <div className="leading-tight min-w-0">
                  <div className="font-editorial text-base sm:text-lg font-bold text-[#181316] tracking-tight group-hover:text-[#B84E67] transition-colors truncate">
                    {currentStore.name}
                  </div>
                  <div className="text-[10px] uppercase tracking-widest text-[#B84E67] font-semibold truncate">
                    {currentStore.city || 'Provador Digital'}
                  </div>
                </div>
              </div>
            ) : isDefaultStore ? (
              <JoBolsasLogo variant="full" size="md" />
            ) : (
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-gradient-to-br from-[#181316] to-[#3A2D35] flex items-center justify-center text-white font-editorial text-xl font-bold shadow-sm border border-[#F2BAC7]/40 shrink-0">
                  {currentStore.name.charAt(0)}
                </div>
                <div className="leading-tight">
                  <div className="font-editorial text-base sm:text-lg font-bold text-[#181316] tracking-tight group-hover:text-[#B84E67] transition-colors">
                    {currentStore.name}
                  </div>
                  <div className="text-[10px] uppercase tracking-widest text-[#B84E67] font-semibold">
                    {currentStore.city || 'Provador Digital'}
                  </div>
                </div>
              </div>
            )}
          </button>

          {/* Zone 2: Customer Navigation links (Desktop) */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#5A4D54]">
            <button
              onClick={handleGoToStore}
              className="hover:text-[#B84E67] transition-colors cursor-pointer"
            >
              Acesse a Loja
            </button>
            <button
              onClick={() => {
                setActiveView('store');
                const el = document.getElementById('provador-info') || document.getElementById('como-funciona');
                el?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="hover:text-[#B84E67] transition-colors cursor-pointer"
            >
              Mala/Sacola Digital
            </button>
            
            {/* Promoções com cor em destaque para colocar produtos especiais */}
            <button
              onClick={handleScrollToPromotions}
              className="group flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-gradient-to-r from-[#E11D48] via-[#BE123C] to-[#9F1239] text-white text-xs font-bold shadow-sm hover:from-[#BE123C] hover:to-[#881337] transition-all cursor-pointer ring-2 ring-[#FFE4E6]/80 hover:scale-105 active:scale-95"
              title="Acesse produtos especiais e promoções em destaque"
            >
              <Flame className="w-3.5 h-3.5 text-amber-300 fill-amber-300 animate-pulse" />
              <span>Promoções</span>
              <span className="text-[10px] bg-white/20 text-white px-1.5 py-0.2 rounded-full font-bold">
                Especiais
              </span>
            </button>
          </nav>

          {/* Zone 3: Actions */}
          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            {/* If in dashboard mode, show return to store */}
            {activeView === 'dashboard' ? (
              <button
                onClick={() => {
                  window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
                  handleGoToStore();
                }}
                className="text-xs font-semibold px-3 py-2 bg-[#181316] text-[#FAF6F7] rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Voltar à Loja</span>
              </button>
            ) : (
              <button
                onClick={onOpenSellerAuth}
                className="flex items-center gap-1.5 px-3 py-2 bg-gradient-to-r from-[#B84E67] via-[#C95973] to-[#A33D55] text-white hover:brightness-110 active:scale-95 rounded-lg shadow-sm border border-[#F2BAC7]/40 transition-all cursor-pointer"
                title="Acesso Administrativo da Loja"
                aria-label="Acesso Administrativo com Cadeado em Destaque"
              >
                <Lock className="w-4 h-4 text-white" />
                <span className="hidden sm:inline text-xs font-semibold tracking-wide">
                  Painel
                </span>
              </button>
            )}

            {/* Mala Bag Button */}
            <button
              onClick={onOpenMala}
              className="relative flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 bg-[#161214] text-[#FAF6F7] rounded-lg text-xs font-medium hover:bg-[#251E22] border border-[#F2BAC7]/30 transition-all shadow-sm cursor-pointer group"
              aria-label="Abrir Mala Digital"
            >
              <ShoppingBag className="w-4 h-4 text-[#F5BAC7] group-hover:scale-105 transition-transform" />
              <span className="font-medium whitespace-nowrap">Minha Mala</span>
              <span className="bg-[#B84E67] text-white rounded-full px-1.5 py-0.2 text-[11px] tabular-nums font-semibold">
                {malaItems.length}/{MAX_MALA_ITEMS}
              </span>
            </button>
          </div>
        </div>

        {/* Mobile Navigation Strip (Garante opções 'Acesse a Loja', 'Mala Digital' e 'Promoções' sempre visíveis em celulares) */}
        {activeView === 'store' && (
          <nav aria-label="Navegação móvel" className="flex md:hidden items-center justify-between gap-1.5 pb-2.5 pt-0.5 border-t border-[#F2DEE4]/70">
            <button
              onClick={handleGoToStore}
              className="flex-1 py-1.5 px-2 bg-white rounded-lg border border-[#F0D5DD] text-[11px] font-semibold text-[#181316] hover:bg-[#FAF6F7] hover:text-[#B84E67] transition-all flex items-center justify-center gap-1 shadow-2xs whitespace-nowrap active:scale-95"
            >
              <span>Acesse a Loja</span>
            </button>

            <button
              onClick={() => {
                const el = document.getElementById('provador-info') || document.getElementById('como-funciona');
                el?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="flex-1 py-1.5 px-2 bg-white rounded-lg border border-[#F0D5DD] text-[11px] font-semibold text-[#181316] hover:bg-[#FAF6F7] hover:text-[#B84E67] transition-all flex items-center justify-center gap-1 shadow-2xs whitespace-nowrap active:scale-95"
            >
              <span>Mala Digital</span>
            </button>

            <button
              onClick={handleScrollToPromotions}
              className="py-1.5 px-2.5 rounded-lg bg-gradient-to-r from-[#E11D48] via-[#BE123C] to-[#9F1239] text-white text-[11px] font-bold shadow-2xs flex items-center justify-center gap-1 whitespace-nowrap active:scale-95"
            >
              <Flame className="w-3 h-3 text-amber-300 fill-amber-300 animate-pulse" />
              <span>Promoções</span>
            </button>
          </nav>
        )}
      </div>

      {/* Floating feedback toast */}
      {addedToastMessage && (
        <div className="bg-[#161214] text-[#FAF6F7] text-xs py-2 px-4 text-center flex items-center justify-center gap-2 border-t border-[#F2BAC7]/30 animate-fadeIn">
          <Check className="w-3.5 h-3.5 text-[#F5BAC7]" />
          <span>{addedToastMessage}</span>
          <button
            onClick={onOpenMala}
            className="underline underline-offset-2 ml-2 hover:text-[#F5BAC7] font-semibold cursor-pointer text-[#FAD7DF]"
          >
            Abrir mala agora
          </button>
        </div>
      )}
    </header>
  );
};
