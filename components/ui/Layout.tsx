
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

export const ProgressIndicator: React.FC<{ currentStep: number }> = ({ currentStep }) => {
  const steps = ["Instructions", "License", "Registration", "Verify"];

  return (
    <div className="flex w-full items-start mb-10">
      {steps.map((label, index) => {
        const stepNumber = index + 1;
        const isCompleted = stepNumber < currentStep;
        const isActive = stepNumber === currentStep;

        return (
          <React.Fragment key={label}>
            <div className="flex flex-col items-center text-center w-16 shrink-0">
              <div
                className={`w-10 h-10 rounded-full flex items-center justify-center font-black text-sm border-2 transition-all duration-300
                  ${isCompleted ? 'bg-[#78be20] border-[#78be20] text-white' : ''}
                  ${isActive ? 'bg-[#005596] border-[#005596] text-white scale-110 shadow-lg' : ''}
                  ${!isCompleted && !isActive ? 'bg-white border-slate-300 text-slate-400' : ''}
                `}
                aria-current={isActive ? 'step' : undefined}
              >
                {isCompleted ? (
                  <svg aria-label="Completed" xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
                ) : (
                  stepNumber
                )}
              </div>
              <p className={`mt-2 text-[0.6rem] uppercase font-black tracking-widest transition-colors
                ${isActive ? 'text-[#005596]' : 'text-slate-400'}
              `}>{label}</p>
            </div>
            
            {stepNumber < steps.length && (
              <div className={`flex-1 mt-5 h-1 transition-colors duration-300
                ${isCompleted ? 'bg-[#78be20]' : 'bg-slate-200'}
              `}></div>
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
};
