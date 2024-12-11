import { Keypair, Horizon } from '@stellar/stellar-sdk';

import envs from '../../configs/envs';
import log from '../../configs/logger';
import { MAX_LIMIT_TRANSACTION } from '../../constants/limits';
import { ITransactionData } from '../../utils/createTransaction';

type CB = (data: ITransactionData) => void;

const getTransactionsWithMemo = async (memos: string[], cb: CB) => {
  try {
    const { RPC_URL, MASTER_SECRET_KEY } = envs();
    const server = new Horizon.Server(RPC_URL);

    const accountKeypair = Keypair.fromSecret(MASTER_SECRET_KEY);

    const transactions = await server
      .transactions()
      .forAccount(accountKeypair.publicKey())
      .limit(MAX_LIMIT_TRANSACTION)
      .order('desc')
      .call();

    for (const transaction of transactions.records) {
      if (memos.includes(transaction.memo!)) {
        const operationsTransaction = await transaction.operations();

        const operation = operationsTransaction.records[0];

        if (operation.type === 'payment') {
          const data: ITransactionData = {
            transaction_successful: transaction.successful,
            transaction_hash: transaction.hash,
            created_at: Date.parse(transaction.created_at),
            source_account: operation.source_account,
            amount: operation.amount,
            memo: transaction.memo!,
            asset: {
              code: operation.asset_code || operation.asset_type,
              issuer: operation.asset_issuer,
            },
          };

          log.info(`Transaction : ${transaction.hash}`);

          cb(data);
        }
      }
    }
  } catch (error) {
    log.error(error.message);
  }
};

export default getTransactionsWithMemo;
