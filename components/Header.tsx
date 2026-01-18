
import React from 'react';

interface HeaderProps {
  onBack?: () => void;
  onHome?: () => void;
  showBack?: boolean;
  showHome?: boolean;
}

const Header: React.FC<HeaderProps> = ({ onBack, onHome, showBack, showHome }) => {
  return (
    <header className="bg-[#005596] text-white px-4 py-3 flex items-center justify-between shadow-md sticky top-0 z-50 min-h-[64px]">
      <div className="flex items-center gap-1">
        {showBack && (
          <button 
            onClick={onBack}
            className="w-12 h-12 flex items-center justify-center hover:bg-white/10 active:bg-white/20 rounded-full transition-colors focus:outline-none"
            aria-label="Go back to previous step"
          >
            <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"></polyline></svg>
          </button>
        )}
        <div className="flex flex-col ml-1">
          <span className="font-bold text-lg leading-tight tracking-tight">Edmonton</span>
          <span className="text-[10px] uppercase tracking-widest font-semibold opacity-90">Residential Parking</span>
        </div>
      </div>
      
      <nav className="flex items-center gap-1" aria-label="Quick actions">
        {showHome && (
          <button 
            onClick={onHome}
            className="w-12 h-12 flex items-center justify-center hover:bg-white/10 active:bg-white/20 rounded-full transition-colors focus:outline-none"
            aria-label="Return to application home"
          >
            <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path><polyline points="9 22 9 12 15 12 15 22"></polyline></svg>
          </button>
        )}
        <button 
          className="w-12 h-12 flex items-center justify-center hover:bg-white/10 active:bg-white/20 rounded-full transition-colors opacity-90 hover:opacity-100 focus:outline-none"
          aria-label="Main menu"
          aria-expanded="false"
        >
          <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="3" y1="12" x2="21" y2="12"></line><line x1="3" y1="6" x2="21" y2="6"></line><line x1="3" y1="18" x2="21" y2="18"></line></svg>
        </button>
      </nav>
    </header>
  );
};

export default Header;
