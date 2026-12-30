// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import { useState } from 'react';
import RatePolicySetting from './index';
import { createRatePolicySampleData } from './development-data';

const DevelopmentPreview = () => {
  const [data] = useState(createRatePolicySampleData);
  return <RatePolicySetting data={data} isSample />;
};

export default DevelopmentPreview;
