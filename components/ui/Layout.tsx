
import React from 'react';

export const StepContainer: React.FC<{ 
  title: string; 
  subtitle?: string; 
  children: React.ReactNode; 
  animationClass?: string;
}> = ({ title, subtitle, children, animationClass = "animate-in slide-in-from-right duration-300" }) => (
  <section className={`space-y-6 ${animationClass}`}>
    {title && (
      <div className="mb-6">
        <h2 className="text-2xl font-black text-[#005596] leading-tight">{title}</h2>
        {subtitle && <p className="text-black text-sm font-semibold opacity-70 mt-1">{subtitle}</p>}
      </div>
    )}
    {children}
  </section>
);

export const InfoCard: React.FC<{ children: React.ReactNode; variant?: 'info' | 'warning' }> = ({ children, variant = 'info' }) => {
  const styles = {
    info: "bg-slate-100 border-slate-200 text-slate-700",
    warning: "bg-red-50 border-red-200 text-red-700"
  };
  return (
    <div className={`p-5 rounded-2xl border-2 mb-6 ${styles[variant]}`} role="note">
      <div className="text-[0.7rem] font-bold leading-snug">
        {children}
      </div>
    </div>
  );
};
