import { resolveHomeAddress, type TaxState } from '../../../../context/tax_reducer.ts';
import type { NyEstimate } from './ny_calculator.ts';
import type { NYTaxFormValues } from './ny_types.ts';

/** Maps current TaxState and computed NY estimate into flat IT-201 PDF fields. */
export function buildNyPdfFormData(state: TaxState, estimate: NyEstimate): NYTaxFormValues {
  const { personalInfo, payments, bankInfo } = state;
  const home = resolveHomeAddress(personalInfo);

  return {
    fiscalYearStart: '',
    fiscalYearEnd: '',
    tpFirstName: personalInfo.firstName,
    tpMi: personalInfo.middleInitial,
    tpLastName: personalInfo.lastName,
    tpDob: personalInfo.dateOfBirth,
    tpSsn: personalInfo.ssn,
    tpDateDeath: personalInfo.dateOfDeath ?? '',

    spouseFirstName: personalInfo.spouseFirstName ?? '',
    spouseMi: personalInfo.spouseMiddleInitial ?? '',
    spouseLastName: personalInfo.spouseLastName ?? '',
    spouseDob: personalInfo.spouseDateOfBirth ?? '',
    spouseSsn: personalInfo.spouseSsn ?? '',
    spouseDateDeath: personalInfo.spouseDateOfDeath ?? '',

    tpHomeAddress: home.address,
    tpHomeApt: home.apartment,
    tpHomeCity: home.city,
    tpHomeZip: home.zipCode,

    tpMailAddress: personalInfo.mailingAddress,
    tpMailApt: personalInfo.apartmentNumber ?? '',
    tpMailCity: personalInfo.city,
    tpMailState: personalInfo.state,
    tpMailZip: personalInfo.zipCode,
    tpMailCountry: personalInfo.country ?? 'USA',

    nysCountyResidence: personalInfo.countyOfResidence,
    sdName: personalInfo.schoolDistrictName ?? '',
    sdCode: personalInfo.schoolDistrictCode,

    filingStatus: state.filingStatus,
    itemized: personalInfo.itemizedDeductionsFederal === 'yes',
    dependent: personalInfo.claimedAsDependent === 'yes',
    foreignAccount: false,

    line19: estimate.federalAgi.federal,
    line20: estimate.additions.federal,
    line22: estimate.subtractions.federal,

    line70: payments.stateTaxWithheld,
    line71: payments.nycTaxWithheld,

    line83bRouting: bankInfo.routingNumber,
    line83cAccountNum: bankInfo.accountNumber,
  };
}