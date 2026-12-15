import React from 'react';
import { Flame, Sparkles, Tag, ShoppingBag, ArrowRight, Clock } from 'lucide-react';
import { Product } from '../types';
import { WhatsAppIcon } from './WhatsAppIcon';
import { buildProductPurchaseWhatsAppLink, STORE_WHATSAPP_NUMBER, cleanPhoneNumber } from '../utils/whatsappHelper';
import { useStore } from '../contexts/StoreContext';

interface PromotionsSectionProps {
  products: Product[];
  onOpenQuickView: (product: Product) => void;
  onAddToMala: (product: Product, selectedSize?: string) => void;
  isInMala: (productId: string) => boolean;
  onViewAllProducts?: () => void;
}

export const PromotionsSection: React.FC<PromotionsSectionProps> = ({
  products,
  onOpenQuickView,
  onAddToMala,
  isInMala,
  onViewAllProducts,
}) => {
  const { currentStore } = useStore();
  const storeName = currentStore.name || 'Nossa Loja';
  const consultantName = currentStore.consultantName || 'Consultora';
  const storeCity = currentStore.city || 'sua região';
  const trialHours = currentStore.trialHours || 48;
  const targetPhone = cleanPhoneNumber(currentStore.whatsappNumber || STORE_WHATSAPP_NUMBER);

  // Filtra produtos especiais marcados como promoção ou com preço original superior
  const promoProducts = products.filter(
    (p) => p.isPromotion || (p.originalPrice && p.originalPrice > p.price)
  );

  if (promoProducts.length === 0) return null;

  return (
    <section id="promocoes" className="py-16 bg-gradient-to-b from-[#FFF5F7] via-[#FFF9FA] to-white border-y border-[#F7D3DD] scroll-mt-24 relative overflow-hidden">
      {/* Decorative luxury glow */}
      <div className="absolute top-0 right-0 -mr-20 -mt-20 w-80 h-80 rounded-full bg-[#E11D48]/5 blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 left-0 -ml-20 -mb-20 w-80 h-80 rounded-full bg-[#B84E67]/5 blur-3xl pointer-events-none" />

      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        
        {/* Highlighted Banner Header */}
        <div className="text-center max-w-3xl mx-auto mb-12">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-gradient-to-r from-[#E11D48] to-[#BE123C] text-white text-xs font-extrabold uppercase tracking-widest shadow-md mb-3 ring-4 ring-[#FFE4E6]">
            <Flame className="w-4 h-4 text-amber-300 fill-amber-300 animate-pulse" />
            <span>Promoções & Produtos Especiais</span>
            <Sparkles className="w-3.5 h-3.5 text-amber-200" />
          </div>

          <h2 className="font-editorial text-3xl sm:text-4xl lg:text-5xl text-[#181316] font-medium mt-1">
            Peças Selecionadas com <span className="text-[#E11D48] underline decoration-[#FECDD3] decoration-wavy underline-offset-8">Valores Especiais</span>
          </h2>
          
          <p className="text-[#5A4D54] text-xs sm:text-sm mt-3 leading-relaxed">
            Aproveite nossa curadoria com descontos e vantagens exclusivas de {consultantName}. Garanta a pronta entrega pelo WhatsApp ou agende para provar na sua mala de {trialHours} horas!
          </p>
        </div>

        {/* Promo Products Grid (5 produtos por linha no desktop) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3.5 sm:gap-4 lg:gap-4.5">
          {promoProducts.map((product) => {
            const inMala = isInMala(product.id);
            const isAvailable = product.inStock !== false;
            const isBagOrWallet =
              product.category.toLowerCase().includes('bolsa') ||
              product.category.toLowerCase().includes('carteira') ||
              (product.sizes && product.sizes.includes('CM')) ||
              Boolean(product.dimensionsCm);

            const displaySizeOrDimension = isBagOrWallet
              ? product.dimensionsCm || 'Medidas em CM'
              : product.sizes.join(', ');

            const defaultSize = product.sizes[0] || (isBagOrWallet ? 'CM' : 'M');

            const discountPercent = product.originalPrice && product.originalPrice > product.price
              ? Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100)
              : null;

            return (
              <div
                key={product.id}
                className="group bg-white rounded-2xl border-2 border-[#FBCFE8] hover:border-[#E11D48] transition-all duration-300 overflow-hidden shadow-sm hover:shadow-xl flex flex-col justify-between"
              >
                <div>
                  {/* Image Container with Badges */}
                  <div
                    onClick={() => onOpenQuickView(product)}
                    className="relative aspect-4/5 overflow-hidden bg-stone-100 cursor-pointer"
                  >
                    <img
                      src={product.image}
                      alt={product.name}
                      className={`w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-500 ${!isAvailable ? "opacity-85 filter grayscale-[20%]" : ""}`}
                      loading="lazy"
                    />

                    {/* Promo Highlight Badge */}
                    <div className="absolute top-2.5 left-2.5 flex flex-col gap-1 z-10">
                      <span className="bg-gradient-to-r from-[#E11D48] to-[#9F1239] text-white text-[11px] font-black uppercase tracking-wider px-2.5 py-1 rounded-md shadow-md flex items-center gap-1">
                        <Flame className="w-3 h-3 text-amber-300 fill-amber-300" />
                        {product.promotionTag || 'Oferta Especial'}
                      </span>
                      {discountPercent && (
                        <span className="bg-[#181316] text-[#F9D6DF] text-[10px] font-bold px-2 py-0.5 rounded shadow-sm w-fit">
                          -{discountPercent}% OFF
                        </span>
                      )}
                    </div>

                    {/* Category pill */}
                    <span className="absolute top-2.5 right-2.5 bg-white/90 backdrop-blur-xs text-[#181316] text-[10px] font-semibold px-2 py-0.5 rounded-full shadow-2xs">
                      {product.category}
                    </span>

                    {/* Badge se estiver reservada */}
                    {!isAvailable && (
                      <div className="absolute top-9 right-2.5 bg-amber-950/90 text-amber-200 text-[10px] font-bold px-2 py-0.5 rounded shadow-sm border border-amber-400/50 flex items-center gap-1 z-10 backdrop-blur-xs">
                        <Clock className="w-3 h-3 text-amber-300" />
                        <span>Reservada</span>
                      </div>
                    )}

                    {/* Quick view button overlay */}
                    <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex justify-center">
                      <span className="text-white text-xs font-medium underline underline-offset-2">
                        Ver Detalhes & Medidas
                      </span>
                    </div>
                  </div>

                  {/* Content */}
                  <div className="p-3 sm:p-3.5 space-y-2">
                    <div>
                      <span className="text-[10px] uppercase tracking-wider text-[#9C384E] font-bold block">
                        {product.color}
                      </span>
                      <h3
                        onClick={() => onOpenQuickView(product)}
                        className="font-medium text-sm text-[#181316] group-hover:text-[#E11D48] transition-colors line-clamp-1 cursor-pointer"
                        title={product.name}
                      >
                        {product.name}
                      </h3>
                    </div>

                    {/* Price with Highlight */}
                    <div className="bg-[#FFF5F7] p-2 sm:p-2.5 rounded-xl border border-[#FFE4E6]">
                      <div className="flex items-baseline gap-2">
                        {product.originalPrice && (
                          <span className="text-xs text-stone-400 line-through">
                            R$ {product.originalPrice.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                          </span>
                        )}
                        <span className="text-base sm:text-lg font-black text-[#E11D48] tabular-nums">
                          R$ {product.price.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                        </span>
                      </div>
                      <span className="text-[10px] text-[#7A6B73] block mt-0.5">
                        Em até 3x sem juros ou via PIX com desconto
                      </span>
                    </div>

                    {/* Size / CM Dimension indicator */}
                    <div className="flex items-center justify-between text-[11px] pt-1">
                      <span className="text-stone-500 font-medium">
                        {isBagOrWallet ? 'Medida (CM):' : 'Tamanhos:'}
                      </span>
                      <span className="font-semibold text-[#181316] bg-stone-100 px-2 py-0.5 rounded border border-stone-200">
                        {displaySizeOrDimension}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Card Actions */}
                <div className="p-3 sm:p-3.5 pt-0 space-y-1.5">
                  {/* Direct WhatsApp button */}
                  {isAvailable ? (
                    <a
                      href={buildProductPurchaseWhatsAppLink(product, defaultSize, currentStore)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full py-2.5 bg-[#0d6832] hover:bg-[#094d25] text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
                    >
                      <WhatsAppIcon className="w-3.5 h-3.5 text-white" />
                      <span>Garantir no WhatsApp</span>
                    </a>
                  ) : (
                    <a
                      href={`https://wa.me/${targetPhone}?text=${encodeURIComponent(
                        `Olá ${consultantName}! Vi que a peça promocional "${product.name}" está reservada na mala. Gostaria de saber se há previsão de retorno ou modelos semelhantes!`
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full py-2.5 bg-stone-700 hover:bg-stone-800 text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
                    >
                      <WhatsAppIcon className="w-3.5 h-3.5 text-white" />
                      <span>Consultar no WhatsApp</span>
                    </a>
                  )}

                  {/* Mala Provador button */}
                  {!isAvailable ? (
                    <button
                      type="button"
                      disabled
                      className="w-full py-2 rounded-xl text-xs font-semibold bg-stone-100 text-stone-500 border border-stone-200 flex items-center justify-center gap-1.5 cursor-not-allowed"
                    >
                      <Clock className="w-3.5 h-3.5 text-amber-600" />
                      <span>Indisponível (Reservada)</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onAddToMala(product, defaultSize)}
                      className={`w-full py-2 rounded-xl text-xs font-semibold transition-all flex items-center justify-center gap-1.5 cursor-pointer border ${
                        inMala
                          ? 'bg-[#181316] text-[#F5BAC7] border-[#181316]'
                          : 'bg-white hover:bg-[#FDF2F4] text-[#B84E67] border-[#F2DEE4]'
                      }`}
                    >
                      <ShoppingBag className="w-3.5 h-3.5" />
                      <span>{inMala ? 'Na Sua Mala ✓' : 'Provar na Mala'}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Bottom Banner WhatsApp CTA */}
        <div className="mt-12 bg-white rounded-2xl p-6 border border-[#FBCFE8] shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-[#FFF1F2] border border-[#FFE4E6] flex items-center justify-center shrink-0">
              <Tag className="w-6 h-6 text-[#E11D48]" />
            </div>
            <div>
              <h4 className="font-bold text-sm sm:text-base text-[#181316]">
                Deseja consultar uma condição especial com {consultantName}?
              </h4>
              <p className="text-xs text-[#5A4D54] mt-0.5">
                Entre em contato direto no WhatsApp para combinar pagamentos em PIX ou envio personalizado para {storeCity} e região.
              </p>
            </div>
          </div>
          <div className="flex items-center flex-wrap gap-2.5">
            {onViewAllProducts && (
              <button
                type="button"
                onClick={onViewAllProducts}
                className="px-4 py-3 rounded-xl bg-white hover:bg-[#FAF6F7] text-[#181316] border border-[#F0D5DD] text-xs font-semibold transition-all flex items-center gap-2 shrink-0 shadow-2xs cursor-pointer whitespace-nowrap"
                title="Acessar todas as peças e categorias da loja"
              >
                <span>Ver Todas as Peças</span>
                <ArrowRight className="w-4 h-4 text-[#B84E67]" />
              </button>
            )}
            <a
              href={`https://wa.me/${targetPhone}?text=${encodeURIComponent(`Olá ${consultantName}! Gostaria de consultar as peças em promoção especial da loja ${storeName}.`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="px-5 py-3 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-bold transition-all flex items-center gap-2 shrink-0 shadow-sm cursor-pointer whitespace-nowrap"
            >
              <span>Falar com {consultantName} sobre Promoções</span>
              <ArrowRight className="w-4 h-4" />
            </a>
          </div>
        </div>

      </div>
    </section>
  );
};
