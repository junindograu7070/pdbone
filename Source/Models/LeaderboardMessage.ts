import mongoose, { Schema, Document } from "mongoose";

export interface ILeaderboardMessage extends Document {
  messageId: string;
  channelId: string;
  webhookUrl: string;
  lastUpdated: Date;
  webhookId: string;
  webhookToken: string;
}

const LeaderboardMessageSchema = new Schema<ILeaderboardMessage>({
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

export const LeaderboardMessage = mongoose.model<ILeaderboardMessage>(
  "LeaderboardMessage",
  LeaderboardMessageSchema
);
