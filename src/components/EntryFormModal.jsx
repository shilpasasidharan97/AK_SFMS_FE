import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

export const EntryFormModal = ({ isOpen, onClose, title, children, maxWidthClass = 'max-w-md' }) => {
  // ESC key listener to dismiss modal
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'hidden'; // Lock body scroll
    }
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'unset';
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4">
      {/* Backdrop */}
      <div 
        onClick={onClose}
        className="absolute inset-0 bg-black/70 backdrop-blur-sm transition-opacity duration-300"
      ></div>

      {/* Modal Card */}
      <div className={`relative w-full ${maxWidthClass} bg-slate-900 border border-white/10 rounded-2xl shadow-2xl p-4 sm:p-6 overflow-y-auto max-h-[90vh] animate-fade-in z-10`}>
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-dark-border pb-3 mb-4 sm:mb-5">
          <h3 className="text-sm sm:text-base font-bold font-heading text-white min-w-0 break-words">{title}</h3>
          <button 
            onClick={onClose}
            className="p-1 rounded-lg text-gray-400 hover:text-white hover:bg-white/5 transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div>{children}</div>
      </div>
    </div>,
    document.body
  );
};
export default EntryFormModal;
