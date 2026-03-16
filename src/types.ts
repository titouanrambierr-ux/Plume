export type Sector = 
  | 'informatique' 
  | 'sante' 
  | 'finance' 
  | 'education' 
  | 'commerce' 
  | 'artisanat' 
  | 'marketing' 
  | 'autre';

export interface UserProfile {
  fullName: string;
  email: string;
  phone: string;
  address: string;
  education: string;
  experience: string;
  skills: string;
  technicalSkills?: string;
  projects?: string;
  personality: string;
  cvBase64?: string;
}

export interface ApplicationDetails {
  id?: string;
  type: 'specific' | 'global';
  sector: Sector;
  targetPosition?: string;
  companyName?: string;
  jobDescription?: string;
  reason?: string;
  tone?: string;
}

export interface CoverLetterRequest {
  profile: UserProfile;
  details: ApplicationDetails;
  refinement?: string;
}

export interface BatchCoverLetterRequest {
  profile: UserProfile;
  applications: ApplicationDetails[];
}
