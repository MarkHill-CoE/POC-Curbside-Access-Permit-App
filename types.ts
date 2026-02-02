
export enum AppStep {
  START,
  AUTH,
  MAIN_MENU,
  TEMPORARY_DATES,
  STUDENT_INFO,
  VEHICLE_DETAILS,
  PERSONAL_DETAILS,
  CONTACT_DETAILS,
  PRIVACY_CONSENT,
  DOC_UPLOAD_INSTRUCTIONS,
  LICENSE_UPLOAD,
  REGISTRATION_UPLOAD,
  VERIFYING,
  SUCCESS,
  MISMATCH_REASON,
  PENDING_REVIEW, // Added for manual review cases
  OFFLINE_INSTRUCTIONS,
  ACTIVE_PERMITS,
  VISITOR_SUBTYPE_CHOICE,
  VISITOR_DETAILS,
  VISITOR_PENDING_APPROVAL,
  RESIDENT_EXPECTING_VISITOR_FORM,
  VISITOR_SHARE,
  // Commercial Permit Steps
  COMMERCIAL_SUBTYPE_CHOICE,
  COMMERCIAL_DETAILS,
  COMMERCIAL_PENDING_APPROVAL,
  RESIDENT_EXPECTING_COMMERCIAL_FORM,
  COMMERCIAL_SHARE,
  // Enforcement Steps
  ENFORCEMENT_LOGIN,
  ENFORCEMENT_DASHBOARD,
  ENFORCEMENT_RESULT,
  // New Step
  SECURITY_OVERVIEW
}

export enum PermitType {
  ANNUAL = 'annual',
  TEMPORARY = 'temporary',
  STUDENT = 'student',
  VISITOR = 'visitor',
  COMMERCIAL = 'commercial'
}

export interface ApprovedPermit {
  plate: string;
  postalCode: string;
  type: PermitType;
  duration: string;
  expiry: string;
  referenceNo: string;
  issuedDate: string;
}

export interface UserDetails {
  firstName: string;
  initial: string;
  lastName: string;
  streetAddress: string;
  city: string;
  province: string;
  postalCode: string;
  // Vehicle Details
  licensePlate: string;
  vehicleProvince: string;
  make: string;
  model: string;
  colour: string;
  // Contact Details
  email: string;
  phone?: string;
  // Temporary & Student Specific
  startDate?: string;
  endDate?: string;
  // Student Specific
  institutionName?: string;
  studentNumber?: string;
  department?: string;
  programName?: string;
}

export interface VisitorDetails {
  visitDate: string;
  durationHours: number;
  streetAddress: string;
  licensePlate: string;
}

export interface CommercialDetails {
  serviceDate: string;
  durationHours: number;
  streetAddress: string;
  companyName?: string;
  licensePlate: string;
}

export enum RegistrationMismatchReason {
  EMPLOYER = 'Vehicle is registered to my employer',
  BUSINESS = 'Vehicle is registered to my business',
  FAMILY = 'Vehicle is registered to a family member',
  PREVIOUS_ADDRESS = 'Vehicle is registered to a previous address',
  OUT_OF_PROVINCE = 'Vehicle is registered out-of-province'
}

export enum LicenseMismatchReason {
  RECENT_MOVE = 'I have recently moved within the past 90 Days',
  NOT_UPDATED = "My driver's license has not been updated",
  NAME_CHANGE = 'I have recently changed my name',
  EXPIRED = "My driver's license is expired",
  SUSPENDED = "My driver's license has been suspended"
}

export type FeedbackType = 'success' | 'error' | 'click' | 'selection';
