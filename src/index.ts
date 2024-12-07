import db from './configs/db';
import envs from './configs/envs';
import getPendingOrder from './utils/getPendingOrders';
import createTransaction from './utils/createTransaction';
import transferAssetsToUsers from './utils/transferAssetsToUsers';
import getTransactionsWithMemo from './transactions/getTransactionsWithMemo';
import { CHECK_TRANSACTIONS_INTERVAL, SEND_ASSET_TO_USER_INTERVAL } from './constants/times';

const { PAYMENT_ADDRESS, DB_URI, DB_NAME } = envs();

db(DB_URI, DB_NAME);

setInterval(async () => {
  const memos = await getPendingOrder();
  getTransactionsWithMemo(PAYMENT_ADDRESS, memos, createTransaction);
}, CHECK_TRANSACTIONS_INTERVAL);

setInterval(async () => {
  transferAssetsToUsers();
}, SEND_ASSET_TO_USER_INTERVAL);
