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
import { ITransactionDetails } from '../utils/transferAssetsToUsers';

const sendAssetToUser = async (
  server: Horizon.Server,
  fee: number,
  tx: ITransactionDetails,
  address: string,
) => {
  const { WAGENT_SECRET } = envs();

  const amount = tx.amount;
  const assetCode = tx.symbol;
  const assetIssuer = tx.issuer;
  const memo = Memo.text(tx.order);

  const senderKeypair = Keypair.fromSecret(WAGENT_SECRET);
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
          destination: address,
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
      `Transfer succesfuled to: ${address}, token: ${assetCode}, amount: ${amount}, result: ${result}`,
    );

    return true;
  } catch (error) {
    log.error(`Transfer failed, ${error.response?.data || error.message}`);

    if (error.response?.data?.extras?.result_codes == 'op_no_trust') {
      log.info(`if the problem is with op_no_trust, then use claimable`);
    }

    return false;
  }
};

export default sendAssetToUser;
