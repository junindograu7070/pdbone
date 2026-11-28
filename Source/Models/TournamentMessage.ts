import mongoose, { Schema, Document } from "mongoose";

export interface ITournamentMessage extends Document {
  tournamentId: string;
  messageId: string;
  channelId: string;
  webhookUrl: string;
  lastUpdated: Date;
  webhookId: string;
  webhookToken: string;
}

const TournamentMessageSchema = new Schema<ITournamentMessage>({
  tournamentId: {
    type: String,
    required: true,
    unique: true,
  },
  messageId: {
    type: String,
    required: true,
  },
  channelId: {
    type: String,
    required: true,
  },
  webhookUrl: {
    type: String,
    required: true,
  },
  webhookId: {
    type: String,
    required: true,
  },
  webhookToken: {
    type: String,
    required: true,
  },
  lastUpdated: {
    type: Date,
    required: true,
    default: Date.now,
  },
});

export const TournamentMessage = mongoose.model<ITournamentMessage>(
  "TournamentMessage",
  TournamentMessageSchema
);
