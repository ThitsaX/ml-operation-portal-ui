// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import AxiosRequest, { generateAccessToken, routes } from '@helpers/api';
import { axiosErrorHandler, getErrorMessageByCode } from '@helpers/errors';
import { store } from '@store';
import { type IApiErrorResponse } from '@typescript/services';
import { type AxiosError } from 'axios';

const getCatalystOptionList = async (uri: string): Promise<string[]> => {
  const {
    user: { auth }
  } = store.getState();
  const accessToken = await generateAccessToken({
    method: 'GET',
    uri,
    secret: auth?.secretKey as string
  });
  const { axios } = AxiosRequest(accessToken, auth?.accessKey as string);
  return axios
    .get<string[]>(uri)
    .then((response) => response.data)
    .catch((error: AxiosError<IApiErrorResponse>) => {
      const { code, message, ...rest } = axiosErrorHandler(error);
      if (code && message)
        throw {
          error_code: code,
          default_error_message: getErrorMessageByCode(code),
          i18n_error_messages: null
        };
      throw rest;
    });
};

export const getCurrencyList = async (): Promise<string[]> =>
  getCatalystOptionList(routes.getCurrencyList);

export const getSchemeLevelCurrencyList = async (): Promise<string[]> =>
  getCatalystOptionList(routes.getSchemeLevelCurrencyList);

export const getRoundingTypeList = async (): Promise<string[]> =>
  getCatalystOptionList(routes.getRoundingTypeList);
