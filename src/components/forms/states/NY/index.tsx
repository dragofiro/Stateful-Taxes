// New York filing workflow entry point.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import '@fontsource-variable/newsreader/opsz.css';
import '@fontsource/ibm-plex-sans/400.css';
import '@fontsource/ibm-plex-sans/500.css';
import '@fontsource/ibm-plex-sans/600.css';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import '../../bases/forms.css';
import { useTaxContext } from '../../../../context/tax_context.tsx';
import { FormWrapper } from '../../bases/form_wrapper.tsx';
import { compileAndDownloadPdf, downloadDraftJson } from '../../../../services/pdf_compiler.ts';
import { NY_PDF_SCHEMA } from './ny_schema.ts';
import { NY_STEPS, validateStep, type FieldErrors, type StepId } from './ny_steps.ts';
import { estimateNyReturn } from './ny_calculator.ts';
import { buildNyPdfFormData } from './ny_pdf_data.ts';
import { StepList, type StepState } from './step_list.tsx';
import { EstimateRail } from './estimate_rail.tsx';
import { ResidencyStep } from './steps/residency_step.tsx';
import { FilerStep } from './steps/filer_step.tsx';
import { HouseholdStep } from './steps/household_step.tsx';
import { IncomeStep } from './steps/income_step.tsx';
import { AdjustmentsStep } from './steps/adjustments_step.tsx';
import { DeductionsStep } from './steps/deductions_step.tsx';
import { CreditsStep } from './steps/credits_step.tsx';
import { PaymentsStep } from './steps/payments_step.tsx';
import { CheckpointStep } from './steps/checkpoint_step.tsx';

export interface NYStateFormProps {
  onBack?: () => void;
}

function createInitialStepStates(): Record<StepId, StepState> {
  return {
    start: 'todo',
    filer: 'todo',
    household: 'todo',
    income: 'todo',
    'ny-adjustments': 'todo',
    deductions: 'todo',
    credits: 'todo',
    payments: 'todo',
    checkpoint: 'todo',
  };
}

export const NYStateForm: React.FC<NYStateFormProps> = ({ onBack }) => {
  const { state, goToStep, loadFullData, resetForm } = useTaxContext();
  const [stepIndex, setStepIndex] = useState(0);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [stepStates, setStepStates] = useState<Record<StepId, StepState>>(createInitialStepStates);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    document.body.classList.add('tf-body');
    return () => {
      document.body.classList.remove('tf-body');
    };
  }, []);

  const stepDef = NY_STEPS[stepIndex] ?? NY_STEPS[0]!;
  const current: StepId = stepDef.id;
  const nextStep = NY_STEPS[stepIndex + 1];
  const estimate = useMemo(() => estimateNyReturn(state), [state]);
  const pdfPayload = useMemo(() => buildNyPdfFormData(state, estimate), [state, estimate]);

  const setStepStatus = (stepId: StepId, nextStatus: StepState) => {
    setStepStates((prev) => ({ ...prev, [stepId]: nextStatus }));
  };

  const selectStep = (targetIndex: number) => {
    const clamped = Math.max(0, Math.min(NY_STEPS.length - 1, targetIndex));
    setStepIndex(clamped);
    setErrors({});
    goToStep(NY_STEPS[clamped]!.id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStepSelect = (stepId: StepId) => {
    const targetIdx = NY_STEPS.findIndex((s) => s.id === stepId);
    if (targetIdx === -1) return;
    const stepErrors = validateStep(current, state);
    if (Object.keys(stepErrors).length > 0 && targetIdx > stepIndex) {
      setErrors(stepErrors);
      setStepStatus(current, 'issue');
      return;
    }
    if (Object.keys(stepErrors).length === 0 && targetIdx > stepIndex) {
      setStepStatus(current, 'done');
    }
    selectStep(targetIdx);
  };

  const handleNext = () => {
    const stepErrors = validateStep(current, state);
    if (Object.keys(stepErrors).length > 0) {
      setErrors(stepErrors);
      setStepStatus(current, 'issue');
      return;
    }
    setStepStatus(current, 'done');
    selectStep(stepIndex + 1);
  };

  const handleBack = () => {
    selectStep(stepIndex - 1);
  };

  const handleDownloadDraft = () => {
    downloadDraftJson(state, 'stateful-taxes-ny-draft.json');
  };

  const handleOpenDraftFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      loadFullData(JSON.parse(text));
      setErrors({});
      setStepStates(createInitialStepStates());
      selectStep(0);
    } catch {
      alert('Could not read that draft JSON file.');
    } finally {
      e.target.value = '';
    }
  };

  const handleReset = () => {
    resetForm();
    setErrors({});
    setStepStates(createInitialStepStates());
    selectStep(0);
  };

  const handleGeneratePdf = async () => {
    try {
      await compileAndDownloadPdf({
        stateCode: 'NY',
        stateFolder: 'new_york',
        pdfFilename: 'it201.pdf',
        formData: pdfPayload,
        schema: NY_PDF_SCHEMA,
      });
    } catch {
      alert('Failed to generate New York IT-201 PDF template locally.');
    }
  };

  const stepProps = { errors, estimate };
  const showCity = state.residency.nyc === 'full' || state.residency.nyc === 'part';
  const showYonkers = state.residency.yonkers === 'full' || state.residency.yonkers === 'part';

  return (
    <div className="tf">
      <header className="tf-topbar">
        <div className="tf-topbar-inner">
          {onBack && (
            <button type="button" className="tf-btn tf-btn--ghost tf-btn--small" onClick={onBack}>
              ← All states
            </button>
          )}
          <span className="tf-wordmark">Stateful Taxes</span>
          <span className="tf-topbar-meta">NEW YORK · 2025 · {estimate.form}</span>
          <span className="tf-topbar-spacer" />
          <span className="tf-saved">Saved in this browser</span>
          <label className="tf-btn tf-btn--quiet tf-btn--small tf-file-btn">
            Open draft
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleOpenDraftFile}
            />
          </label>
          <button type="button" className="tf-btn tf-btn--quiet tf-btn--small" onClick={handleDownloadDraft}>
            Download draft
          </button>
          <button
            type="button"
            className="tf-btn tf-btn--quiet tf-btn--small tf-btn--danger"
            onClick={handleReset}
          >
            Start over
          </button>
        </div>
      </header>

      <div className="tf-layout">
        <StepList current={current} states={stepStates} onSelect={handleStepSelect} />

        <main className="tf-main">
          <FormWrapper
            title={stepDef.title}
            eyebrow={`Step ${stepIndex + 1} of ${NY_STEPS.length} · ${estimate.form}`}
            {...(current === 'checkpoint' ? { onGeneratePdf: handleGeneratePdf } : {})}
          >
            {current === 'start' && <ResidencyStep {...stepProps} />}
            {current === 'filer' && <FilerStep {...stepProps} />}
            {current === 'household' && <HouseholdStep {...stepProps} />}
            {current === 'income' && <IncomeStep {...stepProps} />}
            {current === 'ny-adjustments' && <AdjustmentsStep {...stepProps} />}
            {current === 'deductions' && <DeductionsStep {...stepProps} />}
            {current === 'credits' && <CreditsStep {...stepProps} />}
            {current === 'payments' && <PaymentsStep {...stepProps} />}
            {current === 'checkpoint' && (
              <CheckpointStep
                {...stepProps}
                onEdit={(stepId: StepId) => handleStepSelect(stepId)}
                onSaveJson={handleDownloadDraft}
              />
            )}
          </FormWrapper>

          <nav className="tf-step-nav" aria-label="Step navigation">
            {stepIndex > 0 ? (
              <button type="button" className="tf-btn tf-btn--ghost" onClick={handleBack}>
                ← Back
              </button>
            ) : (
              <span />
            )}
            {nextStep ? (
              <div className="tf-step-nav-next">
                <span className="tf-step-nav-label">Next: {nextStep.navLabel}</span>
                <button type="button" className="tf-btn" onClick={handleNext}>
                  Continue →
                </button>
              </div>
            ) : (
              <button type="button" className="tf-btn" onClick={handleGeneratePdf}>
                Export official PDF
              </button>
            )}
          </nav>
        </main>

        <EstimateRail estimate={estimate} showCity={showCity} showYonkers={showYonkers} />
      </div>

      <footer className="tf-footer">
        Everything you enter stays on your computer. Stateful Taxes is not affiliated with the IRS or the New York State
        Department of Taxation and Finance. Check every form before you mail it.
      </footer>
    </div>
  );
};

export default NYStateForm;