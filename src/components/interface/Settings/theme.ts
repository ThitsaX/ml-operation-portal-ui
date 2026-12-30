// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
export const modalTheme = {
  variants: {
    settings: {
      dialog: {
        borderRadius: 'lg',
        boxShadow: 'xl',
        w: 'calc(100vw - 2rem)',
        maxH: 'calc(100vh - 2rem)',
        '@supports (height: 100dvh)': {
          maxH: 'calc(100dvh - 2rem)'
        }
      },
      footer: {
        gap: 3,
        flexWrap: 'wrap'
      }
    }
  }
};

export const tableTheme = {
  variants: {
    settings: {
      thead: {
        bg: 'gray.100'
      },
      th: {
        px: 3,
        py: 3,
        fontSize: 'sm',
        fontWeight: 'bold',
        lineHeight: 4,
        letterSpacing: 'wider',
        textTransform: 'none',
        color: 'gray.600',
        borderBottomWidth: '1px',
        borderColor: 'gray.100'
      },
      td: {
        px: 3,
        py: 2,
        fontSize: 'sm',
        verticalAlign: 'middle',
        borderBottomWidth: '1px',
        borderColor: 'gray.100'
      },
      tbody: {
        tr: {
          _hover: {
            bg: 'muted.50'
          }
        }
      }
    }
  }
};
