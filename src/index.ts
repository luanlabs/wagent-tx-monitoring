import { Horizon, Keypair, Networks } from '@stellar/stellar-sdk';

import db from './configs/db';
import envs from './configs/envs';
import log from './configs/logger';
import request from './utils/request';
import createTransaction from './utils/createTransaction';
import transferAssetsToUsers from './utils/transferAssetsToUsers';
import getTransactionsWithMemo from './helper/transactions/getTransactionsWithMemo';
import { CHECK_TRANSACTIONS_INTERVAL, SEND_ASSET_TO_USER_INTERVAL } from './constants/times';

const start = async (): Promise<void> => {
  const { DB_URI, DB_NAME, RPC_URL, MASTER_SECRET_KEY } = envs();
  const network = process.env.STELLAR_NETWORK ?? 'testnet';

  if (network !== 'testnet' && network !== 'mainnet') {
    throw new Error('STELLAR_NETWORK must be testnet or mainnet');
  }

  const networkPassphrase = network === 'mainnet' ? Networks.PUBLIC : Networks.TESTNET;
  const server = new Horizon.Server(RPC_URL);
  const accountKeypair = Keypair.fromSecret(MASTER_SECRET_KEY);

  const { data } = await request<{ network_passphrase?: string }>(
    RPC_URL,
    { signal: AbortSignal.timeout(10000) },
  );

  if (data.network_passphrase !== networkPassphrase) {
    throw new Error('RPC_URL must be a Horizon endpoint on the configured Stellar network');
  }

  await db(DB_URI, DB_NAME);

  let checkingTransactions = false;
  let transferringAssets = false;

  setInterval(async () => {
    if (checkingTransactions) {
      return;
    }

    checkingTransactions = true;

    try {
      await getTransactionsWithMemo(server, accountKeypair, network, createTransaction);
    } catch (error) {
      log.error(`Payment scan failed: ${error.message ?? error.response?.status}`);
    } finally {
      checkingTransactions = false;
    }
  }, CHECK_TRANSACTIONS_INTERVAL);

  setInterval(async () => {
    if (transferringAssets) {
      return;
    }

    transferringAssets = true;

    try {
      await transferAssetsToUsers(server, accountKeypair, networkPassphrase);
    } catch (error) {
      log.error(`Payout scan failed: ${error.message}`);
    } finally {
      transferringAssets = false;
    }
  }, SEND_ASSET_TO_USER_INTERVAL);
};

void start().catch((error) => {
  log.fatal(`Startup failed: ${error.message ?? error.response?.status}`);

  process.exit(1);
});
