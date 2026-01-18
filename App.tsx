
import React, { useState, useCallback, useEffect } from 'react';
import { AppStep, PermitType, UserDetails, RegistrationMismatchReason, LicenseMismatchReason } from './types';
import Header from './components/Header';
import { extractPostalCode } from './services/geminiService';
import { Button, InputField, RadioOption } from './components/ui/Controls';
import { StepContainer, InfoCard } from './components/ui/Layout';

// Validation Patterns
const VALID_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ALBERTA_POSTAL = /^T[0-9][A-Z] ?[0-9][A-Z][0-9]$/i;

/**
 * Main Application Component for Edmonton Residential Parking Permits
 * Handles the multi-step form process including document verification via Gemini AI.
 */
const App: React.FC = () => {
  const [step, setStep] = useState<AppStep>(AppStep.START);
  const [history, setHistory] = useState<AppStep[]>([]);
  const [permitType, setPermitType] = useState<PermitType | null>(null);
  
  const [details, setDetails] = useState<UserDetails>({
    firstName: '', initial: '', lastName: '', streetAddress: '', city: 'Edmonton',
    province: 'Alberta', postalCode: '', licensePlate: '', vehicleProvince: 'Alberta',
    make: '', model: '', colour: '', email: '', phone: ''
  });
  
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [licenseImg, setLicenseImg] = useState<string | null>(null);
  const [regImg, setRegImg] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [verificationStatus, setVerificationStatus] = useState<string>('Initializing analysis...');
  const [mismatchTarget, setMismatchTarget] = useState<'license' | 'registration' | null>(null);
  const [selectedReason, setSelectedReason] = useState<string>('');

  const navigateTo = (newStep: AppStep) => {
    setErrors({});
    setHistory(prev => [...prev, step]);
    setStep(newStep);
    // Reset selection when entering mismatch screen to ensure a fresh choice
    if (newStep === AppStep.MISMATCH_REASON) {
      setSelectedReason('');
    }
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
      make: '', model: '', colour: '', email: '', phone: ''
    });
    setLicenseImg(null);
    setRegImg(null);
    setMismatchTarget(null);
    setSelectedReason('');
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

  const verifyDocuments = useCallback(async () => {
    if (!licenseImg || !regImg) return;
    setIsVerifying(true);
    try {
      const formPC = details.postalCode.toUpperCase().replace(/\s/g, '');
      setVerificationStatus('Scanning Driver\'s License...');
      const licensePC = await extractPostalCode(licenseImg, 'Driver\'s License');
      setVerificationStatus('Scanning Vehicle Registration...');
      const regPC = await extractPostalCode(regImg, 'Vehicle Registration');
      
      const licenseOk = licensePC === formPC;
      const regOk = regPC === formPC;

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
      console.error(err);
    } finally {
      setIsVerifying(false);
    }
  }, [licenseImg, regImg, details.postalCode]);

  useEffect(() => {
    if (step === AppStep.VERIFYING) verifyDocuments();
  }, [step, verifyDocuments]);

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

  const renderStep = () => {
    switch (step) {
      case AppStep.START:
        return (
          <StepContainer title="Permit Portal" subtitle="City of Edmonton" animationClass="animate-in fade-in duration-500 text-center">
            <div className="grid gap-4 mt-8">
              <Button onClick={() => { setPermitType(PermitType.ANNUAL); navigateTo(AppStep.AUTH); }} className="min-h-[140px] flex-col items-start p-6 text-left">
                <span className="text-2xl font-black mb-1">Annual Pass</span>
                <span className="text-blue-100 text-xs normal-case font-semibold tracking-normal">Annual residential parking permit (RPP) for residents.</span>
              </Button>
              <Button variant="secondary" onClick={() => { setPermitType(PermitType.VISITOR); navigateTo(AppStep.VISITOR_SUBTYPE_CHOICE); }} className="min-h-[100px] flex-col items-start p-6 text-left border-slate-300">
                <span className="text-2xl font-black mb-1">Visitor Permit</span>
                <span className="text-slate-600 text-xs normal-case font-semibold tracking-normal">Temporary guest parking access for short visits.</span>
              </Button>
            </div>
          </StepContainer>
        );

      case AppStep.AUTH:
        return (
          <StepContainer title="Secure Login" subtitle="Please sign in to proceed with your application.">
            <div className="space-y-4">
              <Button variant="secondary" className="gap-3" onClick={() => navigateTo(AppStep.MAIN_MENU)}>
                <img src="https://www.svgrepo.com/show/475656/google-color.svg" className="w-6 h-6" alt="" />
                Sign in with Google
              </Button>
              <Button className="bg-[#1877F2] gap-3" onClick={() => navigateTo(AppStep.MAIN_MENU)}>
                <img src="https://www.svgrepo.com/show/475647/facebook-color.svg" className="w-6 h-6 brightness-0 invert" alt="" />
                Sign in with Facebook
              </Button>
              <div className="relative py-4 text-center">
                <div className="absolute inset-0 flex items-center"><div className="w-full border-t-2 border-slate-200"></div></div>
                <span className="relative px-3 bg-[#f2f2f2] text-slate-500 font-black text-xs uppercase tracking-widest">or</span>
              </div>
              <InputField label="Email Address" type="email" placeholder="email@example.com" />
              <InputField label="Password" type="password" placeholder="••••••••" />
              <Button onClick={() => navigateTo(AppStep.MAIN_MENU)}>Sign In</Button>
            </div>
          </StepContainer>
        );

      case AppStep.MAIN_MENU:
        return (
          <StepContainer title="Welcome back" subtitle="What would you like to do today?">
            <div className="grid gap-4">
              <Button onClick={() => navigateTo(AppStep.VEHICLE_DETAILS)} className="min-h-[100px] flex-row justify-between">
                <div className="text-left">
                  <h3 className="font-black text-lg">Apply for Pass</h3>
                  <p className="text-blue-100 text-[0.65rem] normal-case">Start a new annual permit application</p>
                </div>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><polyline points="9 18 15 12 9 6"></polyline></svg>
              </Button>
              <Button variant="secondary" className="min-h-[100px] flex-row justify-between">
                <div className="text-left">
                  <h3 className="font-black text-lg">Edit Profile</h3>
                  <p className="text-slate-500 text-[0.65rem] normal-case">Update your account and contact details</p>
                </div>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><polyline points="9 18 15 12 9 6"></polyline></svg>
              </Button>
            </div>
          </StepContainer>
        );

      case AppStep.VEHICLE_DETAILS:
        return (
          <StepContainer title="Vehicle Info" subtitle="Enter your vehicle details exactly as they appear on your registration.">
            <div className="space-y-4">
              <InputField label="License Plate" value={details.licensePlate} onChange={e => setDetails({...details, licensePlate: e.target.value})} error={errors.licensePlate} />
              <div className="grid grid-cols-2 gap-4">
                <InputField label="Make" value={details.make} onChange={e => setDetails({...details, make: e.target.value})} error={errors.make} />
                <InputField label="Model" value={details.model} onChange={e => setDetails({...details, model: e.target.value})} error={errors.model} />
              </div>
              <Button onClick={() => validateVehicleForm() && navigateTo(AppStep.PERSONAL_DETAILS)}>Next Step</Button>
            </div>
          </StepContainer>
        );

      case AppStep.PERSONAL_DETAILS:
        return (
          <StepContainer title="Personal Info" subtitle="Your name and address must match your driver's license.">
            <div className="space-y-4">
              <div className="grid grid-cols-[1fr,80px] gap-4">
                <InputField label="First Name" value={details.firstName} onChange={e => setDetails({...details, firstName: e.target.value})} error={errors.firstName} />
                <InputField label="Init." value={details.initial} onChange={e => setDetails({...details, initial: e.target.value})} maxLength={1} />
              </div>
              <InputField label="Last Name" value={details.lastName} onChange={e => setDetails({...details, lastName: e.target.value})} error={errors.lastName} />
              <InputField label="Street Address" value={details.streetAddress} onChange={e => setDetails({...details, streetAddress: e.target.value})} error={errors.streetAddress} />
              <InputField label="Postal Code" value={details.postalCode} onChange={e => setDetails({...details, postalCode: e.target.value})} error={errors.postalCode} placeholder="T5J 2R7" />
              <Button onClick={() => validatePersonalForm() && navigateTo(AppStep.DOC_UPLOAD_INSTRUCTIONS)}>Next Step</Button>
            </div>
          </StepContainer>
        );

      case AppStep.DOC_UPLOAD_INSTRUCTIONS:
        return (
          <StepContainer title="Upload Documents" subtitle="We need to verify your address using your ID and vehicle registration.">
            <InfoCard>
              Please ensure your documents are well-lit and all text is clearly visible. We'll automatically scan them for a match.
            </InfoCard>
            <Button onClick={() => navigateTo(AppStep.LICENSE_UPLOAD)}>Continue to Upload</Button>
          </StepContainer>
        );

      case AppStep.LICENSE_UPLOAD:
        return (
          <StepContainer title="Driver's License" subtitle="Upload a clear photo of the front of your Alberta Driver's License.">
            <div className="border-4 border-dashed border-slate-200 rounded-3xl p-12 text-center hover:border-[#005596] transition-colors cursor-pointer relative">
              <input type="file" accept="image/*" onChange={e => handleFileChange(e, 'license')} className="absolute inset-0 opacity-0 cursor-pointer" />
              <div className="flex flex-col items-center gap-4">
                <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#005596" strokeWidth="2"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path><circle cx="12" cy="13" r="4"></circle></svg>
                <span className="font-bold text-slate-500">Tap to take photo or upload</span>
              </div>
            </div>
          </StepContainer>
        );

      case AppStep.REGISTRATION_UPLOAD:
        return (
          <StepContainer title="Vehicle Registration" subtitle="Upload a clear photo of your current vehicle registration document.">
            <div className="border-4 border-dashed border-slate-200 rounded-3xl p-12 text-center hover:border-[#005596] transition-colors cursor-pointer relative">
              <input type="file" accept="image/*" onChange={e => handleFileChange(e, 'registration')} className="absolute inset-0 opacity-0 cursor-pointer" />
              <div className="flex flex-col items-center gap-4">
                <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#005596" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
                <span className="font-bold text-slate-500">Tap to take photo or upload</span>
              </div>
            </div>
          </StepContainer>
        );

      case AppStep.VERIFYING:
        return (
          <StepContainer title="Verifying..." subtitle="Our AI is reviewing your documents. This usually takes a few seconds.">
            <div className="flex flex-col items-center justify-center py-12 gap-8">
              <div className="relative w-24 h-24">
                <div className="absolute inset-0 border-8 border-slate-100 rounded-full"></div>
                <div className="absolute inset-0 border-8 border-[#005596] border-t-transparent rounded-full animate-spin"></div>
              </div>
              <p className="font-black text-slate-600 animate-pulse">{verificationStatus}</p>
            </div>
          </StepContainer>
        );

      case AppStep.MISMATCH_REASON:
        const reasons = mismatchTarget === 'license' ? Object.values(LicenseMismatchReason) : Object.values(RegistrationMismatchReason);
        return (
          <StepContainer title="Information Mismatch" subtitle={`The address on your ${mismatchTarget === 'license' ? "Driver's License" : "Vehicle Registration"} doesn't match our records. Please select a reason.`}>
            <div className="space-y-3">
              {reasons.map((reason) => (
                <RadioOption key={reason} name="reason" label={reason} checked={selectedReason === reason} onChange={() => setSelectedReason(reason)} />
              ))}
              <div className="pt-4">
                <Button disabled={!selectedReason} onClick={() => navigateTo(AppStep.SUCCESS)}>Continue</Button>
              </div>
            </div>
          </StepContainer>
        );

      case AppStep.SUCCESS:
        return (
          <StepContainer title="Application Received" subtitle="Thank you! Your application has been submitted for final review.">
            <div className="bg-green-50 border-2 border-green-200 p-8 rounded-3xl text-center space-y-4">
              <div className="w-20 h-20 bg-green-500 rounded-full flex items-center justify-center mx-auto shadow-lg">
                <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="4"><polyline points="20 6 9 17 4 12"></polyline></svg>
              </div>
              <h3 className="text-2xl font-black text-green-900">Success!</h3>
              <p className="text-green-800 font-semibold">Your permit application ID is #RPP-2024-8831. You will receive an email confirmation shortly.</p>
            </div>
            <Button onClick={performReset} className="mt-8">Return to Home</Button>
          </StepContainer>
        );

      default:
        return (
          <StepContainer title="Section Coming Soon" subtitle="This part of the application is currently under development.">
            <Button onClick={handleBack}>Go Back</Button>
          </StepContainer>
        );
    }
  };

  return (
    <div className="min-h-screen bg-[#f2f2f2] text-slate-900 font-sans pb-12">
      <Header 
        showBack={step !== AppStep.START && step !== AppStep.SUCCESS} 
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
              <Button variant="secondary" onClick={() => setShowExitConfirm(false)}>Stay Here</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
