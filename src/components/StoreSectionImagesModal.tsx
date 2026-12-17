import React, { useState, useEffect, useRef } from 'react';
import { X, Upload, RotateCcw, Image as ImageIcon, Check, Link as LinkIcon } from 'lucide-react';
import { StoreConfig } from '../types';
import { HERO_IMAGE, MALA_DIGITAL_IMAGE } from '../data/products';
import { compressImageFile } from '../utils/productStorage';

interface StoreSectionImagesModalProps {
  isOpen: boolean;
  onClose: () => void;
  store: StoreConfig;
  onSaveImages: (images: {
    collectionImageUrl?: string;
    heroImageUrl?: string;
    malaSectionImageUrl?: string;
  }) => void;
  onShowToast?: (message: string) => void;
}

type SectionKey = 'collectionImageUrl' | 'heroImageUrl' | 'malaSectionImageUrl';

const SECTION_ITEMS: Array<{
  key: SectionKey;
  title: string;
  subtitle: string;
  defaultImage: string;
  aspectHint: string;
}> = [
  {
    key: 'collectionImageUrl',
    title: 'Bolsas & Peças Exclusivas · Pronta Entrega ou Provador 48h',
    subtitle: 'Foto lateral da seção Coleção da loja',
    defaultImage: '/images/foto_principal_jo_bolsas.jpg',
    aspectHint: 'Retrato ou quadrada (ex: 3:4)',
  },
  {
    key: 'heroImageUrl',
    title: 'O Provador Mais Glamouroso é o Seu Próprio Closet',
    subtitle: 'Foto principal da capa do Provador',
    defaultImage: HERO_IMAGE,
    aspectHint: 'Paisagem (ex: 4:3)',
  },
  {
    key: 'malaSectionImageUrl',
    title: 'Mala Provador Digital Particular',
    subtitle: 'Foto do showroom na seção Como Funciona',
    defaultImage: MALA_DIGITAL_IMAGE,
    aspectHint: 'Paisagem ou quadrada',
  },
];

export const StoreSectionImagesModal: React.FC<StoreSectionImagesModalProps> = ({
  isOpen,
  onClose,
  store,
  onSaveImages,
  onShowToast,
}) => {
  const [formValues, setFormValues] = useState<Record<SectionKey, string>>({
    collectionImageUrl: store.collectionImageUrl || '',
    heroImageUrl: store.heroImageUrl || '',
    malaSectionImageUrl: store.malaSectionImageUrl || '',
  });
  const [uploadingKey, setUploadingKey] = useState<SectionKey | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const fileInputRefs = useRef<Record<SectionKey, HTMLInputElement | null>>({
    collectionImageUrl: null,
    heroImageUrl: null,
    malaSectionImageUrl: null,
  });

  useEffect(() => {
    if (isOpen) {
      setFormValues({
        collectionImageUrl: store.collectionImageUrl || '',
        heroImageUrl: store.heroImageUrl || '',
        malaSectionImageUrl: store.malaSectionImageUrl || '',
      });
      setUploadError(null);
      setUploadingKey(null);
    }
  }, [isOpen, store]);

  if (!isOpen) return null;

  const handleFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    key: SectionKey
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setUploadError('Selecione um arquivo de imagem válido (JPG, PNG, WEBP).');
      return;
    }

    try {
      setUploadingKey(key);
      setUploadError(null);
      const dataUrl = await compressImageFile(file, 1200, 1200, 0.85);
      setFormValues((prev) => ({ ...prev, [key]: dataUrl }));
      onShowToast?.('Foto carregada! Clique em "Salvar Fotos da Loja" para aplicar.');
    } catch (err) {
      console.error(err);
      setUploadError('Erro ao processar a foto selecionada. Tente outro arquivo ou cole um link.');
    } finally {
      setUploadingKey(null);
      const inputEl = fileInputRefs.current[key];
      if (inputEl) inputEl.value = '';
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveImages({
      collectionImageUrl: formValues.collectionImageUrl.trim() || undefined,
      heroImageUrl: formValues.heroImageUrl.trim() || undefined,
      malaSectionImageUrl: formValues.malaSectionImageUrl.trim() || undefined,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-stone-900/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5">
      <div className="relative bg-white w-full max-w-4xl rounded-2xl shadow-2xl overflow-hidden border border-[#F2DEE4] flex flex-col max-h-[92vh] animate-fadeIn">
        {/* Header */}
        <div className="p-4 sm:p-6 bg-[#141113] text-white flex items-center justify-between border-b border-[#2E242B]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#F5BAC7]/15 border border-[#F5BAC7]/30 flex items-center justify-center text-[#F5BAC7]">
              <ImageIcon className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-editorial text-lg sm:text-xl font-medium text-white">
                Fotos das Seções da Loja
              </h3>
              <p className="text-[11px] sm:text-xs text-stone-300">
                Substitua as imagens das seções principais de <strong>{store.name}</strong>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full text-stone-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="Fechar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto p-4 sm:p-6 space-y-4">
          {uploadError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
              {uploadError}
            </div>
          )}

          <div className="space-y-4">
            {SECTION_ITEMS.map((item, idx) => {
              const customUrl = formValues[item.key].trim();
              const activePreview = customUrl || item.defaultImage;
              const isCustom = Boolean(customUrl);
              const isLoading = uploadingKey === item.key;

              return (
                <div
                  key={item.key}
                  className="rounded-2xl border border-[#F0D5DD] bg-[#FAF6F7]/70 p-4 flex flex-col sm:flex-row gap-4 items-stretch"
                >
                  {/* Thumbnail Preview */}
                  <div className="w-full sm:w-44 h-40 sm:h-36 rounded-xl overflow-hidden border border-[#E8D4DC] bg-stone-900 shrink-0 relative">
                    <img
                      src={activePreview}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover object-center"
                    />
                    <span
                      className={`absolute top-2 left-2 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                        isCustom
                          ? 'bg-emerald-600 text-white'
                          : 'bg-[#141113]/80 text-[#F5BAC7]'
                      }`}
                    >
                      {isCustom ? 'Personalizada' : 'Padrão'}
                    </span>
                  </div>

                  {/* Controls */}
                  <div className="flex-1 min-w-0 flex flex-col justify-between gap-3">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#B84E67] block">
                        Opção {idx + 1} · {item.subtitle}
                      </span>
                      <h4 className="text-sm font-bold text-[#181316] mt-0.5 leading-snug">
                        {item.title}
                      </h4>
                      <span className="text-[11px] text-[#7A6B73] block mt-0.5">
                        Proporção recomendada: {item.aspectHint}
                      </span>
                    </div>

                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          ref={(el) => {
                            fileInputRefs.current[item.key] = el;
                          }}
                          type="file"
                          accept="image/*"
                          onChange={(e) => handleFileUpload(e, item.key)}
                          className="hidden"
                        />
                        <button
                          type="button"
                          disabled={isLoading}
                          onClick={() => fileInputRefs.current[item.key]?.click()}
                          className="px-3.5 py-2 rounded-xl bg-[#181316] hover:bg-[#2A2025] text-[#FAF6F7] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
                        >
                          <Upload className="w-3.5 h-3.5 text-[#F5BAC7]" />
                          <span>{isLoading ? 'Carregando...' : 'Enviar Foto (JPG/PNG)'}</span>
                        </button>

                        {isCustom && (
                          <button
                            type="button"
                            onClick={() =>
                              setFormValues((prev) => ({ ...prev, [item.key]: '' }))
                            }
                            className="px-3 py-2 rounded-xl border border-stone-300 bg-white hover:bg-stone-50 text-stone-700 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5 text-stone-500" />
                            <span>Restaurar Padrão</span>
                          </button>
                        )}
                      </div>

                      <div className="relative">
                        <LinkIcon className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          value={
                            formValues[item.key].startsWith('data:image/')
                              ? ''
                              : formValues[item.key]
                          }
                          onChange={(e) =>
                            setFormValues((prev) => ({
                              ...prev,
                              [item.key]: e.target.value,
                            }))
                          }
                          placeholder={
                            formValues[item.key].startsWith('data:image/')
                              ? 'Foto enviada do aparelho (ou cole outro link aqui para substituir)'
                              : 'Ou cole o link (URL) da imagem aqui...'
                          }
                          className="w-full pl-8 pr-3 py-2 bg-white border border-[#F0D5DD] rounded-xl text-xs text-[#181316] placeholder:text-stone-400 focus:outline-none focus:border-[#B84E67]"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Footer Actions */}
          <div className="pt-4 border-t border-stone-200 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 border border-stone-300 rounded-xl text-xs font-semibold text-stone-700 hover:bg-stone-50 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 bg-[#B84E67] hover:bg-[#9E3E54] text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>Salvar Fotos da Loja</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
