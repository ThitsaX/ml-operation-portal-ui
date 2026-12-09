// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import {
  Box,
  Button,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalOverlay,
  useToast,
  VStack
} from '@chakra-ui/react';
import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

interface SettingsFormModalProps {
  title: string;
  submitLabel: string;
  children: ReactNode;
  onClose: () => void;
  onSubmit: () => void | Promise<void>;
  isSaving: boolean;
  isSubmitDisabled?: boolean;
}

const SettingsFormModal = ({
  title,
  submitLabel,
  children,
  onClose,
  onSubmit,
  isSaving,
  isSubmitDisabled = false
}: SettingsFormModalProps) => {
  const { t } = useTranslation();
  const toast = useToast();
  const submitting = useRef(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isBusy = isSaving || isSubmitting;
  const close = () => {
    if (!submitting.current && !isSaving) onClose();
  };
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting.current || isSaving || isSubmitDisabled) return;
    submitting.current = true;
    setIsSubmitting(true);
    try {
      await onSubmit();
    } catch {
      toast({ description: t('ui.rp_request_failed'), status: 'error' });
    } finally {
      submitting.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen
      onClose={close}
      size="lg"
      variant="settings"
      isCentered
      scrollBehavior="inside"
      closeOnOverlayClick={!isBusy}
      closeOnEsc={!isBusy}>
      <ModalOverlay />
      <ModalContent>
        <Box
          as="form"
          noValidate
          display="flex"
          flexDirection="column"
          minH={0}
          overflow="hidden"
          onSubmit={submit}>
          <ModalHeader>{title}</ModalHeader>
          <ModalCloseButton isDisabled={isBusy} />
          <ModalBody>
            <VStack
              as="fieldset"
              disabled={isBusy}
              border={0}
              p={0}
              m={0}
              minW={0}
              align="stretch"
              spacing={4}
              pointerEvents={isBusy ? 'none' : undefined}>
              {children}
            </VStack>
          </ModalBody>
          <ModalFooter gap={3}>
            <Button
              type="button"
              variant="ghost"
              onClick={close}
              isDisabled={isBusy}>
              {t('ui.cancel')}
            </Button>
            <Button
              type="submit"
              colorScheme="blue"
              isLoading={isBusy}
              isDisabled={isSubmitDisabled || isBusy}>
              {submitLabel}
            </Button>
          </ModalFooter>
        </Box>
      </ModalContent>
    </Modal>
  );
};

export default SettingsFormModal;
