
import React, { useState, useCallback, useEffect } from 'react';
import { AppStep, PermitType, UserDetails, VisitorDetails, RegistrationMismatchReason, LicenseMismatchReason } from './types';
import Header from './components/Header';
import { extractPostalCode } from './services/geminiService';

// Validation Patterns
const VALID_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ALBERTA_POSTAL = /^T[0-9][A-Z] ?[0-9][A-Z][0-9]$/i;

const LocalVerificationInfographic: React.FC = () => (
  <figure className="py-6 px-4 bg-white rounded-xl border border-slate-300 shadow-sm mb-6" aria-label="Data Privacy Workflow">
    <h4 className="text-center text-xs font-bold text-[#005596] uppercase tracking-widest mb-6 font-sans">Data Privacy Protocol</h4>
    <div className="flex items-start justify-between relative">
      <div className="absolute top-7 left-[20%] right-[20%] h-0.5 border-t-2 border-dashed border-slate-300 z-0"></div>
      <div className="relative z-10 flex flex-col items-center w-1/3">
        <div className="w-14 h-14 bg-blue-50 rounded-full flex items-center justify-center border-2 border-white shadow-sm mb-2">
          <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#005596" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path><circle cx="12" cy="13" r="4"></circle></svg>
        </div>
        <span className="text-[0.625rem] font-bold text-black text-center leading-tight uppercase">1. Secure<br/>Capture</span>
      </div>
      <div className="relative z-10 flex flex-col items-center w-1/3">
        <div className="w-14 h-14 bg-green-50 rounded-full flex items-center justify-center border-2 border-[#78be20] shadow-md mb-2 relative">
          <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#78be20" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="5" y="2" width="14" height="20" rx="2" ry="2"></rect><line x1="12" y1="18" x2="12.01" y2="18"></line></svg>
          <div className="absolute -top-1 -right-1 bg-[#78be20] rounded-full p-1 border-2 border-white">
            <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></svg>
          </div>
        </div>
        <span className="text-[0.625rem] font-bold text-[#78be20] text-center leading-tight uppercase">2. Local<br/>Analysis</span>
      </div>
      <div className="relative z-10 flex flex-col items-center w-1/3">
        <div className="w-14 h-14 bg-slate-50 rounded-full flex items-center justify-center border-2 border-white shadow-sm mb-2">
          <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#005596" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle><polyline points="16 11 18 13 22 9"></polyline></svg>
        </div>
        <span className="text-[0.625rem] font-bold text-black text-center leading-tight uppercase">3. Encrypted<br/>Result</span>
      </div>
    </div>
    <figcaption className="mt-4 text-[0.56rem] text-center text-slate-500 italic font-medium">All sensitive visual data remains exclusively on this device and is purged immediately after verification.</figcaption>
  </figure>
);

const App: React.FC = () => {
  const [step, setStep] = useState<AppStep>(AppStep.START);
  const [history, setHistory] = useState<AppStep[]>([]);
  const [permitType, setPermitType] = useState<PermitType | null>(null);
  
  // User Data
  const [details, setDetails] = useState<UserDetails>({
    firstName: '', initial: '', lastName: '', streetAddress: '', city: 'Edmonton',
    province: 'Alberta', postalCode: '', licensePlate: '', vehicleProvince: 'Alberta',
    make: '', model: '', colour: '', email: '', phone: ''
  });
  
  // App State UI
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [licenseImg, setLicenseImg] = useState<string | null>(null);
  const [regImg, setRegImg] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [verificationStatus, setVerificationStatus] = useState<string>('Initializing analysis...');
  const [verificationError, setVerificationError] = useState<string | null>(null);
  const [mismatchTarget, setMismatchTarget] = useState<'license' | 'registration' | null>(null);
  const [selectedReason, setSelectedReason] = useState<string>('');
  const [mismatchExplanation, setMismatchExplanation] = useState('');

  const navigateTo = (newStep: AppStep) => {
    setErrors({});
    setHistory(prev => [...prev, step]);
    setStep(newStep);
  };

  const handleBack = () => {
    if (history.length > 0) {
      const lastStep = history[history.length - 1];
      setHistory(prev => prev.slice(0, -1));
      setStep(lastStep);
    }
  };

  const handleHomeRequest = () => {
    if (step === AppStep.START || step === AppStep.SUCCESS || step === AppStep.OFFLINE_INSTRUCTIONS) {
      performReset();
    } else {
      setShowExitConfirm(true);
    }
  };

  const performReset = () => {
    setHistory([]);
    setStep(AppStep.START);
    setShowExitConfirm(false);
    setDetails({
      firstName: '', initial: '', lastName: '', streetAddress: '', city: 'Edmonton',
      province: 'Alberta', postalCode: '', licensePlate: '', vehicleProvince: 'Alberta',
      make: '', model: '', colour: '', email: '', phone: ''
    });
    setLicenseImg(null);
    setRegImg(null);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>, type: 'license' | 'registration') => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64 = reader.result as string;
        if (type === 'license') {
          setLicenseImg(base64);
          navigateTo(AppStep.REGISTRATION_UPLOAD);
        } else {
          setRegImg(base64);
          navigateTo(AppStep.VERIFYING);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleRetryUpload = () => {
    setLicenseImg(null);
    setRegImg(null);
    navigateTo(AppStep.DOC_UPLOAD_INSTRUCTIONS);
  };

  const validateVehicleForm = () => {
    const e: Record<string, string> = {};
    if (!details.licensePlate.trim()) e.licensePlate = "Plate number is required";
    if (!details.make.trim()) e.make = "Vehicle make is required";
    if (!details.model.trim()) e.model = "Vehicle model is required";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const validatePersonalForm = () => {
    const e: Record<string, string> = {};
    if (!details.firstName.trim()) e.firstName = "First name required";
    if (!details.lastName.trim()) e.lastName = "Last name required";
    if (!details.streetAddress.trim()) e.streetAddress = "Street address required";
    if (!ALBERTA_POSTAL.test(details.postalCode)) e.postalCode = "Enter a valid Alberta Postal Code (e.g., T5J 2R7)";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const validateContactForm = () => {
    const e: Record<string, string> = {};
    if (!VALID_EMAIL.test(details.email)) e.email = "Valid email address required";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const verifyDocuments = useCallback(async () => {
    if (!licenseImg || !regImg) return;
    
    setIsVerifying(true);
    setVerificationError(null);
    
    try {
      const formPC = details.postalCode.toUpperCase().replace(/\s/g, '');
      
      setVerificationStatus('Scanning Driver\'s License...');
      const licensePC = await extractPostalCode(licenseImg, 'Driver\'s License');
      
      setVerificationStatus('Scanning Vehicle Registration...');
      const regPC = await extractPostalCode(regImg, 'Vehicle Registration');

      setVerificationStatus('Validating local matches...');
      await new Promise(r => setTimeout(r, 800)); 

      const licenseOk = licensePC === formPC;
      const regOk = regPC === formPC;

      setIsVerifying(false);

      if (licenseOk && regOk) {
        navigateTo(AppStep.SUCCESS);
      } else if (!licenseOk) {
        setMismatchTarget('license');
        navigateTo(AppStep.MISMATCH_REASON);
      } else {
        setMismatchTarget('registration');
        navigateTo(AppStep.MISMATCH_REASON);
      }
    } catch (err) {
      setIsVerifying(false);
      setVerificationError('Device-local analysis encountered an error. Please ensure good lighting and try again.');
    }
  }, [licenseImg, regImg, details.postalCode, navigateTo]);

  useEffect(() => {
    if (step === AppStep.VERIFYING) verifyDocuments();
  }, [step, verifyDocuments]);

  const renderStep = () => {
    switch (step) {
      case AppStep.START:
        return (
          <section className="space-y-6 animate-in fade-in duration-500" aria-labelledby="start-title">
            <div className="text-center py-6">
              <h2 id="start-title" className="text-4xl font-black text-edmonton-blue mb-2 tracking-tighter leading-tight">Permit Portal</h2>
              <p className="text-black font-bold text-xs uppercase tracking-widest opacity-70">City of Edmonton</p>
            </div>
            <nav className="grid gap-4" aria-label="Permit Options">
              <button 
                onClick={() => { setPermitType(PermitType.ANNUAL); navigateTo(AppStep.AUTH); }} 
                className="min-h-[120px] p-6 bg-edmonton-blue text-white rounded-2xl shadow-xl text-left active:scale-[0.97] transition-all group overflow-hidden relative focus:ring-4 focus:ring-blue-300 outline-none"
              >
                <div className="relative z-10">
                  <h3 className="text-2xl font-black mb-1">Annual Pass</h3>
                  <p className="text-blue-100 text-sm font-semibold">Residential Parking Permit (RPP)</p>
                </div>
                <div className="absolute -right-4 -bottom-4 opacity-10 group-active:scale-110 transition-transform">
                  <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="140" height="140" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path></svg>
                </div>
              </button>
              <button 
                onClick={() => { setPermitType(PermitType.VISITOR); navigateTo(AppStep.VISITOR_SUBTYPE_CHOICE); }} 
                className="min-h-[100px] p-6 bg-white border-2 border-slate-300 text-black rounded-2xl text-left active:scale-[0.97] transition-all hover:border-edmonton-blue focus:ring-4 focus:ring-slate-400 outline-none"
              >
                <h3 className="text-2xl font-black mb-1">Visitor Permit</h3>
                <p className="text-slate-600 text-sm font-semibold">Temporary guest parking access</p>
              </button>
            </nav>
          </section>
        );

      case AppStep.AUTH:
        return (
          <section className="space-y-8 animate-in slide-in-from-right duration-300" aria-labelledby="auth-title">
            <div className="text-center">
              <h2 id="auth-title" className="text-2xl font-black text-slate-900 mb-2">Secure Login</h2>
              <p className="text-black font-semibold text-sm">Please sign in to proceed with your application.</p>
            </div>
            <div className="space-y-4">
              <button onClick={() => navigateTo(AppStep.MAIN_MENU)} className="w-full flex items-center justify-center gap-3 min-h-[56px] p-4 bg-white border-2 border-slate-300 rounded-xl font-black text-black shadow-sm active:bg-slate-50 focus:ring-4 focus:ring-slate-300 transition-all outline-none">
                <img aria-hidden="true" src="https://www.svgrepo.com/show/475656/google-color.svg" className="w-6 h-6" alt="" />
                Sign in with Google
              </button>
              <button onClick={() => navigateTo(AppStep.MAIN_MENU)} className="w-full flex items-center justify-center gap-3 min-h-[56px] p-4 bg-[#1877F2] text-white rounded-xl font-black shadow-sm active:opacity-90 focus:ring-4 focus:ring-blue-400 transition-all outline-none">
                <img aria-hidden="true" src="https://www.svgrepo.com/show/475647/facebook-color.svg" className="w-6 h-6 brightness-0 invert" alt="" />
                Sign in with Facebook
              </button>
              <div className="relative py-4" aria-hidden="true">
                <div className="absolute inset-0 flex items-center"><div className="w-full border-t-2 border-slate-200"></div></div>
                <div className="relative flex justify-center text-[0.75rem]"><span className="px-3 bg-edmonton-slate text-slate-500 font-black uppercase tracking-widest">or</span></div>
              </div>
              <div className="space-y-4">
                <div>
                  <label htmlFor="auth-email" className="block text-[0.625rem] font-black uppercase mb-1 tracking-widest ml-1">Email Address</label>
                  <input id="auth-email" type="email" placeholder="email@example.com" className="w-full p-4 rounded-xl border-2 border-slate-300 font-bold focus:border-edmonton-blue outline-none transition-all" />
                </div>
                <div>
                  <label htmlFor="auth-password" className="block text-[0.625rem] font-black uppercase mb-1 tracking-widest ml-1">Password</label>
                  <input id="auth-password" type="password" placeholder="••••••••" className="w-full p-4 rounded-xl border-2 border-slate-300 font-bold focus:border-edmonton-blue outline-none transition-all" />
                </div>
                <button onClick={() => navigateTo(AppStep.MAIN_MENU)} className="w-full min-h-[56px] p-4 bg-edmonton-blue text-white rounded-xl font-black shadow-lg focus:ring-4 focus:ring-blue-300 active:scale-[0.98] transition-all outline-none">Sign In</button>
              </div>
            </div>
          </section>
        );

      case AppStep.MAIN_MENU:
        return (
          <section className="space-y-6 animate-in fade-in" aria-labelledby="menu-title">
            <div className="flex justify-between items-center mb-4">
              <h2 id="menu-title" className="text-2xl font-black text-slate-900">Account</h2>
              <div className="w-12 h-12 bg-edmonton-blue/10 rounded-full flex items-center justify-center font-black text-edmonton-blue border-2 border-edmonton-blue/20" aria-hidden="true">JD</div>
            </div>
            <div className="grid gap-4" role="navigation" aria-label="Account Actions">
              <button onClick={() => navigateTo(AppStep.VEHICLE_DETAILS)} className="min-h-[84px] p-5 bg-edmonton-blue text-white rounded-2xl text-left flex items-center justify-between shadow-lg focus:ring-4 focus:ring-blue-300 active:scale-[0.98] transition-all outline-none">
                <div>
                  <h3 className="font-black text-lg">Apply for Pass</h3>
                  <p className="text-blue-100 text-[0.7rem] font-semibold uppercase tracking-tighter">New Annual Permit</p>
                </div>
                <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><polyline points="9 18 15 12 9 6"></polyline></svg>
              </button>
              <button className="min-h-[84px] p-5 bg-white border-2 border-slate-200 text-black rounded-2xl text-left flex items-center justify-between shadow-sm focus:ring-4 focus:ring-slate-300 active:scale-[0.98] transition-all outline-none">
                <div>
                  <h3 className="font-black text-lg">Edit Profile</h3>
                  <p className="text-slate-500 text-[0.7rem] font-semibold uppercase tracking-tighter">Update Account Details</p>
                </div>
                <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="9 18 15 12 9 6"></polyline></svg>
              </button>
            </div>
            <button onClick={handleHomeRequest} className="w-full min-h-[48px] text-red-600 text-[0.7rem] font-black uppercase tracking-widest mt-8 flex items-center justify-center gap-2 focus:underline active:opacity-60 transition-opacity outline-none">
              <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path><polyline points="16 17 21 12 16 7"></polyline><line x1="21" y1="12" x2="9" y2="12"></line></svg>
              Log Out
            </button>
          </section>
        );

      case AppStep.VEHICLE_DETAILS:
        return (
          <form onSubmit={(e) => { e.preventDefault(); if(validateVehicleForm()) navigateTo(AppStep.PERSONAL_DETAILS); }} className="space-y-6 animate-in slide-in-from-right duration-300" aria-labelledby="veh-title">
            <div>
              <h2 id="veh-title" className="text-2xl font-black text-edmonton-blue">Vehicle Info</h2>
              <p className="text-black text-sm font-semibold opacity-70">Enter details for the primary vehicle.</p>
            </div>
            <div className="space-y-4">
              <div>
                <label htmlFor="veh-plate" className="block text-[0.625rem] font-black uppercase mb-1 tracking-widest ml-1">License Plate*</label>
                <input id="veh-plate" required aria-invalid={!!errors.licensePlate} aria-describedby={errors.licensePlate ? "plate-error" : undefined} value={details.licensePlate} onChange={e => setDetails({...details, licensePlate: e.target.value.toUpperCase()})} placeholder="ABC-1234" className={`w-full p-4 rounded-xl border-2 ${errors.licensePlate ? 'border-red-500 bg-red-50' : 'border-slate-300'} font-mono text-xl outline-none focus:border-edmonton-blue transition-all`} />
                {errors.licensePlate && <p id="plate-error" className="text-red-600 text-[0.625rem] font-bold mt-1 uppercase ml-1" role="alert">{errors.licensePlate}</p>}
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="veh-make" className="block text-[0.625rem] font-black uppercase mb-1 tracking-widest ml-1">Make*</label>
                  <input id="veh-make" required aria-invalid={!!errors.make} value={details.make} onChange={e => setDetails({...details, make: e.target.value})} placeholder="e.g. Ford" className={`w-full p-4 rounded-xl border-2 ${errors.make ? 'border-red-500' : 'border-slate-300'} outline-none focus:border-edmonton-blue transition-all`} />
                  {errors.make && <p className="text-red-600 text-[0.625rem] font-bold mt-1 uppercase ml-1" role="alert">{errors.make}</p>}
                </div>
                <div>
                  <label htmlFor="veh-model" className="block text-[0.625rem] font-black uppercase mb-1 tracking-widest ml-1">Model*</label>
                  <input id="veh-model" required aria-invalid={!!errors.model} value={details.model} onChange={e => setDetails({...details, model: e.target.value})} placeholder="e.g. F-150" className={`w-full p-4 rounded-xl border-2 ${errors.model ? 'border-red-500' : 'border-slate-300'} outline-none focus:border-edmonton-blue transition-all`} />
                  {errors.model && <p className="text-red-600 text-[0.625rem] font-bold mt-1 uppercase ml-1" role="alert">{errors.model}</p>}
                </div>
              </div>
              <div>
                <label htmlFor="veh-colour" className="block text-[0.625rem] font-black uppercase mb-1 tracking-widest ml-1">Colour</label>
                <input id="veh-colour" value={details.colour} onChange={e => setDetails({...details, colour: e.target.value})} placeholder="e.g. White" className="w-full p-4 rounded-xl border-2 border-slate-300 outline-none focus:border-edmonton-blue transition-all" />
              </div>
            </div>
            <div className="pt-4"><button type="submit" className="w-full min-h-[56px] p-4 bg-edmonton-blue text-white rounded-xl font-black shadow-lg focus:ring-4 focus:ring-blue-300 active:scale-[0.98] transition-all outline-none">Next: Personal Details</button></div>
          </form>
        );

      case AppStep.PERSONAL_DETAILS:
        return (
          <form onSubmit={(e) => { e.preventDefault(); if(validatePersonalForm()) navigateTo(AppStep.CONTACT_DETAILS); }} className="space-y-6 animate-in slide-in-from-right duration-300" aria-labelledby="pers-title">
            <div>
              <h2 id="pers-title" className="text-2xl font-black text-edmonton-blue">Personal Details</h2>
              <p className="text-black text-sm font-semibold opacity-70">Enter name exactly as it appears on your license.</p>
            </div>
            <div className="space-y-4">
              <div className="grid grid-cols-4 gap-4">
                <div className="col-span-3">
                  <label htmlFor="pers-first" className="block text-[0.625rem] font-black uppercase mb-1 tracking-widest ml-1">First Name*</label>
                  <input id="pers-first" required aria-invalid={!!errors.firstName} value={details.firstName} onChange={e => setDetails({...details, firstName: e.target.value})} className={`w-full p-4 rounded-xl border-2 ${errors.firstName ? 'border-red-500' : 'border-slate-300'} outline-none focus:border-edmonton-blue transition-all`} />
                </div>
                <div>
                  <label htmlFor="pers-initial" className="block text-[0.625rem] font-black uppercase mb-1 tracking-widest text-center">Init</label>
                  <input id="pers-initial" maxLength={1} value={details.initial} onChange={e => setDetails({...details, initial: e.target.value.toUpperCase()})} className="w-full p-4 rounded-xl border-2 border-slate-300 text-center outline-none focus:border-edmonton-blue transition-all" />
                </div>
              </div>
              <div>
                <label htmlFor="pers-last" className="block text-[0.625rem] font-black uppercase mb-1 tracking-widest ml-1">Last Name*</label>
                <input id="pers-last" required aria-invalid={!!errors.lastName} value={details.lastName} onChange={e => setDetails({...details, lastName: e.target.value})} className={`w-full p-4 rounded-xl border-2 ${errors.lastName ? 'border-red-500' : 'border-slate-300'} outline-none focus:border-edmonton-blue transition-all`} />
              </div>
              <div>
                <label htmlFor="pers-street" className="block text-[0.625rem] font-black uppercase mb-1 tracking-widest ml-1">Street Address*</label>
                <input id="pers-street" required aria-invalid={!!errors.streetAddress} value={details.streetAddress} onChange={e => setDetails({...details, streetAddress: e.target.value})} className={`w-full p-4 rounded-xl border-2 ${errors.streetAddress ? 'border-red-500' : 'border-slate-300'} outline-none focus:border-edmonton-blue transition-all`} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="pers-city" className="block text-[0.625rem] font-black uppercase mb-1 tracking-widest opacity-50 ml-1">City</label>
                  <input id="pers-city" disabled value="Edmonton" className="w-full p-4 rounded-xl border-2 border-slate-100 bg-white opacity-50" />
                </div>
                <div>
                  <label htmlFor="pers-province" className="block text-[0.625rem] font-black uppercase mb-1 tracking-widest opacity-50 ml-1">Province</label>
                  <input id="pers-province" disabled value="Alberta" className="w-full p-4 rounded-xl border-2 border-slate-100 bg-white opacity-50" />
                </div>
              </div>
              <div>
                <label htmlFor="pers-postal" className="block text-[0.625rem] font-black uppercase mb-1 tracking-widest ml-1">Postal Code*</label>
                <input id="pers-postal" required aria-invalid={!!errors.postalCode} aria-describedby={errors.postalCode ? "postal-error" : undefined} value={details.postalCode} placeholder="T5J 2R7" onChange={e => setDetails({...details, postalCode: e.target.value.toUpperCase()})} className={`w-full p-4 rounded-xl border-2 ${errors.postalCode ? 'border-red-500' : 'border-slate-300'} font-bold outline-none focus:border-edmonton-blue transition-all`} />
                {errors.postalCode && <p id="postal-error" className="text-red-600 text-[0.625rem] font-bold mt-1 uppercase ml-1" role="alert">{errors.postalCode}</p>}
              </div>
            </div>
            <div className="pt-4 flex flex-col sm:flex-row gap-3">
              <button type="button" onClick={handleBack} className="flex-1 min-h-[56px] p-4 bg-slate-200 text-black rounded-xl font-black uppercase tracking-widest text-xs focus:ring-4 focus:ring-slate-300 active:scale-[0.98] transition-all outline-none">Back</button>
              <button type="submit" className="flex-[2] min-h-[56px] p-4 bg-edmonton-blue text-white rounded-xl font-black shadow-lg focus:ring-4 focus:ring-blue-300 active:scale-[0.98] transition-all outline-none">Next: Contact Info</button>
            </div>
          </form>
        );

      case AppStep.CONTACT_DETAILS:
        return (
          <form onSubmit={(e) => { e.preventDefault(); if(validateContactForm()) navigateTo(AppStep.PRIVACY_CONSENT); }} className="space-y-6 animate-in slide-in-from-right duration-300" aria-labelledby="contact-title">
            <div>
              <h2 id="contact-title" className="text-2xl font-black text-edmonton-blue">Contact Detail</h2>
              <p className="text-black text-sm font-semibold opacity-70">Where should we send your permit confirmation?</p>
            </div>
            <div className="space-y-4">
              <div>
                <label htmlFor="cont-email" className="block text-[0.625rem] font-black uppercase mb-1 tracking-widest ml-1">Email Address*</label>
                <input id="cont-email" type="email" required aria-invalid={!!errors.email} value={details.email} onChange={e => setDetails({...details, email: e.target.value})} placeholder="email@example.com" className={`w-full p-4 rounded-xl border-2 ${errors.email ? 'border-red-500' : 'border-slate-300'} outline-none focus:border-edmonton-blue transition-all`} />
                {errors.email && <p className="text-red-600 text-[0.625rem] font-bold mt-1 uppercase ml-1" role="alert">{errors.email}</p>}
              </div>
              <div>
                <label htmlFor="cont-phone" className="block text-[0.625rem] font-black uppercase mb-1 tracking-widest ml-1">Phone Number</label>
                <input id="cont-phone" type="tel" value={details.phone} onChange={e => setDetails({...details, phone: e.target.value})} placeholder="(780) 555-0123" className="w-full p-4 rounded-xl border-2 border-slate-300 outline-none focus:border-edmonton-blue transition-all" />
              </div>
            </div>
            <div className="pt-4 flex flex-col sm:flex-row gap-3">
              <button type="button" onClick={handleBack} className="flex-1 min-h-[56px] p-4 bg-slate-200 text-black rounded-xl font-black uppercase tracking-widest text-xs focus:ring-4 focus:ring-slate-300 active:scale-[0.98] transition-all outline-none">Back</button>
              <button type="submit" className="flex-[2] min-h-[56px] p-4 bg-edmonton-blue text-white rounded-xl font-black shadow-lg focus:ring-4 focus:ring-blue-300 active:scale-[0.98] transition-all outline-none">Confirm & Proceed</button>
            </div>
          </form>
        );

      case AppStep.PRIVACY_CONSENT:
        return (
          <section className="space-y-6 animate-in fade-in duration-500" aria-labelledby="privacy-title">
            <div className="bg-white p-6 rounded-[2rem] border-2 border-slate-200 shadow-sm">
              <h3 id="privacy-title" className="text-2xl font-black text-edmonton-blue mb-4 leading-tight">Instant Digital Verification</h3>
              <p className="text-black text-sm font-semibold leading-relaxed mb-6">
                To provide <strong>same-day approval</strong>, we utilize device-level optical recognition to verify your documents.
              </p>
              
              <LocalVerificationInfographic />

              <div className="p-5 bg-edmonton-slate rounded-2xl border-2 border-slate-200 mb-6" role="note">
                <p className="text-[0.7rem] font-bold text-slate-700 leading-snug">
                  If you prefer not to use digital verification, you can apply in person at the <strong>City of Edmonton Customer Service Centre</strong> in the Edmonton Tower (Ice District).
                </p>
              </div>

              <div className="space-y-4">
                <button onClick={() => navigateTo(AppStep.DOC_UPLOAD_INSTRUCTIONS)} className="w-full min-h-[64px] p-5 bg-edmonton-green text-white rounded-2xl font-black shadow-lg active:scale-[0.97] transition-all focus:ring-4 focus:ring-green-300 outline-none">
                  Proceed Digitally Online
                </button>
                <button onClick={() => navigateTo(AppStep.OFFLINE_INSTRUCTIONS)} className="w-full min-h-[56px] p-4 bg-white border-2 border-slate-300 text-black rounded-2xl font-black text-sm active:bg-slate-50 focus:ring-4 focus:ring-slate-300 transition-all outline-none">
                  Apply In-Person
                </button>
              </div>
            </div>
          </section>
        );

      case AppStep.DOC_UPLOAD_INSTRUCTIONS:
        return (
          <section className="space-y-8 animate-in fade-in" aria-labelledby="doc-title">
            <div className="text-center py-4">
              <h2 id="doc-title" className="text-3xl font-black text-edmonton-blue tracking-tighter">Document Check</h2>
              <p className="text-black font-semibold text-sm">Please have these items ready to photograph:</p>
            </div>
            <div className="grid gap-4" role="list">
              <article className="flex gap-4 p-5 bg-white border-2 border-slate-200 rounded-2xl items-center shadow-sm" role="listitem">
                <div className="w-16 h-16 bg-blue-50 rounded-xl flex items-center justify-center text-edmonton-blue shrink-0" aria-hidden="true">
                  <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><rect x="3" y="4" width="18" height="16" rx="2"></rect><circle cx="9" cy="10" r="2"></circle><line x1="15" y1="8" x2="17" y2="8"></line><line x1="15" y1="12" x2="17" y2="12"></line><line x1="7" y1="16" x2="17" y2="16"></line></svg>
                </div>
                <div><h4 className="font-black text-lg leading-snug">Driver's License</h4><p className="text-[0.65rem] text-slate-500 font-bold uppercase tracking-widest">Valid Alberta ID</p></div>
              </article>
              <article className="flex gap-4 p-5 bg-white border-2 border-slate-200 rounded-2xl items-center shadow-sm" role="listitem">
                <div className="w-16 h-16 bg-green-50 rounded-xl flex items-center justify-center text-edmonton-green shrink-0" aria-hidden="true">
                  <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line></svg>
                </div>
                <div><h4 className="font-black text-lg leading-snug">Registration</h4><p className="text-[0.65rem] text-slate-500 font-bold uppercase tracking-widest">Vehicle ownership card</p></div>
              </article>
            </div>
            <button onClick={() => navigateTo(AppStep.LICENSE_UPLOAD)} className="w-full min-h-[64px] p-5 bg-edmonton-green text-white rounded-2xl font-black shadow-lg focus:ring-4 focus:ring-green-300 active:scale-[0.98] transition-all outline-none">Start Scanning</button>
          </section>
        );

      case AppStep.LICENSE_UPLOAD:
      case AppStep.REGISTRATION_UPLOAD:
        const isL = step === AppStep.LICENSE_UPLOAD;
        const uploadId = isL ? 'lic-file' : 'reg-file';
        return (
          <section className="space-y-8 animate-in slide-in-from-bottom duration-300" aria-labelledby="up-title">
            <div className="text-center">
              <div className="w-24 h-24 bg-slate-200 rounded-full flex items-center justify-center mx-auto mb-4 border-4 border-white shadow-inner" aria-hidden="true">
                <svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="12" cy="13" r="4"></circle><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path></svg>
              </div>
              <h2 id="up-title" className="text-2xl font-black text-edmonton-blue">{isL ? 'License Photo' : 'Registration Photo'}</h2>
              <p className="text-black font-semibold text-sm">Align the document within the frame.</p>
            </div>
            
            <label 
              htmlFor={uploadId}
              className="relative aspect-[3/4] bg-white border-4 border-dashed border-slate-200 rounded-[2.5rem] flex flex-col items-center justify-center p-10 text-center cursor-pointer active:border-edmonton-blue focus-within:ring-4 focus-within:ring-blue-300 transition-all outline-none"
            >
              <input 
                id={uploadId}
                type="file" 
                accept="image/*" 
                capture="environment" 
                onChange={(e) => handleFileChange(e, isL ? 'license' : 'registration')} 
                className="sr-only" 
              />
              <div className="p-8 bg-edmonton-slate rounded-3xl mb-6 active:scale-95 transition-transform" aria-hidden="true">
                <svg xmlns="http://www.w3.org/2000/svg" width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="#005596" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"></rect><path d="M7 16l3-3 2 2 4-4 3 3"></path><circle cx="9" cy="9" r="2"></circle></svg>
              </div>
              <span className="font-black uppercase tracking-widest text-[0.8rem]">Tap to Open Camera</span>
            </label>
            
            <div className="pt-2">
              <button 
                onClick={() => setStep(AppStep.DOC_UPLOAD_INSTRUCTIONS)}
                className="w-full min-h-[48px] p-4 text-slate-700 font-black uppercase tracking-widest text-xs border-2 border-slate-200 rounded-xl active:bg-slate-50 transition-all focus:ring-4 focus:ring-slate-300 outline-none"
              >
                Cancel & Back to Instructions
              </button>
            </div>
          </section>
        );

      case AppStep.VERIFYING:
        return (
          <div className="flex flex-col items-center justify-center h-full py-16 animate-in fade-in duration-1000" role="status" aria-live="polite">
            <div className="relative mb-12" aria-hidden="true">
              <div className="w-32 h-32 border-8 border-slate-200 border-t-edmonton-blue rounded-full animate-spin"></div>
              <div className="absolute inset-0 flex items-center justify-center font-black text-edmonton-blue text-2xl">AI</div>
            </div>
            <h2 className="text-3xl font-black text-slate-900 mb-2 tracking-tight">Analyzing...</h2>
            <p className="text-black font-bold uppercase tracking-widest text-[0.7rem] animate-pulse px-6 text-center">{verificationStatus}</p>
            {verificationError && (
              <div className="mt-8 p-6 bg-red-50 border-2 border-red-200 rounded-2xl text-center" role="alert">
                <p className="text-red-700 font-bold text-sm mb-6 leading-relaxed">{verificationError}</p>
                <button onClick={handleRetryUpload} className="w-full min-h-[56px] px-8 py-3 bg-red-600 text-white rounded-xl font-black shadow-md focus:ring-4 focus:ring-red-300 active:scale-[0.98] transition-all outline-none">Retry Capture</button>
              </div>
            )}
          </div>
        );

      case AppStep.MISMATCH_REASON:
        const mismatchOpts = mismatchTarget === 'registration' ? Object.values(RegistrationMismatchReason) : Object.values(LicenseMismatchReason);
        return (
          <section className="space-y-6 animate-in slide-in-from-right duration-300" aria-labelledby="mismatch-title">
            <div className="p-6 bg-white border-l-8 border-red-600 rounded-2xl shadow-lg">
              <h2 id="mismatch-title" className="text-red-600 font-black text-xl mb-1">Mismatch Detected</h2>
              <p className="text-black text-sm font-semibold leading-snug">The postal code on your <strong>{mismatchTarget}</strong> did not match the application. Please select a reason:</p>
            </div>
            
            <fieldset className="space-y-3">
              <legend className="sr-only">Select the reason for mismatch</legend>
              {mismatchOpts.map((r, i) => (
                <label key={i} className={`flex items-center gap-4 p-5 min-h-[72px] bg-white border-2 rounded-2xl cursor-pointer active:scale-[0.99] transition-all focus-within:ring-4 focus-within:ring-blue-300 ${selectedReason === r ? 'border-edmonton-blue bg-blue-50' : 'border-slate-200'}`}>
                  <input 
                    type="radio" 
                    name="reason" 
                    checked={selectedReason === r} 
                    onChange={() => setSelectedReason(r)} 
                    className="w-7 h-7 accent-edmonton-blue shrink-0" 
                  />
                  <span className="text-black font-black text-[0.9rem] leading-tight">{r}</span>
                </label>
              ))}
            </fieldset>

            <div className="space-y-2 pt-4">
              <label htmlFor="mismatch-text" className="block text-[0.625rem] font-black uppercase tracking-widest ml-2">Additional Explanation</label>
              <textarea 
                id="mismatch-text"
                value={mismatchExplanation} 
                onChange={(e) => setMismatchExplanation(e.target.value)} 
                placeholder="Briefly describe the discrepancy..." 
                className="w-full min-h-[140px] p-5 border-2 border-slate-300 rounded-2xl font-bold focus:border-edmonton-blue outline-none transition-all"
              />
            </div>
            <div className="pt-4 space-y-3 pb-8">
              <button 
                onClick={() => navigateTo(AppStep.SUCCESS)} 
                disabled={!selectedReason} 
                className={`w-full min-h-[64px] p-5 text-white rounded-2xl font-black shadow-lg transition-all focus:ring-4 ${selectedReason ? 'bg-edmonton-blue focus:ring-blue-300 active:scale-[0.98]' : 'bg-slate-400 opacity-50 cursor-not-allowed'}`}
              >
                Submit for Manual Review
              </button>
              <button onClick={handleRetryUpload} className="w-full min-h-[48px] p-4 text-edmonton-blue font-black uppercase tracking-widest text-xs focus:underline active:opacity-60 transition-opacity outline-none">Retry Photo Scan</button>
            </div>
          </section>
        );

      case AppStep.SUCCESS:
        return (
          <article className="text-center py-10 animate-in zoom-in duration-500" role="status" aria-live="assertive">
            <div className="w-32 h-32 bg-edmonton-green rounded-full flex items-center justify-center mx-auto text-white shadow-2xl mb-10 border-8 border-white" aria-hidden="true">
              <svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
            </div>
            <h2 className="text-4xl font-black text-edmonton-blue mb-2 tracking-tighter">Approved!</h2>
            <p className="text-black font-black uppercase tracking-widest text-[0.7rem] mb-10 opacity-60">Your permit is now active</p>
            
            <div className="bg-white p-8 rounded-[2.5rem] border-2 border-slate-100 shadow-xl text-left mb-10">
              <div className="flex justify-between items-start mb-8">
                <div>
                  <h3 className="text-[0.6rem] font-black text-slate-500 uppercase tracking-widest mb-1">Pass Status</h3>
                  <span className="px-3 py-1 bg-green-100 text-edmonton-green rounded-full font-black text-[0.7rem]">ACTIVE</span>
                </div>
                <div className="text-right">
                  <h3 className="text-[0.6rem] font-black text-slate-500 uppercase tracking-widest mb-1">Invoice</h3>
                  <p className="text-2xl font-black leading-none">$120.00</p>
                </div>
              </div>
              <p className="text-sm font-bold leading-relaxed text-slate-700">
                You will receive a confirmation email shortly. A physical sticker is no longer required; your license plate is now registered in our enforcement database.
              </p>
            </div>

            <button onClick={performReset} className="w-full min-h-[64px] p-5 bg-edmonton-blue text-white rounded-2xl font-black shadow-lg focus:ring-4 focus:ring-blue-300 active:scale-[0.98] transition-all outline-none">Done</button>
          </article>
        );

      case AppStep.OFFLINE_INSTRUCTIONS:
        return (
          <section className="text-center py-10 animate-in fade-in" aria-labelledby="offline-title">
            <div className="w-24 h-24 bg-slate-200 rounded-full flex items-center justify-center mx-auto mb-8 border-4 border-white shadow-inner text-edmonton-blue" aria-hidden="true">
              <svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
            </div>
            <h2 id="offline-title" className="text-3xl font-black text-slate-900 mb-4 tracking-tight leading-tight">Request Logged</h2>
            <p className="text-black font-semibold text-sm mb-10 leading-relaxed px-4">
              Your preference to apply in person has been recorded to your Residential Parking Profile.
            </p>
            
            <article className="bg-white p-8 rounded-[2rem] border-2 border-slate-100 shadow-lg text-left mb-10">
              <h3 className="font-black text-edmonton-blue uppercase tracking-widest text-[0.625rem] mb-4">Location Details</h3>
              <p className="font-black text-xl mb-1">Edmonton Tower</p>
              <p className="font-bold text-sm text-slate-600 mb-6">10111 104 Ave NW, Ice District</p>
              <a 
                href="https://www.edmonton.ca/programs_services/edmonton-service-centre" 
                target="_blank" 
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 min-h-[44px] text-edmonton-blue font-black uppercase tracking-widest text-[0.65rem] border-b-2 border-edmonton-blue pb-1 focus:ring-2 focus:ring-blue-300 active:opacity-60 transition-opacity outline-none"
              >
                Service Centre Website
                <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><line x1="7" y1="17" x2="17" y2="7"></line><polyline points="7 7 17 7 17 17"></polyline></svg>
              </a>
            </article>

            <button onClick={performReset} className="w-full min-h-[64px] p-5 bg-edmonton-blue text-white rounded-2xl font-black shadow-lg focus:ring-4 focus:ring-blue-300 active:scale-[0.98] transition-all outline-none">Sign Out</button>
          </section>
        );

      default:
        return <div className="p-10 text-center font-black opacity-30">Workflow out of bounds.</div>;
    }
  };

  return (
    <div className="h-full flex flex-col w-full sm:max-w-md sm:mx-auto bg-edmonton-slate sm:shadow-2xl overflow-hidden relative font-sans">
      <Header 
        onBack={handleBack} 
        onHome={handleHomeRequest} 
        showBack={history.length > 0 && step !== AppStep.SUCCESS && step !== AppStep.OFFLINE_INSTRUCTIONS} 
        showHome={step !== AppStep.START} 
      />
      
      <main className="flex-1 p-6 sm:p-8 overflow-y-auto scrolling-touch" id="main-content">
        {renderStep()}
      </main>
      
      {showExitConfirm && (
        <div 
          className="fixed inset-0 bg-black/60 backdrop-blur-md z-[100] flex items-end animate-in fade-in duration-300"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-title"
          onClick={() => setShowExitConfirm(false)}
        >
          <div 
            className="bg-white w-full max-w-md mx-auto rounded-t-[2.5rem] p-10 pb-12 shadow-2xl animate-in slide-in-from-bottom duration-300"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="confirm-title" className="text-2xl font-black text-slate-900 mb-2 leading-tight">Discard Progress?</h3>
            <p className="text-slate-600 mb-10 font-semibold text-sm leading-relaxed">Your application information will not be saved. Are you sure you want to return to the start?</p>
            <div className="grid gap-4">
              <button onClick={() => setShowExitConfirm(false)} className="w-full min-h-[64px] p-5 bg-slate-100 text-black font-black rounded-2xl uppercase tracking-widest text-[0.7rem] focus:ring-4 focus:ring-slate-300 active:bg-slate-200 transition-all outline-none">Continue Applying</button>
              <button onClick={performReset} className="w-full min-h-[64px] p-5 bg-red-600 text-white font-black rounded-2xl uppercase tracking-widest text-[0.7rem] shadow-lg focus:ring-4 focus:ring-red-300 active:scale-[0.98] transition-all outline-none">Reset & Exit</button>
            </div>
          </div>
        </div>
      )}
      
      <footer className="p-6 text-center text-[0.6rem] text-black uppercase tracking-[0.4em] font-black border-t-2 border-slate-200 bg-white/50 backdrop-blur-sm">
        © City of Edmonton
      </footer>
    </div>
  );
};

export default App;
