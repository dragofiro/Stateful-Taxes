export type ResidencyStatus = 'full' | 'part' | 'non';
export type LocalResidency = 'full' | 'part' | 'none';
export type FilingStatus = '1' | '2' | '3' | '4' | '5';

export interface AmountPair {
  federal: number;
  nySource: number;
}

export interface Dependent {
  id?: string;
  firstName: string;
  middleInitial: string;
  lastName: string;
  ssn: string;
  dateOfBirth: string;
  relationship: string;
}

export interface EmployerWithholding {
  id?: string;
  employerName?: string;
  ein?: string;
  wages: number;
  stateWages: number;
  stateWithheld: number;
  locality?: 'NYC' | 'Yonkers' | '';
  localWithheld: number;
}

export const INCOME_LINE_KEYS = [
  'wages',
  'taxableInterest',
  'ordinaryDividends',
  'taxableRefunds',
  'alimonyReceived',
  'businessIncome',
  'capitalGain',
  'otherGains',
  'iraDistributions',
  'pensionsAnnuities',
  'rentalPartnership',
  'farmIncome',
  'unemployment',
  'socialSecurity',
  'otherIncome',
] as const;

export type IncomeLineKey = (typeof INCOME_LINE_KEYS)[number];

export const ADDITION_KEYS = [
  'otherStateBondInterest',
  'publicEmployee414h',
  'nys529Distributions',
  'otherAdditions',
] as const;

export type AdditionKey = (typeof ADDITION_KEYS)[number];

export const SUBTRACTION_KEYS = [
  'governmentPensions',
  'usBondInterest',
  'pensionExclusion',
  'nys529Deduction',
  'otherSubtractions',
] as const;

export type SubtractionKey = (typeof SUBTRACTION_KEYS)[number];

export const createAmountPair = (federal = 0, nySource = 0): AmountPair => ({
  federal,
  nySource,
});

function createPairRecord<K extends string>(keys: readonly K[]): Record<K, AmountPair> {
  return Object.fromEntries(keys.map((key) => [key, createAmountPair()])) as Record<K, AmountPair>;
}

export interface ResolvedAddress {
  address: string;
  apartment: string;
  city: string;
  state: string;
  zipCode: string;
}

export interface TaxState {
  version: 2;
  activeStep: string;
  personalInfo: {
    firstName: string;
    middleInitial: string;
    lastName: string;
    ssn: string;
    dateOfBirth: string;
    dateOfDeath?: string;
    spouseFirstName?: string;
    spouseMiddleInitial?: string;
    spouseLastName?: string;
    spouseSsn?: string;
    spouseDateOfBirth?: string;
    spouseDateOfDeath?: string;
    /** Mailing address. */
    mailingAddress: string;
    apartmentNumber?: string;
    city: string;
    state: string;
    zipCode: string;
    country?: string;
    /** When true, permanent home address is identical to mailing address and separate home* fields are omitted. */
    homeSameAsMailing: boolean;
    homeAddress?: string;
    homeApartment?: string;
    homeCity?: string;
    homeState?: string;
    homeZip?: string;
    countyOfResidence: string;
    schoolDistrictName?: string;
    schoolDistrictCode: string;
    monthsLived: string;
    monthsLivedInState?: string;
    nycMonthsLived: string;
    itemizedDeductionsFederal?: 'yes' | 'no';
    claimedAsDependent?: 'yes' | 'no';
  };
  residency: {
    status: ResidencyStatus;
    nyc: LocalResidency;
    yonkers: LocalResidency;
    movedInDate: string;
    movedOutDate: string;
    otherStateOfResidence: string;
    claimedAsDependent: boolean;
  };
  filingStatus: FilingStatus;
  dependents: Dependent[];
  employers: EmployerWithholding[];
  income: {
    lines: Record<IncomeLineKey, AmountPair>;
    adjustments: AmountPair;
  };
  modifications: {
    additions: Record<AdditionKey, AmountPair>;
    subtractions: Record<SubtractionKey, AmountPair>;
  };
  deductions: {
    choice: 'standard' | 'itemized';
    itemizedAmount: number;
  };
  credits: {
    federalEic: number;
    nysEitcOverride: number;
    residentCredit: number;
    otherNonrefundable: number;
    empireStateChildCredit: number;
    childCareCredit: number;
    collegeTuitionCredit: number;
    realPropertyCredit: number;
    otherRefundable: number;
    nycOtherNonrefundable: number;
    nycEitc: number;
  };
  payments: {
    stateTaxWithheld: number;
    nycTaxWithheld: number;
    yonkersTaxWithheld: number;
    estimatedPayments: number;
    extensionPayment: number;
    salesUseTax: number;
  };
  bankInfo: {
    accountType: string;
    routingNumber: string;
    accountNumber: string;
    confirmAccountNumber?: string;
  };
}

/** Returns the permanent home address without duplicating data when homeSameAsMailing is true. */
export function resolveHomeAddress(info: TaxState['personalInfo']): ResolvedAddress {
  if (info.homeSameAsMailing) {
    return {
      address: info.mailingAddress,
      apartment: info.apartmentNumber ?? '',
      city: info.city,
      state: info.state,
      zipCode: info.zipCode,
    };
  }
  return {
    address: info.homeAddress ?? '',
    apartment: info.homeApartment ?? '',
    city: info.homeCity ?? '',
    state: info.homeState ?? '',
    zipCode: info.homeZip ?? '',
  };
}

function normalizePersonalInfo(
  base: TaxState['personalInfo'],
  patch?: Partial<TaxState['personalInfo']>,
): TaxState['personalInfo'] {
  const merged = { ...base, ...(patch ?? {}) };
  const sameAsMailing = merged.homeSameAsMailing ?? true;

  if (sameAsMailing) {
    const normalized = { ...merged, homeSameAsMailing: true };
    delete normalized.homeAddress;
    delete normalized.homeApartment;
    delete normalized.homeCity;
    delete normalized.homeState;
    delete normalized.homeZip;
    return normalized;
  }

  const normalized = { ...merged, homeSameAsMailing: false };
  if (normalized.homeAddress === undefined) delete normalized.homeAddress;
  if (normalized.homeApartment === undefined) delete normalized.homeApartment;
  if (normalized.homeCity === undefined) delete normalized.homeCity;
  if (normalized.homeState === undefined) delete normalized.homeState;
  if (normalized.homeZip === undefined) delete normalized.homeZip;
  return normalized;
}

export function createInitialTaxState(): TaxState {
  return {
    version: 2,
    activeStep: 'start',
    personalInfo: normalizePersonalInfo({
      firstName: '',
      middleInitial: '',
      lastName: '',
      ssn: '',
      dateOfBirth: '',
      dateOfDeath: '',
      spouseFirstName: '',
      spouseMiddleInitial: '',
      spouseLastName: '',
      spouseSsn: '',
      spouseDateOfBirth: '',
      spouseDateOfDeath: '',
      mailingAddress: '',
      apartmentNumber: '',
      city: '',
      state: '',
      zipCode: '',
      country: 'USA',
      homeSameAsMailing: true,
      countyOfResidence: '',
      schoolDistrictName: '',
      schoolDistrictCode: '',
      monthsLived: '12',
      monthsLivedInState: '12',
      nycMonthsLived: '',
      itemizedDeductionsFederal: 'no',
      claimedAsDependent: 'no',
    }),
    residency: {
      status: 'full',
      nyc: 'none',
      yonkers: 'none',
      movedInDate: '',
      movedOutDate: '',
      otherStateOfResidence: '',
      claimedAsDependent: false,
    },
    filingStatus: '1',
    dependents: [],
    employers: [],
    income: {
      lines: createPairRecord(INCOME_LINE_KEYS),
      adjustments: createAmountPair(),
    },
    modifications: {
      additions: createPairRecord(ADDITION_KEYS),
      subtractions: createPairRecord(SUBTRACTION_KEYS),
    },
    deductions: {
      choice: 'standard',
      itemizedAmount: 0,
    },
    credits: {
      federalEic: 0,
      nysEitcOverride: 0,
      residentCredit: 0,
      otherNonrefundable: 0,
      empireStateChildCredit: 0,
      childCareCredit: 0,
      collegeTuitionCredit: 0,
      realPropertyCredit: 0,
      otherRefundable: 0,
      nycOtherNonrefundable: 0,
      nycEitc: 0,
    },
    payments: {
      stateTaxWithheld: 0,
      nycTaxWithheld: 0,
      yonkersTaxWithheld: 0,
      estimatedPayments: 0,
      extensionPayment: 0,
      salesUseTax: 0,
    },
    bankInfo: {
      accountType: 'Personal Checking',
      routingNumber: '',
      accountNumber: '',
      confirmAccountNumber: '',
    },
  };
}

export const initialTaxState: TaxState = createInitialTaxState();

export function normalizeTaxState(raw: unknown): TaxState {
  const base = createInitialTaxState();
  if (!raw || typeof raw !== 'object') return base;

  const candidate = raw as Partial<TaxState>;
  const rawIncome = candidate.income as Partial<TaxState['income']> | undefined;
  const rawMods = candidate.modifications as Partial<TaxState['modifications']> | undefined;

  return {
    version: 2,
    activeStep: typeof candidate.activeStep === 'string' ? candidate.activeStep : base.activeStep,
    personalInfo: normalizePersonalInfo(base.personalInfo, candidate.personalInfo),
    residency: { ...base.residency, ...(candidate.residency ?? {}) },
    filingStatus: candidate.filingStatus ?? base.filingStatus,
    dependents: Array.isArray(candidate.dependents) ? candidate.dependents : base.dependents,
    employers: Array.isArray(candidate.employers) ? candidate.employers : base.employers,
    income: {
      lines: { ...base.income.lines, ...(rawIncome?.lines ?? {}) },
      adjustments: { ...base.income.adjustments, ...(rawIncome?.adjustments ?? {}) },
    },
    modifications: {
      additions: { ...base.modifications.additions, ...(rawMods?.additions ?? {}) },
      subtractions: { ...base.modifications.subtractions, ...(rawMods?.subtractions ?? {}) },
    },
    deductions: { ...base.deductions, ...(candidate.deductions ?? {}) },
    credits: { ...base.credits, ...(candidate.credits ?? {}) },
    payments: { ...base.payments, ...(candidate.payments ?? {}) },
    bankInfo: { ...base.bankInfo, ...(candidate.bankInfo ?? {}) },
  };
}

export type TaxAction =
  | { type: 'UPDATE_PERSONAL_INFO'; payload: Partial<TaxState['personalInfo']> }
  | { type: 'UPDATE_FILING_STATUS'; payload: FilingStatus }
  | { type: 'UPDATE_RESIDENCY'; payload: Partial<TaxState['residency']> }
  | { type: 'UPDATE_DEPENDENTS'; payload: Dependent[] }
  | { type: 'UPDATE_EMPLOYERS'; payload: EmployerWithholding[] }
  | { type: 'UPDATE_INCOME'; payload: Partial<TaxState['income']> }
  | { type: 'UPDATE_INCOME_LINE'; key: IncomeLineKey; payload: Partial<AmountPair> }
  | { type: 'UPDATE_ADJUSTMENTS'; payload: Partial<AmountPair> }
  | { type: 'UPDATE_ADDITION'; key: AdditionKey; payload: Partial<AmountPair> }
  | { type: 'UPDATE_SUBTRACTION'; key: SubtractionKey; payload: Partial<AmountPair> }
  | { type: 'UPDATE_DEDUCTIONS'; payload: Partial<TaxState['deductions']> }
  | { type: 'UPDATE_CREDITS'; payload: Partial<TaxState['credits']> }
  | { type: 'UPDATE_PAYMENTS'; payload: Partial<TaxState['payments']> }
  | { type: 'UPDATE_BANK_INFO'; payload: Partial<TaxState['bankInfo']> }
  | { type: 'GO_TO_STEP'; payload: string }
  | { type: 'LOAD_FULL_DATA'; payload: unknown }
  | { type: 'RESET_FORM' };

function updatePairMap<K extends string>(
  map: Record<K, AmountPair>,
  key: K,
  patch: Partial<AmountPair>,
): Record<K, AmountPair> {
  return { ...map, [key]: { ...map[key], ...patch } };
}

export function taxReducer(state: TaxState, action: TaxAction): TaxState {
  switch (action.type) {
    case 'UPDATE_PERSONAL_INFO':
      return { ...state, personalInfo: normalizePersonalInfo(state.personalInfo, action.payload) };
    case 'UPDATE_FILING_STATUS':
      return { ...state, filingStatus: action.payload };
    case 'UPDATE_RESIDENCY':
      return { ...state, residency: { ...state.residency, ...action.payload } };
    case 'UPDATE_DEPENDENTS':
      return { ...state, dependents: action.payload };
    case 'UPDATE_EMPLOYERS':
      return { ...state, employers: action.payload };
    case 'UPDATE_INCOME':
      return { ...state, income: { ...state.income, ...action.payload } };
    case 'UPDATE_INCOME_LINE':
      return {
        ...state,
        income: { ...state.income, lines: updatePairMap(state.income.lines, action.key, action.payload) },
      };
    case 'UPDATE_ADJUSTMENTS':
      return {
        ...state,
        income: { ...state.income, adjustments: { ...state.income.adjustments, ...action.payload } },
      };
    case 'UPDATE_ADDITION':
      return {
        ...state,
        modifications: {
          ...state.modifications,
          additions: updatePairMap(state.modifications.additions, action.key, action.payload),
        },
      };
    case 'UPDATE_SUBTRACTION':
      return {
        ...state,
        modifications: {
          ...state.modifications,
          subtractions: updatePairMap(state.modifications.subtractions, action.key, action.payload),
        },
      };
    case 'UPDATE_DEDUCTIONS':
      return { ...state, deductions: { ...state.deductions, ...action.payload } };
    case 'UPDATE_CREDITS':
      return { ...state, credits: { ...state.credits, ...action.payload } };
    case 'UPDATE_PAYMENTS':
      return { ...state, payments: { ...state.payments, ...action.payload } };
    case 'UPDATE_BANK_INFO':
      return { ...state, bankInfo: { ...state.bankInfo, ...action.payload } };
    case 'GO_TO_STEP':
      return { ...state, activeStep: action.payload };
    case 'LOAD_FULL_DATA':
      return normalizeTaxState(action.payload);
    case 'RESET_FORM':
      return createInitialTaxState();
    default:
      return state;
  }
}