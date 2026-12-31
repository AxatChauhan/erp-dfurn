'use client';

import React from 'react';
import { ArrowLeft, ArrowRight, Check, X, type LucideIcon } from 'lucide-react';

export interface WizardStepDef {
  id: string | number;
  label: string;
  title: string;
}

interface MilestoneWizardShellProps {
  title: string;
  icon: LucideIcon;
  steps: ReadonlyArray<WizardStepDef>;
  step: number;
  maxUnlockedStep?: number;
  canStepJump?: (idx: number) => boolean;
  isStepCompleted?: (idx: number) => boolean;
  onStepChange: (idx: number) => void;
  onBack: () => void;
  onNext: () => void;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
  submitLabel: string;
  nextLabel?: string;
  isSubmitting?: boolean;
  nextDisabled?: boolean;
  errorMsg?: string | null;
  maxWidthClass?: string;
  bodyMinHeightClass?: string;
  headerActions?: React.ReactNode;
  children: React.ReactNode;
}

export default function MilestoneWizardShell({
  title,
  icon: Icon,
  steps,
  step,
  maxUnlockedStep = step,
  canStepJump,
  isStepCompleted,
  onStepChange,
  onBack,
  onNext,
  onClose,
  onSubmit,
  submitLabel,
  nextLabel = 'Continue',
  isSubmitting = false,
  nextDisabled = false,
  errorMsg = null,
  maxWidthClass = 'max-w-[620px]',
  bodyMinHeightClass = 'min-h-[224px]',
  headerActions,
  children,
}: MilestoneWizardShellProps) {
  const activeStep = steps[step] || steps[0];
  const isLastStep = step >= steps.length - 1;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1400,
        background: 'rgba(0,0,0,0.58)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
      onClick={onClose}
    >
      <form
        onSubmit={onSubmit}
        onKeyDown={(e) => {
          if (!e.defaultPrevented && e.key === 'Enter' && !isLastStep) {
            const target = e.target as HTMLElement | null;
            if (target?.tagName === 'INPUT') {
              e.preventDefault();
              onNext();
            }
          }
        }}
        noValidate
        className={`w-full ${maxWidthClass} bg-white rounded-2xl border border-[#E5DFD3] shadow-[0_22px_60px_rgba(0,0,0,0.32)] p-5 sm:p-6`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3.5 border-b border-[#F0ECE4]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#FFF5EB] border border-[#FFD7B0] flex items-center justify-center text-[#FF7700] shrink-0">
              <Icon size={17} />
            </div>
            <div className="min-w-0">
              <h3 className="text-[16px] font-extrabold text-[#000000] leading-tight truncate">
                {title}
              </h3>
              <p className="text-[11.5px] text-[#8B8778] mt-0.5 truncate">
                Step {step + 1} of {steps.length} · {activeStep?.title || ''}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {headerActions}
            <button
              type="button"
              onClick={onClose}
              aria-label={`Close ${title}`}
              className="text-[#8B8778] hover:text-[#000000] cursor-pointer p-1 shrink-0"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Horizontal Milestone Progress Pills */}
        <div className="mt-4 flex items-center gap-1.5 sm:gap-2 overflow-x-auto">
          {steps.map((s, idx) => {
            const isActive = step === idx;
            const completed = isStepCompleted ? isStepCompleted(idx) : idx < step;
            const allowedJump = canStepJump
              ? canStepJump(idx)
              : idx <= maxUnlockedStep || idx < step;

            return (
              <React.Fragment key={s.id}>
                <button
                  type="button"
                  onClick={() => allowedJump && onStepChange(idx)}
                  disabled={!allowedJump}
                  className={`inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-full text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 border ${
                    isActive
                      ? 'bg-[#000000] text-white border-[#000000] cursor-pointer'
                      : completed
                      ? 'bg-[#ECFDF5] text-[#166534] border-[#BBF7D0] cursor-pointer hover:bg-[#DCFCE7]'
                      : 'bg-[#FAF8F5] text-[#666258] border-[#E5DFD3] cursor-default opacity-80'
                  }`}
                >
                  {completed && !isActive && <Check size={11} />}
                  <span>{completed && !isActive ? s.title : s.label}</span>
                </button>
                {idx < steps.length - 1 && (
                  <div
                    className={`flex-1 min-w-[10px] h-px ${
                      idx < step ? 'bg-[#166534]/40' : 'bg-[#E5DFD3]'
                    }`}
                  />
                )}
              </React.Fragment>
            );
          })}
        </div>

        {errorMsg && (
          <div className="mt-3 px-3 py-2 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-[12px] font-semibold">
            {errorMsg}
          </div>
        )}

        {/* Step Body */}
        <div className={`mt-4 ${bodyMinHeightClass}`}>{children}</div>

        {/* Sticky Footer Controls */}
        <div className="mt-5 pt-3.5 border-t border-[#F0ECE4] flex items-center justify-between gap-2">
          <div>
            {step > 0 ? (
              <button
                type="button"
                onClick={onBack}
                className="inline-flex items-center gap-1.5 h-[38px] px-3.5 rounded-lg bg-white border border-[#DCD5C4] text-[12.5px] font-bold text-[#333333] hover:bg-[#FAF8F5] cursor-pointer"
              >
                <ArrowLeft size={14} />
                <span>Back</span>
              </button>
            ) : (
              <span className="text-[11.5px] font-bold text-[#8B8778]">
                {step + 1} / {steps.length}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-[38px] px-4 rounded-lg bg-white border border-[#DCD5C4] text-[12.5px] font-bold text-[#444444] hover:bg-[#FAF8F5] cursor-pointer"
            >
              Cancel
            </button>

            {!isLastStep ? (
              <button
                type="button"
                disabled={nextDisabled}
                onClick={onNext}
                className="inline-flex items-center gap-1.5 h-[38px] px-5 rounded-lg bg-[#000000] hover:bg-[#222222] text-white border border-[#000000] text-[12.5px] font-bold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <span>{nextLabel}</span>
                <ArrowRight size={14} />
              </button>
            ) : (
              <button
                type="submit"
                disabled={isSubmitting || nextDisabled}
                className="inline-flex items-center gap-1.5 h-[38px] px-5 rounded-lg bg-[#000000] hover:bg-[#222222] text-white border border-[#000000] text-[12.5px] font-bold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <span>{submitLabel}</span>
              </button>
            )}
          </div>
        </div>
      </form>
    </div>
  );
}
