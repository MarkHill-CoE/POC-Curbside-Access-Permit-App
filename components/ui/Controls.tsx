
import React from 'react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'success' | 'danger' | 'ghost';
  fullWidth?: boolean;
}

export const Button: React.FC<ButtonProps> = ({ 
  children, 
  variant = 'primary', 
  fullWidth = true, 
  className = '', 
  ...props 
}) => {
  const baseStyles = "min-h-[56px] px-6 py-3 rounded-xl font-black uppercase tracking-widest text-sm transition-all active:scale-[0.98] focus:ring-4 outline-none flex items-center justify-center gap-2";
  
  const variants = {
    primary: "bg-[#005596] text-white shadow-lg focus:ring-blue-300",
    secondary: "bg-white border-2 border-slate-300 text-black focus:ring-slate-300",
    success: "bg-[#78be20] text-white shadow-lg focus:ring-green-300",
    danger: "bg-red-600 text-white shadow-lg focus:ring-red-300",
    ghost: "bg-transparent text-[#005596] focus:ring-blue-100 min-h-0 py-2 px-0"
  };

  return (
    <button 
      className={`${baseStyles} ${variants[variant]} ${fullWidth ? 'w-full' : ''} ${className} ${props.disabled ? 'opacity-50 cursor-not-allowed grayscale' : ''}`}
      {...props}
    >
      {children}
    </button>
  );
};

interface InputFieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  subLabel?: string;
}

export const InputField: React.FC<InputFieldProps> = ({ label, error, subLabel, className = '', ...props }) => (
  <div className={`space-y-1 ${className}`}>
    <label htmlFor={props.id} className="block text-[0.625rem] font-black uppercase tracking-widest ml-1 text-slate-700">
      {label}{props.required && '*'}
    </label>
    {subLabel && <p className="text-[0.65rem] font-semibold text-slate-500 ml-1 mb-1">{subLabel}</p>}
    <input
      {...props}
      className={`w-full p-4 rounded-xl border-2 transition-all outline-none font-bold placeholder:text-slate-400 ${
        error ? 'border-red-500 bg-red-50' : 'border-slate-300 focus:border-[#005596]'
      }`}
    />
    {error && <p className="text-red-600 text-[0.625rem] font-bold mt-1 uppercase ml-1" role="alert">{error}</p>}
  </div>
);

export const RadioOption: React.FC<{
  label: string;
  checked: boolean;
  onChange: () => void;
  name: string;
}> = ({ label, checked, onChange, name }) => (
  <label className={`flex items-center gap-4 p-5 min-h-[72px] bg-white border-2 rounded-2xl cursor-pointer active:scale-[0.99] transition-all focus-within:ring-4 focus-within:ring-blue-300 ${checked ? 'border-[#005596] bg-blue-50' : 'border-slate-200'}`}>
    <input 
      type="radio" 
      name={name} 
      checked={checked} 
      onChange={onChange} 
      className="w-6 h-6 accent-[#005596] shrink-0" 
    />
    <span className="text-black font-black text-[0.9rem] leading-tight">{label}</span>
  </label>
);
