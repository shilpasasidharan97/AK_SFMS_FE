import { AlertTriangle } from 'lucide-react';

export const ConfirmDialog = ({ 
  isOpen, 
  onClose, 
  onConfirm, 
  title = 'Are you sure?', 
  message = 'This action cannot be undone. Please confirm to proceed.',
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  type = 'danger' // danger, warning, primary
}) => {
  if (!isOpen) return null;

  const typeConfig = {
    danger: {
      btn: 'bg-brand-danger hover:bg-rose-600 focus:ring-rose-500/20 text-white',
      icon: 'text-brand-danger bg-brand-danger/10'
    },
    warning: {
      btn: 'bg-brand-warning hover:bg-amber-600 focus:ring-amber-500/20 text-white',
      icon: 'text-brand-warning bg-brand-warning/10'
    },
    primary: {
      btn: 'bg-brand-primary hover:bg-green-600 focus:ring-green-500/20 text-white',
      icon: 'text-brand-primary bg-brand-primary/10'
    }
  };

  const cfg = typeConfig[type] || typeConfig.danger;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div 
        onClick={onClose}
        className="absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity"
      ></div>

      {/* Modal Dialog Card */}
      <div className="relative w-full max-w-sm bg-slate-900 border border-white/10 rounded-2xl shadow-2xl p-4 sm:p-6 max-h-[90vh] overflow-y-auto z-10 animate-fade-in">
        <div className="flex gap-3 sm:gap-4">
          <div className={`p-3 rounded-xl h-fit shrink-0 ${cfg.icon}`}>
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <h3 className="text-base font-bold font-heading text-white">{title}</h3>
            <p className="text-xs text-gray-400 mt-2 leading-relaxed">{message}</p>
          </div>
        </div>

        {/* Buttons */}
        <div className="flex flex-wrap items-center justify-end gap-3 mt-6">
          <button 
            onClick={onClose}
            className="px-4 py-2 border border-dark-border bg-white/5 hover:bg-white/10 hover:text-white rounded-xl text-xs font-semibold text-gray-300 transition-colors"
          >
            {cancelText}
          </button>
          <button 
            onClick={() => {
              onConfirm();
              onClose();
            }}
            className={`px-4 py-2 rounded-xl text-xs font-semibold focus:ring-4 transition-all duration-200 ${cfg.btn}`}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
};
export default ConfirmDialog;
