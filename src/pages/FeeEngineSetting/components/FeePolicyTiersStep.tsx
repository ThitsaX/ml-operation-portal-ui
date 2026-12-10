// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import { Alert, AlertIcon } from '@chakra-ui/react';
import { useTranslation } from 'react-i18next';
import {
  type IFeePolicyDraft,
  type IFeeScenario
} from '@typescript/services/fee-engine';
import FeePolicySummary from './FeePolicySummary';
import FeeTierEditor from './FeeTierEditor';

interface FeePolicyTiersStepProps {
  draft: IFeePolicyDraft;
  scenario: IFeeScenario;
  onTiersChange: (tiers: IFeePolicyDraft['tiers']) => void;
}

const FeePolicyTiersStep = ({
  draft,
  scenario,
  onTiersChange
}: FeePolicyTiersStepProps) => {
  const { t } = useTranslation();

  if (draft.source === 'existing')
    return (
      <>
        <Alert status="info" borderRadius="md">
          <AlertIcon />
          {t('ui.fe_read_only')}
        </Alert>
        <FeePolicySummary
          policy={{
            id: draft.policyId,
            name: draft.name,
            currency: scenario.currency,
            tiers: draft.tiers
          }}
          scenario={scenario}
        />
      </>
    );

  return (
    <FeeTierEditor
      tiers={draft.tiers}
      scenario={scenario}
      onTiersChange={onTiersChange}
    />
  );
};

export default FeePolicyTiersStep;
