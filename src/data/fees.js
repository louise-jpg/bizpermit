import { DEFAULT_FEES_CONTENT } from '../../shared/systemContent.js';

export const fixedRateFees = DEFAULT_FEES_CONTENT.fixedRate.map((item) => ({ ...item }));
export const regulatoryFees = DEFAULT_FEES_CONTENT.regulatory.map((item) => ({ ...item }));
export const assessmentRules = [...DEFAULT_FEES_CONTENT.assessmentRules];
