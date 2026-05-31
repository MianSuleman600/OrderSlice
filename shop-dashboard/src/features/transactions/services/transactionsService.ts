import apiClient from '@/lib/apiClient';
import type { TransactionRecord } from '@/src/features/transactions/types';
import { getTransactionStats } from '@/src/features/transactions/utils/transactionsLogic';

export type TransactionsHubResponse = {
  summary: {
    totalVolume: number;
    netSettled: number;
    pendingAmount: number;
    failedCount: number;
    successRate: number;
  };
  transactions: TransactionRecord[];
};

export const transactionsService = {
  async getTransactionsHub(): Promise<TransactionsHubResponse> {
    const response = await apiClient.get('/transactions');
    return response.data.data as TransactionsHubResponse;
  },
};
