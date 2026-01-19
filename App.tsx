
import React, { useState, useCallback, useEffect, useRef } from 'react';
import { AppStep, PermitType, UserDetails, VisitorDetails, CommercialDetails, RegistrationMismatchReason, LicenseMismatchReason, ApprovedPermit } from './types';
import Header from './components/Header';
import { extractPostalCode, extractLicensePlate } from './services/geminiService';
import { Button, InputField, RadioOption } from './components/ui/Controls';
import { StepContainer, InfoCard } from './components/ui/Layout';

const ALBERTA_POSTAL = /^T[0-9][A-Z] ?[0-9][A-Z][0-9]$/i;
const ANNUAL_FEE = 120.00;

// Mock database for enforcement simulation
const MOCK_VALID_PLATES = ['EDM-1122', 'YYC-9988', 'ABC-1234', 'PERMIT-1'];

// Added missing RESIDENT_LOOKUP constant for address suggestions
const RESIDENT_LOOKUP: Record<string, { city: string, province: string, postalCode: string }> = {
  '10111 104 St NW': { city: 'Edmonton', province: 'Alberta', postalCode: 'T5J 1A1' },
  '10235 101 St NW': { city: 'Edmonton', province: 'Alberta', postalCode: 'T5J 3G1' },
  '10025 Jasper Ave': { city: 'Edmonton', province: 'Alberta', postalCode: 'T5J 1S6' },
  '10423 101 St NW': { city: 'Edmonton', province: 'Alberta', postalCode: 'T5H 0E7' },
  '11211 142 St NW': { city: 'Edmonton', province: 'Alberta', postalCode: 'T5M 4A1' }
};

const App: React.FC = () => {
  const [step, setStep] = useState<AppStep>(AppStep.START);
  const [history, setHistory] = useState<AppStep[]>([]);
  const [permitType, setPermitType] = useState<PermitType | null>(null);
  const [authRedirectTarget, setAuthRedirectTarget] = useState<AppStep>(AppStep.MAIN_MENU);
  const [approvedPermits, setApprovedPermits] = useState<ApprovedPermit[]>([]);
  
  const [details, setDetails] = useState<UserDetails>({
    firstName: '', initial: '', lastName: '', streetAddress: '', city: 'Edmonton',
    province: 'Alberta', postalCode: '', licensePlate: '', vehicleProvince: 'Alberta',
    make: '', model: '', colour: '', email: '', phone: '',
    startDate: new Date().toISOString().split('T')[0],
    endDate: '',
    institutionName: '',
    studentNumber: '',
    department: '',
    programName: ''
  });

  const [visitorDetails, setVisitorDetails] = useState<VisitorDetails & { residentContact: string, city: string, province: string, postalCode: string }>({
    visitDate: new Date().toISOString().split('T')[0],
    durationHours: 24,
    streetAddress: '',
    residentContact: '',
    city: 'Edmonton',
    province: 'Alberta',
    postalCode: '',
    licensePlate: ''
  });

  const [commercialDetails, setCommercialDetails] = useState<CommercialDetails & { residentContact: string, city: string, province: string, postalCode: string }>({
    serviceDate: new Date().toISOString().split('T')[0],
    durationHours: 8,
    streetAddress: '',
    residentContact: '',
    city: 'Edmonton',
    province: 'Alberta',
    postalCode: '',
    companyName: '',
    licensePlate: ''
  });
  
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [licenseImg, setLicenseImg] = useState<string | null>(null);
  const [regImg, setRegImg] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [verificationStatus, setVerificationStatus] = useState<string>('');
  const [mismatchTarget, setMismatchTarget] = useState<'license' | 'registration' | null>(null);
  const [selectedReason, setSelectedReason] = useState<string>('');
  
  // Enforcement State
  const [enforcementPlate, setEnforcementPlate] = useState('');
  const [enforcementResult, setEnforcementResult] = useState<boolean | null>(null);
  const [isScanningPlate, setIsScanningPlate] = useState(false);

  // Autocomplete state
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);

  // Audio Feedback Logic
  const playFeedback = (success: boolean) => {
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      
      if (success) {
        // Success: 880Hz (A5) - short pleasant beep
        osc.frequency.setValueAtTime(880, audioCtx.currentTime);
        gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.2);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.2);
        if (navigator.vibrate) navigator.vibrate(200);
      } else {
        // Error: 100Hz (Low Buzz) - long discordant sound
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(100, audioCtx.currentTime);
        gain.gain.setValueAtTime(0.2, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.5);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.5);
        if (navigator.vibrate) navigator.vibrate([100, 50, 100]);
      }
    } catch (e) {
      console.error("Audio feedback failed:", e);
    }
  };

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

  const performReset = () => {
    setHistory([]);
    setStep(AppStep.START);
    setShowExitConfirm(false);
    setDetails({
      firstName: '', initial: '', lastName: '', streetAddress: '', city: 'Edmonton',
      province: 'Alberta', postalCode: '', licensePlate: '', vehicleProvince: 'Alberta',
      make: '', model: '', colour: '', email: '', phone: '',
      startDate: new Date().toISOString().split('T')[0],
      endDate: '',
      institutionName: '',
      studentNumber: '',
      department: '',
      programName: ''
    });
    setLicenseImg(null);
    setRegImg(null);
    setMismatchTarget(null);
    setSelectedReason('');
    setEnforcementResult(null);
    setEnforcementPlate('');
  };

  const checkPlate = (plate: string) => {
    const cleanPlate = plate.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!cleanPlate) return;

    // Check against session-approved permits AND mock database
    const inSession = approvedPermits.some(p => p.plate === cleanPlate);
    const inMock = MOCK_VALID_PLATES.includes(cleanPlate);
    
    const isValid = inSession || inMock;
    setEnforcementResult(isValid);
    playFeedback(isValid);
    navigateTo(AppStep.ENFORCEMENT_RESULT);
  };

  const handleEnforcementScan = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setIsScanningPlate(true);
      setVerificationStatus('Scanning Vehicle Plate...');
      const reader = new FileReader();
      reader.onloadend = async () => {
        const base64 = reader.result as string;
        const plate = await extractLicensePlate(base64);
        setIsScanningPlate(false);
        if (plate) {
          setEnforcementPlate(plate);
          checkPlate(plate);
        } else {
          setErrors({ enforcement: 'Could not identify plate. Please enter manually.' });
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const calculateTempDays = () => {
    if (!details.startDate || !details.endDate) return 0;
    const start = new Date(details.startDate);
    const end = new Date(details.endDate);
    const diffTime = end.getTime() - start.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
  };

  const getProratedFee = () => {
    if (permitType === PermitType.ANNUAL) return ANNUAL_FEE;
    const days = calculateTempDays();
    if (days <= 0) return 0;
    return (days / 365) * ANNUAL_FEE;
  };

  const addApprovedPermit = () => {
    if (!permitType) return;
    
    let expiry = details.endDate || '';
    let duration = `${calculateTempDays()} Days`;
    
    if (permitType === PermitType.ANNUAL) {
      const expDate = new Date();
      expDate.setFullYear(expDate.getFullYear() + 1);
      expiry = expDate.toISOString().split('T')[0];
      duration = "365 Days";
    }

    const newPermit: ApprovedPermit = {
      plate: details.licensePlate.toUpperCase(),
      postalCode: details.postalCode.toUpperCase(),
      type: permitType,
      duration,
      expiry,
      referenceNo: `RPP-${Math.random().toString(36).substr(2, 9).toUpperCase()}`,
      issuedDate: new Date().toISOString().split('T')[0]
    };

    setApprovedPermits(prev => [...prev, newPermit]);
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

  const handleAddressChange = (val: string, type: 'visitor' | 'commercial') => {
    if (type === 'visitor') {
      setVisitorDetails(prev => ({ ...prev, streetAddress: val }));
    } else {
      setCommercialDetails(prev => ({ ...prev, streetAddress: val }));
    }

    if (val.length > 2) {
      const filtered = Object.keys(RESIDENT_LOOKUP).filter(addr => 
        addr.toLowerCase().includes(val.toLowerCase())
      );
      setSuggestions(filtered);
      setShowSuggestions(filtered.length > 0);
    } else {
      setShowSuggestions(false);
    }
  };

  const selectAddress = (addr: string, type: 'visitor' | 'commercial') => {
    const data = RESIDENT_LOOKUP[addr];
    if (type === 'visitor') {
      setVisitorDetails(prev => ({
        ...prev,
        streetAddress: addr,
        city: data.city,
        province: data.province,
        postalCode: data.postalCode
      }));
    } else {
      setCommercialDetails(prev => ({
        ...prev,
        streetAddress: addr,
        city: data.city,
        province: data.province,
        postalCode: data.postalCode
      }));
    }
    setShowSuggestions(false);
  };

  const handleShare = async (type: 'visitor' | 'commercial', method: 'native' | 'email' | 'sms' = 'native') => {
    const isVisitor = type === 'visitor';
    const plate = isVisitor ? visitorDetails.licensePlate : commercialDetails.licensePlate;
    const date = isVisitor ? visitorDetails.visitDate : commercialDetails.serviceDate;
    const hours = isVisitor ? visitorDetails.durationHours : commercialDetails.durationHours;
    const ref = `${type === 'visitor' ? 'VIS' : 'COM'}-${Math.floor(Math.random() * 99999)}`;

    const text = `Parking Permit Approved for ${plate}. Valid on ${date} for ${hours} hours. Reference: ${ref}`;
    const title = 'City of Edmonton - Curbside Access Permit';

    if (method === 'native' && navigator.share) {
      try {
        await navigator.share({ title, text, url: window.location.href });
        return;
      } catch (err) {
        console.log('Native share failed, falling back to menu', err);
      }
    }

    if (method === 'email' || (method === 'native' && !navigator.share)) {
      window.location.href = `mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(text)}`;
    } else if (method === 'sms') {
      window.location.href = `sms:?body=${encodeURIComponent(text)}`;
    }
  };

  const verifyDocuments = useCallback(async () => {
    if (!licenseImg || !regImg) return;
    setIsVerifying(true);
    try {
      const formPC = details.postalCode.toUpperCase().replace(/[^A-Z0-9]/g, '');
      setVerificationStatus('Scanning Driver\'s License...');
      const licensePC = await extractPostalCode(licenseImg, 'Driver\'s License');
      setVerificationStatus('Scanning Vehicle Registration...');
      const regPC = await extractPostalCode(regImg, 'Vehicle Registration');
      setVerificationStatus('Finalizing triple-match verification...');
      await new Promise(r => setTimeout(r, 800));

      const dlMatches = licensePC === formPC;
      const vrMatches = regPC === formPC;

      if (dlMatches && vrMatches) {
        addApprovedPermit();
        navigateTo(AppStep.SUCCESS);
      } else if (!vrMatches) {
        setMismatchTarget('registration');
        navigateTo(AppStep.MISMATCH_REASON);
      } else {
        setMismatchTarget('license');
        navigateTo(AppStep.MISMATCH_REASON);
      }
    } catch (err) {
      console.error(err);
      setVerificationStatus('An error occurred during verification. Please try again.');
    } finally {
      setIsVerifying(false);
    }
  }, [licenseImg, regImg, details.postalCode, permitType]);

  useEffect(() => {
    if (step === AppStep.VERIFYING) verifyDocuments();
  }, [step, verifyDocuments]);

  const validatePersonalForm = () => {
    const e: Record<string, string> = {};
    if (!details.firstName.trim()) e.firstName = "First name required";
    if (!details.lastName.trim()) e.lastName = "Last name required";
    if (!details.streetAddress.trim()) e.streetAddress = "Street address required";
    if (!ALBERTA_POSTAL.test(details.postalCode)) e.postalCode = "Enter a valid Alberta Postal Code (e.g., T5J 2R7)";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const validateStudentForm = () => {
    const e: Record<string, string> = {};
    if (!details.institutionName?.trim()) e.institutionName = "Institution name required";
    if (!details.studentNumber?.trim()) e.studentNumber = "Student number required";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const renderStep = () => {
    switch (step) {
      case AppStep.START:
        return (
          <StepContainer title="Curbside Access" subtitle="Permit Portal" animationClass="animate-in fade-in duration-500 text-center">
            <div className="grid gap-4 mt-8">
              <Button onClick={() => { setPermitType(PermitType.ANNUAL); navigateTo(AppStep.AUTH); }} className="min-h-[120px] flex-col items-start p-6 text-left">
                <span className="text-2xl font-black mb-1">Annual Pass</span>
                <span className="text-blue-100 text-xs normal-case font-semibold tracking-normal">Annual residential parking permit (RPP) for residents.</span>
              </Button>
              <Button variant="secondary" onClick={() => { setPermitType(PermitType.TEMPORARY); navigateTo(AppStep.AUTH); }} className="min-h-[100px] flex-col items-start p-6 text-left border-slate-300">
                <span className="text-2xl font-black mb-1 text-slate-900">Temporary Pass</span>
                <span className="text-slate-600 text-xs normal-case font-semibold tracking-normal">Short-term permit for temporary residents (up to 90 days).</span>
              </Button>
              <Button variant="secondary" onClick={() => { setPermitType(PermitType.STUDENT); navigateTo(AppStep.AUTH); }} className="min-h-[100px] flex-col items-start p-6 text-left border-slate-300">
                <span className="text-2xl font-black mb-1 text-slate-900">Student Pass</span>
                <span className="text-slate-600 text-xs normal-case font-semibold tracking-normal">For residents enrolled in educational institutions.</span>
              </Button>
              <Button variant="secondary" onClick={() => { setPermitType(PermitType.VISITOR); navigateTo(AppStep.VISITOR_SUBTYPE_CHOICE); }} className="min-h-[100px] flex-col items-start p-6 text-left border-slate-300">
                <span className="text-2xl font-black mb-1 text-slate-900">Visitor Permit</span>
                <span className="text-slate-600 text-xs normal-case font-semibold tracking-normal">Temporary guest parking access for short visits.</span>
              </Button>
              <Button variant="secondary" onClick={() => { setPermitType(PermitType.COMMERCIAL); navigateTo(AppStep.COMMERCIAL_SUBTYPE_CHOICE); }} className="min-h-[100px] flex-col items-start p-6 text-left border-slate-300">
                <span className="text-2xl font-black mb-1 text-slate-900">Commercial Permit</span>
                <span className="text-slate-600 text-xs normal-case font-semibold tracking-normal">For Contractors, Plumbers, Electricians & Home Care.</span>
              </Button>
            </div>
            
            <div className="mt-12 text-center">
              <button 
                onClick={() => navigateTo(AppStep.ENFORCEMENT_LOGIN)}
                className="text-[0.65rem] font-black uppercase tracking-[0.2em] text-slate-400 hover:text-edmonton-blue transition-colors underline underline-offset-4"
              >
                Officer Access Mode
              </button>
            </div>
          </StepContainer>
        );

      case AppStep.ENFORCEMENT_LOGIN:
        return (
          <StepContainer title="Officer Terminal" subtitle="Secure authentication required for enforcement activities.">
            <div className="space-y-4">
              <InputField label="Badge ID" placeholder="EPD-0000" />
              <InputField label="Access Pin" type="password" placeholder="••••" />
              <Button onClick={() => navigateTo(AppStep.ENFORCEMENT_DASHBOARD)}>Verify Credentials</Button>
              <Button variant="ghost" onClick={performReset}>Cancel Access</Button>
            </div>
          </StepContainer>
        );

      case AppStep.ENFORCEMENT_DASHBOARD:
        return (
          <StepContainer title="Plate Verification" subtitle="Scan a vehicle plate or enter it manually for verification.">
            <div className="space-y-6">
              {isScanningPlate ? (
                <div className="flex flex-col items-center py-12">
                   <div className="w-16 h-16 border-4 border-slate-200 border-t-edmonton-blue rounded-full animate-spin"></div>
                   <p className="mt-4 font-black uppercase text-[0.65rem] tracking-widest text-edmonton-blue">{verificationStatus}</p>
                </div>
              ) : (
                <div className="grid gap-4">
                  <label className="block">
                    <input type="file" accept="image/*" capture="environment" className="hidden" onChange={handleEnforcementScan} />
                    <Button as="span" className="min-h-[120px] flex-col gap-2 cursor-pointer bg-edmonton-blue">
                      <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>
                      Scan License Plate
                    </Button>
                  </label>
                </div>
              )}
              
              <div className="relative py-4 text-center">
                <div className="absolute inset-0 flex items-center"><div className="w-full border-t-2 border-slate-200"></div></div>
                <span className="relative px-3 bg-[#f2f2f2] text-slate-400 font-black text-xs uppercase tracking-[0.3em]">OR</span>
              </div>

              <div className="space-y-4">
                <InputField 
                  label="Manual Plate Entry" 
                  placeholder="e.g. ABC1234" 
                  value={enforcementPlate} 
                  onChange={e => setEnforcementPlate(e.target.value.toUpperCase())}
                  error={errors.enforcement}
                />
                <Button variant="secondary" className="border-slate-300 text-slate-900" onClick={() => checkPlate(enforcementPlate)} disabled={!enforcementPlate}>
                  Lookup Manually
                </Button>
              </div>
            </div>
          </StepContainer>
        );

      case AppStep.ENFORCEMENT_RESULT:
        return (
          <div className="fixed inset-0 z-[1000] flex flex-col items-center justify-center animate-in fade-in duration-300">
            <div className={`absolute inset-0 ${enforcementResult ? 'bg-edmonton-green' : 'bg-red-600'}`}></div>
            <div className="relative z-10 text-center px-10 space-y-12">
              <div className="w-48 h-48 bg-white/20 rounded-full flex items-center justify-center mx-auto shadow-2xl backdrop-blur-md border-4 border-white/30">
                {enforcementResult ? (
                  <svg width="100" height="100" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
                ) : (
                  <svg width="100" height="100" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                )}
              </div>
              
              <div className="space-y-2">
                <h2 className="text-6xl font-black text-white uppercase tracking-tighter">
                  {enforcementResult ? 'Valid' : 'Invalid'}
                </h2>
                <p className="text-white/80 font-black text-2xl uppercase tracking-[0.2em]">{enforcementPlate}</p>
              </div>

              <div className="pt-12">
                <Button 
                  variant="secondary" 
                  className="bg-white text-slate-900 border-none shadow-2xl min-h-[72px] text-lg"
                  onClick={() => {
                    setEnforcementPlate('');
                    setEnforcementResult(null);
                    navigateTo(AppStep.ENFORCEMENT_DASHBOARD);
                  }}
                >
                  Dismiss & Reset
                </Button>
              </div>
            </div>
          </div>
        );

      case AppStep.AUTH:
        return (
          <StepContainer title="Secure Login" subtitle="Please sign in to proceed with your application.">
            <div className="space-y-4">
              <Button variant="secondary" className="gap-3" onClick={() => navigateTo(authRedirectTarget)}>
                <img src="https://www.svgrepo.com/show/475656/google-color.svg" className="w-6 h-6" alt="" />
                Sign in with Google
              </Button>
              <Button className="bg-[#1877F2] gap-3" onClick={() => navigateTo(authRedirectTarget)}>
                <img src="https://www.svgrepo.com/show/475647/facebook-color.svg" className="w-6 h-6 brightness-0 invert" alt="" />
                Sign in with Facebook
              </Button>
              <div className="relative py-4 text-center">
                <div className="absolute inset-0 flex items-center"><div className="w-full border-t-2 border-slate-200"></div></div>
                <span className="relative px-3 bg-[#f2f2f2] text-slate-500 font-black text-xs uppercase tracking-widest">or</span>
              </div>
              <input type="email" placeholder="email@example.com" className="w-full p-4 rounded-xl border-2 border-slate-300 focus:border-[#005596] outline-none font-bold placeholder:text-slate-400" />
              <input type="password" placeholder="••••••••" className="w-full p-4 rounded-xl border-2 border-slate-300 focus:border-[#005596] outline-none font-bold placeholder:text-slate-400" />
              <Button onClick={() => navigateTo(authRedirectTarget)}>Sign In</Button>
            </div>
          </StepContainer>
        );

      case AppStep.MAIN_MENU:
        const currentTypeName = permitType === PermitType.ANNUAL ? 'annual' : permitType === PermitType.STUDENT ? 'student pass' : 'temporary';
        return (
          <StepContainer title="Welcome back" subtitle="What would you like to do today?">
            <div className="grid gap-4">
              <Button 
                onClick={() => {
                  if (permitType === PermitType.STUDENT) navigateTo(AppStep.STUDENT_INFO);
                  else if (permitType === PermitType.TEMPORARY) navigateTo(AppStep.TEMPORARY_DATES);
                  else navigateTo(AppStep.VEHICLE_DETAILS);
                }} 
                className="min-h-[100px] flex-row justify-between"
              >
                <div className="text-left">
                  <h3 className="font-black text-lg uppercase tracking-tight">Apply for Pass</h3>
                  <p className="text-blue-100 text-[0.65rem] normal-case font-semibold">Start a new {currentTypeName} application</p>
                </div>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><polyline points="9 18 15 12 9 6"></polyline></svg>
              </Button>
              
              <Button 
                variant="secondary" 
                onClick={() => navigateTo(AppStep.ACTIVE_PERMITS)}
                className="min-h-[100px] flex-row justify-between text-slate-900 border-slate-300"
              >
                <div className="text-left">
                  <h3 className="font-black text-lg uppercase tracking-tight text-edmonton-blue">My Active Permits</h3>
                  <p className="text-slate-500 text-[0.65rem] normal-case font-semibold">View verified permits linked to your profile</p>
                </div>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
              </Button>

              <Button variant="secondary" className="min-h-[100px] flex-row justify-between text-slate-900 border-slate-300">
                <div className="text-left">
                  <h3 className="font-black text-lg uppercase tracking-tight">Edit Profile</h3>
                  <p className="text-slate-500 text-[0.65rem] normal-case font-semibold">Update your account and contact details</p>
                </div>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="9 18 15 12 9 6"></polyline></svg>
              </Button>
            </div>
          </StepContainer>
        );

      case AppStep.ACTIVE_PERMITS:
        return (
          <StepContainer title="Your Permit Profile" subtitle="All active permits linked to this account.">
            {approvedPermits.length === 0 ? (
              <div className="text-center py-12">
                <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-4 text-slate-400">
                   <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
                </div>
                <p className="font-bold text-slate-500">No active permits in your profile.</p>
                <Button variant="ghost" onClick={() => navigateTo(AppStep.START)} className="mt-2 underline">Apply Now</Button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="bg-white rounded-[2rem] border-2 border-slate-200 overflow-hidden shadow-sm">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse min-w-[700px]">
                      <thead>
                        <tr className="bg-edmonton-blue text-white uppercase text-[0.6rem] font-black tracking-widest">
                          <th className="p-4 border-b border-white/10">Reference #</th>
                          <th className="p-4 border-b border-white/10">Licence Plate</th>
                          <th className="p-4 border-b border-white/10">Postal</th>
                          <th className="p-4 border-b border-white/10">Pass Type</th>
                          <th className="p-4 border-b border-white/10">Duration</th>
                          <th className="p-4 border-b border-white/10 text-right">Expiry Date</th>
                        </tr>
                      </thead>
                      <tbody className="text-[0.75rem] font-bold text-slate-700">
                        {approvedPermits.map((permit, idx) => (
                          <tr key={idx} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50 hover:bg-blue-50/50 transition-colors'}>
                            <td className="p-4 border-b border-slate-100 font-mono text-[0.65rem] text-slate-400">{permit.referenceNo}</td>
                            <td className="p-4 border-b border-slate-100 font-black text-slate-900">{permit.plate}</td>
                            <td className="p-4 border-b border-slate-100">{permit.postalCode}</td>
                            <td className="p-4 border-b border-slate-100">
                              <span className={`px-2 py-1 rounded-full text-[0.6rem] uppercase ${
                                permit.type === PermitType.ANNUAL ? 'bg-green-100 text-green-700' :
                                permit.type === PermitType.STUDENT ? 'bg-amber-100 text-amber-700' :
                                'bg-blue-100 text-blue-700'
                              }`}>
                                {permit.type === PermitType.STUDENT ? 'Student Pass' : permit.type}
                              </span>
                            </td>
                            <td className="p-4 border-b border-slate-100">{permit.duration}</td>
                            <td className="p-4 border-b border-slate-100 text-right text-[#78be20]">{permit.expiry}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
                <p className="text-[0.65rem] text-slate-400 italic px-4 font-semibold text-center leading-tight">
                  Note: Only verified permits issued through this account profile are displayed above.
                </p>
              </div>
            )}
            <div className="pt-6">
              <Button onClick={() => navigateTo(AppStep.MAIN_MENU)} variant="secondary" className="border-slate-300 text-slate-900">Return to Menu</Button>
            </div>
          </StepContainer>
        );

      case AppStep.STUDENT_INFO:
        return (
          <StepContainer title="Student Pass Status" subtitle="Enter details about your educational institution.">
            <div className="space-y-4">
              <InputField 
                label="Educational Institution Name" 
                placeholder="e.g. University of Alberta" 
                value={details.institutionName} 
                error={errors.institutionName}
                onChange={e => setDetails({...details, institutionName: e.target.value})} 
              />
              <InputField 
                label="Student Number" 
                placeholder="00000000" 
                value={details.studentNumber} 
                error={errors.studentNumber}
                onChange={e => setDetails({...details, studentNumber: e.target.value})} 
              />
              <div className="grid grid-cols-2 gap-4">
                <InputField 
                  label="Department" 
                  placeholder="e.g. Engineering" 
                  value={details.department} 
                  onChange={e => setDetails({...details, department: e.target.value})} 
                  subLabel="Optional"
                />
                <InputField 
                  label="Program Name" 
                  placeholder="e.g. Computing Science" 
                  value={details.programName} 
                  onChange={e => setDetails({...details, programName: e.target.value})} 
                  subLabel="Optional"
                />
              </div>
              <Button onClick={() => validateStudentForm() && navigateTo(AppStep.TEMPORARY_DATES)}>Next: Select Duration</Button>
            </div>
          </StepContainer>
        );

      case AppStep.TEMPORARY_DATES:
        const days = calculateTempDays();
        const fee = getProratedFee();
        const maxDays = permitType === PermitType.STUDENT ? 365 : 90;
        const isInvalid = days <= 0 || days > maxDays;
        return (
          <StepContainer title="Select Duration" subtitle={`${permitType === PermitType.STUDENT ? 'Student' : 'Temporary'} passes are valid for a maximum of ${maxDays} days.`}>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <InputField 
                  label="Start Date" 
                  type="date" 
                  value={details.startDate} 
                  onChange={e => setDetails({...details, startDate: e.target.value})} 
                />
                <InputField 
                  label="End Date" 
                  type="date" 
                  value={details.endDate} 
                  onChange={e => setDetails({...details, endDate: e.target.value})} 
                />
              </div>
              
              <div className={`p-6 rounded-[2rem] border-2 transition-all ${isInvalid ? 'bg-red-50 border-red-200' : 'bg-[#005596]/5 border-[#005596]/20'}`}>
                <div className="flex justify-between items-center">
                  <div>
                    <p className="text-[0.6rem] font-black uppercase text-slate-400 tracking-widest mb-1">Total Duration</p>
                    <p className={`text-2xl font-black ${isInvalid ? 'text-red-600' : 'text-slate-900'}`}>
                      {days > 0 ? `${days} Days` : 'Invalid Range'}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[0.6rem] font-black uppercase text-slate-400 tracking-widest mb-1">Calculated Fee</p>
                    <p className="text-2xl font-black text-[#78be20]">
                      ${fee.toFixed(2)}
                    </p>
                  </div>
                </div>
                {days > maxDays && (
                  <p className="mt-4 text-xs font-bold text-red-600 uppercase tracking-tight">
                    Maximum duration exceeded (Max {maxDays} Days)
                  </p>
                )}
              </div>

              <Button onClick={() => navigateTo(AppStep.VEHICLE_DETAILS)} disabled={isInvalid}>
                Continue to Vehicle Details
              </Button>
            </div>
          </StepContainer>
        );

      case AppStep.VEHICLE_DETAILS:
        return (
          <StepContainer title="Vehicle Info" subtitle="Enter your vehicle details exactly as they appear on your registration.">
            <div className="space-y-4">
              <InputField label="License Plate" value={details.licensePlate} onChange={e => setDetails({...details, licensePlate: e.target.value})} />
              <div className="grid grid-cols-2 gap-4">
                <InputField label="Make" value={details.make} onChange={e => setDetails({...details, make: e.target.value})} />
                <InputField label="Model" value={details.model} onChange={e => setDetails({...details, model: e.target.value})} />
              </div>
              <Button onClick={() => navigateTo(AppStep.PERSONAL_DETAILS)}>Next Step</Button>
            </div>
          </StepContainer>
        );

      case AppStep.PERSONAL_DETAILS:
        return (
          <StepContainer title="Personal Details" subtitle="Enter your details exactly as they appear on your driver's license.">
            <div className="space-y-4">
              <div className="grid grid-cols-[1fr,80px] gap-4">
                <InputField label="First Name" value={details.firstName} onChange={e => setDetails({...details, firstName: e.target.value})} error={errors.firstName} />
                <InputField label="Initial" value={details.initial} onChange={e => setDetails({...details, initial: e.target.value})} maxLength={1} />
              </div>
              <InputField label="Last Name" value={details.lastName} onChange={e => setDetails({...details, lastName: e.target.value})} error={errors.lastName} />
              <InputField label="Street Address" value={details.streetAddress} onChange={e => setDetails({...details, streetAddress: e.target.value})} error={errors.streetAddress} />
              <div className="grid grid-cols-2 gap-4 opacity-60">
                <InputField label="City" disabled value="Edmonton" />
                <InputField label="Province" disabled value="Alberta" />
              </div>
              <InputField label="Postal Code" value={details.postalCode} onChange={e => setDetails({...details, postalCode: e.target.value})} error={errors.postalCode} placeholder="T5J 2R7" />
              <Button onClick={() => validatePersonalForm() && navigateTo(AppStep.PRIVACY_CONSENT)}>Next Step</Button>
            </div>
          </StepContainer>
        );

      case AppStep.PRIVACY_CONSENT:
        return (
          <StepContainer title="Application Method">
            <InfoCard>
              <p className="mb-4 text-slate-900">Photos of your <strong>driver's license</strong> and <strong>vehicle registration</strong> are required to provide same-day validation by cross-referencing your address details.</p>
              <p className="text-slate-600 font-bold">This process is performed directly on your device. Images are NOT sent, stored, or transmitted to any server. Only the verification result is saved to your profile.</p>
            </InfoCard>
            <div className="space-y-4 pt-4">
              <p className="text-sm font-black text-[#005596] uppercase tracking-widest text-center">Will you apply digitally now or in person?</p>
              <Button onClick={() => navigateTo(AppStep.DOC_UPLOAD_INSTRUCTIONS)}>Apply Digitally Online</Button>
              <Button variant="secondary" onClick={() => navigateTo(AppStep.OFFLINE_INSTRUCTIONS)} className="text-slate-900 border-slate-300">Apply In-Person</Button>
            </div>
          </StepContainer>
        );

      case AppStep.OFFLINE_INSTRUCTIONS:
        return (
          <StepContainer title="In-Person Application" subtitle="Your choice has been recorded to your profile.">
            <InfoCard>
              You can apply in person at the City of Edmonton Customer Service Centre, downtown at the Edmonton Tower in the Ice District.
            </InfoCard>
            <Button onClick={() => window.open('https://www.edmonton.ca/programs_services/edmonton-service-centre', '_blank')}>View Service Centre Details</Button>
            <Button variant="ghost" onClick={performReset} className="mt-4">Log Out</Button>
          </StepContainer>
        );

      case AppStep.DOC_UPLOAD_INSTRUCTIONS:
        return (
          <StepContainer title="Ready to Verify" subtitle="Please have your physical documents ready.">
            <InfoCard>
              Our system will use Optical Character Recognition (OCR) to match your alphanumeric postal code across all documents.
            </InfoCard>
            <div className="py-8 flex flex-col items-center gap-6">
              <div className="flex gap-4">
                <div className="w-16 h-16 rounded-full bg-blue-100 flex items-center justify-center text-[#005596] font-black text-2xl shadow-sm border border-blue-200">1</div>
                <div className="flex-1 pt-4 font-bold text-slate-700">Driver's License Photo</div>
              </div>
              <div className="w-0.5 h-8 bg-blue-100"></div>
              <div className="flex gap-4">
                <div className="w-16 h-16 rounded-full bg-blue-100 flex items-center justify-center text-[#005596] font-black text-2xl shadow-sm border border-blue-200">2</div>
                <div className="flex-1 pt-4 font-bold text-slate-700">Vehicle Registration Photo</div>
              </div>
            </div>
            <Button onClick={() => navigateTo(AppStep.LICENSE_UPLOAD)}>Begin Photography</Button>
          </StepContainer>
        );

      case AppStep.LICENSE_UPLOAD:
        return (
          <StepContainer title="Driver's License" subtitle="Place your license on a flat surface with good lighting.">
            <div className="aspect-[3/2] w-full bg-slate-200 rounded-[2rem] border-4 border-dashed border-slate-300 flex flex-col items-center justify-center p-8 text-center text-slate-500 overflow-hidden relative">
              {licenseImg ? (
                <img src={licenseImg} alt="License Preview" className="absolute inset-0 w-full h-full object-cover" />
              ) : (
                <>
                  <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><line x1="15" y1="8" x2="19" y2="8"/><line x1="15" y1="12" x2="19" y2="12"/><line x1="7" y1="16" x2="17" y2="16"/></svg>
                  <p className="mt-4 font-bold uppercase text-[0.65rem] tracking-widest">Alignment Guide</p>
                </>
              )}
            </div>
            <label className="block">
              <input type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => handleFileChange(e, 'license')} />
              <Button as="span" className="cursor-pointer">Take Photo of License</Button>
            </label>
          </StepContainer>
        );

      case AppStep.REGISTRATION_UPLOAD:
        return (
          <StepContainer title="Vehicle Registration" subtitle="Capture the section showing the owner name and address.">
            <div className="aspect-[3/2] w-full bg-slate-200 rounded-[2rem] border-4 border-dashed border-slate-300 flex flex-col items-center justify-center p-8 text-center text-slate-500 overflow-hidden relative">
              {regImg ? (
                <img src={regImg} alt="Registration Preview" className="absolute inset-0 w-full h-full object-cover" />
              ) : (
                <>
                  <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>
                  <p className="mt-4 font-bold uppercase text-[0.65rem] tracking-widest">Alignment Guide</p>
                </>
              )}
            </div>
            <label className="block">
              <input type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => handleFileChange(e, 'registration')} />
              <Button as="span" className="cursor-pointer">Take Photo of Registration</Button>
            </label>
          </StepContainer>
        );

      case AppStep.VERIFYING:
        return (
          <StepContainer title="Verifying Documents" subtitle="Please do not close the browser.">
            <div className="flex flex-col items-center justify-center py-16 space-y-8">
              <div className="relative">
                <div className="w-24 h-24 border-8 border-slate-200 border-t-[#005596] rounded-full animate-spin"></div>
                <div className="absolute inset-0 flex items-center justify-center">
                  <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#005596" strokeWidth="3"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
                </div>
              </div>
              <div className="text-center space-y-2">
                <p className="font-black text-[#005596] uppercase tracking-widest animate-pulse">{verificationStatus}</p>
                <p className="text-slate-500 text-xs font-bold">This typically takes 5-10 seconds.</p>
              </div>
            </div>
          </StepContainer>
        );

      case AppStep.MISMATCH_REASON:
        const isVR = mismatchTarget === 'registration';
        return (
          <StepContainer title="Details Mismatch" subtitle={`The postal code on your ${isVR ? 'Registration' : 'License'} does not match our records.`}>
            <InfoCard variant="warning">
              {isVR 
                ? "Your vehicle registration address must match your residential address to qualify for an annual pass."
                : "Your driver's license address must match your primary residence to verify your identity locally."}
            </InfoCard>
            <p className="text-[0.65rem] font-black uppercase text-slate-500 tracking-widest px-1 mb-2">Select the reason for the mismatch:</p>
            <div className="space-y-3">
              {isVR ? (
                Object.values(RegistrationMismatchReason).map((reason) => (
                  <RadioOption key={reason} name="vr_mismatch" label={reason} checked={selectedReason === reason} onChange={() => setSelectedReason(reason)} />
                ))
              ) : (
                Object.values(LicenseMismatchReason).map((reason) => (
                  <RadioOption key={reason} name="dl_mismatch" label={reason} checked={selectedReason === reason} onChange={() => setSelectedReason(reason)} />
                ))
              )}
            </div>
            <div className="pt-6 space-y-3">
              <Button onClick={() => {
                addApprovedPermit();
                navigateTo(AppStep.SUCCESS);
              }} disabled={!selectedReason}>Submit Explanation</Button>
              <Button variant="secondary" onClick={handleBack} className="text-slate-900 border-slate-300">Retry Photography</Button>
            </div>
          </StepContainer>
        );

      case AppStep.SUCCESS:
        const finalPassName = permitType === PermitType.ANNUAL ? 'Annual' : permitType === PermitType.STUDENT ? 'Student Pass' : 'Temporary';
        const finalFee = getProratedFee();
        return (
          <StepContainer title={`${finalPassName} Approved`} subtitle={`Active ${finalPassName} Parking Pass`}>
            <div className="bg-white border-2 border-slate-100 p-10 rounded-[3rem] text-center space-y-6 shadow-xl relative overflow-hidden">
               <div className="absolute top-0 left-0 w-full h-2 bg-[#78be20]"></div>
              <div className="w-24 h-24 bg-[#78be20] rounded-full flex items-center justify-center mx-auto shadow-lg text-white">
                <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
              </div>
              <div className="space-y-2">
                <h3 className="text-3xl font-black text-[#005596] uppercase tracking-tighter">Verified</h3>
                <p className="text-slate-500 text-[0.65rem] font-black uppercase tracking-[0.3em]">Permit Status: Active</p>
              </div>
              <div className="bg-slate-50 p-6 rounded-2xl border border-slate-100 text-left">
                <div className="flex justify-between items-center mb-4">
                  <span className="text-[0.6rem] font-black text-slate-400 uppercase tracking-widest">Plate #</span>
                  <span className="font-black text-xl text-slate-900">{details.licensePlate.toUpperCase()}</span>
                </div>
                {permitType === PermitType.STUDENT && (
                  <div className="mb-4 text-xs font-bold text-slate-600 border-b pb-4">
                    <p className="uppercase text-[0.5rem] text-slate-400">Educational Status</p>
                    <p className="text-slate-900">{details.institutionName}</p>
                    <p className="text-slate-500">SN: {details.studentNumber}</p>
                  </div>
                )}
                <p className="text-slate-700 font-bold text-sm leading-relaxed">
                  Your {finalPassName.toLowerCase()} is now active and stored in your profile. 
                  An email confirmation and an invoice for <strong>${finalFee.toFixed(2)}</strong> will be sent shortly.
                </p>
              </div>
              <Button onClick={() => navigateTo(AppStep.MAIN_MENU)}>Return to Portal</Button>
            </div>
          </StepContainer>
        );

      case AppStep.VISITOR_SUBTYPE_CHOICE:
        return (
          <StepContainer title="Visitor Duration" subtitle="How long is your visitor staying?">
            <div className="space-y-3 mt-4">
              {[24, 48, 72].map(hours => (
                <RadioOption 
                  key={hours} 
                  name="v_duration" 
                  label={`${hours} Hour Guest Permit`} 
                  checked={visitorDetails.durationHours === hours} 
                  onChange={() => setVisitorDetails({...visitorDetails, durationHours: hours})} 
                />
              ))}
              <div className="pt-6">
                <Button onClick={() => navigateTo(AppStep.VISITOR_DETAILS)}>Continue</Button>
              </div>
            </div>
          </StepContainer>
        );

      case AppStep.VISITOR_DETAILS:
        return (
          <StepContainer title="Permit Details" subtitle="Enter visit and vehicle information.">
            <div className="space-y-4">
              <InputField label="Visitor License Plate" placeholder="ABC-1234" value={visitorDetails.licensePlate} onChange={e => setVisitorDetails({...visitorDetails, licensePlate: e.target.value})} />
              
              <div className="relative">
                <InputField 
                  label="Street Address" 
                  placeholder="Start typing your address..." 
                  value={visitorDetails.streetAddress} 
                  onChange={e => handleAddressChange(e.target.value, 'visitor')}
                  onFocus={() => visitorDetails.streetAddress.length > 2 && setShowSuggestions(true)}
                />
                {showSuggestions && (
                  <div className="absolute z-50 w-full mt-1 bg-white border-2 border-slate-200 rounded-xl shadow-2xl max-h-[200px] overflow-y-auto">
                    {suggestions.map(addr => (
                      <button 
                        key={addr} 
                        className="w-full text-left p-4 hover:bg-slate-50 font-bold text-slate-900 border-b border-slate-100 last:border-0"
                        onClick={() => selectAddress(addr, 'visitor')}
                      >
                        {addr}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <InputField label="City" disabled value={visitorDetails.city || 'Edmonton'} />
                <InputField label="Province" disabled value={visitorDetails.province || 'Alberta'} />
              </div>
              <InputField label="Postal Code" value={visitorDetails.postalCode} onChange={e => setVisitorDetails({...visitorDetails, postalCode: e.target.value})} placeholder="T5J 2R7" />
              
              <div className="pt-4">
                <Button onClick={() => navigateTo(AppStep.VISITOR_SHARE)}>Approve & Activate</Button>
              </div>
            </div>
          </StepContainer>
        );

      case AppStep.COMMERCIAL_SUBTYPE_CHOICE:
        return (
          <StepContainer title="Service Duration" subtitle="Estimate the duration of service required.">
            <div className="space-y-3 mt-4">
              {[4, 8, 12].map(hours => (
                <RadioOption 
                  key={hours} 
                  name="c_duration" 
                  label={`${hours} Hour Service Access`} 
                  checked={commercialDetails.durationHours === hours} 
                  onChange={() => setCommercialDetails({...commercialDetails, durationHours: hours})} 
                />
              ))}
              <div className="pt-6">
                <Button onClick={() => navigateTo(AppStep.COMMERCIAL_DETAILS)}>Continue</Button>
              </div>
            </div>
          </StepContainer>
        );

      case AppStep.COMMERCIAL_DETAILS:
        return (
          <StepContainer title="Service Provider" subtitle="Enter company and vehicle details.">
            <div className="space-y-4">
              <InputField label="Service Company Name" placeholder="e.g. Reliable Plumbers" value={commercialDetails.companyName} onChange={e => setCommercialDetails({...commercialDetails, companyName: e.target.value})} />
              <InputField label="Vehicle Plate" placeholder="C-998877" value={commercialDetails.licensePlate} onChange={e => setCommercialDetails({...commercialDetails, licensePlate: e.target.value})} />
              
              <div className="relative">
                <InputField 
                  label="Service Address" 
                  placeholder="Street address for service..." 
                  value={commercialDetails.streetAddress} 
                  onChange={e => handleAddressChange(e.target.value, 'commercial')}
                  onFocus={() => commercialDetails.streetAddress.length > 2 && setShowSuggestions(true)}
                />
                {showSuggestions && (
                  <div className="absolute z-50 w-full mt-1 bg-white border-2 border-slate-200 rounded-xl shadow-2xl max-h-[200px] overflow-y-auto">
                    {suggestions.map(addr => (
                      <button 
                        key={addr} 
                        className="w-full text-left p-4 hover:bg-slate-50 font-bold text-slate-900 border-b border-slate-100 last:border-0"
                        onClick={() => selectAddress(addr, 'commercial')}
                      >
                        {addr}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <InputField label="City" disabled value={commercialDetails.city || 'Edmonton'} />
                <InputField label="Province" disabled value={commercialDetails.province || 'Alberta'} />
              </div>
              <InputField label="Postal Code" value={commercialDetails.postalCode} onChange={e => setCommercialDetails({...commercialDetails, postalCode: e.target.value})} placeholder="T5J 2R7" />

              <div className="pt-4">
                <Button onClick={() => navigateTo(AppStep.COMMERCIAL_SHARE)}>Activate Commercial Permit</Button>
              </div>
            </div>
          </StepContainer>
        );

      case AppStep.VISITOR_SHARE:
        return (
          <StepContainer title="Permit Approved" subtitle="You can now share this with your visitor.">
             <div className="bg-white border-2 border-slate-100 p-8 rounded-[3rem] text-center space-y-6 shadow-xl">
              <div className="w-20 h-20 bg-[#78be20] rounded-full flex items-center justify-center mx-auto shadow-lg text-white">
                <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
              </div>
              <div className="space-y-1">
                <h3 className="text-2xl font-black text-[#005596] uppercase">Visitor Pass</h3>
                <p className="text-slate-500 font-bold uppercase text-[0.6rem] tracking-[0.2em]">Active for {visitorDetails.durationHours} Hours</p>
                <p className="text-slate-900 font-black text-lg mt-2">{visitorDetails.licensePlate}</p>
              </div>
              
              <div className="space-y-3 pt-2">
                <Button onClick={() => {
                  window.print();
                  handleShare('visitor', 'native');
                }} className="gap-3">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg>
                  PRINT & SHARE WITH VISITOR
                </Button>
                <div className="grid grid-cols-2 gap-3">
                  <Button variant="secondary" onClick={() => handleShare('visitor', 'email')} className="gap-2 text-slate-900 border-slate-300">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>
                    Email
                  </Button>
                  <Button variant="secondary" onClick={() => handleShare('visitor', 'sms')} className="gap-2 text-slate-900 border-slate-300">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
                    SMS
                  </Button>
                </div>
              </div>
            </div>
            <Button variant="ghost" onClick={performReset} className="mt-8">Return Home</Button>
          </StepContainer>
        );

      case AppStep.COMMERCIAL_SHARE:
        return (
          <StepContainer title="Permit Approved" subtitle="Share this with your service provider.">
             <div className="bg-white border-2 border-slate-100 p-8 rounded-[3rem] text-center space-y-6 shadow-xl">
              <div className="w-20 h-20 bg-[#78be20] rounded-full flex items-center justify-center mx-auto shadow-lg text-white">
                <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
              </div>
              <div className="space-y-1">
                <h3 className="text-2xl font-black text-[#005596] uppercase">Service Pass</h3>
                <p className="text-slate-500 font-bold uppercase text-[0.6rem] tracking-[0.2em]">Active for {commercialDetails.durationHours} Hours</p>
                <p className="text-slate-900 font-black text-lg mt-2">{commercialDetails.licensePlate}</p>
              </div>
              
              <div className="space-y-3 pt-2">
                <Button onClick={() => {
                  window.print();
                  handleShare('commercial', 'native');
                }} className="gap-3">
                   <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg>
                  PRINT & SHARE WITH PROVIDER
                </Button>
                <div className="grid grid-cols-2 gap-3">
                  <Button variant="secondary" onClick={() => handleShare('commercial', 'email')} className="gap-2 text-slate-900 border-slate-300">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>
                    Email
                  </Button>
                  <Button variant="secondary" onClick={() => handleShare('commercial', 'sms')} className="gap-2 text-slate-900 border-slate-300">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
                    SMS
                  </Button>
                </div>
              </div>
            </div>
            <Button variant="ghost" onClick={performReset} className="mt-8">Return Home</Button>
          </StepContainer>
        );

      default:
        return <StepContainer title="Under Development" subtitle="This feature is coming soon."><Button onClick={handleBack}>Back</Button></StepContainer>;
    }
  };

  return (
    <div className="min-h-screen bg-[#f2f2f2] text-slate-900 font-sans pb-12 overflow-y-auto">
      <Header 
        showBack={step !== AppStep.START && step !== AppStep.SUCCESS && step !== AppStep.OFFLINE_INSTRUCTIONS && step !== AppStep.ENFORCEMENT_RESULT} 
        onBack={handleBack}
        showHome={step !== AppStep.START}
        onHome={() => setShowExitConfirm(true)}
      />
      
      <main className="max-w-xl mx-auto px-5 pt-8">
        {renderStep()}
      </main>

      {showExitConfirm && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-end sm:items-center justify-center p-4">
          <div className="bg-white w-full max-w-sm rounded-[32px] p-8 shadow-2xl animate-in fade-in zoom-in slide-in-from-bottom-10 duration-300">
            <h3 className="text-2xl font-black text-slate-900 mb-2">Exit Application?</h3>
            <p className="text-slate-500 font-semibold mb-8 leading-relaxed">Your progress will be lost. Are you sure you want to return to the main menu?</p>
            <div className="flex flex-col gap-3">
              <Button variant="danger" onClick={performReset}>Yes, Exit</Button>
              <Button variant="secondary" onClick={() => setShowExitConfirm(false)} className="text-slate-900 border-slate-300">Stay Here</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
