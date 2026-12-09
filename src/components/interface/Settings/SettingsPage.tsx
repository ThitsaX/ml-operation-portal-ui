// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import { Box, ChakraProvider, extendTheme } from '@chakra-ui/react';
import { type ReactNode } from 'react';
import portalTheme from '@theme';
import { modalTheme, tableTheme } from './theme';

const settingsTheme = extendTheme(portalTheme, {
  components: { Modal: modalTheme, Table: tableTheme }
});

interface SettingsPageProps {
  children: ReactNode;
  isDetail?: boolean;
  pendingLayout?: boolean;
}

const SettingsPage = ({
  children,
  isDetail = false,
  pendingLayout = false
}: SettingsPageProps) => (
  <ChakraProvider
    theme={settingsTheme}
    resetCSS={false}
    disableGlobalStyle
    cssVarsRoot="[data-settings-page]">
    <Box
      data-settings-page
      h={pendingLayout ? 'auto' : isDetail ? 'full' : 'calc(100vh - 80px)'}
      minW={0}
      overflowY={pendingLayout || isDetail ? 'visible' : 'auto'}>
      <Box
        p={pendingLayout ? 0 : 3}
        pt={pendingLayout ? 0 : isDetail ? 3 : 10}
        mt={isDetail ? 10 : undefined}>
        {children}
      </Box>
    </Box>
  </ChakraProvider>
);

export default SettingsPage;
