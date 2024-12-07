import db from './configs/db';
import envs from './configs/envs';
import getPendingOrder from './utils/getPendingOrders';
import { CHECK_TRANSACTIONS_INTERVAL } from './constants/times';
import createTransaction from './utils/createTransaction';
import getTransactionsWithMemo from './transactions/getTransactionsWithMemo';

const { PAYMENT_ADDRESS, DB_URI, DB_NAME } = envs();

db(DB_URI, DB_NAME);

setInterval(async () => {
  const memos = await getPendingOrder();
  getTransactionsWithMemo(PAYMENT_ADDRESS, memos, createTransaction);
}, CHECK_TRANSACTIONS_INTERVAL);
