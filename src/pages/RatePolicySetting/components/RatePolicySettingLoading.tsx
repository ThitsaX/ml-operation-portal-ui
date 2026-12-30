// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import { Box, Center, Heading, Spinner, Text, VStack } from '@chakra-ui/react';
import { useTranslation } from 'react-i18next';
import SettingsPage from '@components/interface/Settings/SettingsPage';

const RatePolicySettingLoading = () => {
  const { t } = useTranslation();

  return (
    <SettingsPage pendingLayout>
      <VStack align="stretch" p={3} mt={10} spacing={6} aria-busy>
        <Box>
          <Heading fontSize="2xl" fontWeight="bold">
            {t('ui.rate_policy_setting')}
          </Heading>
          <Text color="gray.600" mt={2}>
            {t('ui.rp_description')}
          </Text>
        </Box>
        <Center
          borderWidth="1px"
          borderColor="gray.100"
          borderRadius="lg"
          py={12}>
          <VStack spacing={3} role="status">
            <Spinner color="blue.500" />
            <Text fontSize="sm" color="gray.600">
              {t('ui.loading')}
            </Text>
          </VStack>
        </Center>
      </VStack>
    </SettingsPage>
  );
};

export default RatePolicySettingLoading;
