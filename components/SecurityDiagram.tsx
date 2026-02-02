
import React from 'react';

const SecurityDiagram: React.FC = () => {
  return (
    <div className="w-full bg-white rounded-3xl p-6 shadow-inner border border-slate-100 overflow-hidden">
      <svg 
        viewBox="0 0 400 560" 
        className="w-full h-auto" 
        fill="none" 
        xmlns="http://www.w3.org/2000/svg"
        aria-label="Privacy-First Verification Architecture Diagram"
      >
        {/* Connection Lines */}
        <line x1="200" y1="90" x2="200" y2="150" stroke="#CBD5E1" strokeWidth="2" strokeDasharray="4 4" />
        <line x1="200" y1="230" x2="200" y2="280" stroke="#CBD5E1" strokeWidth="2" />
        <line x1="200" y1="360" x2="200" y2="410" stroke="#CBD5E1" strokeWidth="2" />
        <line x1="200" y1="480" x2="200" y2="520" stroke="#CBD5E1" strokeWidth="2" />

        {/* User Input Section */}
        <g id="input">
          <rect x="140" y="20" width="120" height="70" rx="12" fill="#F1F5F9" stroke="#E2E8F0" strokeWidth="2" />
          <path d="M185 45h30m-15-15v30" stroke="#005596" strokeWidth="3" strokeLinecap="round" />
          <text x="200" y="110" textAnchor="middle" fill="#64748B" fontSize="12" fontWeight="800" className="uppercase tracking-widest">Capture Photos</text>
        </g>

        {/* Secure Environment Box */}
        <rect x="40" y="150" width="320" height="340" rx="24" fill="#F8FAFC" stroke="#005596" strokeWidth="3" strokeDasharray="8 8" />
        <text x="200" y="175" textAnchor="middle" fill="#005596" fontSize="10" fontWeight="900" className="uppercase tracking-widest">Secure Browser Sandbox</text>

        {/* Local OCR Section */}
        <g id="ocr">
          <circle cx="200" cy="245" r="45" fill="white" stroke="#005596" strokeWidth="2" />
          <path d="M185 235l10 20 20-30" stroke="#78BE20" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          <text x="200" y="310" textAnchor="middle" fill="#1E293B" fontSize="14" fontWeight="800">In-Memory OCR</text>
          <text x="200" y="325" textAnchor="middle" fill="#64748B" fontSize="10" fontWeight="600">Text extracted without storage</text>
        </g>

        {/* Matching Logic */}
        <g id="matching">
          <rect x="100" y="370" width="200" height="90" rx="16" fill="white" stroke="#E2E8F0" strokeWidth="2" />
          <circle cx="150" cy="415" r="15" fill="#E2E8F0" />
          <circle cx="200" cy="415" r="15" fill="#E2E8F0" />
          <circle cx="250" cy="415" r="15" fill="#E2E8F0" />
          <text x="200" y="450" textAnchor="middle" fill="#1E293B" fontSize="12" fontWeight="800">Triple-Match Logic</text>
        </g>

        {/* Never Leaves Device Badge */}
        <g id="cloud-blocked">
          <path d="M300 210c-5-10-20-10-25-2-10-5-25 0-25 15h60c0-8-5-13-10-13z" fill="#E2E8F0" opacity="0.5" />
          <line x1="240" y1="190" x2="310" y2="230" stroke="#EF4444" strokeWidth="4" strokeLinecap="round" />
          <line x1="310" y1="190" x2="240" y2="230" stroke="#EF4444" strokeWidth="4" strokeLinecap="round" />
          <text x="275" y="250" textAnchor="middle" fill="#EF4444" fontSize="8" fontWeight="900" className="uppercase tracking-widest">No Cloud Upload</text>
        </g>

        {/* Approval Result */}
        <g id="result">
          <circle cx="200" cy="520" r="25" fill="#78BE20" />
          <path d="M190 520l7 7 13-14" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <text x="200" y="555" textAnchor="middle" fill="#78BE20" fontSize="12" fontWeight="800" className="uppercase tracking-widest">Verified Locally</text>
        </g>
      </svg>
    </div>
  );
};

export default SecurityDiagram;
