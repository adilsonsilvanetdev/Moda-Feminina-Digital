import React, { useState, useEffect } from 'react';
import { X, ShoppingBag, Check, Ruler, Pencil, Flame, Info, Clock, ChevronLeft, ChevronRight, ZoomIn, ZoomOut } from 'lucide-react';
import { Product } from '../types';
import { WhatsAppIcon } from './WhatsAppIcon';
import { buildProductPurchaseWhatsAppLink } from '../utils/whatsappHelper';
import { getProductGallery, getDisplayColorLabel } from '../utils/productGallery';
import { useStore } from '../contexts/StoreContext';

interface ProductQuickViewModalProps {
  product: Product | null;
  onClose: () => void;
  isInMala: boolean;
  onAddToMala: (product: Product, size: string, selectedColor?: string) => void;
  onRemoveFromMala: (productId: string) => void;
  isMalaFull: boolean;
  isSold?: boolean;
  onEditProduct?: (product: Product) => void;
}

export const ProductQuickViewModal: React.FC<ProductQuickViewModalProps> = ({
  product,
  onClose,
  isInMala,
  onAddToMala,
  onRemoveFromMala,
  isMalaFull,
  isSold = false,
  onEditProduct,
}) => {
  const { currentStore } = useStore();
  const [selectedSize, setSelectedSize] = useState<string>('M');
  const [showSizeTable, setShowSizeTable] = useState(false);
  const [activeImageIndex, setActiveImageIndex] = useState<number>(0);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [lightboxZoomed, setLightboxZoomed] = useState(false);
  const [lightboxOrigin, setLightboxOrigin] = useState<{ x: number; y: number }>({ x: 50, y: 50 });

  const galleryLength = product ? getProductGallery(product).length : 0;

  // Fechar com tecla ESC e navegar fotos com setas do teclado
  useEffect(() => {
    if (!product) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isLightboxOpen) {
          setIsLightboxOpen(false);
          setLightboxZoomed(false);
        } else {
          onClose();
        }
      } else if (e.key === 'ArrowRight' && galleryLength > 1) {
        setActiveImageIndex((prev) => (prev + 1) % galleryLength);
        setLightboxZoomed(false);
      } else if (e.key === 'ArrowLeft' && galleryLength > 1) {
        setActiveImageIndex((prev) => (prev - 1 + galleryLength) % galleryLength);
        setLightboxZoomed(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [product, onClose, isLightboxOpen, galleryLength]);

  // Sincroniza o tamanho selecionado e reseta foto ativa/zoom ao alterar o produto
  useEffect(() => {
    if (product) {
      const isBagOrWallet =
        product.category.toLowerCase().includes('bolsa') ||
        product.category.toLowerCase().includes('carteira') ||
        (product.sizes && product.sizes.includes('CM')) ||
        Boolean(product.dimensionsCm);
      setSelectedSize(isBagOrWallet ? 'CM' : product.sizes[0] || 'M');
      setActiveImageIndex(0);
      setIsLightboxOpen(false);
      setLightboxZoomed(false);
    }
  }, [product]);

  if (!product) return null;

  const gallery = getProductGallery(product);
  const safeIndex = activeImageIndex < gallery.length ? activeImageIndex : 0;
  const activeVariant = gallery[safeIndex] || {
    id: 'primary',
    color: product.color || 'Padrão',
    colorHex: product.colorHex || '#181316',
    image: product.image,
    isPrimary: true,
  };
  const activeImage = activeVariant.image;
  const displayActiveColor = getDisplayColorLabel(activeVariant.color);

  const goPrev = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (gallery.length <= 1) return;
    setActiveImageIndex((prev) => (prev - 1 + gallery.length) % gallery.length);
    setLightboxZoomed(false);
  };

  const goNext = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (gallery.length <= 1) return;
    setActiveImageIndex((prev) => (prev + 1) % gallery.length);
    setLightboxZoomed(false);
  };

  const handleLightboxMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!lightboxZoomed) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.min(100, Math.max(0, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.min(100, Math.max(0, ((e.clientY - rect.top) / rect.height) * 100));
    setLightboxOrigin({ x, y });
  };

  const isBagOrWallet =
    product.category.toLowerCase().includes('bolsa') ||
    product.category.toLowerCase().includes('carteira') ||
    (product.sizes && product.sizes.includes('CM')) ||
    Boolean(product.dimensionsCm);

  const whatsappPurchaseUrl = buildProductPurchaseWhatsAppLink(
    product,
    isBagOrWallet ? (product.dimensionsCm ? `CM (${product.dimensionsCm})` : 'CM') : selectedSize,
    currentStore,
    activeVariant.color
  );

  const installmentValue = (product.price / 3).toLocaleString('pt-BR', { minimumFractionDigits: 2 });
  const isPromo = product.isPromotion || (product.originalPrice && product.originalPrice > product.price);
  const isAvailable = product.inStock !== false && !isSold;

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-stone-900/65 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-4 md:p-6"
      onClick={onClose}
    >
      <div
        className="relative bg-white w-full max-w-2xl md:max-w-5xl rounded-2xl shadow-2xl overflow-hidden border border-[#F2DEE4] animate-fadeIn max-h-[94vh] flex flex-col md:flex-row"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Botão de Fechar no Topo (Alto Contraste e Sempre Visível com ring e fundo escuro) */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-3 right-3 z-50 p-2 sm:px-3 sm:py-1.5 bg-[#181316] hover:bg-[#B84E67] text-white rounded-full shadow-lg ring-2 ring-white/90 transition-all cursor-pointer flex items-center gap-1 group"
          title="Fechar Detalhes (Esc)"
          aria-label="Fechar Detalhes"
        >
          <X className="w-4 h-4 text-white group-hover:rotate-90 transition-transform" />
          <span className="text-xs font-semibold hidden sm:inline">Fechar</span>
        </button>

        {/* Coluna da Imagem do Produto: Galeria com toque para tela cheia */}
        <div className="md:w-1/2 bg-gradient-to-b from-[#FAF3F5] to-[#F5E6EB]/60 p-3 sm:p-5 flex flex-col items-center justify-center relative shrink-0 border-b md:border-b-0 md:border-r border-[#F2DEE4]">
          {/* Badges de Referência, Promoção e Reserva */}
          <div className="absolute top-3 left-3 flex flex-col gap-1.5 z-20 pointer-events-none">
            <span className="bg-[#141113]/85 text-[#F9D6DF] text-[11px] font-medium px-2.5 py-1 rounded-md backdrop-blur-xs">
              Ref: #{product.id}
            </span>
            {!isAvailable && (
              <span
                className={`text-[11px] font-bold px-2.5 py-1 rounded-md shadow-sm border flex items-center gap-1 backdrop-blur-xs ${
                  isSold
                    ? 'bg-rose-900/95 text-white border-rose-400/60'
                    : 'bg-amber-950/90 text-amber-200 border-amber-400/50'
                }`}
              >
                {isSold ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-rose-200" />
                    <span>Vendido</span>
                  </>
                ) : (
                  <>
                    <Clock className="w-3.5 h-3.5 text-amber-400" />
                    <span>Reservada na Mala</span>
                  </>
                )}
              </span>
            )}
            {isPromo && (
              <span className="bg-gradient-to-r from-[#E11D48] to-[#9F1239] text-white text-[11px] font-bold px-2.5 py-1 rounded-md shadow-sm flex items-center gap-1">
                <Flame className="w-3.5 h-3.5 text-amber-300 fill-amber-300" />
                <span>{product.promotionTag || 'OFERTA ESPECIAL'}</span>
              </span>
            )}
          </div>

          {/* Área principal da foto com ampliação ao clicar/tocar (sem efeito lupa ao passar o mouse) */}
          <div
            onClick={() => {
              setLightboxZoomed(false);
              setIsLightboxOpen(true);
            }}
            title="Clique ou toque para ampliar a foto"
            className="w-full h-[340px] sm:h-[430px] md:h-[520px] rounded-xl overflow-hidden bg-white border border-[#F0D5DD] shadow-md relative flex items-center justify-center cursor-zoom-in group/img select-none"
          >
            <img
              src={activeImage}
              alt={product.name}
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain"
            />

            {/* Setas Avançar / Voltar na foto principal */}
            {gallery.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={goPrev}
                  aria-label="Foto anterior"
                  title="Cor / foto anterior"
                  className="absolute left-3 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-white/95 hover:bg-white text-[#181316] shadow-lg border border-[#F0D5DD] flex items-center justify-center cursor-pointer transition-all active:scale-95"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={goNext}
                  aria-label="Próxima foto"
                  title="Próxima cor / foto"
                  className="absolute right-3 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-white/95 hover:bg-white text-[#181316] shadow-lg border border-[#F0D5DD] flex items-center justify-center cursor-pointer transition-all active:scale-95"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
                <span className="absolute bottom-3 left-3 px-2.5 py-1 rounded-full bg-[#141113]/85 text-white text-[11px] font-semibold backdrop-blur-xs tabular-nums">
                  {safeIndex + 1} / {gallery.length}
                  {displayActiveColor ? ` · ${displayActiveColor}` : ''}
                </span>
              </>
            )}

            {/* Botão para Ampliar Foto */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setLightboxZoomed(false);
                setIsLightboxOpen(true);
              }}
              className="absolute bottom-3 right-3 px-3 py-1.5 rounded-full bg-[#141113]/85 hover:bg-[#B84E67] text-white text-[11px] font-semibold flex items-center gap-1.5 shadow-md backdrop-blur-xs transition-colors cursor-pointer"
            >
              <ZoomIn className="w-3.5 h-3.5 text-[#F5BAC7]" />
              <span>Ampliar Foto</span>
            </button>
          </div>

          {/* Miniaturas se houver mais de 1 foto/cor */}
          {gallery.length > 1 && (
            <div className="flex items-start justify-center gap-2 mt-3 overflow-x-auto max-w-full pb-1">
              {gallery.map((g, idx) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setActiveImageIndex(idx)}
                  className={`flex flex-col items-center gap-1 shrink-0 cursor-pointer group/thumb`}
                  title={g.color}
                >
                  <div
                    className={`w-14 h-16 rounded-lg overflow-hidden border-2 transition-all bg-white ${
                      safeIndex === idx
                        ? 'border-[#B84E67] ring-2 ring-[#F2BAC7]/60 scale-105'
                        : 'border-[#F0D5DD] opacity-75 group-hover/thumb:opacity-100'
                    }`}
                  >
                    <img
                      src={g.image}
                      alt={`${product.name} - ${g.color}`}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  {getDisplayColorLabel(g.color) && (
                    <span className={`text-[10px] max-w-[60px] truncate ${safeIndex === idx ? 'font-bold text-[#B84E67]' : 'text-[#7A6B73]'}`}>
                      {getDisplayColorLabel(g.color)}
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}

          <div className="text-[11px] text-[#8C7A83] font-medium text-center mt-2">
            Toque na foto para ampliar
          </div>
        </div>

        {/* Coluna dos Detalhes (Rolagem suave caso necessário) */}
        <div className="md:w-1/2 p-5 sm:p-6 overflow-y-auto max-h-[94vh] flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center justify-between text-xs text-[#9E6170] font-medium uppercase tracking-wider pr-16 sm:pr-20">
              <div className="flex items-center gap-1.5">
                <span>{product.category}</span>
                {displayActiveColor && (
                  <>
                    <span>·</span>
                    <span>{displayActiveColor}</span>
                  </>
                )}
              </div>
              {isAvailable ? (
                <span className="text-[10px] text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 font-semibold normal-case">
                  Pronta Entrega
                </span>
              ) : isSold ? (
                <span className="text-[10px] text-rose-800 bg-rose-50 px-2 py-0.5 rounded border border-rose-200 font-bold normal-case flex items-center gap-1">
                  <Check className="w-2.5 h-2.5 text-rose-600" />
                  Vendido
                </span>
              ) : (
                <span className="text-[10px] text-amber-800 bg-amber-50 px-2 py-0.5 rounded border border-amber-200 font-semibold normal-case flex items-center gap-1">
                  <Clock className="w-2.5 h-2.5 text-amber-600" />
                  Indisponível (Em Prova)
                </span>
              )}
            </div>

            <h2 className="font-editorial text-2xl sm:text-3xl font-medium text-[#181316] mt-1.5 pr-8">
              {product.name}
            </h2>

            {/* Preços e Parcelamento */}
            <div
              className={`mt-2.5 pb-2 border-b border-[#F5E6EB] flex items-baseline justify-between ${
                isPromo ? 'bg-[#FFF5F7] p-2.5 rounded-xl border border-[#FFE4E6]' : ''
              }`}
            >
              <div>
                {product.originalPrice && product.originalPrice > product.price && (
                  <span className="text-xs text-stone-400 line-through block">
                    De R$ {product.originalPrice.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </span>
                )}
                <div className="flex items-baseline gap-2">
                  <span className={`text-2xl font-black tabular-nums ${isPromo ? 'text-[#E11D48]' : 'text-[#181316]'}`}>
                    {product.originalPrice && product.originalPrice > product.price ? 'Por ' : ''}
                    R$ {product.price.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </span>
                </div>
                <div className="text-xs text-[#7A6B73] mt-0.5">
                  Em até 3x de R$ {installmentValue} sem juros ou à vista
                </div>
              </div>
              <span className="text-[11px] text-[#B84E67] font-semibold bg-[#FDF2F4] px-2 py-1 rounded border border-[#F2DEE4]">
                Pronta Entrega
              </span>
            </div>

            <p className="text-[#5A4D54] text-xs sm:text-sm mt-3 leading-relaxed">
              {product.description}
            </p>

            {/* Especificações de Tecido e Dica */}
            <div className="mt-3.5 p-3 rounded-xl bg-[#FAF6F7] border border-[#F2DEE4] space-y-1.5">
              <div className="text-xs">
                <span className="font-semibold text-[#181316]">Composição: </span>
                <span className="text-[#5A4D54]">{product.fabric}</span>
              </div>
              <div className="text-xs">
                <span className="font-semibold text-[#181316]">Dica da Consultora {currentStore.consultantName || 'Consultora'}: </span>
                <span className="text-[#5A4D54]">{product.fitTip}</span>
              </div>
            </div>

            {!isAvailable && (
              isSold ? (
                <div className="mt-3 p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-950 flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold block text-rose-900">Peça Vendida</span>
                    <span className="text-[11px] text-rose-800 leading-relaxed block mt-0.5">
                      Esta peça já foi vendida e está indisponível para consulta ou reserva na mala.
                    </span>
                  </div>
                </div>
              ) : (
                <div className="mt-3 p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-950 flex items-start gap-2.5">
                  <Clock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold block text-amber-900">Peça Reservada na Mala de Outra Cliente</span>
                    <span className="text-[11px] text-amber-800 leading-relaxed block mt-0.5">
                      Esta peça está reservada em provador particular {currentStore.trialHours || 48}h no momento e não pode ser reservada em outra mala. Consulte {currentStore.consultantName || 'a consultora'} no WhatsApp para fila de espera ou peças similares!
                    </span>
                  </div>
                </div>
              )
            )}

            {/* Seletor de Cores disponíveis quando houver mais de 1 opção */}
            {gallery.length > 1 && (
              <div className="mt-4">
                <div className="text-xs text-[#5A4D54] mb-2">
                  <span className="font-semibold text-[#181316]">Cor selecionada: </span>
                  <span className="text-[#B84E67] font-bold">
                    {displayActiveColor || `Opção ${safeIndex + 1}`}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {gallery.map((g, idx) => {
                    const label = getDisplayColorLabel(g.color) || `Opção ${idx + 1}`;
                    return (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => setActiveImageIndex(idx)}
                        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-all cursor-pointer ${
                          safeIndex === idx
                            ? 'border-[#B84E67] bg-[#FDF2F4] text-[#B84E67] ring-1 ring-[#B84E67]/30'
                            : 'border-[#F0D5DD] bg-white text-[#5A4D54] hover:border-[#D87F95]'
                        }`}
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-stone-300 shrink-0"
                          style={{ backgroundColor: g.colorHex }}
                        />
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Seleção de Tamanho OU Medidas em CM */}
            <div className="mt-4">
              {isBagOrWallet ? (
                /* Bolsas e Carteiras: Mostra CM onde será incluída a medida */
                <div className="bg-[#FAF6F7] p-3 rounded-xl border border-[#F0D5DD]">
                  <div className="flex items-center justify-between text-xs text-[#5A4D54] mb-1.5">
                    <span className="font-bold text-[#181316] flex items-center gap-1.5">
                      <Ruler className="w-3.5 h-3.5 text-[#B84E67]" />
                      Medidas da Peça (CM):
                    </span>
                    <span className="text-xs font-bold text-[#B84E67] bg-[#FDF2F4] px-2 py-0.5 rounded border border-[#F2DEE4]">
                      CM (Centímetros)
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-[#181316] mt-1">
                    {product.dimensionsCm || '38cm x 28cm x 14cm (Largura x Altura x Profundidade)'}
                  </div>
                  <p className="text-[11px] text-[#7A6B73] mt-1">
                    Medidas precisas para acomodar seus pertences com elegância e conforto.
                  </p>
                </div>
              ) : (
                /* Roupas: Medidas padronizadas P, M, G1, G2, G3 */
                <div>
                  <div className="flex items-center justify-between text-xs text-[#5A4D54] mb-2">
                    <span className="font-semibold text-[#181316]">
                      Tamanho Desejado (P, M, G1, G2, G3):
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowSizeTable(!showSizeTable)}
                      className="flex items-center gap-1 text-[#B84E67] hover:underline cursor-pointer text-xs font-medium"
                    >
                      <Ruler className="w-3.5 h-3.5" />
                      <span>{showSizeTable ? 'Fechar Tabela' : 'Ver Guia de Medidas (CM)'}</span>
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {product.sizes.map((size) => (
                      <button
                        key={size}
                        type="button"
                        onClick={() => setSelectedSize(size)}
                        className={`text-sm px-4 py-2 rounded-lg border transition-all cursor-pointer font-bold ${
                          selectedSize === size
                            ? 'border-[#B84E67] bg-[#B84E67] text-white shadow-xs scale-105'
                            : 'border-[#F0D5DD] bg-white text-[#5A4D54] hover:border-[#D87F95] hover:bg-[#FDF2F4]'
                        }`}
                      >
                        {size}
                      </button>
                    ))}
                  </div>

                  {/* Tabela de Medidas Informativa (P, M, G1, G2, G3) */}
                  {showSizeTable && (
                    <div className="mt-3 p-3 rounded-xl bg-white border border-[#E8C5CE] shadow-xs text-[11px] space-y-1.5 animate-fadeIn">
                      <div className="font-bold text-[#B84E67] flex items-center gap-1 mb-1">
                        <Info className="w-3.5 h-3.5" />
                        <span>Tabela de Medidas do Ateliê {currentStore.name || 'da Loja'} (CM):</span>
                      </div>
                      <div className="grid grid-cols-5 gap-1.5 text-center font-medium">
                        <div className="bg-[#FAF6F7] p-1 rounded border border-[#F2DEE4]">
                          <span className="font-bold block text-[#B84E67]">P</span>
                          <span className="text-[10px] text-stone-600 block">Busto: 88-92</span>
                          <span className="text-[10px] text-stone-600 block">Quadril: 96-100</span>
                        </div>
                        <div className="bg-[#FAF6F7] p-1 rounded border border-[#F2DEE4]">
                          <span className="font-bold block text-[#B84E67]">M</span>
                          <span className="text-[10px] text-stone-600 block">Busto: 94-98</span>
                          <span className="text-[10px] text-stone-600 block">Quadril: 102-106</span>
                        </div>
                        <div className="bg-[#FAF6F7] p-1 rounded border border-[#F2DEE4]">
                          <span className="font-bold block text-[#B84E67]">G1</span>
                          <span className="text-[10px] text-stone-600 block">Busto: 100-106</span>
                          <span className="text-[10px] text-stone-600 block">Quadril: 108-114</span>
                        </div>
                        <div className="bg-[#FAF6F7] p-1 rounded border border-[#F2DEE4]">
                          <span className="font-bold block text-[#B84E67]">G2</span>
                          <span className="text-[10px] text-stone-600 block">Busto: 108-114</span>
                          <span className="text-[10px] text-stone-600 block">Quadril: 116-122</span>
                        </div>
                        <div className="bg-[#FAF6F7] p-1 rounded border border-[#F2DEE4]">
                          <span className="font-bold block text-[#B84E67]">G3</span>
                          <span className="text-[10px] text-stone-600 block">Busto: 116-122</span>
                          <span className="text-[10px] text-stone-600 block">Quadril: 124-130</span>
                        </div>
                      </div>
                      <p className="text-[10px] text-[#7A6B73] text-center pt-1">
                        Na dúvida, enviamos um tamanho reserva na sua mala para você provar sem compromisso!
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Modal Actions: Venda Direta WhatsApp & Mala Digital & Fechar */}
          <div className="pt-3 border-t border-[#F2DEE4] space-y-2.5">
            {/* Botão de Edição para Vendedora */}
            {onEditProduct && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEditProduct(product);
                }}
                className="w-full py-2.5 text-xs font-bold bg-[#FFF5F8] text-[#B84E67] border border-[#F8D2DD] rounded-xl hover:bg-[#FFEBF1] transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs mb-1"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Substituir Foto, Medidas ou Valor Desta Peça</span>
              </button>
            )}

            {/* 1. Compra Direta no WhatsApp */}
            {isAvailable ? (
              <a
                href={whatsappPurchaseUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-3 px-4 text-sm font-semibold bg-[#25D366] hover:bg-[#20ba59] text-white rounded-xl transition-all shadow-xs flex items-center justify-center gap-2 cursor-pointer group/wa"
              >
                <WhatsAppIcon className="w-4 h-4 text-white group-hover/wa:scale-110 transition-transform" />
                <span>Consultas - WhatsApp</span>
              </a>
            ) : (
              <button
                type="button"
                disabled
                className="w-full py-3 px-4 text-sm font-semibold rounded-xl bg-stone-100 text-stone-500 border border-stone-200 cursor-not-allowed flex items-center justify-center gap-2 shadow-none"
              >
                <WhatsAppIcon className="w-4 h-4 text-stone-400" />
                <span>Consultas - WhatsApp (Indisponível)</span>
              </button>
            )}

            {/* 2. Mala Digital / Provador em Casa 48h */}
            {!isAvailable ? (
              <button
                type="button"
                disabled
                className={`w-full py-3 text-sm font-semibold rounded-xl border cursor-not-allowed flex items-center justify-center gap-2 shadow-none ${
                  isSold
                    ? 'bg-rose-50 text-rose-700 border-rose-200'
                    : 'bg-stone-100 text-stone-500 border-stone-200'
                }`}
              >
                {isSold ? (
                  <>
                    <Check className="w-4 h-4 text-rose-600" />
                    <span>Vendido (Indisponível)</span>
                  </>
                ) : (
                  <>
                    <Clock className="w-4 h-4 text-amber-600" />
                    <span>Peça Reservada na Mala (Indisponível no Momento)</span>
                  </>
                )}
              </button>
            ) : isInMala ? (
              <button
                onClick={() => {
                  onRemoveFromMala(product.id);
                  onClose();
                }}
                className="w-full py-3 text-sm font-medium bg-[#FAF2F4] text-[#B84E67] border border-[#F0D5DD] rounded-xl hover:bg-[#FDE8ED] transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <Check className="w-4 h-4 text-[#B84E67]" />
                <span>Peça já está na sua mala (Clique para remover)</span>
              </button>
            ) : (
              <button
                onClick={() => {
                  if (isMalaFull) return;
                  onAddToMala(product, isBagOrWallet ? 'CM' : selectedSize, activeVariant.color);
                  onClose();
                }}
                disabled={isMalaFull}
                className={`w-full py-3 text-sm font-semibold rounded-xl transition-colors flex items-center justify-center gap-2 cursor-pointer ${
                  isMalaFull
                    ? 'bg-stone-200 text-stone-400 cursor-not-allowed'
                    : 'bg-[#181316] text-[#FAF6F7] hover:bg-[#2A2025] border border-[#F2BAC7]/30 shadow-xs'
                }`}
              >
                <ShoppingBag className="w-4 h-4 text-[#F5BAC7]" />
                <span>
                  {isBagOrWallet
                    ? 'Adicionar à Mala Digital (Medida CM)'
                    : `Adicionar à Mala Digital (Tam. ${selectedSize})`}
                </span>
              </button>
            )}

            {/* 3. Botão Explícito de Fechar no rodapé do modal */}
            <button
              type="button"
              onClick={onClose}
              className="w-full py-2.5 px-4 text-xs font-bold text-stone-700 bg-stone-100 hover:bg-stone-200 border border-stone-300 rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-1.5"
            >
              <X className="w-4 h-4 text-stone-600" />
              <span>Fechar Detalhes</span>
            </button>

            <p className="text-[11px] text-center text-[#7A6B73]">
              Entrega expressa ou retirada no balcão da loja física · Atendimento direto com {currentStore.consultantName || 'nossa consultora'}
            </p>
          </div>
        </div>
      </div>

      {/* Ampliação em Tela Cheia ao Clicar / Tocar */}
      {isLightboxOpen && (
        <div
          className="fixed inset-0 z-[70] bg-black/92 backdrop-blur-md flex flex-col items-center justify-center p-3 sm:p-6 animate-fadeIn"
          onClick={(e) => {
            e.stopPropagation();
            setIsLightboxOpen(false);
            setLightboxZoomed(false);
          }}
        >
          {/* Barra superior da foto ampliada */}
          <div
            className="w-full max-w-4xl flex items-center justify-between gap-2 pb-3 text-white z-10"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="min-w-0">
              <span className="text-xs sm:text-sm font-medium text-white truncate block">
                {product.name}
              </span>
              <span className="text-[11px] text-stone-400 block">
                {lightboxZoomed ? 'Toque na foto para reduzir' : 'Toque na foto para aproximar ainda mais'}
                {gallery.length > 1
                  ? ` · ${safeIndex + 1} / ${gallery.length}${displayActiveColor ? ` (${displayActiveColor})` : ''}`
                  : ''}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setLightboxZoomed((prev) => !prev)}
                className="px-3 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                {lightboxZoomed ? (
                  <>
                    <ZoomOut className="w-4 h-4 text-[#F5BAC7]" />
                    <span>Reduzir</span>
                  </>
                ) : (
                  <>
                    <ZoomIn className="w-4 h-4 text-[#F5BAC7]" />
                    <span>Mais Zoom</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsLightboxOpen(false);
                  setLightboxZoomed(false);
                }}
                className="px-3 py-1.5 rounded-full bg-[#B84E67] hover:bg-[#9E3E54] text-white text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
                <span>Fechar</span>
              </button>
            </div>
          </div>

          {/* Imagem ampliada */}
          <div
            onClick={(e) => {
              e.stopPropagation();
              setLightboxZoomed((prev) => !prev);
            }}
            onMouseMove={handleLightboxMove}
            className={`relative w-full max-w-4xl flex-1 max-h-[82vh] rounded-2xl overflow-hidden bg-stone-950/60 border border-white/10 flex items-center justify-center select-none ${
              lightboxZoomed ? 'cursor-zoom-out' : 'cursor-zoom-in'
            }`}
          >
            <img
              src={activeImage}
              alt={`${product.name} - ${activeVariant.color}`}
              referrerPolicy="no-referrer"
              style={
                lightboxZoomed
                  ? {
                      transformOrigin: `${lightboxOrigin.x}% ${lightboxOrigin.y}%`,
                      transform: 'scale(2)',
                    }
                  : undefined
              }
              className="max-w-full max-h-[82vh] object-contain transition-transform duration-200 ease-out"
            />

            {gallery.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={goPrev}
                  aria-label="Foto anterior"
                  className="absolute left-3 top-1/2 -translate-y-1/2 z-20 w-11 h-11 rounded-full bg-white/90 hover:bg-white text-[#181316] shadow-xl flex items-center justify-center cursor-pointer transition-all active:scale-95"
                >
                  <ChevronLeft className="w-6 h-6" />
                </button>
                <button
                  type="button"
                  onClick={goNext}
                  aria-label="Próxima foto"
                  className="absolute right-3 top-1/2 -translate-y-1/2 z-20 w-11 h-11 rounded-full bg-white/90 hover:bg-white text-[#181316] shadow-xl flex items-center justify-center cursor-pointer transition-all active:scale-95"
                >
                  <ChevronRight className="w-6 h-6" />
                </button>
              </>
            )}
          </div>

          {/* Miniaturas na tela cheia se houver mais de uma foto */}
          {gallery.length > 1 && (
            <div
              className="flex items-center gap-2 pt-3 overflow-x-auto max-w-full"
              onClick={(e) => e.stopPropagation()}
            >
              {gallery.map((g, idx) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => {
                    setActiveImageIndex(idx);
                    setLightboxZoomed(false);
                  }}
                  title={g.color}
                  className={`w-12 h-14 rounded-lg overflow-hidden border-2 transition-all cursor-pointer bg-white shrink-0 ${
                    safeIndex === idx
                      ? 'border-[#F5BAC7] scale-105'
                      : 'border-white/30 opacity-65 hover:opacity-100'
                  }`}
                >
                  <img
                    src={g.image}
                    alt={`${product.name} - ${g.color}`}
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
