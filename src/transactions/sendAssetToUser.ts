import {
  Memo,
  Asset,
  Horizon,
  Keypair,
  Networks,
  Operation,
  TransactionBuilder,
} from '@stellar/stellar-sdk';

import envs from '../configs/envs';
import log from '../configs/logger';
import Token from '../models/Token';
import { IOrder } from '../models/Order';
import { ITransaction } from '../models/Transaction';
import calculateAmountToTransfer from '../utils/calculateAmountToTransfer';

const sendAssetToUser = async (
  server: Horizon.Server,
  fee: number,
  tx: ITransaction,
  order: IOrder,
  address: string,
) => {
  const { SECRET_KEY_PAYMENT } = envs();

  const token = await Token.findById(tx.token);

  if (!token) {
    log.info(`Token: ${tx.token} not found`);
    return;
  }

  const receiverAddress = address;
  const amount = calculateAmountToTransfer(tx.amount);
  const assetCode = token.symbol;
  const assetIssuer = token.address;
  const memo = Memo.text(`Transfer Assets From Wagent`);

  const senderKeypair = Keypair.fromSecret(SECRET_KEY_PAYMENT);
  const senderAccount = await server.loadAccount(senderKeypair.publicKey());

  let asset = Asset.native();

  if (assetCode !== 'xlm') {
    asset = new Asset(assetCode.toUpperCase(), assetIssuer.toUpperCase());
  }

  try {
    const transaction = new TransactionBuilder(senderAccount, {
      fee: fee.toString(),
      networkPassphrase: Networks.TESTNET,
    })
      .addOperation(
        Operation.payment({
          destination: receiverAddress,
          asset: asset,
          amount: amount,
        }),
      )
      .addMemo(memo)
      .setTimeout(30)
      .build();

    transaction.sign(senderKeypair);

    const result = await server.submitTransaction(transaction);

    log.info(
      `Transfer succesfuled to: ${receiverAddress}, token: ${assetCode}, amount: ${amount}, result: ${result}`,
    );

    return result;
  } catch (error) {
    console.error('Transfer failed', error.response?.data || error.message);

    if (error.response?.data?.extras?.result_codes == 'op_no_trust') {
      log.info(`User not create trustline ${assetCode}:${assetIssuer}`);
    }
  }
};

export default sendAssetToUser;
