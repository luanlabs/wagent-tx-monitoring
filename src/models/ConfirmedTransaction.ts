import { Schema, model } from 'mongoose';

export interface IConfirmedTransaction {
  tx: Schema.Types.ObjectId;
  order: Schema.Types.ObjectId;
  isTransfer: boolean;
}

const ConfirmedTransaction = new Schema<IConfirmedTransaction>({
  tx: { type: String, required: true, unique: true, ref: 'Transaction' },
  order: { type: String, required: true, unique: true, ref: 'Order' },
  isTransfer: { type: Boolean, required: true },
});

export default model<IConfirmedTransaction>('ConfirmedTransaction', ConfirmedTransaction);
